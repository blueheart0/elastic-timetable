// Builds packages/react/src/themes/astryx-<name>.css from real Astryx themes.
//
// Each preset is what the Astryx bridge (themes/astryx.css) computes inside that
// Astryx theme, plus a card and header treatment written in that theme's own
// tokens (TREATMENTS below). A headless browser loads Astryx's base CSS and the
// theme's own theme.css from the @astryxdesign/* packages, puts
// `.et-theme-astryx` with the treatment inside it, and reads every --et-* value
// for light and dark. The preset writes those values down, so apps that don't
// use Astryx get the same look without Astryx.
//
//   node scripts/build-astryx-themes.mjs          write the files
//   node scripts/build-astryx-themes.mjs --check  fail if a file is out of date
//
// Set CHROMIUM to a Chromium binary to use it instead of Playwright's own.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "package.json"));
const themesDir = join(root, "packages/react/src/themes");
// How each preset treats cards and headers, in the Astryx theme's own tokens. Taken from how that theme
// styles its own components (theme.css), so the presets differ in shape and type, not only in color.
const TREATMENTS = {
  // Astryx's default Card is a filled surface with no outline: cards are filled washes without a border.
  neutral: {
    title: "Neutral",
    note: "Filled cards without an outline, like Astryx's default Card.",
    vars: { "--et-card-border": "var(--color-accent-muted)" },
  },
  // Matcha rounds everything (cards at --radius-page, pill buttons) and lifts surfaces with soft shadows:
  // white cards on a soft shadow with rounded corners.
  matcha: {
    title: "Matcha",
    note: "Raised white cards with --shadow-low and --radius-element corners.",
    vars: {
      "--et-card-bg": "var(--color-background-card)",
      "--et-card-border": "var(--color-border)",
      "--et-card-shadow": "var(--shadow-low)",
      "--et-card-radius": "var(--radius-element)",
    },
  },
  // Y2K has no rounding (every radius 0) and draws hard 1px outlines in a dark ink: square outlined cards
  // with an accent stripe, and a filled header band.
  y2k: {
    title: "Y2K",
    note: "Square outlined cards with an accent stripe and a filled header band.",
    vars: {
      "--et-card-bg": "var(--color-background-card)",
      "--et-card-border": "var(--color-border-emphasized)",
      "--et-card-shadow": "inset 3px 0 0 var(--color-accent)",
      "--et-header-bg": "var(--color-background-muted)",
      "--et-header-fg": "var(--color-text-primary)",
    },
  },
};
const THEMES = Object.keys(TREATMENTS);
const COLORS = [
  "--et-bg",
  "--et-fg",
  "--et-muted",
  "--et-border",
  "--et-header-bg",
  "--et-header-fg",
  "--et-card-bg",
  "--et-card-fg",
  "--et-card-border",
  "--et-bar",
  "--et-now",
  "--et-now-accent",
  "--et-now-fg",
  "--et-focus",
  "--et-hover",
];
// Values that must not change between light and dark (checked below).
const PLAIN = [
  "--et-font",
  "--et-header-font-weight",
  "--et-header-align",
  "--et-card-radius",
  "--et-card-font-weight",
  "--et-card-shadow",
  "--et-line-height",
];

const check = process.argv.includes("--check");
// light-dark(a, b) inside a non-color value (a shadow): the light color alone goes in the fallback block.
const LIGHT_DARK = /light-dark\(([^,()]+),\s*[^()]+\)/g;
/** A comment paragraph, wrapped at 76 columns with " * " in front. */
const wrap = (text) =>
  text
    .split(" ")
    .reduce((lines, word) => {
      const last = lines.at(-1);
      if (last && `${last} ${word}`.length <= 76) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
      return lines;
    }, [])
    .map((l) => ` * ${l}`)
    .join("\n");
const bridge = readFileSync(join(themesDir, "astryx.css"), "utf8");
// Astryx's base tokens (control sizes, font weights), which every theme builds on.
const coreRequire = createRequire(require.resolve("@astryxdesign/theme-neutral/theme.css"));
const coreCss = readFileSync(coreRequire.resolve("@astryxdesign/core/astryx.css"), "utf8");

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const page = await browser.newPage();
let stale = 0;
for (const name of THEMES) {
  const pkg = `@astryxdesign/theme-${name}`;
  const themeFile = require.resolve(`${pkg}/theme.css`);
  const { version, license } = JSON.parse(readFileSync(join(dirname(themeFile), "../package.json"), "utf8"));
  const themeCss = readFileSync(themeFile, "utf8");
  const treatment = Object.entries(TREATMENTS[name].vars)
    .map(([k, v]) => `${k}: ${v};`)
    .join(" ");
  await page.setContent(
    `<!doctype html><style>${coreCss}</style><style>${themeCss}</style><style>${bridge}</style>` +
      `<style>.treatment { ${treatment} }</style><body></body>`,
  );
  const values = await page.evaluate(
    ({ name, COLORS, PLAIN }) => {
      // Canvas normalizes any CSS color (rgb(), color-mix() results) to #rrggbb or rgba().
      const ctx = document.createElement("canvas").getContext("2d");
      const hex = (css) => {
        ctx.fillStyle = "#000";
        ctx.fillStyle = css;
        const v = ctx.fillStyle;
        if (v.startsWith("#")) return v;
        // rgba(r, g, b, a), or color(srgb r g b [/ a]) for color-mix() results.
        const n = v.match(/[\d.]+/g).map(Number);
        const srgb = v.startsWith("color(");
        const [r, g, b] = (srgb ? n : n.slice(0, 3)).map((c) => Math.round(srgb ? c * 255 : c));
        const a = srgb ? (n[3] ?? 1) : n[3];
        const h = (c) => c.toString(16).padStart(2, "0");
        return `#${h(r)}${h(g)}${h(b)}${a < 1 ? h(Math.round(a * 255)) : ""}`;
      };
      const out = { light: {}, dark: {}, plain: {} };
      for (const scheme of ["light", "dark"]) {
        const theme = document.createElement("div");
        theme.dataset.astryxTheme = name;
        theme.style.colorScheme = scheme;
        const et = document.createElement("div");
        et.className = "et-theme-astryx treatment";
        const probe = document.createElement("div");
        et.append(probe);
        theme.append(et);
        document.body.append(theme);
        for (const v of COLORS) {
          probe.style.color = `var(${v})`;
          out[scheme][v] = hex(getComputedStyle(probe).color);
        }
        for (const v of PLAIN) {
          // Resolve var() inside the value by reading it back through a custom property on the probe.
          probe.style.setProperty("--probe", `var(${v})`);
          const value = getComputedStyle(probe).getPropertyValue("--probe").trim();
          if (scheme === "dark" && value !== out.plain[v]) throw new Error(`${name}: ${v} differs in dark`);
          out.plain[v] = value;
        }
        theme.remove();
      }
      return out;
    },
    { name, COLORS, PLAIN },
  );

  const plain = PLAIN.filter((v) => values.plain[v]);
  const decl = (pick) => COLORS.map((v) => `  ${v}: ${pick(v)};`).join("\n");
  const css = `/*
 * elastic-timetable theme: Astryx ${TREATMENTS[name].title}
 *
 * @generated by scripts/build-astryx-themes.mjs from ${pkg}@${version}
 * (${license}, https://github.com/facebook/astryx). Do not edit by hand.
 *
 * What the Astryx bridge (themes/astryx.css) takes from the Astryx "${name}"
 * theme, written down so apps without Astryx can use it.
${wrap(TREATMENTS[name].note)}
 * Put the class \`et-theme-astryx-${name}\` on the timetable or any parent.
 * Light and dark follow the timetable's color scheme.
 */

:where(.et-theme-astryx-${name}) {
${[...plain.map((v) => `  ${v}: ${values.plain[v].replace(LIGHT_DARK, "$1")};`), decl((v) => values.light[v])].join("\n")}
}

@supports (color: light-dark(#000, #fff)) {
  :where(.et-theme-astryx-${name}) {
${[
  ...plain.filter((v) => values.plain[v].includes("light-dark(")).map((v) => `    ${v}: ${values.plain[v]};`),
  ...decl((v) =>
    values.light[v] === values.dark[v] ? values.light[v] : `light-dark(${values.light[v]}, ${values.dark[v]})`,
  )
    .split("\n")
    .map((l) => `  ${l}`),
].join("\n")}
  }
}
`;
  const file = join(themesDir, `astryx-${name}.css`);
  let current = "";
  try {
    current = readFileSync(file, "utf8");
  } catch {}
  if (check) {
    if (current !== css) {
      console.error(`out of date: ${file} (run node scripts/build-astryx-themes.mjs)`);
      stale++;
    }
  } else if (current !== css) {
    writeFileSync(file, css);
    console.log(`wrote ${file}`);
  }
}
await browser.close();
if (stale) process.exit(1);

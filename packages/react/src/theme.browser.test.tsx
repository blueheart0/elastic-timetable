// The theme interface of styles.css in a real browser: public --et-* variables set on the table or on any
// parent, the color scheme (OS, class, --et-color-scheme on a parent), and dark-mode colour contrast.
import type { ColumnDef, TimetableItem } from "@blueheart0/elastic-timetable";
import type {} from "@vitest/browser-playwright";
import axe from "axe-core";
import type { CSSProperties, ReactElement, ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cdp, userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";
import { ElasticTimetable } from "./ElasticTimetable.js";

const columns: ColumnDef[] = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];
const items: (TimetableItem & { title: string })[] = [
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting" },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup" },
  { id: "3", column: "b", start: "09:10", end: "09:20", title: "Lee · Check" },
];
const base = { items, columns, start: "09:00", end: "10:00", step: 10, now: "09:15" } as const;

const LIGHT_BG = "rgb(255, 255, 255)";
const DARK_BG = "rgb(13, 17, 23)";

const table = () => document.querySelector(".et") as HTMLElement;
const card = () => document.querySelector(".et-card") as HTMLElement;
const bg = (el: Element) => getComputedStyle(el).backgroundColor;

async function show(ui: ReactNode, parentStyle?: CSSProperties) {
  await render(<div style={parentStyle}>{ui}</div>);
}

beforeAll(async () => {
  const corner = document.createElement("div");
  corner.style.cssText = "position:fixed;top:0;left:0;width:4px;height:4px;";
  document.body.append(corner);
  await userEvent.hover(corner);
  corner.remove();
});

afterEach(() => cleanup());

describe("theme variables", () => {
  it("has the default light theme when nothing is set (the test browser does not prefer dark)", async () => {
    await show(<ElasticTimetable {...base} />);
    expect(bg(table())).toBe(LIGHT_BG);
    expect(getComputedStyle(table()).colorScheme).toBe("light dark");
  });

  it("reads variables set on a parent, not only on .et", async () => {
    await show(<ElasticTimetable {...base} />, {
      "--et-card-bg": "rgb(1, 2, 3)",
      "--et-card-radius": "9px",
      "--et-line-height": "40px",
      "--et-header-fg": "rgb(7, 8, 9)",
    } as CSSProperties);
    expect(getComputedStyle(document.querySelector(".et-header") as HTMLElement).color).toBe("rgb(7, 8, 9)");
    expect(bg(card())).toBe("rgb(1, 2, 3)");
    expect(getComputedStyle(card()).borderTopLeftRadius).toBe("9px");
    expect(getComputedStyle(card()).minHeight).toBe("40px");
  });

  it("lets a value on .et (style prop) win over the parent", async () => {
    await show(<ElasticTimetable {...base} style={{ "--et-card-bg": "rgb(4, 5, 6)" } as CSSProperties} />, {
      "--et-card-bg": "rgb(1, 2, 3)",
    } as CSSProperties);
    expect(bg(card())).toBe("rgb(4, 5, 6)");
  });

  it("sizes the grid from --et-time-width and --et-column-min-width set on a parent", async () => {
    await show(<ElasticTimetable {...base} />, {
      width: "200px",
      "--et-time-width": "50px",
      "--et-column-min-width": "300px",
    } as CSSProperties);
    const tracks = getComputedStyle(table()).gridTemplateColumns.split(" ");
    expect(tracks).toEqual(["50px", "300px", "300px"]);
  });

  it("inherits the font when --et-font is not set", async () => {
    await show(<ElasticTimetable {...base} />, { fontFamily: "monospace" });
    expect(getComputedStyle(table()).fontFamily).toBe("monospace");
  });

  it("uses --et-font when set", async () => {
    await show(<ElasticTimetable {...base} />, { fontFamily: "monospace", "--et-font": "serif" } as CSSProperties);
    expect(getComputedStyle(table()).fontFamily).toBe("serif");
  });
});

describe("motion tokens", () => {
  it("uses the default transition times and respects overrides on an ancestor and the table", async () => {
    await show(<ElasticTimetable {...base} onCellClick={() => {}} />);
    const cardStyle = getComputedStyle(card());
    const cellStyle = getComputedStyle(document.querySelector(".et-cell-hit") as HTMLElement);
    const properties = cardStyle.transitionProperty.split(", ");
    expect(properties.slice(0, 3)).toEqual(["background-color", "border-color", "box-shadow"]);
    expect(properties).toContain("opacity");
    expect(cardStyle.transitionDuration.split(", ").slice(0, 3)).toEqual(["0.16s", "0.16s", "0.16s"]);
    expect(cellStyle.transitionProperty).toBe("background-color, color");
    expect(cellStyle.transitionDuration).toBe("0.11s, 0.11s");

    table().parentElement?.style.setProperty("--et-motion-duration", "0ms");
    expect(cardStyle.transitionDuration.split(", ").slice(0, 3)).toEqual(["0s", "0s", "0s"]);
    table().style.setProperty("--et-motion-duration", "80ms");
    expect(cardStyle.transitionDuration.split(", ").slice(0, 3)).toEqual(["0.08s", "0.08s", "0.08s"]);
  });

  it("raises armed cards with motion enabled and keeps cards visible with reduced motion", async () => {
    const session = cdp();
    const prefersMotion = (value: "no-preference" | "reduce") =>
      session.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value }] });

    try {
      await prefersMotion("no-preference");
      await show(<ElasticTimetable {...base} onItemMove={() => {}} />, {
        "--et-motion-duration": "0ms",
        "--et-motion-enter-duration": "0ms",
      } as CSSProperties);
      const armed = card();
      armed.classList.add("et-card--armed");
      const style = getComputedStyle(armed);
      expect(style.transitionProperty).toContain("scale");
      expect(style.scale).toBe("1.02");
      expect(style.boxShadow).toContain("0px 4px 12px");

      await prefersMotion("reduce");
      await cleanup();
      await show(<ElasticTimetable {...base} onItemMove={() => {}} />);
      card().classList.add("et-card--armed");
      const reduced = getComputedStyle(card());
      expect(reduced.transitionProperty).toBe("background-color, border-color, box-shadow, opacity");
      expect(reduced.transitionDuration).toBe("0.16s, 0.16s, 0.16s, 0.16s");
      expect(reduced.opacity).toBe("1");
      expect(reduced.scale).toBe("none");
      expect(reduced.translate).toBe("none");
      expect(reduced.animationName).toBe("none");
    } finally {
      await session.send("Emulation.setEmulatedMedia", { features: [] });
    }
  });

  it("renders cards at full opacity when scrolling them into a virtual window", async () => {
    const bookings: TimetableItem[] = [
      { id: "early", column: "a", start: "00:00", end: "00:05" },
      { id: "late", column: "a", start: "23:55", end: "24:00" },
    ];
    await show(<ElasticTimetable items={bookings} columns={columns} start="00:00" end="24:00" step={5} virtualize />, {
      height: "180px",
      overflow: "auto",
      "--et-motion-enter-duration": "10s",
    } as CSSProperties);
    const frame = table().parentElement as HTMLElement;
    const late = () => table().querySelector('.et-card[data-item="late"]');
    expect(table().classList.contains("et--virtual")).toBe(true);
    expect(getComputedStyle(card()).opacity).toBe("1");
    expect(late()).toBeNull();
    const height = frame.scrollHeight;

    frame.scrollTo({ top: height, behavior: "instant" });
    await expect.poll(late).not.toBeNull();
    const style = getComputedStyle(late() as HTMLElement);
    expect(style.opacity).toBe("1");
    expect(style.translate).toBe("none");
    expect(frame.scrollHeight).toBe(height);
    expect(frame.scrollTop + frame.clientHeight).toBe(height);
  });
});

describe("color scheme", () => {
  it("class et--dark gives the dark colors", async () => {
    await show(<ElasticTimetable {...base} className="et--dark" />);
    expect(bg(table())).toBe(DARK_BG);
    expect(getComputedStyle(table()).colorScheme).toBe("dark");
  });

  it("--et-color-scheme on a parent (e.g. the app's theme wrapper) switches every table inside", async () => {
    await show(<ElasticTimetable {...base} />, { "--et-color-scheme": "dark" } as CSSProperties);
    expect(bg(table())).toBe(DARK_BG);
  });

  it("the nearest setting wins: et--light on the table beats a dark parent", async () => {
    await show(<ElasticTimetable {...base} className="et--light" />, { "--et-color-scheme": "dark" } as CSSProperties);
    expect(bg(table())).toBe(LIGHT_BG);
  });

  it("a color you set applies in both schemes; light-dark() in your value picks per scheme", async () => {
    await show(<ElasticTimetable {...base} className="et--dark" />, {
      "--et-card-bg": "rgb(1, 2, 3)",
      "--et-bg": "light-dark(rgb(10, 10, 10), rgb(20, 20, 20))",
    } as CSSProperties);
    expect(bg(card())).toBe("rgb(1, 2, 3)");
    expect(bg(table())).toBe("rgb(20, 20, 20)");
  });

  it("dark theme passes axe colour contrast (cards, headers, time labels, current time)", async () => {
    await show(
      <main>
        <ElasticTimetable {...base} className="et--dark" onCellClick={() => {}} onItemClick={() => {}} />
      </main>,
    );
    const result = await axe.run(table(), { runOnly: ["color-contrast"] });
    expect(result.violations.map((v) => v.nodes.map((n) => n.html + (n.any[0]?.message ?? "")).join(" | "))).toEqual(
      [],
    );
  });

  it("prefers-contrast: more applies in light and dark mode and passes axe-core", async () => {
    const session = cdp();
    try {
      await session.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-contrast", value: "more" }] });
      expect(window.matchMedia("(prefers-contrast: more)").matches).toBe(true);
      for (const cls of [undefined, "et--dark"]) {
        await show(
          <main>
            <ElasticTimetable
              {...base}
              {...(cls ? { className: cls } : {})}
              onCellClick={() => {}}
              onItemClick={() => {}}
            />
          </main>,
        );
        const result = await axe.run(table(), { rules: { "color-contrast": { enabled: true } } });
        expect(result.violations).toEqual([]);
        await cleanup();
      }
    } finally {
      await session.send("Emulation.setEmulatedMedia", { features: [] });
    }
  });
});

describe("customizing with selectors (docs/customizing.md)", () => {
  it("a rule under one more class beats the stylesheet, and the parts carry their data attributes", async () => {
    const style = document.createElement("style");
    style.textContent = `
      .my-schedule .et-card[data-item="1"] { background: rgb(1, 2, 3); }
      .my-schedule .et-cell[data-column="a"] { background: rgb(4, 5, 6); }
      .my-schedule .et-header[data-column="a"] { text-align: start; }`;
    document.head.prepend(style); // before the stylesheet: specificity, not order, decides
    try {
      await render(
        <div className="my-schedule">
          <ElasticTimetable {...base} />
        </div>,
      );
      expect(bg(document.querySelector('.et-card[data-item="1"]') as HTMLElement)).toBe("rgb(1, 2, 3)");
      expect(bg(document.querySelector('.et-cell[data-column="a"]') as HTMLElement)).toBe("rgb(4, 5, 6)");
      expect(getComputedStyle(document.querySelector('.et-header[data-column="a"]') as Element).textAlign).toBe(
        "start",
      );
    } finally {
      style.remove();
    }
  });
});

const PRESETS = ["et-theme-astryx-neutral", "et-theme-astryx-matcha", "et-theme-astryx-y2k"];
const ASTRYX = ["neutral", "matcha", "y2k"];

/** A table with the Astryx bridge inside a real Astryx theme, the way an Astryx app would render it. */
function InAstryx({ name, scheme, className }: { name: string; scheme: "light" | "dark"; className?: string }) {
  return (
    <main data-astryx-theme={name} style={{ colorScheme: scheme }}>
      <ElasticTimetable
        {...base}
        className={`et-theme-astryx ${className ?? ""}`.trim()}
        onCellClick={() => {}}
        onItemClick={() => {}}
      />
    </main>
  );
}

const axeContrast = async () => {
  const result = await axe.run(table(), { runOnly: ["color-contrast"] });
  return result.violations.map((v) => v.nodes.map((n) => n.html + (n.any[0]?.message ?? "")).join(" | "));
};

describe("Astryx themes (themes/astryx*.css)", () => {
  for (const theme of PRESETS) {
    for (const scheme of ["et--light", "et--dark"]) {
      it(`${theme} ${scheme} passes axe colour contrast`, async () => {
        await show(
          <main>
            <ElasticTimetable
              {...base}
              className={`${theme} ${scheme}`}
              onCellClick={() => {}}
              onItemClick={() => {}}
            />
          </main>,
        );
        expect(await axeContrast()).toEqual([]);
      });
    }
  }

  for (const name of ASTRYX) {
    for (const scheme of ["light", "dark"] as const) {
      it(`bridge in Astryx ${name} ${scheme} passes axe colour contrast`, async () => {
        await show(<InAstryx name={name} scheme={scheme} />);
        expect(await axeContrast()).toEqual([]);
      });
    }
  }

  it("bridge reads the app's Astryx tokens and takes the page's scheme", async () => {
    await render(<InAstryx name="matcha" scheme="dark" />);
    const token = (name: string) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${name})`;
      document.querySelector("main")?.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    expect(bg(table())).toBe(token("--color-background-card"));
    expect(bg(table())).toBe("rgb(30, 32, 22)");
    expect(getComputedStyle(table()).fontFamily).toContain("DM Sans");
  });

  it("bridge: et--light on the table wins over the page's scheme", async () => {
    await render(<InAstryx name="matcha" scheme="dark" className="et--light" />);
    expect(bg(table())).toBe("rgb(255, 255, 255)");
  });

  it("bridge outside an Astryx theme keeps the defaults", async () => {
    await render(<ElasticTimetable {...base} className="et-theme-astryx et--light" />);
    expect(bg(table())).toBe("rgb(255, 255, 255)");
    expect(bg(card())).toBe("rgb(232, 240, 254)");
  });

  it("preset keeps the bridge's colors from the same Astryx theme", async () => {
    await render(
      <div>
        <InAstryx name="neutral" scheme="dark" />
        <div className="et-theme-astryx-neutral" style={{ "--et-color-scheme": "dark" } as CSSProperties}>
          <ElasticTimetable {...base} />
        </div>
      </div>,
    );
    const [bridge, preset] = [...document.querySelectorAll(".et")];
    for (const sel of [".et-card", ".et-header", ".et-time"]) {
      const a = bridge?.querySelector(sel);
      const b = preset?.querySelector(sel);
      if (!a || !b) throw new Error(sel);
      expect(bg(b as HTMLElement), sel).toBe(bg(a as HTMLElement));
      expect(getComputedStyle(b).color, sel).toBe(getComputedStyle(a).color);
    }
  });

  it("presets differ in shape and type, not only color", async () => {
    await render(
      <div>
        {PRESETS.map((theme) => (
          <ElasticTimetable key={theme} {...base} className={`${theme} et--light`} />
        ))}
      </div>,
    );
    const look = [...document.querySelectorAll(".et")].map((table) => {
      const c = getComputedStyle(table.querySelector(".et-card") as Element);
      const h = getComputedStyle(table.querySelector(".et-header") as Element);
      return {
        radius: c.borderTopLeftRadius,
        shadow: c.boxShadow === "none" ? "none" : c.boxShadow.includes("inset") ? "stripe" : "raised",
        outlined: c.borderTopColor !== c.backgroundColor,
        headerFont: h.fontFamily === getComputedStyle(table).fontFamily ? "body" : h.fontFamily,
        headerFilled: h.backgroundColor !== getComputedStyle(table).backgroundColor,
      };
    });
    expect(look).toEqual([
      { radius: "6px", shadow: "none", outlined: false, headerFont: "body", headerFilled: false },
      { radius: "12px", shadow: "raised", outlined: true, headerFont: "body", headerFilled: false },
      { radius: "0px", shadow: "stripe", outlined: true, headerFont: "body", headerFilled: true },
    ]);
  });

  it("does not change column widths, and body rows only follow the line height", async () => {
    // Default tables at each line height the themes use, then every theme.
    const heights = ["28px", "32px", "36px"];
    await render(
      <div>
        {heights.map((h) => (
          <ElasticTimetable key={h} {...base} style={{ "--et-line-height": h } as CSSProperties} />
        ))}
        {PRESETS.map((theme) => (
          <ElasticTimetable key={theme} {...base} className={theme} />
        ))}
        {ASTRYX.map((name) => (
          <InAstryx key={name} name={name} scheme="light" />
        ))}
      </div>,
    );
    const lineHeight = (el: Element) => {
      const probe = document.createElement("div");
      probe.style.height = "var(--_et-line-height)";
      el.append(probe);
      const px = getComputedStyle(probe).height;
      probe.remove();
      return px;
    };
    const tables = [...document.querySelectorAll(".et")];
    const body = (el: Element) => getComputedStyle(el).gridTemplateRows.split(" ").slice(1).join(" ");
    const reference = new Map(tables.slice(0, heights.length).map((el) => [lineHeight(el), body(el)]));
    expect([...reference.keys()]).toEqual(heights);
    for (const el of tables.slice(heights.length)) expect(body(el)).toBe(reference.get(lineHeight(el)));
    expect(new Set(tables.map((el) => getComputedStyle(el).gridTemplateColumns)).size).toBe(1);
  });
});

/**
 * A theme color as the table resolves it (light-dark() included), read through a probe inside the table. A
 * translucent color is laid over `over` (default: the table background), as it is drawn.
 */
function resolved(name: string, over?: readonly number[]): [number, number, number] {
  const probe = document.createElement("span");
  probe.style.color = `var(${name})`;
  table().append(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  // rgb()/rgba(), or color(srgb r g b [/ a]) in 0..1 for color-mix() results.
  const scale = value.startsWith("color(") ? 255 : 1;
  const n = value.match(/[\d.]+/g)?.map(Number) ?? [];
  const [r, g, b] = [0, 1, 2].map((i) => (n[i] ?? 0) * scale) as [number, number, number];
  const a = n[3] ?? 1;
  if (a >= 1) return [r, g, b];
  const base = over ?? resolved("--_et-bg");
  return [r, g, b].map((v, i) => v * a + (base[i] ?? 0) * (1 - a)) as [number, number, number];
}

const luminance = (rgb: readonly number[]) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
};
const contrast = (a: readonly number[], b: readonly number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
};

// Non-text contrast (WCAG 1.4.11, 3:1) for the marks that carry meaning, which axe does not check, and cards that
// stay visible on the highlighted `now` row.
describe("non-text contrast (default theme and Astryx themes)", () => {
  const cases: [string, () => ReactElement][] = [];
  for (const theme of ["", ...PRESETS]) {
    for (const scheme of ["et--light", "et--dark"]) {
      cases.push([
        `${theme || "default"} ${scheme}`,
        () => <ElasticTimetable {...base} className={`${theme} ${scheme}`.trim()} />,
      ]);
    }
  }
  for (const name of ASTRYX) {
    for (const scheme of ["light", "dark"] as const) {
      cases.push([`bridge in Astryx ${name} ${scheme}`, () => <InAstryx name={name} scheme={scheme} />]);
    }
  }
  for (const [label, ui] of cases) {
    it(label, async () => {
      await show(ui());
      const now = resolved("--_et-now");
      const c = (a: string, b: string) => contrast(resolved(`--_et-${a}`), resolved(`--_et-${b}`));
      expect({
        "now accent on header": c("now-accent", "header-bg") >= 3,
        "focus on cell": c("focus", "bg") >= 3,
        "focus on now row": contrast(resolved("--_et-focus"), now) >= 3,
        "bar on cell": c("bar", "bg") >= 3,
        "bar on now row": contrast(resolved("--_et-bar", now), now) >= 3,
      }).toEqual({
        "now accent on header": true,
        "focus on cell": true,
        "focus on now row": true,
        "bar on cell": true,
        "bar on now row": true,
      });
      // A card on the now row must not take the row's own color (Astryx themes; the default keeps its palette).
      // Astryx's accent-muted wash is light by design (8 % in Matcha), so the bar is 20, not the 40 of solid fills.
      if (label.startsWith("default")) return;
      // An outlined card (Y2K: white on a near-white row) is told apart by its 3:1 outline instead.
      const card = resolved("--_et-card-bg", now);
      const apart = Math.hypot(...card.map((v, i) => v - (now[i] ?? 0)));
      expect(apart > 20 || contrast(resolved("--_et-card-border", now), now) >= 3).toBe(true);
    });
  }
});

describe("sticky headers", () => {
  const twoLevelColumns: ColumnDef[] = [
    {
      id: "d1",
      label: "Day 1",
      children: [
        { id: "a", label: "Room A" },
        { id: "b", label: "Room B" },
      ],
    },
    { id: "d2", label: "Day 2", children: [{ id: "c", label: "Room C" }] },
  ];

  const threeLevelColumns: ColumnDef[] = [
    { id: "top-leaf", label: "Lobby" },
    {
      id: "bldg",
      label: "Building A",
      children: [
        {
          id: "fl1",
          label: "Floor 1",
          children: [
            { id: "r1", label: "Room 1" },
            { id: "r2", label: "Room 2" },
          ],
        },
        { id: "fl2-leaf", label: "Floor 2 Studio" },
      ],
    },
  ];

  it("stacks multi-row sticky headers without overlap and updates when header height changes", async () => {
    const view = await render(
      <div data-testid="frame" style={{ height: "180px", overflow: "auto" }}>
        <ElasticTimetable items={[]} columns={twoLevelColumns} start="09:00" end="21:00" step={60} />
      </div>,
    );
    const frame = document.querySelector('[data-testid="frame"]') as HTMLElement;
    frame.scrollTop = 200;
    const h0 = document.querySelector('.et-header[data-column="d1"]') as HTMLElement;
    const h1 = document.querySelector('.et-header[data-column="a"]') as HTMLElement;
    const frameRect = frame.getBoundingClientRect();
    let r0 = h0.getBoundingClientRect();
    let r1 = h1.getBoundingClientRect();
    expect(Math.abs(r0.top - frameRect.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(r1.top - r0.bottom)).toBeLessThanOrEqual(1);

    // ResizeObserver recalculates offsets when header font size grows.
    await view.rerender(
      <div data-testid="frame" style={{ height: "180px", overflow: "auto", fontSize: "24px" }}>
        <ElasticTimetable items={[]} columns={twoLevelColumns} start="09:00" end="21:00" step={60} />
      </div>,
    );
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    r0 = h0.getBoundingClientRect();
    r1 = h1.getBoundingClientRect();
    expect(Math.abs(r0.top - frameRect.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(r1.top - r0.bottom)).toBeLessThanOrEqual(1);

    // Switching back to single-row headers cleans up custom properties cleanly.
    await view.rerender(
      <div data-testid="frame" style={{ height: "180px", overflow: "auto" }}>
        <ElasticTimetable items={[]} columns={columns} start="09:00" end="21:00" step={60} />
      </div>,
    );
    expect(table().style.getPropertyValue("--_et-header-top-1")).toBe("");
  });

  it("stacks 3-level nested headers with uneven depths cleanly", async () => {
    await render(
      <div data-testid="frame" style={{ height: "180px", overflow: "auto" }}>
        <ElasticTimetable items={[]} columns={threeLevelColumns} start="09:00" end="21:00" step={60} />
      </div>,
    );
    const frame = document.querySelector('[data-testid="frame"]') as HTMLElement;
    frame.scrollTop = 200;
    const frameRect = frame.getBoundingClientRect();
    const r0 = (document.querySelector('.et-header[data-column="bldg"]') as HTMLElement).getBoundingClientRect();
    const r1 = (document.querySelector('.et-header[data-column="fl1"]') as HTMLElement).getBoundingClientRect();
    const r2 = (document.querySelector('.et-header[data-column="r1"]') as HTMLElement).getBoundingClientRect();
    const topLeaf = (
      document.querySelector('.et-header[data-column="top-leaf"]') as HTMLElement
    ).getBoundingClientRect();

    expect(Math.abs(r0.top - frameRect.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(r1.top - r0.bottom)).toBeLessThanOrEqual(1);
    expect(Math.abs(r2.top - r1.bottom)).toBeLessThanOrEqual(1);
    expect(Math.abs(topLeaf.top - r0.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(topLeaf.bottom - r2.bottom)).toBeLessThanOrEqual(1);
  });
});

describe("RTL layout and custom column widths", () => {
  it("places the time column on the right and insets duration bars at inline-start in dir='rtl'", async () => {
    await render(
      <div dir="rtl">
        <ElasticTimetable {...base} />
      </div>,
    );
    const time = (document.querySelector('.et-time[data-row="0"]') as HTMLElement).getBoundingClientRect();
    const cellA = (
      document.querySelector('.et-cell[data-column="a"][data-row="0"]') as HTMLElement
    ).getBoundingClientRect();
    const cellB = (
      document.querySelector('.et-cell[data-column="b"][data-row="0"]') as HTMLElement
    ).getBoundingClientRect();
    expect(time.left).toBeGreaterThanOrEqual(cellA.right - 1);
    expect(cellA.left).toBeGreaterThanOrEqual(cellB.right - 1);

    const cellEl = document.querySelector('.et-cell[data-column="a"][data-row="0"]') as HTMLElement;
    const cs = getComputedStyle(cellEl);
    expect(Number.parseFloat(cs.paddingRight)).toBeGreaterThan(Number.parseFloat(cs.paddingLeft));

    const nowTime = document.querySelector(".et-time--now") as HTMLElement;
    expect(getComputedStyle(nowTime).boxShadow).toContain("-3px");
  });

  it("renders custom fixed, fractional, and minimum column widths", async () => {
    const customCols: ColumnDef[] = [
      { id: "fixed", label: "Fixed", width: 240 },
      { id: "flex", label: "Wide", width: "2fr", minWidth: 120 },
      { id: "auto", label: "Narrow", minWidth: 100 },
    ];
    await render(
      <div style={{ width: "840px" }}>
        <ElasticTimetable items={[]} columns={customCols} start="09:00" end="10:00" step={30} />
      </div>,
    );
    const fixedBox = (document.querySelector('.et-header[data-column="fixed"]') as HTMLElement).getBoundingClientRect();
    const flexBox = (document.querySelector('.et-header[data-column="flex"]') as HTMLElement).getBoundingClientRect();
    const autoBox = (document.querySelector('.et-header[data-column="auto"]') as HTMLElement).getBoundingClientRect();
    expect(Math.abs(fixedBox.width - 240)).toBeLessThanOrEqual(2);
    expect(flexBox.width).toBeGreaterThan(autoBox.width * 1.5);
  });
});

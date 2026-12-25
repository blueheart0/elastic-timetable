// Public --et-* tokens editable in the theme builder. Values mirror packages/core/src/styles.css (default) and
// packages/core/src/themes/astryx-{neutral,matcha,y2k}.css; only public names appear here.

export type Scheme = "light" | "dark";
export type PresetId = "default" | "neutral" | "matcha" | "y2k";
export type GroupId = "surface" | "header" | "card" | "state" | "now" | "shape" | "motion";

export const COLOR_TOKENS = [
  { name: "--et-bg", group: "surface" },
  { name: "--et-fg", group: "surface" },
  { name: "--et-border", group: "surface" },
  { name: "--et-header-bg", group: "header" },
  { name: "--et-header-fg", group: "header" },
  { name: "--et-muted", group: "header" },
  { name: "--et-card-bg", group: "card" },
  { name: "--et-card-fg", group: "card" },
  { name: "--et-card-border", group: "card" },
  { name: "--et-bar", group: "card" },
  { name: "--et-focus", group: "state" },
  { name: "--et-selected-bg", group: "state" },
  { name: "--et-now", group: "now" },
  { name: "--et-now-accent", group: "now" },
  { name: "--et-now-fg", group: "now" },
] as const;

export type ColorName = (typeof COLOR_TOKENS)[number]["name"];

export const SIZE_TOKENS = [
  { name: "--et-card-radius", min: 0, max: 20 },
  { name: "--et-font-size", min: 11, max: 18 },
  { name: "--et-line-height", min: 20, max: 48 },
  { name: "--et-line-gap", min: 0, max: 10 },
  { name: "--et-cell-padding", min: 0, max: 12 },
] as const;

export type SizeName = (typeof SIZE_TOKENS)[number]["name"];
/** Durations in milliseconds; no preset overrides them. */
export const MOTION_TOKENS = [
  { name: "--et-motion-duration", min: 0, max: 400, step: 10, ms: 160 },
  { name: "--et-motion-enter-duration", min: 0, max: 500, step: 10, ms: 220 },
] as const;

export type MotionName = (typeof MOTION_TOKENS)[number]["name"];
export type TokenName = ColorName | SizeName | MotionName;

export const GROUPS: readonly GroupId[] = ["surface", "header", "card", "state", "now", "shape", "motion"];

/** A size as written in the stylesheet, plus its pixel value (16px root) for the slider. */
interface Size {
  readonly css: string;
  readonly px: number;
}

type Palette = Partial<Record<ColorName, readonly [light: string, dark: string]>>;

interface Preset {
  readonly label: string;
  /** Theme class from the preset stylesheet; it also carries fonts, weights and shadows. */
  readonly className: string;
  readonly file: string;
  readonly colors: Palette;
  readonly sizes: Partial<Record<SizeName, Size>>;
}

const DEFAULT_COLORS = {
  "--et-bg": ["#ffffff", "#0d1117"],
  "--et-fg": ["#1f2328", "#e6edf3"],
  "--et-border": ["#e1e4e8", "#30363d"],
  "--et-header-bg": ["#f6f8fa", "#161b22"],
  "--et-muted": ["#6a737d", "#8b949e"],
  "--et-card-bg": ["#e8f0fe", "#1c2d4a"],
  "--et-card-fg": ["#1a3a6b", "#cfe0ff"],
  "--et-card-border": ["#b6cdf7", "#2f4f86"],
  "--et-bar": ["#4f86ec", "#6ea2ff"],
  "--et-focus": ["#0969da", "#4493f8"],
  "--et-now": ["#fff4e5", "#2b2111"],
  "--et-now-accent": ["#cf7300", "#f08c00"],
  "--et-now-fg": ["#a35200", "#f08c00"],
} satisfies Palette;

const DEFAULT_SIZES: Record<SizeName, Size> = {
  "--et-card-radius": { css: "4px", px: 4 },
  "--et-font-size": { css: "0.8125rem", px: 13 },
  "--et-line-height": { css: "1.75rem", px: 28 },
  "--et-line-gap": { css: "2px", px: 2 },
  "--et-cell-padding": { css: "2px", px: 2 },
};

export const PRESETS: Record<PresetId, Preset> = {
  default: { label: "Default", className: "", file: "", colors: DEFAULT_COLORS, sizes: {} },
  neutral: {
    label: "Astryx Neutral",
    className: "et-theme-astryx-neutral",
    file: "astryx-neutral.css",
    colors: {
      "--et-bg": ["#ffffff", "#1b1b1b"],
      "--et-fg": ["#000000", "#ffffff"],
      "--et-muted": ["#474747", "#9e9e9e"],
      "--et-border": ["#00000014", "#ffffff1a"],
      "--et-header-bg": ["#ffffff", "#1b1b1b"],
      "--et-header-fg": ["#474747", "#9e9e9e"],
      "--et-card-bg": ["#d4d4d4", "#474747"],
      "--et-card-fg": ["#000000", "#ffffff"],
      "--et-card-border": ["#d4d4d4", "#474747"],
      "--et-bar": ["#1b1b1b", "#f1f1f1"],
      "--et-now": ["#fff8e2", "#3b341e"],
      "--et-now-accent": ["#836700", "#eec448"],
      "--et-now-fg": ["#836700", "#eec448"],
      "--et-focus": ["#1b1b1b", "#f1f1f1"],
    },
    sizes: {
      "--et-card-radius": { css: "0.375rem", px: 6 },
      "--et-line-height": { css: "28px", px: 28 },
    },
  },
  matcha: {
    label: "Astryx Matcha",
    className: "et-theme-astryx-matcha",
    file: "astryx-matcha.css",
    colors: {
      "--et-bg": ["#ffffff", "#1e2016"],
      "--et-fg": ["#3e481d", "#c0cba9"],
      "--et-muted": ["#5a6b2a", "#a8bf6a"],
      "--et-border": ["#dce3ce", "#c0cba91a"],
      "--et-header-bg": ["#ffffff", "#1e2016"],
      "--et-header-fg": ["#5a6b2a", "#a8bf6a"],
      "--et-card-bg": ["#ffffff", "#1e2016"],
      "--et-card-fg": ["#3e481d", "#c0cba9"],
      "--et-card-border": ["#dce3ce", "#c0cba91a"],
      "--et-bar": ["#3e481d", "#c0cba9"],
      "--et-now": ["#fdf6db", "#3c3921"],
      "--et-now-accent": ["#836700", "#ffe08b"],
      "--et-now-fg": ["#836700", "#ffe08b"],
      "--et-focus": ["#3e481d", "#c0cba9"],
    },
    sizes: {
      "--et-card-radius": { css: "12px", px: 12 },
      "--et-line-height": { css: "36px", px: 36 },
    },
  },
  y2k: {
    label: "Astryx Y2K",
    className: "et-theme-astryx-y2k",
    file: "astryx-y2k.css",
    colors: {
      "--et-bg": ["#ffffff", "#16182b"],
      "--et-fg": ["#2d241b", "#edeffc"],
      "--et-muted": ["#5a5146", "#a6acd6"],
      "--et-border": ["#382e24", "#edeffc1a"],
      "--et-header-bg": ["#f1e6db", "#1f2238"],
      "--et-header-fg": ["#2d241b", "#edeffc"],
      "--et-card-bg": ["#ffffff", "#16182b"],
      "--et-card-fg": ["#2d241b", "#edeffc"],
      "--et-card-border": ["#382e24", "#636889"],
      "--et-bar": ["#2d241b", "#edeffc"],
      "--et-now": ["#fffbef", "#363439"],
      "--et-now-accent": ["#584400", "#f3d172"],
      "--et-now-fg": ["#584400", "#f3d172"],
      "--et-focus": ["#2d241b", "#edeffc"],
    },
    sizes: {
      "--et-card-radius": { css: "0px", px: 0 },
      "--et-line-height": { css: "32px", px: 32 },
    },
  },
};

export interface Edits {
  readonly light: Partial<Record<ColorName, string>>;
  readonly dark: Partial<Record<ColorName, string>>;
  /** Pixel values; sizes are the same in both schemes. */
  readonly sizes: Partial<Record<SizeName, number>>;
  /** Millisecond values; also the same in both schemes. */
  readonly motion: Partial<Record<MotionName, number>>;
}

export const NO_EDITS: Edits = { light: {}, dark: {}, sizes: {}, motion: {} };

function channels(hex: string): number[] {
  const h = hex.slice(1);
  const full = h.length < 6 ? [...h].map((c) => c + c).join("") : h;
  return [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16) || 0);
}

/** `<input type="color">` takes #rrggbb only: alpha is dropped, other CSS color syntax shows as black. */
export function swatchValue(value: string): string {
  if (!/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) return "#000000";
  return `#${channels(value)
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("")}`;
}

/** The value a color has on screen, including the ones the stylesheet derives from other tokens. */
export function colorValue(name: ColorName, preset: PresetId, edits: Edits, scheme: Scheme): string {
  const own = edits[scheme][name] ?? PRESETS[preset].colors[name]?.[scheme === "light" ? 0 : 1];
  if (own !== undefined) return own;
  if (name === "--et-header-fg") return colorValue("--et-fg", preset, edits, scheme);
  const focus = channels(swatchValue(colorValue("--et-focus", preset, edits, scheme)));
  const card = channels(swatchValue(colorValue("--et-card-bg", preset, edits, scheme)));
  const mixed = focus.map((n, i) => Math.round(n * 0.18 + (card[i] ?? 0) * 0.82));
  return `#${mixed.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

const DERIVED: Partial<Record<ColorName, string>> = {
  "--et-header-fg": "var(--et-fg)",
  "--et-selected-bg": "color-mix(in srgb, var(--et-focus) 18%, var(--et-card-bg))",
};

export function sizePx(name: SizeName, preset: PresetId, edits: Edits): number {
  return edits.sizes[name] ?? PRESETS[preset].sizes[name]?.px ?? DEFAULT_SIZES[name].px;
}

export function isEdited(name: TokenName, edits: Edits): boolean {
  return name in edits.light || name in edits.dark || name in edits.sizes || name in edits.motion;
}

function colorDeclaration(name: ColorName, preset: PresetId, edits: Edits): string {
  const derived = DERIVED[name];
  if (derived && !isEdited(name, edits) && !PRESETS[preset].colors[name]) return derived;
  const light = colorValue(name, preset, edits, "light");
  const dark = colorValue(name, preset, edits, "dark");
  return light === dark ? light : `light-dark(${light}, ${dark})`;
}

/** Inline style for the preview: edited tokens only, the preset class supplies the rest. */
export function editedStyle(preset: PresetId, edits: Edits): Record<string, string> {
  const style: Record<string, string> = {};
  for (const { name } of COLOR_TOKENS) {
    if (isEdited(name, edits)) style[name] = colorDeclaration(name, preset, edits);
  }
  for (const { name } of SIZE_TOKENS) {
    const px = edits.sizes[name];
    if (px !== undefined) style[name] = `${px}px`;
  }
  for (const { name } of MOTION_TOKENS) {
    const ms = edits.motion[name];
    if (ms !== undefined) style[name] = `${ms}ms`;
  }
  return style;
}

export function buildCss(preset: PresetId, edits: Edits, all: boolean, emptyNote: string): string {
  const { className, file, sizes } = PRESETS[preset];
  const lines: string[] = [];
  if (all) {
    for (const { name } of COLOR_TOKENS) lines.push(`${name}: ${colorDeclaration(name, preset, edits)};`);
    for (const { name } of SIZE_TOKENS) {
      const px = edits.sizes[name];
      lines.push(`${name}: ${px === undefined ? (sizes[name] ?? DEFAULT_SIZES[name]).css : `${px}px`};`);
    }
    for (const { name, ms } of MOTION_TOKENS) lines.push(`${name}: ${edits.motion[name] ?? ms}ms;`);
  } else {
    for (const [name, value] of Object.entries(editedStyle(preset, edits))) lines.push(`${name}: ${value};`);
  }
  const header = className ? `/* themes/${file} + class="my-timetable ${className}" */\n` : "";
  const body = lines.length ? lines.map((l) => `  ${l}`).join("\n") : `  /* ${emptyNote} */`;
  return `${header}.my-timetable {\n${body}\n}`;
}

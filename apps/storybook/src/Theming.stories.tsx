import { ElasticTimetable } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { CSSProperties } from "react";
import { studioBookings, studioColumns } from "./samples";

/** The public custom properties the default stylesheet reads (packages/react/src/styles.css, docs/theming.md). */
const SIZES = {
  "--et-line-height": ["1.75rem", "Height of one line (one stacked card)."],
  "--et-line-gap": ["2px", "Space between stacked cards."],
  "--et-cell-padding": ["2px", "Padding inside a body cell."],
  "--et-column-min-width": ["9rem", "Minimum width of a leaf column."],
  "--et-time-width": ["4.5rem", "Width of the time column."],
  "--et-font-size": ["0.8125rem", "Font size inside the table."],
  "--et-bar-width": ["4px", "Width of a duration bar."],
  "--et-bar-gap": ["3px", "Space between duration bars."],
  "--et-card-radius": ["4px", "Corner radius of a card."],
  "--et-header-font-weight": ["600", "Font weight of column headers."],
  "--et-header-align": ["center", "text-align of column headers."],
  "--et-card-font-weight": ["inherit", "Font weight of card text."],
  "--et-card-shadow": ["none", "box-shadow of a card: elevation or an inset accent stripe (takes no space)."],
} as const;

/** Defaults as [light, dark]. */
const COLORS = {
  "--et-bg": ["#ffffff", "#0d1117", "Table background."],
  "--et-fg": ["#1f2328", "#e6edf3", "Text."],
  "--et-muted": ["#6a737d", "#8b949e", "Time labels."],
  "--et-border": ["#e1e4e8", "#30363d", "Grid lines."],
  "--et-header-bg": ["#f6f8fa", "#161b22", "Header and time column background."],
  "--et-card-bg": ["#e8f0fe", "#1c2d4a", "Card background."],
  "--et-card-fg": ["#1a3a6b", "#cfe0ff", "Card text."],
  "--et-card-border": ["#b6cdf7", "#2f4f86", "Card border."],
  "--et-bar": ["#4f86ec", "#6ea2ff", "Duration bar."],
  "--et-now": ["#fff4e5", "#2b2111", "Background of the row containing `now`."],
  "--et-now-accent": ["#cf7300", "#f08c00", "Accent line of the `now` row."],
  "--et-now-fg": ["#a35200", "#f08c00", "Text of the current time label."],
  "--et-focus": ["#0969da", "#4493f8", "Focus outline."],
} as const;

type Var = keyof typeof SIZES | keyof typeof COLORS;
type Args = { readonly [K in Var]?: string } & { readonly colorScheme: "inherit" | "light" | "dark" };

const sizeArgTypes = Object.fromEntries(
  Object.entries(SIZES).map(([name, [value, description]]) => [
    name,
    { control: "text", description, table: { category: "Sizes", defaultValue: { summary: value } } },
  ]),
);
const colorArgTypes = Object.fromEntries(
  Object.entries(COLORS).map(([name, [light, dark, description]]) => [
    name,
    {
      control: "color",
      description: `${description} Applies to both schemes; write \`light-dark(a, b)\` in CSS for one value per scheme.`,
      table: {
        category: "Colors",
        defaultValue: { summary: (light as string) === dark ? light : `${light} / ${dark}` },
      },
    },
  ]),
);

const meta: Meta<Args> = {
  title: "Theming/Variable controls",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: [
          "The default stylesheet (`@blueheart0/elastic-timetable-react/styles.css`) is plain CSS driven by public `--et-*` custom properties. Set them on `.et`, on any parent (`:root`, your app's theme wrapper) or in `style`; the nearest value wins.",
          "Dark mode: by default the table follows the OS (`--et-color-scheme: light dark`). Set `--et-color-scheme: light` or `dark` on a parent, or add the class `et--light` / `et--dark`. The toolbar's **Color scheme** button does this on the page root, like an app would.",
          "Sizes stay CSS: rows are `--et-line-height` × lines, so changing a size never needs JavaScript. Placement variables (`--et-lines`, `--et-bar-lane`, `--et-bar-lanes`) belong to the renderer and are not part of the theme. See docs/theming.md.",
        ].join("\n\n"),
      },
    },
  },
  args: { colorScheme: "inherit" },
  argTypes: {
    colorScheme: {
      control: "inline-radio",
      options: ["inherit", "light", "dark"],
      description:
        "`--et-color-scheme` on this table. `inherit`: not set here, so the toolbar's choice (or the OS) applies.",
      table: { category: "Color scheme", defaultValue: { summary: "light dark (OS)" } },
    },
    ...sizeArgTypes,
    ...colorArgTypes,
  },
  render: ({ colorScheme, ...vars }) => {
    const style = Object.fromEntries(Object.entries(vars).filter(([, value]) => value)) as Record<string, string>;
    if (colorScheme !== "inherit") style["--et-color-scheme"] = colorScheme;
    return (
      <ElasticTimetable
        items={studioBookings}
        columns={studioColumns}
        start="09:00"
        end="10:30"
        step={10}
        now="09:23"
        style={style as CSSProperties}
      />
    );
  },
};
export default meta;

export const CustomProperties: StoryObj<Args> = { name: "Custom properties" };

export const Light: StoryObj<Args> = { args: { colorScheme: "light" } };

export const Dark: StoryObj<Args> = { args: { colorScheme: "dark" } };

/** Light and dark side by side: the same table, one with `et--light`, one with `et--dark`. */
export const SideBySide: StoryObj<Args> = {
  name: "Side by side",
  render: () => (
    <div
      style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 34rem), 1fr))" }}
    >
      {(["et--light", "et--dark"] as const).map((className) => (
        <ElasticTimetable
          key={className}
          className={className}
          aria-label={className === "et--light" ? "Light" : "Dark"}
          items={studioBookings}
          columns={studioColumns}
          start="09:00"
          end="10:00"
          step={10}
          now="09:23"
        />
      ))}
    </div>
  ),
};

export const Compact: StoryObj<Args> = {
  args: {
    "--et-line-height": "1.25rem",
    "--et-line-gap": "1px",
    "--et-column-min-width": "7rem",
    "--et-time-width": "3.5rem",
    "--et-font-size": "0.75rem",
    "--et-card-radius": "2px",
  },
};

/** A custom palette for both schemes in one rule, with `light-dark()` (set on a parent, as an app would). */
export const WarmLightDark: StoryObj<Args> = {
  name: "Warm (light-dark)",
  render: ({ colorScheme }) => (
    <div
      style={
        {
          "--et-card-bg": "light-dark(#fff3bf, #3d2e00)",
          "--et-card-fg": "light-dark(#5c3c00, #ffe8a3)",
          "--et-card-border": "light-dark(#ffd43b, #8a6d00)",
          "--et-bar": "light-dark(#f59f00, #fcc419)",
          "--et-now": "light-dark(#e6fcf5, #0b2e25)",
          "--et-now-accent": "#0ca678",
          "--et-now-fg": "light-dark(#087f5b, #38d9a9)",
          ...(colorScheme !== "inherit" ? { "--et-color-scheme": colorScheme } : {}),
        } as CSSProperties
      }
    >
      <ElasticTimetable
        items={studioBookings}
        columns={studioColumns}
        start="09:00"
        end="10:30"
        step={10}
        now="09:23"
      />
    </div>
  ),
};

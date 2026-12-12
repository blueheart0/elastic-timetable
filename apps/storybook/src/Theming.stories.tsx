import { ElasticTimetable } from "@elastic-timetable/react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { CSSProperties } from "react";
import { studioBookings, studioColumns } from "./samples";

/** The custom properties the default stylesheet reads, with their defaults (packages/react/src/styles.css). */
interface Args {
  readonly "--et-line-height": string;
  readonly "--et-line-gap": string;
  readonly "--et-column-min-width": string;
  readonly "--et-time-width": string;
  readonly "--et-font-size": string;
  readonly "--et-bar-width": string;
  readonly "--et-card-bg": string;
  readonly "--et-card-fg": string;
  readonly "--et-card-border": string;
  readonly "--et-bar": string;
  readonly "--et-now": string;
  readonly "--et-now-accent": string;
  readonly "--et-header-bg": string;
  readonly "--et-border": string;
  readonly light: boolean;
}

const SIZE_KEYS = [
  "--et-line-height",
  "--et-line-gap",
  "--et-column-min-width",
  "--et-time-width",
  "--et-font-size",
  "--et-bar-width",
] as const;
const pickSizes = (vars: Omit<Args, "light">) => Object.fromEntries(SIZE_KEYS.map((key) => [key, vars[key]]));

const size = (description: string) => ({ control: "text", description, table: { category: "Sizes" } }) as const;
const color = (description: string) => ({ control: "color", description, table: { category: "Colors" } }) as const;

const meta: Meta<Args> = {
  title: "Theming",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The default stylesheet (`@elastic-timetable/react/styles.css`) is plain CSS driven by `--et-*` custom properties. Set them on `.et` or any parent, or pass them in `style`. Sizes stay CSS: rows are `--et-line-height` × lines, so changing a size never needs JavaScript. Dark colors follow `prefers-color-scheme`; add the class `et--light` to keep the light colors.",
      },
    },
  },
  args: {
    "--et-line-height": "1.75rem",
    "--et-line-gap": "2px",
    "--et-column-min-width": "9rem",
    "--et-time-width": "4.5rem",
    "--et-font-size": "0.8125rem",
    "--et-bar-width": "4px",
    "--et-card-bg": "#e8f0fe",
    "--et-card-fg": "#1a3a6b",
    "--et-card-border": "#b6cdf7",
    "--et-bar": "#5b8def",
    "--et-now": "#fff4e5",
    "--et-now-accent": "#f08c00",
    "--et-header-bg": "#f6f8fa",
    "--et-border": "#e1e4e8",
    light: true,
  },
  argTypes: {
    "--et-line-height": size("Height of one line (one stacked card)."),
    "--et-line-gap": size("Space between stacked cards."),
    "--et-column-min-width": size("Minimum width of a leaf column."),
    "--et-time-width": size("Width of the time column."),
    "--et-font-size": size("Font size inside the table."),
    "--et-bar-width": size("Width of a duration bar."),
    "--et-card-bg": color("Card background."),
    "--et-card-fg": color("Card text."),
    "--et-card-border": color("Card border."),
    "--et-bar": color("Duration bar."),
    "--et-now": color("Background of the row containing `now`."),
    "--et-now-accent": color("Accent line of the `now` row."),
    "--et-header-bg": color("Header and time column background."),
    "--et-border": color("Grid lines."),
    light: {
      control: "boolean",
      description:
        "Add `et--light` and apply the colors above. Turn off to follow the OS theme (dark colors in a dark OS theme); the color controls are then not applied.",
      table: { category: "Color scheme" },
    },
  },
  // Inline colors would override the dark colors, so only the sizes are passed when following the OS theme.
  render: ({ light, ...vars }) => (
    <ElasticTimetable
      items={studioBookings}
      columns={studioColumns}
      start="09:00"
      end="10:30"
      step={10}
      now="09:23"
      {...(light ? { className: "et--light" } : {})}
      style={(light ? vars : pickSizes(vars)) as CSSProperties}
    />
  ),
};
export default meta;

export const CustomProperties: StoryObj<Args> = { name: "Custom properties" };

export const Compact: StoryObj<Args> = {
  args: {
    "--et-line-height": "1.25rem",
    "--et-line-gap": "1px",
    "--et-column-min-width": "7rem",
    "--et-time-width": "3.5rem",
    "--et-font-size": "0.75rem",
  },
};

export const Warm: StoryObj<Args> = {
  args: {
    "--et-card-bg": "#fff3bf",
    "--et-card-fg": "#5c3c00",
    "--et-card-border": "#ffd43b",
    "--et-bar": "#f59f00",
    "--et-now": "#e6fcf5",
    "--et-now-accent": "#0ca678",
  },
};

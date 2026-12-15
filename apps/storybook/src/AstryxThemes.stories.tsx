import { ElasticTimetable } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { studioBookings, studioColumns } from "./samples";

type Name = "neutral" | "matcha" | "y2k";

interface Props {
  /** The Astryx theme. */
  readonly name: Name;
  /** "bridge": inside a real Astryx theme with `et-theme-astryx`. "preset": `et-theme-astryx-<name>` alone. */
  readonly mode: "bridge" | "preset";
}

/** One theme in light and dark, side by side. */
function Pair({ name, mode }: Props) {
  return (
    <div
      style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 34rem), 1fr))" }}
    >
      {(["light", "dark"] as const).map((scheme) => {
        const table = (
          <ElasticTimetable
            className={mode === "bridge" ? "et-theme-astryx" : `et-theme-astryx-${name} et--${scheme}`}
            aria-label={scheme === "light" ? "Light" : "Dark"}
            items={studioBookings}
            columns={studioColumns}
            start="09:00"
            end="10:30"
            step={10}
            now="09:23"
          />
        );
        if (mode === "preset") return <div key={scheme}>{table}</div>;
        // An Astryx app's page: the theme and color scheme come from the app, the table follows them.
        return (
          <div
            key={scheme}
            data-astryx-theme={name}
            data-theme={scheme}
            style={{
              background: "var(--color-background-body)",
              padding: "1rem",
              borderRadius: "var(--radius-container, 0.75rem)",
            }}
          >
            {table}
          </div>
        );
      })}
    </div>
  );
}

const meta: Meta<typeof Pair> = {
  title: "Theming/Astryx themes",
  component: Pair,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: [
          "Themes taken from [Astryx](https://github.com/facebook/astryx), Meta's open-source design system. Each preset also takes its Astryx theme's own card and header treatment, so they differ in shape and type, not only color.",
          "**In an Astryx app**, use the bridge. It reads the app's live Astryx tokens, so the table follows the app's theme and its light/dark switch:",
          '```css\n@import "@blueheart0/elastic-timetable-react/styles.css";\n@import "@blueheart0/elastic-timetable-react/themes/astryx.css";\n```',
          "Then add the class `et-theme-astryx` to the table (`className`) or any parent inside `data-astryx-theme`.",
          "**Without Astryx**, use a preset. Each one is what the bridge computes inside that Astryx theme, generated from the theme package by `scripts/build-astryx-themes.mjs`:",
          '```css\n@import "@blueheart0/elastic-timetable-react/themes/astryx-neutral.css"; /* or astryx-matcha.css, astryx-y2k.css */\n```',
          "Then add `et-theme-astryx-neutral` (or `-matcha`, `-y2k`). The toolbar's **Theme** button puts a preset on the page root, so every story can be seen with it.",
        ].join("\n\n"),
      },
    },
  },
  argTypes: {
    name: { control: "inline-radio", options: ["neutral", "matcha", "y2k"] },
    mode: { control: "inline-radio", options: ["bridge", "preset"] },
  },
};
export default meta;

type Story = StoryObj<typeof Pair>;

/** Inside an Astryx app using the Neutral theme: the bridge reads the app's tokens. */
export const BridgeNeutral: Story = { name: "Bridge: Neutral", args: { name: "neutral", mode: "bridge" } };

/** Inside an Astryx app using the Matcha theme. */
export const BridgeMatcha: Story = { name: "Bridge: Matcha", args: { name: "matcha", mode: "bridge" } };

/** Inside an Astryx app using the Y2K theme. */
export const BridgeY2k: Story = { name: "Bridge: Y2K", args: { name: "y2k", mode: "bridge" } };

/** The Neutral preset, for apps without Astryx: filled cards without an outline. */
export const PresetNeutral: Story = { name: "Preset: Neutral", args: { name: "neutral", mode: "preset" } };

/** The Matcha preset: raised rounded cards, a roomier line. */
export const PresetMatcha: Story = { name: "Preset: Matcha", args: { name: "matcha", mode: "preset" } };

/** The Y2K preset: square outlined cards with an accent stripe, a filled header band. */
export const PresetY2k: Story = { name: "Preset: Y2K", args: { name: "y2k", mode: "preset" } };

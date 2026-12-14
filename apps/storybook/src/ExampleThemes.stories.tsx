import { ElasticTimetable } from "@elastic-timetable/react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { studioBookings, studioColumns } from "./samples";

type Theme = "et-theme-ledger" | "et-theme-riso" | "et-theme-cyanotype";

/** One theme in light and dark, side by side: et--light / et--dark next to the theme class. */
function Pair({ theme }: { readonly theme: Theme }) {
  return (
    <div
      style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 34rem), 1fr))" }}
    >
      {(["et--light", "et--dark"] as const).map((scheme) => (
        <ElasticTimetable
          key={scheme}
          className={`${theme} ${scheme}`}
          aria-label={scheme === "et--light" ? "Light" : "Dark"}
          items={studioBookings}
          columns={studioColumns}
          start="09:00"
          end="10:30"
          step={10}
          now="09:23"
        />
      ))}
    </div>
  );
}

const meta: Meta<typeof Pair> = {
  title: "Theming/Example themes",
  component: Pair,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: [
          "Two opt-in themes built only on the public CSS interface (`--et-*` variables plus a little decoration that never changes sizes). Each works in light and dark.",
          '```css\n@import "@elastic-timetable/react/styles.css";\n@import "@elastic-timetable/react/themes/ledger.css"; /* or riso.css, cyanotype.css */\n```',
          "Then add the class `et-theme-ledger`, `et-theme-riso` or `et-theme-cyanotype` to the table (`className`) or to any parent. The toolbar's **Theme** button puts it on the page root, so every story can be seen in either theme.",
        ].join("\n\n"),
      },
    },
  },
  argTypes: { theme: { table: { disable: true } } },
};
export default meta;

/** A paper appointment book: ledger-green rules, bottle-green ink, a highlighter stroke across the current time. */
export const Ledger: StoryObj<typeof Pair> = { args: { theme: "et-theme-ledger" } };

/** A risograph-printed studio schedule: fluorescent pink cards overprinted in blue, a hair off-register. */
export const Riso: StoryObj<typeof Pair> = { args: { theme: "et-theme-riso" } };

/** A sun-printed blueprint: a Prussian-blue band for headers and hours, white cards, the current time in sunlight yellow. */
export const Cyanotype: StoryObj<typeof Pair> = { args: { theme: "et-theme-cyanotype" } };

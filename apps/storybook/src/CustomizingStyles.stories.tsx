import { ElasticTimetable } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import "./recipes.css";
import { bi } from "./i18n";
import { type Booking, studioBookings, studioColumns } from "./samples";

/** The kind of a booking, for the category-color recipe. */
const kindClass = (b: Booking) =>
  `kind-${b.service.includes("shoot") ? "shoot" : b.service === "Fitting" ? "fitting" : "desk"}`;

interface Props {
  /** The recipe's wrapper class (see recipes.css). */
  readonly recipe: "recipe-kinds" | "recipe-column" | "recipe-continued";
}

function Recipe({ recipe }: Props) {
  return (
    <div className={recipe}>
      <ElasticTimetable
        aria-label="Studio bookings"
        items={studioBookings}
        columns={studioColumns}
        start="09:00"
        end="10:30"
        step={10}
        now="09:23"
        mode={recipe === "recipe-continued" ? "repeat" : "start"}
        {...(recipe === "recipe-kinds" ? { itemClassName: kindClass } : {})}
      />
    </div>
  );
}

const meta: Meta<typeof Recipe> = {
  title: "Theming/Style recipes",
  component: Recipe,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          "Recipes that target the table's parts with plain CSS. The CSS for each one is in `apps/storybook/src/recipes.css`; the guide is the **Customizing styles** page.",
          "표의 각 부분을 일반 CSS로 꾸미는 예제입니다. 예제마다 CSS는 `apps/storybook/src/recipes.css`에 있고, 설명은 **Customizing styles** 페이지에 있습니다.",
        ),
      },
    },
  },
  argTypes: { recipe: { table: { disable: true } } },
};
export default meta;

type Story = StoryObj<typeof Recipe>;

/**
 * A color per kind of booking. `itemClassName` puts `kind-…` on the item's cards and duration bar; CSS sets their
 * `background`, `border-color` and `color`.
 */
export const CategoryColors: Story = { args: { recipe: "recipe-kinds" } };

/** One column set apart: the header and the body cells carry the same `data-column`. */
export const HighlightColumn: Story = { name: "Highlight a column", args: { recipe: "recipe-column" } };

/**
 * In `mode="repeat"` an item gets a card in every row it covers; open, dashed edges show where it continues
 * (`et-card--continues` / `et-card--continued`).
 */
export const ContinuedItems: Story = { name: "Continued items", args: { recipe: "recipe-continued" } };

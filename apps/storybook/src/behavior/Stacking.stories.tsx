import type { Meta, StoryObj } from "@storybook/react-vite";
import { Example, item, plainColumns } from "../helpers";

/** Stacking inside a cell — docs/behavior.md S1–S4. */
const meta: Meta = {
  title: "Behavior/S - Stacking inside a cell",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Cards in the same cell are stacked full width, one per line, ordered by `order` and then input order. They never sit side by side. Rules S1–S4 in [docs/behavior.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.md#stacking-inside-a-cell) (S3, line numbering without gaps, is covered by unit tests).",
      },
    },
  },
};
export default meta;
type Story = StoryObj;

export const S1FullWidth: Story = {
  name: "S1 · Full width, never side by side",
  render: () => (
    <Example
      note="Four overlapping bookings in one cell: each takes a full-width line. Nothing gets narrower."
      columns={plainColumns("A", "B")}
      items={["Kim", "Lee", "Park", "Choi"].map((n, i) => item(`s${i}`, "A", "09:00", "09:10", n))}
      start="09:00"
      end="09:30"
      step={10}
    />
  ),
};

export const S2Order: Story = {
  name: "S2 · Stacking order",
  render: () => (
    <Example
      note="Input order: no-order-1, order 5, order 1, no-order-2, order 1 (second). Shown: order 1, order 1 (second), order 5, no-order-1, no-order-2."
      columns={plainColumns("A")}
      items={[
        item("n1", "A", "09:00", "09:10", "no-order-1"),
        item("o5", "A", "09:00", "09:10", "order 5", 5),
        item("o1", "A", "09:00", "09:10", "order 1", 1),
        item("n2", "A", "09:00", "09:10", "no-order-2"),
        item("o1b", "A", "09:00", "09:10", "order 1 (second)", 1),
      ]}
      start="09:00"
      end="09:20"
      step={10}
    />
  ),
};

export const S4RepeatRepacks: Story = {
  name: "S4 · Repeat mode re-packs lines per row",
  render: () => (
    <Example
      note='mode "repeat": "Long" is on line 2 at 09:00 (after Short 1) but moves up to line 1 at 09:10 once Short 1 has ended. Rows stay compact.'
      columns={plainColumns("A")}
      items={[item("short", "A", "09:00", "09:10", "Short 1", 1), item("long", "A", "09:00", "09:30", "Long", 2)]}
      start="09:00"
      end="09:40"
      step={10}
      mode="repeat"
    />
  ),
};

import type { Meta, StoryObj } from "@storybook/react-vite";
import { Example, item, plainColumns } from "../helpers";

/** Items that cover several rows — docs/behavior.md M1–M3. */
const meta: Meta = {
  title: "Behavior/M - Items that cover several rows",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          '`mode="start"` shows one card and a duration bar; bars share lanes. `mode="repeat"` shows the card in every row. Rules M1–M3 in [docs/behavior.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.md#items-that-cover-several-rows).',
      },
    },
  },
};
export default meta;
type Story = StoryObj;

const items = [
  item("long", "A", "09:00", "09:50", "Long session"),
  item("mid", "A", "09:10", "09:30", "Overlaps"),
  item("third", "A", "09:20", "10:00", "Third"),
  item("b", "B", "09:10", "09:20", "One row"),
];

export const M1StartMode: Story = {
  name: "M1 · Start mode: one card and a bar",
  render: () => (
    <Example
      note='mode "start" (default): each long item has one card in its start row and a bar alongside the rows it covers. Only the start row grows.'
      columns={plainColumns("A", "B")}
      items={items}
      start="09:00"
      end="10:00"
      step={10}
    />
  ),
};

export const M2BarLanes: Story = {
  name: "M2 · Bar lanes",
  render: () => (
    <Example
      note='"Long session", "Overlaps" and "Third" overlap, so column A needs three bar lanes. "Next" starts at 09:50 when "Long session" has ended and takes the first lane again.'
      columns={plainColumns("A", "B")}
      items={[...items, item("next", "A", "09:50", "10:10", "Next")]}
      start="09:00"
      end="10:20"
      step={10}
    />
  ),
};

export const M3RepeatMode: Story = {
  name: "M3 · Repeat mode: a card in every row",
  render: () => (
    <Example
      note='mode "repeat": a card in every row the item covers, and each of those rows grows. No bars.'
      columns={plainColumns("A", "B")}
      items={items}
      start="09:00"
      end="10:00"
      step={10}
      mode="repeat"
    />
  ),
};

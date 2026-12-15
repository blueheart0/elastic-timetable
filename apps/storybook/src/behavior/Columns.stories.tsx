import { computeLayout } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Example, item, Throws } from "../helpers";

/** Columns — docs/behavior.md C1–C4. */
const meta: Meta = {
  title: "Behavior/C - Columns",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Columns can be nested (e.g. dates × rooms); the header gets one row per level. Ids must be unique. Rules C1–C4 in [docs/behavior.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.md#columns).",
      },
    },
  },
};
export default meta;
type Story = StoryObj;

export const C1Nested: Story = {
  name: "C1 · Nested columns (dates × rooms)",
  render: () => (
    <Example
      note="Dates are groups, rooms are the leaves that hold items."
      columns={["12/1", "12/2"].map((d) => ({
        id: d,
        label: d,
        children: ["Studio A", "Studio B", "Booth"].map((r) => ({ id: `${d}/${r}`, label: r })),
      }))}
      items={[item("x", "12/1/Studio B", "09:00", "09:20", "Kim"), item("y", "12/2/Booth", "09:10", "09:20", "Lee")]}
      start="09:00"
      end="09:30"
      step={10}
    />
  ),
};

export const C2UnevenHeader: Story = {
  name: "C2 · Header with uneven depth",
  render: () => (
    <Example
      note='"Lobby" is a leaf at the top level next to the "Building" → "Floor" → room groups, so it spans all three header rows.'
      columns={[
        { id: "lobby", label: "Lobby" },
        {
          id: "bldg",
          label: "Building",
          children: [
            {
              id: "f1",
              label: "Floor 1",
              children: [
                { id: "101", label: "101" },
                { id: "102", label: "102" },
              ],
            },
            { id: "roof", label: "Roof" },
          ],
        },
      ]}
      items={[item("l", "lobby", "09:00", "09:10", "Guest"), item("r", "102", "09:00", "09:10", "Class")]}
      start="09:00"
      end="09:30"
      step={10}
    />
  ),
};

export const C3DuplicateIds: Story = {
  name: "C3 · Duplicate column ids throw",
  render: () => (
    <Throws
      note='A group "A" and a leaf "A" share an id.'
      fn={() => computeLayout([], [{ id: "A", children: [{ id: "A" }] }], { start: "09:00", end: "10:00", step: 10 })}
    />
  ),
};

export const C4EmptyGroup: Story = {
  name: "C4 · Empty children is a leaf",
  render: () => (
    <Example
      note='"Spare" has children: [], so it is a leaf and can hold items.'
      columns={[
        { id: "main", label: "Main" },
        { id: "spare", label: "Spare", children: [] },
      ]}
      items={[item("s", "spare", "09:00", "09:10", "In spare")]}
      start="09:00"
      end="09:30"
      step={10}
    />
  ),
};

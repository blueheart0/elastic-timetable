import { computeLayout } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Example, item, plainColumns, Throws } from "../helpers";

/** Rows and the time axis — docs/behavior.md R1–R4. */
const meta: Meta = {
  title: "Behavior/R - Rows and the time axis",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Rows have a fixed step and grow to fit their busiest cell. The row height is shared by every column, and the axis can run past midnight. Rules R1–R4 in [docs/behavior.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.md#rows-and-the-time-axis).",
      },
    },
  },
};
export default meta;
type Story = StoryObj;

export const R1FixedStep: Story = {
  name: "R1 · Fixed step (short last row)",
  render: () => (
    <Example
      note="09:00–10:25 in 30-minute rows: the last row (10:00) only covers 25 minutes."
      columns={plainColumns("A")}
      items={[item("a", "A", "10:00", "10:25", "10:00–10:25")]}
      start="09:00"
      end="10:25"
      step={30}
    />
  ),
};

export const R2ElasticHeight: Story = {
  name: "R2 · Elastic height shared by the row",
  render: () => (
    <Example
      note="Three bookings at 09:00 in column A make the 09:00 row three lines tall in every column, so B and C stay aligned."
      columns={plainColumns("A", "B", "C")}
      items={[
        item("a1", "A", "09:00", "09:10", "Kim"),
        item("a2", "A", "09:00", "09:10", "Lee"),
        item("a3", "A", "09:05", "09:10", "Park"),
        item("b1", "B", "09:00", "09:10", "Choi"),
        item("c1", "C", "09:10", "09:20", "Jung"),
      ]}
      start="09:00"
      end="09:40"
      step={10}
    />
  ),
};

export const R3MinLinesZero: Story = {
  name: "R3 · minLines: 0 collapses empty rows",
  render: () => (
    <div style={{ display: "grid", gap: "1.5rem" }}>
      <Example
        note="minLines 1 (default): empty rows keep one line."
        columns={plainColumns("A", "B")}
        items={[item("a", "A", "09:00", "09:10"), item("b", "B", "09:40", "09:50")]}
        start="09:00"
        end="10:00"
        step={10}
      />
      <Example
        note="minLines 0: rows without cards collapse."
        columns={plainColumns("A", "B")}
        items={[item("a", "A", "09:00", "09:10"), item("b", "B", "09:40", "09:50")]}
        start="09:00"
        end="10:00"
        step={10}
        minLines={0}
      />
    </div>
  ),
};

export const R4PastMidnightString: Story = {
  name: "R4 · Axis past midnight (string)",
  render: () => (
    <Example
      note='start "22:00", end "02:00": the axis runs into the next day, and "00:30" is placed after midnight.'
      columns={plainColumns("Bar", "Kitchen")}
      items={[
        item("late", "Bar", "23:00", "23:30", "Last order"),
        item("after", "Kitchen", "00:30", "01:00", "Clean-up"),
      ]}
      start="22:00"
      end="02:00"
      step={30}
    />
  ),
};

export const R4PastMidnightNumeric: Story = {
  name: "R4 · Axis past midnight (numeric minutes)",
  render: () => (
    <Example
      note="start 1320 (22:00), end 1560 (02:00 next day). Labels wrap to 00:00, 01:00."
      columns={plainColumns("A")}
      items={[item("n", "A", 1410, 1470, "23:30–00:30")]}
      start={1320}
      end={1560}
      step={30}
    />
  ),
};

export const R4EqualEndRejected: Story = {
  name: "R4 · end equal to start is rejected",
  render: () => (
    <Throws
      note='start "09:00", end "09:00" throws.'
      fn={() => computeLayout([], plainColumns("A"), { start: "09:00", end: "09:00", step: 10 })}
    />
  ),
};

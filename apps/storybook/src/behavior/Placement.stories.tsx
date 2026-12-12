import type { Meta, StoryObj } from "@storybook/react-vite";
import { Example, item, plainColumns } from "../helpers";

/** Which rows an item occupies — docs/behavior.md P1–P7. */
const meta: Meta = {
  title: "Behavior/P - Which rows an item occupies",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "An item belongs to the row containing its start, its end is exclusive, and parts outside the axis are clipped. Items that cannot be placed are listed under the table (`skipped`). Overnight items continue past midnight, also into the next day's column. Rules P1–P7 in [docs/behavior.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.md#which-rows-an-item-occupies).",
      },
    },
  },
};
export default meta;
type Story = StoryObj;

const AB = plainColumns("A", "B");

export const P1StartRow: Story = {
  name: "P1 · Snaps into its start row",
  render: () => (
    <Example
      note="09:07 starts inside the 09:00 row, so the card sits in that row."
      columns={AB}
      items={[item("mid", "A", "09:07", "09:09", "09:07–09:09")]}
      start="09:00"
      end="09:30"
      step={10}
    />
  ),
};

export const P2EndExclusive: Story = {
  name: "P2 · End is exclusive",
  render: () => (
    <Example
      note="09:00–09:10 ends on the boundary and does not touch the 09:10 row (no bar there)."
      columns={AB}
      items={[item("x", "A", "09:00", "09:10", "09:00–09:10"), item("y", "B", "09:00", "09:11", "09:00–09:11")]}
      start="09:00"
      end="09:30"
      step={10}
    />
  ),
};

export const P3ZeroLength: Story = {
  name: "P3 · Zero length takes one row",
  render: () => (
    <Example
      note="09:10–09:10 still gets a card in the 09:10 row."
      columns={AB}
      items={[item("z", "A", "09:10", "09:10", "Reminder")]}
      start="09:00"
      end="09:30"
      step={10}
    />
  ),
};

export const P4Clipping: Story = {
  name: "P4 · Clipping and out-of-range",
  render: () => (
    <Example
      note="Axis 09:00–10:00. The first item starts at 08:30 (clippedStart), the second ends at 10:30 (clippedEnd), the third is entirely outside and listed in skipped."
      columns={AB}
      items={[
        item("early", "A", "08:30", "09:20", "From 08:30"),
        item("late", "B", "09:40", "10:30", "Until 10:30"),
        item("outside", "A", "11:00", "11:30", "Outside"),
      ]}
      start="09:00"
      end="10:00"
      step={10}
      showSkipped
    />
  ),
};

export const P5UnknownColumn: Story = {
  name: "P5 · Unknown column (including a group id)",
  render: () => (
    <Example
      note='An item in "Z" (no such column) and one in "Day 1" (a group, not a leaf) are skipped.'
      columns={[{ id: "Day 1", label: "Day 1", children: plainColumns("Room 1", "Room 2") }]}
      items={[
        item("ok", "Room 1", "09:00", "09:10", "Placed"),
        item("nowhere", "Z", "09:00", "09:10"),
        item("group", "Day 1", "09:00", "09:10"),
      ]}
      start="09:00"
      end="09:30"
      step={10}
      showSkipped
    />
  ),
};

export const P6PastMidnightClipped: Story = {
  name: "P6 · Overnight item on an axis ending at midnight",
  render: () => (
    <Example
      note='"23:30"–"00:30" runs into the next day; this axis ends at 24:00, so it is clipped (clippedEnd).'
      columns={plainColumns("A")}
      items={[item("night", "A", "23:30", "00:30", "Night shift")]}
      start="22:00"
      end="24:00"
      step={30}
    />
  ),
};

export const P6PastMidnightContinues: Story = {
  name: "P6 · Overnight item on an axis past midnight",
  render: () => (
    <Example
      note="Same item, axis 22:00–02:00: it continues into the rows after 24:00."
      columns={plainColumns("A")}
      items={[item("night", "A", "23:30", "00:30", "Night shift")]}
      start="22:00"
      end="02:00"
      step={30}
    />
  ),
};

const days = ["Mon", "Tue", "Wed"].map((d) => ({
  id: d,
  label: d,
  children: [
    { id: `${d}/R1`, label: "Room 1" },
    { id: `${d}/R2`, label: "Room 2" },
  ],
}));

export const P7NextDayColumn: Story = {
  name: "P7 · Carried into the next day's column",
  render: () => (
    <Example
      note="Mon Room 2, 22:00–02:00: the part after midnight is also drawn in Tue Room 2 (carriedOver), from Tue's axis start (00:00)."
      columns={days}
      items={[
        item("overnight", "Mon/R2", "22:00", "02:00", "Overnight"),
        item("tue", "Tue/R1", "01:00", "01:30", "Tue"),
      ]}
      start="00:00"
      end="24:00"
      step={60}
    />
  ),
};

export const P7NextDayColumnOff: Story = {
  name: "P7 · nextDayColumn: false",
  render: () => (
    <Example
      note="Same data with nextDayColumn={false}: nothing is carried over to Tue."
      columns={days}
      items={[item("overnight", "Mon/R2", "22:00", "02:00", "Overnight")]}
      start="00:00"
      end="24:00"
      step={60}
      nextDayColumn={false}
    />
  ),
};

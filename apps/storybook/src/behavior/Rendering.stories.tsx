import { formatMinutes } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Example, item, plainColumns, type TitledItem } from "../helpers";

/** React rendering — docs/behavior.md V1–V3. */
const meta: Meta = {
  title: "Behavior/V - React rendering",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Every column in a row gets the row's line count, so times stay aligned. Table roles are always used; buttons only appear with click handlers, and then the arrow keys move between them. Rules V1–V3 in [docs/behavior.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.md#react-rendering).",
      },
    },
  },
};
export default meta;
type Story = StoryObj;

const items = [
  item("a1", "A", "09:00", "09:10", "Kim"),
  item("a2", "A", "09:00", "09:10", "Lee"),
  item("a3", "A", "09:00", "09:20", "Park"),
  item("b1", "B", "09:10", "09:40", "Choi"),
];

export const V1AlignedRows: Story = {
  name: "V1 · Aligned rows",
  render: () => (
    <Example
      note="The busy 09:00 cell in A makes the whole row three lines tall; the 09:10 line is at the same height in A and B."
      columns={plainColumns("A", "B", "C")}
      items={items}
      start="09:00"
      end="09:50"
      step={10}
    />
  ),
};

function Clickable() {
  const [log, setLog] = useState("Click a card or an empty cell, or Tab in and use the arrow keys.");
  return (
    <Example<TitledItem>
      note="With onItemClick / onCellClick, cards and cells become real buttons. Cards carry their time range for screen readers; cell buttons are named after the column and time; bars are aria-hidden."
      columns={plainColumns("A", "B")}
      items={items}
      start="09:00"
      end="09:50"
      step={10}
      aria-label="Clickable timetable"
      onItemClick={(it) => setLog(`item: ${it.title}`)}
      onCellClick={(cell) => setLog(`cell: ${cell.column} ${formatMinutes(cell.start)}–${formatMinutes(cell.end)}`)}
      footer={log}
    />
  );
}

export const V2Accessibility: Story = {
  name: "V2 · Buttons only with click handlers",
  render: () => <Clickable />,
};

export const V2NoHandlers: Story = {
  name: "V2 · No handlers: plain cells",
  render: () => (
    <Example
      note="Without click handlers there are no buttons; the table still uses table roles."
      columns={plainColumns("A", "B")}
      items={items}
      start="09:00"
      end="09:50"
      step={10}
    />
  ),
};

function KeyboardGrid() {
  const [log, setLog] = useState("Tab into the table, then use the arrow keys, Home / End and Page Up / Down.");
  return (
    <Example<TitledItem>
      note="One Tab stop for the whole table. Down walks through a cell's own button and then its cards, and on into the next row; Left / Right go to the neighbouring column. Ctrl+Home / Ctrl+End jump to the corners. Enter or Space activates."
      columns={[
        {
          id: "mon",
          label: "Mon",
          children: [
            { id: "A", label: "Room A" },
            { id: "B", label: "Room B" },
          ],
        },
        { id: "tue", label: "Tue", children: [{ id: "C", label: "Room A" }] },
      ]}
      items={items.map((it) => (it.column === "A" || it.column === "B" ? it : { ...it, column: "C" }))}
      start="09:00"
      end="09:50"
      step={10}
      now="09:15"
      aria-label="Keyboard timetable"
      onItemClick={(it) => setLog(`item: ${it.title}`)}
      onCellClick={(cell) => setLog(`cell: ${cell.column} ${formatMinutes(cell.start)}`)}
      footer={log}
    />
  );
}

export const V3Keyboard: Story = {
  name: "V3 · Keyboard navigation",
  render: () => <KeyboardGrid />,
};

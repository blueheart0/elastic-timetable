import { formatMinutes } from "@elastic-timetable/react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Example, item, plainColumns, type TitledItem } from "../helpers";

/** React rendering — docs/behavior.md V1–V2. */
const meta: Meta = {
  title: "Behavior/V - React rendering",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Every column in a row gets the row's line count, so times stay aligned. Table roles are always used; buttons only appear with click handlers. Rules V1–V2 in [docs/behavior.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.md#react-rendering).",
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
  const [log, setLog] = useState("Click a card or an empty cell. Tab moves between them.");
  return (
    <Example<TitledItem>
      note="With onItemClick / onCellClick, cards and cells become real buttons (keyboard reachable). Cards carry their time range for screen readers; bars are aria-hidden."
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

import { formatMinutes } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Example, item, plainColumns, type TitledItem } from "../helpers";
import { bi } from "../i18n";

/** React rendering — docs/behavior.md V1–V3. */
const meta: Meta = {
  title: "Behavior/V - React rendering",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          "Every column in a row gets the row's line count, so times stay aligned. Table roles are always used; buttons only appear with click handlers, and then the arrow keys move between them. Rules V1–V3 in [docs/behavior.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.md#react-rendering).",
          "한 행의 모든 열이 같은 줄 수를 가져서 시간이 맞춰집니다. 표 역할(role)은 항상 쓰고, 버튼은 클릭 핸들러가 있을 때만 생기며 이때 방향키로 버튼 사이를 옮겨 다닙니다. 규칙 V1–V3는 [docs/behavior.ko.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.ko.md#react-렌더링)에 있습니다.",
        ),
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
      note={{
        en: "The busy 09:00 cell in A makes the whole row three lines tall; the 09:10 line is at the same height in A and B.",
        ko: "A열의 붐비는 09:00 셀 때문에 행 전체가 세 줄 높이가 되고, 09:10 줄은 A와 B에서 같은 높이입니다.",
      }}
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
      note={{
        en: "With onItemClick / onCellClick, cards and cells become real buttons. Cards carry their time range for screen readers; cell buttons are named after the column and time; bars are aria-hidden.",
        ko: "onItemClick / onCellClick을 주면 카드와 셀이 진짜 버튼이 됩니다. 카드는 스크린 리더용으로 시간 범위를 담고, 셀 버튼은 열 이름과 시각으로 이름이 붙으며, 막대는 aria-hidden입니다.",
      }}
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
      note={{
        en: "Without click handlers there are no buttons; the table still uses table roles.",
        ko: "클릭 핸들러가 없으면 버튼도 없고, 표는 표 역할(role)만 씁니다.",
      }}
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
      note={{
        en: "One Tab stop for the whole table. Down walks through a cell's own button and then its cards, and on into the next row; Left / Right go to the neighbouring column. Ctrl+Home / Ctrl+End jump to the corners. Enter or Space activates.",
        ko: "표 전체에서 Tab 정지점은 하나입니다. 아래 방향키는 셀 버튼, 그 셀의 카드, 다음 행 순으로 내려가고, 왼쪽/오른쪽은 옆 열로 옮깁니다. Ctrl+Home / Ctrl+End는 표의 양 끝 모서리로 갑니다. Enter나 Space로 누릅니다.",
      }}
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

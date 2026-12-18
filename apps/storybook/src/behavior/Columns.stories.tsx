import { computeLayout } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Example, item, Throws } from "../helpers";
import { Bi, bi } from "../i18n";

/** Columns — docs/behavior.md C1–C5. */
const meta: Meta = {
  title: "Behavior/C - Columns",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          "Columns can be nested (e.g. dates × rooms) and can optionally set per-column `width` / `minWidth`; the header gets one row per level. Ids must be unique. Rules C1–C5 in [docs/behavior.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.md#columns).",
          "열은 중첩할 수 있고(예: 날짜 × 방) 리프 열마다 `width` / `minWidth`를 지정할 수도 있으며 머리글은 단계마다 한 줄씩 생깁니다. id는 겹치면 안 됩니다. 규칙 C1–C5는 [docs/behavior.ko.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.ko.md#열)에 있습니다.",
        ),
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
      note={{
        en: "Dates are groups, rooms are the leaves that hold items.",
        ko: "날짜는 그룹이고, 일정을 담는 리프는 방입니다.",
      }}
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
      note={{
        en: '"Lobby" is a leaf at the top level next to the "Building" → "Floor" → room groups, so it spans all three header rows.',
        ko: '"Lobby"는 "Building" → "Floor" → 방 그룹 옆에 있는 최상위 리프 열이라 머리글 세 줄에 걸칩니다.',
      }}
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
      note={{ en: 'A group "A" and a leaf "A" share an id.', ko: '그룹 "A"와 리프 "A"가 같은 id를 씁니다.' }}
      fn={() => computeLayout([], [{ id: "A", children: [{ id: "A" }] }], { start: "09:00", end: "10:00", step: 10 })}
    />
  ),
};

export const C4EmptyGroup: Story = {
  name: "C4 · Empty children is a leaf",
  render: () => (
    <Example
      note={{
        en: '"Spare" has children: [], so it is a leaf and can hold items.',
        ko: '"Spare"는 children이 빈 배열이라 리프 열이고, 일정을 담을 수 있습니다.',
      }}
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

export const C5ColumnWidths: Story = {
  name: "C5 · Column widths & RTL",
  render: () => <ColumnWidthsDemo />,
};

function ColumnWidthsDemo() {
  const [dir, setDir] = useState<"ltr" | "rtl">("ltr");
  return (
    <div style={{ display: "grid", gap: "0.75rem" }}>
      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
        <button type="button" onClick={() => setDir((d) => (d === "ltr" ? "rtl" : "ltr"))}>
          <Bi en={`Direction: ${dir.toUpperCase()} (toggle)`} ko={`방향: ${dir.toUpperCase()} (전환)`} />
        </button>
      </div>
      <div dir={dir}>
        <Example
          note={{
            en: "Each leaf column can specify width / minWidth (px number, rem, or fr). Toggle direction to inspect RTL logical layout and duration bars.",
            ko: "리프 열마다 width / minWidth(숫자 px, rem, fr)를 지정할 수 있습니다. 방향 전환 버튼으로 RTL 논리 레이아웃과 막대 위치를 확인해 보세요.",
          }}
          columns={[
            { id: "fixed", label: "Fixed (200px)", width: 200 },
            { id: "wide", label: "Wide (2fr)", width: "2fr", minWidth: 120 },
            { id: "compact", label: "Min (10rem)", width: "10rem" },
            { id: "flex", label: "Auto (1fr)", minWidth: 100 },
          ]}
          items={[
            item("c1", "fixed", "09:00", "10:00", "Follow-up"),
            item("c2", "wide", "09:00", "09:30", "Consult"),
            item("c3", "wide", "09:00", "09:30", "Prep"),
            item("c4", "compact", "09:30", "10:00", "Lab"),
          ]}
          start="09:00"
          end="10:30"
          step={30}
          now="09:15"
        />
      </div>
    </div>
  );
}

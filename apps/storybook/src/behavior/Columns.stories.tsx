import {
  applyColumnReorder,
  applyColumnResize,
  type ColumnDef,
  computeLayout,
} from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Example, item, Throws } from "../helpers";
import { Bi, bi } from "../i18n";

/** Columns — docs/behavior.md C1–C6. */
const meta: Meta = {
  title: "Behavior/C - Columns",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          'Columns can be nested (e.g. dates × rooms) and can optionally set per-column `width` / `minWidth` and `pinned: "start" | "end"`; the header gets one row per level. Ids must be unique. Rules C1–C6 in [docs/behavior.md](https://blueheart0.github.io/elastic-timetable/docs/behavior#columns-c1-c6).',
          '열은 중첩할 수 있고(예: 날짜 × 방) 리프 열마다 `width` / `minWidth`와 `pinned: "start" | "end"`를 지정할 수 있으며 헤더는 단계마다 한 줄씩 생깁니다. ID는 중복될 수 없습니다. 규칙 C1–C6는 [docs/behavior.ko.md](https://blueheart0.github.io/elastic-timetable/ko/docs/behavior#열-구조-c1-c6)에 있습니다.',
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

export const C6PinnedAndFooter: Story = {
  name: "C6 · Pinned columns & summary footer",
  render: () => (
    <div style={{ maxWidth: 620, maxHeight: 340, overflow: "auto" }}>
      <Example
        note={{
          en: 'Pinned "start" and "end" columns stay sticky while scrolling horizontally, and the summary footer displays itemCount, totalMinutes, and occupancy from ColumnHeaderMeta.',
          ko: '고정된 "start" / "end" 열은 가로 스크롤 시 제자리에 유지되며, 하단 요약 푸터는 ColumnHeaderMeta의 itemCount, totalMinutes, occupancy를 표시합니다.',
        }}
        columns={[
          { id: "lead", label: "Lead (Pinned)", pinned: "start", width: 150 },
          { id: "r1", label: "Room 1", width: 160 },
          { id: "r2", label: "Room 2", width: 160 },
          { id: "r3", label: "Room 3", width: 160 },
          { id: "r4", label: "Room 4", width: 160 },
          { id: "oncall", label: "On-call (End)", pinned: "end", width: 150 },
        ]}
        items={[
          item("p1", "lead", "09:00", "10:00", "Triage"),
          item("p2", "r1", "09:30", "10:30", "Consult"),
          item("p3", "r2", "09:00", "09:30", "Check-in"),
          item("p4", "oncall", "09:00", "09:30", "Standby"),
        ]}
        start="09:00"
        end="12:00"
        step={30}
        columnFooterLabel="Total"
        renderColumnFooter={(_col, meta) => (
          <span>
            {meta.itemCount} · {meta.totalMinutes}m · {Math.round(meta.occupancy * 100)}%
          </span>
        )}
      />
    </div>
  ),
};

export const C7ResizableAndReorderable: Story = {
  name: "C7 · Resizable & reorderable columns",
  render: () => <ResizableReorderableDemo />,
};

function ResizableReorderableDemo() {
  const [cols, setCols] = useState<ColumnDef[]>([
    { id: "lead", label: "Pinned", pinned: "start", width: 120 },
    { id: "r1", label: "Room 1", width: 150, minWidth: 90 },
    { id: "r2", label: "Room 2", width: 150, minWidth: 90 },
    { id: "r3", label: "Room 3", width: 150, minWidth: 90 },
  ]);
  return (
    <Example
      note={{
        en: "Drag column edges (or press ArrowLeft/ArrowRight on a resize handle; Shift for 48px) to resize, and drag sibling headers (or press Alt+ArrowLeft/ArrowRight) to reorder.",
        ko: "열 오른쪽 가장자리를 드래그하거나 핸들에서 ArrowLeft/ArrowRight(Shift 48px)로 너비를 조절하고, 형제 헤더를 드래그하거나 Alt+ArrowLeft/ArrowRight로 순서를 바꿀 수 있습니다.",
      }}
      columns={cols}
      items={[
        item("x1", "lead", "09:00", "09:30", "Triage"),
        item("x2", "r1", "09:00", "10:00", "Consult"),
        item("x3", "r2", "09:30", "10:00", "Follow-up"),
      ]}
      start="09:00"
      end="11:00"
      step={30}
      resizableColumns={true}
      onColumnResize={(ev) => setCols((prev) => applyColumnResize(prev, ev))}
      onColumnReorder={(ev) => setCols((prev) => applyColumnReorder(prev, ev))}
    />
  );
}

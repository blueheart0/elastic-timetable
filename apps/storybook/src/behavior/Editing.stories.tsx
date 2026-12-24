import {
  applyItemChange,
  applyItemReorder,
  applyItemsMove,
  applyPinnedTopMove,
  type BatchItemMoveEvent,
  createScheduleHistory,
  type ElasticTimetableHandle,
  findOverlappingItems,
  formatMinutes,
  historyKeyAction,
  type ItemChangeEvent,
  type ItemReorderEvent,
  type MoveToPinnedTopEvent,
  minutesToDate,
  type PinnedTopItem,
  type PinnedTopMoveEvent,
  type ScheduleFromPinnedTopEvent,
} from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import dayjs, { type Dayjs } from "dayjs";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Example, item, plainColumns, type TitledItem } from "../helpers";
import { bi } from "../i18n";

/** Moving and resizing items — docs/api.md, "Moving and resizing items". */
const meta: Meta = {
  title: "Behavior/E - Moving and resizing",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          "`onItemMove` lets people drag a card, and `onItemResize` adds handles (`resizeEdges` controls start/end/both). Supports string refusal reasons (`canDropItem`), empty-area range selection (`onRangeSelect`), and HTML5 external drops (`onExternalDrop`). See [docs/api.md](https://blueheart0.github.io/elastic-timetable/docs/api#moving-and-resizing-items).",
          "`onItemMove`로 카드를 끌 수 있고 `onItemResize`로 핸들(`resizeEdges`로 시작/끝/양쪽 선택)을 붙일 수 있습니다. 거부 사유 문자열(`canDropItem`), 빈 영역 시간 범위 선택(`onRangeSelect`), 외부 HTML5 드롭(`onExternalDrop`)도 지원합니다. 자세한 내용은 [docs/api.ko.md](https://blueheart0.github.io/elastic-timetable/ko/docs/api#항목-옮기기와-길이-바꾸기)를 참고하세요.",
        ),
      },
    },
  },
};
export default meta;
type Story = StoryObj;

const apply = (list: TitledItem[], e: ItemChangeEvent<TitledItem>): TitledItem[] =>
  list.map((x) => (x.id === e.item.id ? { ...x, column: e.column, start: e.start, end: e.end } : x));
const describe = (e: ItemChangeEvent<TitledItem>) =>
  `${e.kind}: ${e.item.title} → ${e.column} ${formatMinutes(e.start)}–${formatMinutes(e.end)} (${e.via})`;

const initial = [
  item("talk", "A", "09:30", "10:30", "Talk"),
  item("break", "B", "10:00", "10:30", "Break"),
  item("night", "A", "23:00", "01:00", "Late show"),
];

function Movable({ mode }: { readonly mode: "start" | "repeat" }) {
  const [items, setItems] = useState(initial.slice(0, 2));
  const [log, setLog] = useState("—");
  const change = (e: ItemChangeEvent<TitledItem>) => {
    setItems((list) => apply(list, e));
    setLog(describe(e));
  };
  return (
    <Example<TitledItem>
      note={{
        en: "Drag a card to another cell, or pull the handle at the bottom of a card to change its end. Touch: hold a card for a moment, then drag. Keyboard: focus a card, Space to pick up, arrow keys, Enter to drop, Escape to cancel, Shift+Space to resize. Letting go outside the table cancels.",
        ko: "카드를 다른 칸으로 끌거나 카드 아래의 핸들을 끌어 끝 시각을 바꿉니다. 터치는 카드를 잠깐 누르고 있다가 끕니다. 키보드는 카드에 포커스를 두고 Space로 집고, 방향키로 옮기고, Enter로 놓고, Escape로 취소하고, Shift+Space로 길이를 바꿉니다. 표 밖에서 놓으면 취소됩니다.",
      }}
      columns={plainColumns("A", "B", "C")}
      items={items}
      start="09:00"
      end="13:00"
      step={30}
      mode={mode}
      aria-label="Movable timetable"
      onItemMove={change}
      onItemResize={change}
      footer={log}
    />
  );
}

export const E1Move: Story = {
  name: "E1 · Drag to move, handle to resize",
  render: () => <Movable mode="start" />,
};

export const E2Repeat: Story = {
  name: "E2 · Repeat mode: the handle is on the last card",
  render: () => <Movable mode="repeat" />,
};

function Guarded() {
  const [items, setItems] = useState([
    item("talk", "A", "09:00", "10:00", "Talk"),
    item("locked", "B", "09:30", "10:30", "Locked"),
  ]);
  return (
    <Example<TitledItem>
      note={{
        en: 'Column C is closed: dragging there shows a red preview and dropping does nothing (canDropItem). "Locked" cannot be moved or resized (canDragItem).',
        ko: 'C열은 닫혀 있습니다. 거기로 끌면 빨간 미리보기가 나오고 놓아도 아무 일도 일어나지 않습니다(canDropItem). "Locked"는 옮기거나 길이를 바꿀 수 없습니다(canDragItem).',
      }}
      columns={plainColumns("A", "B", "C")}
      items={items}
      start="09:00"
      end="12:00"
      step={30}
      onItemMove={(e) => setItems((list) => apply(list, e))}
      onItemResize={(e) => setItems((list) => apply(list, e))}
      canDropItem={(e) => e.column !== "C"}
      canDragItem={(it) => it.id !== "locked"}
    />
  );
}

export const E3CanDrop: Story = {
  name: "E3 · Refusing targets and locking items",
  render: () => <Guarded />,
};

function Overnight() {
  const [items, setItems] = useState(initial.slice(2));
  const [log, setLog] = useState("—");
  const change = (e: ItemChangeEvent<TitledItem>) => {
    setItems((list) => apply(list, e));
    setLog(describe(e));
  };
  return (
    <Example<TitledItem>
      note={{
        en: "An overnight item continues in the next day's column. The first part moves and resizes; the part after midnight (Day 2) has a handle of its own that changes the end, but cannot be moved. A move that would cut the end off at the axis end (Day 2 has no next day) is refused: the preview turns red.",
        ko: "밤을 넘기는 일정은 다음 날 열에서 이어집니다. 앞부분은 옮기고 길이를 바꿀 수 있고, 자정 뒤 조각(Day 2)은 자기 핸들로 끝 시각만 바꿀 수 있으며 옮길 수는 없습니다. 축의 끝에서 끝이 잘리게 되는 이동(Day 2 다음 날은 없습니다)은 거부되어 미리보기가 빨개집니다.",
      }}
      columns={[
        { id: "d1", label: "Day 1", children: [{ id: "A", label: "Room" }] },
        { id: "d2", label: "Day 2", children: [{ id: "B", label: "Room" }] },
      ]}
      items={items}
      start="00:00"
      end="24:00"
      step={60}
      nextDayColumn={(id) => (id === "A" ? "B" : undefined)}
      onItemMove={change}
      onItemResize={change}
      footer={log}
    />
  );
}

export const E4Overnight: Story = {
  name: "E4 · Overnight items",
  render: () => <Overnight />,
};

function WithMenu() {
  const [items] = useState(initial.slice(0, 2));
  const table = useRef<ElasticTimetableHandle>(null);
  const [menu, setMenu] = useState<{ id: string; title: string; x: number; y: number } | null>(null);
  const close = (id: string) => {
    setMenu(null);
    // Back to the card the menu came from, like after closing a modal.
    queueMicrotask(() => table.current?.focusItem(id));
  };
  const [log, setLog] = useState("—");
  return (
    <Example<TitledItem>
      note={{
        en: "Click an item to run your own code (a modal, for example); right click, the ContextMenu key or Shift+F10 opens your own menu at the pointer or at the card. Choosing a menu entry returns focus to the card with `focusItem`. The info argument has the card to anchor to.",
        ko: "항목을 클릭하면 직접 만든 코드(예를 들어 모달)가 실행되고, 오른쪽 클릭이나 ContextMenu 키, Shift+F10은 포인터나 카드 위치에 직접 만든 메뉴를 엽니다. 메뉴 항목을 고르면 `focusItem`으로 포커스가 그 카드로 돌아옵니다. info 인자에 붙일 카드가 들어 있습니다.",
      }}
      ref={table}
      columns={plainColumns("A", "B")}
      items={items}
      start="09:00"
      end="12:00"
      step={30}
      onItemClick={(it, _p, info) => setLog(`click: ${it.title} (${info.via})`)}
      onItemContextMenu={(it, _p, info) => {
        const box = info.anchor.getBoundingClientRect();
        setMenu({ id: it.id, title: it.title, x: info.point?.x ?? box.left, y: info.point?.y ?? box.bottom });
      }}
      footer={
        <>
          {log}
          {menu && (
            <div
              role="menu"
              style={{
                position: "fixed",
                left: menu.x,
                top: menu.y,
                background: "Canvas",
                border: "1px solid",
                padding: 4,
              }}
            >
              <button type="button" role="menuitem" onClick={() => close(menu.id)}>
                {menu.title}: Edit
              </button>
              <button type="button" role="menuitem" onClick={() => close(menu.id)}>
                {menu.title}: Delete
              </button>
            </div>
          )}
        </>
      }
    />
  );
}

export const E5Menu: Story = {
  name: "E5 · Click and context menu",
  render: () => <WithMenu />,
};

interface DatedItem extends TitledItem {
  readonly start: Dayjs;
  readonly end: Date;
}

const DAY = new Date(2026, 11, 1);

function Dates() {
  // `start` is a dayjs object and `end` a Date: both are accepted, and written back in the same kind.
  const [items, setItems] = useState<DatedItem[]>([
    { id: "a", column: "A", title: "Talk", start: dayjs(DAY).hour(9).minute(30), end: new Date(2026, 11, 1, 10, 30) },
  ]);
  const [log, setLog] = useState("—");
  const change = (e: ItemChangeEvent<DatedItem>) => {
    const start = dayjs(minutesToDate(DAY, e.startOnAxis));
    const end = minutesToDate(DAY, e.endOnAxis);
    setItems((list) => list.map((x) => (x.id === e.item.id ? { ...x, column: e.column, start, end } : x)));
    setLog(`${start.format("HH:mm")}–${dayjs(end).format("HH:mm")} (${e.column})`);
  };
  return (
    <Example<DatedItem>
      note={{
        en: "Items use a dayjs object for the start and a Date for the end. Move or resize the card: the callback gives minutes, and minutesToDate turns them back into a Date (wrap it in dayjs if you like). date-fns works on Dates, so it needs no adapter.",
        ko: "일정의 시작은 dayjs 객체, 끝은 Date입니다. 카드를 옮기거나 길이를 바꾸면 콜백이 분 단위로 값을 주고, minutesToDate가 그것을 다시 Date로 바꿉니다(원하면 dayjs로 감싸세요). date-fns는 Date를 쓰므로 어댑터가 필요 없습니다.",
      }}
      columns={plainColumns("A", "B")}
      items={items}
      start="09:00"
      end="12:00"
      step={30}
      onItemMove={change}
      onItemResize={change}
      footer={log}
    />
  );
}

export const E6Dates: Story = {
  name: "E6 · Dates, dayjs and date-fns",
  render: () => <Dates />,
};

function DisabledCellsExample() {
  const [items, setItems] = useState<TitledItem[]>([
    item("a", "A", "09:30", "10:30", "Consult"),
    item("b", "B", "10:00", "10:30", "Follow-up"),
  ]);
  const [log, setLog] = useState("—");
  const isBlocked = (cell: { readonly column: string; readonly start: number }) =>
    cell.start >= 11 * 60 && cell.start < 12 * 60 && (cell.column === "A" || cell.column === "B");
  const moveOrResize = (e: ItemChangeEvent<TitledItem>) => {
    setItems((list) => apply(list, e));
    setLog(describe(e));
  };
  return (
    <>
      <style>
        {`.et-demo-blocked { background-image: repeating-linear-gradient(-45deg, transparent 0 6px, color-mix(in srgb, currentColor 6%, transparent) 6px 12px); }`}
      </style>
      <Example<TitledItem>
        note={{
          en: "11:00–12:00 in rooms A and B is disabled with isCellDisabled and styled with cellClassName. Clicking those cells is blocked, and moving or resizing a card onto or across them is refused (column C remains open).",
          ko: "A실과 B실의 11:00–12:00을 isCellDisabled로 비활성화하고 cellClassName으로 스타일을 주었습니다. 이 칸들은 클릭할 수 없고, 일정이 위에 놓이거나 가로지르는 이동·길이 바꾸기도 거부됩니다(C실은 열려 있습니다).",
        }}
        columns={plainColumns("A", "B", "C")}
        items={items}
        start="09:00"
        end="13:00"
        step={30}
        isCellDisabled={isBlocked}
        cellClassName={(cell, col) =>
          isBlocked({ column: col.id, start: cell.start }) ? "et-demo-blocked" : undefined
        }
        onCellClick={(cell) => setLog(`cell: ${cell.column} ${formatMinutes(cell.start)}`)}
        onItemMove={moveOrResize}
        onItemResize={moveOrResize}
        footer={log}
      />
    </>
  );
}

export const E7DisabledCells: Story = {
  name: "E7 · Disabled & styled cells",
  render: () => <DisabledCellsExample />,
};

function AdvancedEditingExample() {
  const [items, setItems] = useState<TitledItem[]>([
    item("a", "A", "09:30", "10:30", "Laser Consult"),
    item("b", "B", "10:00", "10:30", "Skin Check"),
  ]);
  const [log, setLog] = useState("—");
  const [seq, setSeq] = useState(1);

  const moveOrResize = (e: ItemChangeEvent<TitledItem>) => {
    setItems((list) => apply(list, e));
    setLog(describe(e));
  };

  return (
    <div style={{ display: "grid", gap: "0.75rem" }}>
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
        {[
          { title: "Procedure", duration: 60 },
          { title: "Follow-up", duration: 30 },
        ].map((tpl) => (
          <button
            key={tpl.title}
            type="button"
            draggable
            onDragStart={(ev) => {
              ev.dataTransfer.setData("text/plain", tpl.title);
              ev.dataTransfer.setData("application/x-duration", String(tpl.duration));
            }}
            style={{
              padding: "0.375rem 0.625rem",
              border: "1px dashed currentColor",
              borderRadius: "4px",
              background: "transparent",
              color: "inherit",
              font: "inherit",
              fontSize: "0.8125rem",
              cursor: "grab",
            }}
          >
            {`${tpl.title} (${tpl.duration}m)`}
          </button>
        ))}
      </div>
      <Example<TitledItem>
        note={{
          en: "Drag cards, resize either top or bottom edge (resizeEdges='both', Shift+Space / Alt+Shift+Space), drag across empty space to select a range, or drop a template chip above onto columns A–C (dropping onto C before 10:00 returns a refusal reason).",
          ko: "카드를 옮기거나 위·아래 가장자리(resizeEdges='both', Shift+Space / Alt+Shift+Space)로 길이를 조절하고, 빈 공간을 끌어 시간 범위를 선택하거나, 위 템플릿 칩을 표로 끌어와 놓아 보세요(C열 10:00 이전은 거부 사유 문자열을 표시합니다).",
        }}
        columns={plainColumns("A", "B", "C")}
        items={items}
        start="09:00"
        end="13:00"
        step={30}
        onItemMove={moveOrResize}
        onItemResize={moveOrResize}
        resizeEdges="both"
        canDropItem={(e) => (e.column === "C" && e.start < 10 * 60 ? "Prep only before 10:00" : true)}
        onRangeSelect={(e) => {
          const id = `sel-${seq}`;
          setSeq((n) => n + 1);
          setItems((list) => [...list, item(id, e.column, e.start, e.end, `Slot #${seq}`)]);
          setLog(`range: ${e.column} ${formatMinutes(e.start)}–${formatMinutes(e.end)} (${e.via})`);
        }}
        canSelectRange={(e) => (e.column === "C" && e.start < 10 * 60 ? "Morning prep" : true)}
        externalDropDuration={(dt) => Number(dt.getData("application/x-duration")) || 30}
        canDropExternal={(e) => (e.column === "C" && e.start < 10 * 60 ? "Unavailable before 10:00" : true)}
        onExternalDrop={(e) => {
          const title = e.dataTransfer.getData("text/plain") || "External";
          const id = `ext-${seq}`;
          setSeq((n) => n + 1);
          setItems((list) => [...list, item(id, e.column, e.start, e.end, title)]);
          setLog(`external drop: ${title} → ${e.column} ${formatMinutes(e.start)}–${formatMinutes(e.end)}`);
        }}
        footer={log}
      />
    </div>
  );
}

export const E8AdvancedEditing: Story = {
  name: "E8 · Start resize, reasons, range select & external drop",
  render: () => <AdvancedEditingExample />,
};

function SameCellReorderExample() {
  const [items, setItems] = useState<TitledItem[]>([
    { ...item("p1", "A", "09:00", "09:30", "1. VIP Check-in (pinned)"), order: 0 },
    { ...item("p2", "A", "09:00", "09:30", "2. Kim · Consult"), order: 1 },
    { ...item("p3", "A", "09:00", "09:30", "3. Park · Follow-up"), order: 2 },
    { ...item("p4", "A", "09:00", "09:30", "4. Lee · Walk-in"), order: 3 },
    { ...item("b1", "B", "09:00", "09:30", "Room B · Setup"), order: 0 },
  ]);
  const [log, setLog] = useState("—");
  return (
    <Example<TitledItem>
      note={{
        en: "Drag cards vertically inside Room A (or press Alt+ArrowUp / Alt+ArrowDown) to reorder stacking order with an insertion line (.et-drop-line). Moving any card above VIP Check-in (position 1) is refused with a reason string. Dragging into Room B switches to a cell move preview.",
        ko: "Room A 셀 안에서 카드를 위아래로 끌거나 Alt+ArrowUp / Alt+ArrowDown으로 삽입선(.et-drop-line)을 보며 쌓임 순서를 바꿀 수 있습니다. VIP Check-in(1번 자리) 위로 올리는 시도는 거부 사유와 함께 차단되며, Room B로 끌면 일반 이동 미리보기로 전환됩니다.",
      }}
      columns={plainColumns("A", "B")}
      items={items}
      start="09:00"
      end="11:00"
      step={30}
      onItemMove={(e) => {
        setItems((list) => apply(list, e));
        setLog(describe(e));
      }}
      onItemReorder={(e: ItemReorderEvent<TitledItem>) => {
        setItems((list) => applyItemReorder(list, e));
        setLog(`reorder: ${e.item.title} #${e.fromIndex + 1} → #${e.toIndex + 1} (${e.via})`);
      }}
      canReorderItem={(e) => (e.toIndex === 0 && e.item.id !== "p1" ? "Slot #1 pinned" : true)}
      footer={log}
    />
  );
}

export const E9SameCellReorder: Story = {
  name: "E9 · Same-cell drag & keyboard reordering",
  render: () => <SameCellReorderExample />,
};

interface QueueItem extends PinnedTopItem {
  readonly title: string;
}

function PinnedTopBandExample() {
  const [items, setItems] = useState<TitledItem[]>([
    item("t1", "A", "09:00", "09:30", "Kim · Consult"),
    item("t2", "B", "09:30", "10:00", "Park · Review"),
  ]);
  const [pinned, setPinned] = useState<QueueItem[]>([
    { id: "q1", column: "A", order: 0, duration: 30, title: "All-day VIP hold" },
    { id: "q2", column: "A", order: 1, duration: 30, title: "Unscheduled intake" },
    { id: "q3", column: "B", order: 0, duration: 30, title: "Equipment check" },
  ]);
  const [log, setLog] = useState("—");

  return (
    <Example<TitledItem, QueueItem>
      note={{
        en: "Drag cards between the sticky top Queue band and timed body slots (or use Space + ArrowUp/Down + Enter). Reorder items inside the pinned band with Alt+ArrowUp/Down or drag across columns.",
        ko: "상단 고정 Queue 밴드와 본문 시간 슬롯 사이에서 양방향으로 카드를 끌어 옮기거나(Space + ArrowUp/Down + Enter), 상단 밴드 안에서 Alt+ArrowUp/Down으로 순서를 바꾸고 다른 열로 옮겨 보세요.",
      }}
      columns={plainColumns("A", "B")}
      items={items}
      pinnedTopItems={pinned}
      pinnedTopLabel="Queue"
      start="09:00"
      end="11:00"
      step={30}
      onItemMove={(e) => {
        setItems((list) => apply(list, e));
        setLog(describe(e));
      }}
      onItemMoveToPinnedTop={(e: MoveToPinnedTopEvent<TitledItem>) => {
        setItems((list) => list.filter((x) => x.id !== e.item.id));
        setPinned((list) => [
          ...list,
          {
            id: e.item.id,
            column: e.column,
            duration: Math.max(30, e.previous.end - e.previous.start),
            title: e.item.title,
          },
        ]);
        setLog(`pinned: ${e.item.title} → ${e.column} (${e.via})`);
      }}
      onPinnedTopItemSchedule={(e: ScheduleFromPinnedTopEvent<QueueItem>) => {
        setPinned((list) => list.filter((x) => x.id !== e.item.id));
        setItems((list) => [...list, item(e.item.id, e.column, e.start, e.end, e.item.title)]);
        setLog(`scheduled: ${e.item.title} → ${e.column} ${formatMinutes(e.start)}–${formatMinutes(e.end)} (${e.via})`);
      }}
      canScheduleFromPinnedTop={(e) => (e.column === "B" && e.row === 2 ? "Room B closed" : true)}
      onPinnedTopItemMove={(e: PinnedTopMoveEvent<QueueItem>) => {
        setPinned((list) => applyPinnedTopMove(list, e));
        setLog(`pinned move: ${e.item.title} → ${e.column} #${e.toIndex + 1} (${e.via})`);
      }}
      footer={log}
    />
  );
}

export const E10PinnedTopBand: Story = {
  name: "E10 · Pinned top band & bidirectional drag",
  render: () => <PinnedTopBandExample />,
};

function MultiSelectBatchMoveExample() {
  const [items, setItems] = useState<TitledItem[]>([
    item("m1", "A", "09:00", "09:30", "Kim · Consult"),
    item("m2", "B", "09:30", "10:00", "Park · Follow-up"),
    item("m3", "A", "10:00", "10:30", "Lee · Review"),
    item("busy", "B", "09:00", "09:30", "Occupied slot"),
  ]);
  const [selectedIds, setSelectedIds] = useState<readonly string[]>(["m1", "m2"]);
  const [preventOverlap, setPreventOverlap] = useState(true);
  const [log, setLog] = useState("2 selected");

  const hasOverlap = (changes: readonly ItemChangeEvent<TitledItem>[]) => {
    if (!preventOverlap) return false;
    const excluded = new Set(changes.map((c) => c.item.id));
    return changes.some(
      (change) =>
        findOverlappingItems(
          items,
          { id: change.item.id, column: change.column, start: change.start, end: change.end },
          { excludeIds: excluded },
        ).length > 0,
    );
  };

  return (
    <div style={{ display: "grid", gap: "0.75rem" }}>
      <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", fontSize: "0.875rem" }}>
        <label style={{ display: "inline-flex", gap: "0.35rem", alignItems: "center" }}>
          <input type="checkbox" checked={preventOverlap} onChange={(e) => setPreventOverlap(e.target.checked)} />
          Prevent overlap (findOverlappingItems)
        </label>
        <span>Selected: {selectedIds.length}</span>
        {selectedIds.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setSelectedIds([]);
              setLog("selection cleared");
            }}
          >
            Clear
          </button>
        )}
      </div>
      <Example<TitledItem>
        note={{
          en: "Ctrl/Cmd+Click toggles, Shift+Click selects a range, Ctrl/Cmd+A selects all, Escape clears. Drag any selected card (or press Space + arrows + Enter) to move the batch together while checking overlaps via findOverlappingItems.",
          ko: "Ctrl/Cmd+클릭으로 토글, Shift+클릭으로 범위 선택, Ctrl/Cmd+A 전체 선택, Escape로 해제할 수 있습니다. 선택된 카드를 끌거나 Space + 방향키 + Enter로 묶어 옮기며 findOverlappingItems로 겹침을 거부할 수 있습니다.",
        }}
        columns={plainColumns("A", "B", "C")}
        items={items}
        start="09:00"
        end="11:30"
        step={30}
        selectedIds={selectedIds}
        onSelectionChange={(ids, ev) => {
          setSelectedIds(ids);
          setLog(`select (${ev.action}, ${ev.via}): [${ids.join(", ")}]`);
        }}
        onItemMove={(e) => {
          setItems((list) => apply(list, e));
          setLog(describe(e));
        }}
        onItemsMove={(e: BatchItemMoveEvent<TitledItem>) => {
          setItems((list) => applyItemsMove(list, e));
          setLog(
            `batch move (${e.changes.length}, ${e.via}): primary → ${e.primary.column} ${formatMinutes(e.primary.start)}–${formatMinutes(e.primary.end)}`,
          );
        }}
        canDropItem={(e) => (hasOverlap([e]) ? "Overlap blocked" : true)}
        canDropItems={(e) => (hasOverlap(e.changes) ? "Overlap blocked" : true)}
        footer={log}
      />
    </div>
  );
}

export const E11MultiSelectAndBatchMove: Story = {
  name: "E11 · Multi-select, batch drag move & overlap guard",
  render: () => <MultiSelectBatchMoveExample />,
};

function ScheduleHistoryExample() {
  // Read on every render: changing the toolbar language renders the story again.
  const ko = typeof document !== "undefined" && document.documentElement.dataset.locale === "ko";
  const [history] = useState(() =>
    createScheduleHistory<TitledItem[]>([
      { ...item("h1", "A", "09:00", "09:30", "Kim · Consult"), order: 0 },
      { ...item("h2", "A", "09:00", "09:30", "Park · Follow-up"), order: 1 },
      item("h3", "B", "10:00", "10:30", "Lee · Review"),
    ]),
  );
  const snapshot = useSyncExternalStore(history.subscribe, history.getSnapshot, history.getSnapshot);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const action = historyKeyAction(event);
      if (!action) return;
      event.preventDefault();
      history[action]();
      // The focused card can be re-created in another cell; keep focus here so the shortcut keeps working.
      requestAnimationFrame(() => {
        if (!element.contains(document.activeElement)) element.focus();
      });
    };
    element.addEventListener("keydown", onKeyDown);
    return () => element.removeEventListener("keydown", onKeyDown);
  }, [history]);

  const change = (e: ItemChangeEvent<TitledItem>) => {
    history.push((items) => applyItemChange(items, e), describe(e));
  };

  return (
    <div ref={root} tabIndex={-1} style={{ display: "grid", gap: "0.75rem" }}>
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
        <button type="button" disabled={!snapshot.canUndo} onClick={() => history.undo()}>
          {ko ? "실행 취소" : "Undo"}
        </button>
        <button type="button" disabled={!snapshot.canRedo} onClick={() => history.redo()}>
          {ko ? "다시 실행" : "Redo"}
        </button>
      </div>
      <Example<TitledItem>
        note={{
          en: "Drag a card, resize it, or reorder the two cards in room A, then use the buttons or Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (with focus inside this example). The line below counts the snapshots available in each direction.",
          ko: "카드를 끌어 옮기거나 길이를 바꾸거나 A실의 두 카드 순서를 바꾼 뒤, 버튼이나 Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z(이 예제 안에 포커스가 있을 때)를 사용하세요. 아래 줄은 각 방향으로 남은 스냅샷 개수입니다.",
        }}
        columns={plainColumns("A", "B", "C")}
        items={snapshot.present}
        start="09:00"
        end="12:00"
        step={30}
        onItemMove={change}
        onItemResize={change}
        onItemReorder={(e: ItemReorderEvent<TitledItem>) => {
          history.push(
            (items) => applyItemReorder(items, e),
            `reorder: ${e.item.title} #${e.fromIndex + 1} → #${e.toIndex + 1}`,
          );
        }}
        footer={`${ko ? "실행 취소 가능" : "Undo snapshots"}: ${snapshot.past.length} · ${
          ko ? "다시 실행 가능" : "Redo snapshots"
        }: ${snapshot.future.length} · ${snapshot.label ?? "—"}`}
      />
    </div>
  );
}

export const E12ScheduleHistory: Story = {
  name: "E12 · Undo and redo history",
  render: () => <ScheduleHistoryExample />,
};

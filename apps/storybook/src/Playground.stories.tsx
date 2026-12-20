import {
  applyPinnedTopMove,
  formatMinutes,
  type ItemChangeEvent,
  type ItemReorderEvent,
  type MoveToPinnedTopEvent,
  type PinnedTopItem,
  type PinnedTopMoveEvent,
  type ScheduleFromPinnedTopEvent,
} from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo, useState } from "react";
import { dayRoomColumns, leafIds, makeBookings, roomColumns } from "./data";
import { Example, type TitledItem } from "./helpers";

interface QueueItem extends PinnedTopItem {
  readonly title: string;
}

interface Args {
  readonly columnLayout: "rooms" | "days × rooms";
  readonly perColumn: number;
  readonly step: number;
  readonly mode: "start" | "repeat";
  readonly minLines: number;
  readonly virtualize: "auto" | "on" | "off";
  readonly findInPage: boolean;
  readonly wrap: boolean;
  readonly editable: boolean;
  readonly clickable: boolean;
}

/** Try the options together. */
const meta: Meta<Args> = {
  title: "Playground",
  args: {
    columnLayout: "rooms",
    perColumn: 20,
    step: 10,
    mode: "start",
    minLines: 1,
    virtualize: "auto",
    findInPage: true,
    wrap: false,
    editable: true,
    clickable: true,
  },
  argTypes: {
    columnLayout: { control: "inline-radio", options: ["rooms", "days × rooms"] },
    perColumn: { control: { type: "range", min: 1, max: 200 } },
    step: { control: "select", options: [5, 10, 15, 30, 60] },
    mode: { control: "inline-radio", options: ["start", "repeat"] },
    minLines: { control: { type: "number", min: 0, max: 4 } },
    virtualize: { control: "inline-radio", options: ["auto", "on", "off"] },
    editable: { control: "boolean" },
    clickable: { control: "boolean" },
  },
};
export default meta;

function PlaygroundView(args: Args) {
  const columns = useMemo(
    () => (args.columnLayout === "rooms" ? roomColumns(5) : dayRoomColumns(3, 3)),
    [args.columnLayout],
  );
  const colIds = useMemo(() => leafIds(columns), [columns]);
  const initial = useMemo(
    () =>
      makeBookings(colIds, {
        from: 9 * 60,
        to: 18 * 60,
        perColumn: args.perColumn,
        longTitles: args.wrap,
      }),
    [colIds, args.perColumn, args.wrap],
  );
  const [edits, setEdits] = useState<Record<string, { column?: string; start?: number; end?: number; order?: number }>>(
    {},
  );
  const [added, setAdded] = useState<TitledItem[]>([]);
  const [removedIds, setRemovedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [pinned, setPinned] = useState<QueueItem[]>(() => [
    { id: "q-1", column: colIds[0] ?? "r1", order: 0, duration: 20, title: "All-day briefing" },
    { id: "q-2", column: colIds[0] ?? "r1", order: 1, duration: 30, title: "Unscheduled consult" },
    { id: "q-3", column: colIds[1] ?? colIds[0] ?? "r1", order: 0, duration: 20, title: "VIP standby" },
  ]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [log, setLog] = useState("—");

  const items = useMemo(
    () =>
      [...initial, ...added]
        .filter((x) => !removedIds.has(x.id))
        .map((x) => (edits[x.id] ? { ...x, ...edits[x.id] } : x)),
    [initial, added, edits, removedIds],
  );

  const applyChange = (e: ItemChangeEvent<TitledItem>) => {
    setEdits((prev) => ({
      ...prev,
      [e.item.id]: { ...prev[e.item.id], column: e.column, start: e.start, end: e.end },
    }));
    setLog(`${e.kind}: ${e.item.title} → ${e.column} ${formatMinutes(e.start)}–${formatMinutes(e.end)} (${e.via})`);
  };

  const applyReorder = (e: ItemReorderEvent<TitledItem>) => {
    setEdits((prev) => {
      const next = { ...prev };
      e.orderedIds.forEach((id, order) => {
        next[id] = { ...next[id], order };
      });
      return next;
    });
    setLog(`reorder: ${e.item.title} → #${e.toIndex + 1} (${e.via})`);
  };

  const moveToPinned = (e: MoveToPinnedTopEvent<TitledItem>) => {
    setRemovedIds((prev) => new Set([...prev, e.item.id]));
    const duration = Math.max(args.step, e.previous.end - e.previous.start);
    setPinned((prev) => [...prev, { id: e.item.id, column: e.column, duration, title: e.item.title }]);
    setLog(`pin: ${e.item.title} → ${e.column} (${e.via})`);
  };

  const scheduleFromPinned = (e: ScheduleFromPinnedTopEvent<QueueItem>) => {
    setPinned((prev) => prev.filter((p) => p.id !== e.item.id));
    setRemovedIds((prev) => {
      if (!prev.has(e.item.id)) return prev;
      const next = new Set(prev);
      next.delete(e.item.id);
      return next;
    });
    const entry: TitledItem = { id: e.item.id, column: e.column, start: e.start, end: e.end, title: e.item.title };
    setAdded((prev) => [...prev.filter((x) => x.id !== e.item.id), entry]);
    setEdits((prev) => ({ ...prev, [e.item.id]: { column: e.column, start: e.start, end: e.end } }));
    setLog(`schedule: ${e.item.title} → ${e.column} ${formatMinutes(e.start)}–${formatMinutes(e.end)} (${e.via})`);
  };

  const movePinned = (e: PinnedTopMoveEvent<QueueItem>) => {
    setPinned((prev) => applyPinnedTopMove(prev, e));
    setLog(`pinned move: ${e.item.title} → ${e.column} #${e.toIndex + 1} (${e.via})`);
  };

  return (
    <div className={args.wrap ? "sb-wrap" : undefined}>
      <Example<TitledItem, QueueItem>
        note={{
          en: "Try layout options together, drag or resize cards, reorder stacked cards in the same cell (Alt+ArrowUp/Down), drag items between the sticky top queue band and timed slots, click a card to highlight its duration bar, click a column header, or double-click an empty cell to add a booking.",
          ko: "레이아웃 옵션을 함께 시험하고, 카드를 끌어 옮기거나 길이를 바꾸고, 같은 셀 카드 순서를 바꾸고(Alt+ArrowUp/Down), 상단 고정 대기열 밴드와 시간 슬롯 사이에서 양방향으로 끌어 옮겨 보세요.",
        }}
        columns={columns}
        items={items}
        pinnedTopItems={pinned}
        pinnedTopLabel="Queue"
        start="09:00"
        end="18:00"
        step={args.step}
        mode={args.mode}
        minLines={args.minLines}
        virtualize={args.virtualize === "auto" ? "auto" : args.virtualize === "on"}
        findInPage={args.findInPage}
        now="11:23"
        activeItemId={selectedId}
        frameHeight={560}
        onHeaderClick={(cell, info) =>
          setLog(`header: ${cell.label} (items=${info.meta.itemCount}, hiddenBars=${info.meta.hiddenBars})`)
        }
        {...(args.editable
          ? {
              onItemMove: applyChange,
              onItemResize: applyChange,
              onItemReorder: applyReorder,
              onItemMoveToPinnedTop: moveToPinned,
              onPinnedTopItemSchedule: scheduleFromPinned,
              onPinnedTopItemMove: movePinned,
            }
          : {})}
        {...(args.clickable
          ? {
              onItemClick: (it: TitledItem, _p: unknown, info: { via: string }) => {
                setSelectedId(it.id);
                setLog(`click: ${it.title} (${info.via})`);
              },
              onItemDoubleClick: (it: TitledItem, _p: unknown, info: { via: string }) =>
                setLog(`double-click: ${it.title} (${info.via})`),
              onCellClick: (cell: { column: string; start: number; end: number }) => {
                const n = added.length + 1;
                const entry: TitledItem = {
                  id: `added-${n}`,
                  column: cell.column,
                  start: cell.start,
                  end: cell.end,
                  title: `New #${n}`,
                };
                setAdded((prev) => [...prev, entry]);
                setLog(`add: ${cell.column} ${formatMinutes(cell.start)}–${formatMinutes(cell.end)}`);
              },
            }
          : {})}
        footer={log}
      />
    </div>
  );
}

export const Playground: StoryObj<Args> = {
  render: (args) => <PlaygroundView key={`${args.columnLayout}:${args.perColumn}:${args.wrap}`} {...args} />,
};

import { formatMinutes, type ItemChangeEvent, type ItemReorderEvent } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo, useState } from "react";
import { dayRoomColumns, leafIds, makeBookings, roomColumns } from "./data";
import { Example, type TitledItem } from "./helpers";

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
  const initial = useMemo(
    () =>
      makeBookings(leafIds(columns), {
        from: 9 * 60,
        to: 18 * 60,
        perColumn: args.perColumn,
        longTitles: args.wrap,
      }),
    [columns, args.perColumn, args.wrap],
  );
  const [edits, setEdits] = useState<Record<string, { column?: string; start?: number; end?: number; order?: number }>>(
    {},
  );
  const [added, setAdded] = useState<TitledItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [log, setLog] = useState("—");

  const items = useMemo(
    () => [...initial, ...added].map((x) => (edits[x.id] ? { ...x, ...edits[x.id] } : x)),
    [initial, added, edits],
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

  return (
    <div className={args.wrap ? "sb-wrap" : undefined}>
      <Example<TitledItem>
        note={{
          en: "Try layout options together, drag or resize cards, reorder stacked cards in the same cell (Alt+ArrowUp/Down), click a card to highlight its duration bar, click a column header, or double-click an empty cell to add a booking.",
          ko: "레이아웃 옵션을 함께 시험하고, 카드를 끌어 옮기거나 길이를 바꾸고, 같은 셀 카드 순서를 바꾸고(Alt+ArrowUp/Down), 카드를 클릭해 기간 막대를 강조하거나 열 헤더 클릭·빈 셀 클릭을 해 보세요.",
        }}
        columns={columns}
        items={items}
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
        {...(args.editable ? { onItemMove: applyChange, onItemResize: applyChange, onItemReorder: applyReorder } : {})}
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

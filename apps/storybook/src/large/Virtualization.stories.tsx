import { type ElasticTimetableHandle, formatMinutes, type ItemChangeEvent } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { fn } from "storybook/test";
import { dayRoomColumns, leafIds, makeBookings, roomColumns } from "../data";
import { Example } from "../helpers";
import { Bi } from "../i18n";

/**
 * Large tables: automatic virtualization from 1,500 body cells (see README "Large tables" and docs/performance.md).
 * Open the browser devtools to see that only rows and columns near the visible area are in the DOM.
 */
const meta: Meta = { title: "Large tables/Virtualization" };
export default meta;
type Story = StoryObj;

// 24 h in 5-minute rows = 288 rows.
const DAY = { start: "00:00", end: "24:00", step: 5 } as const;

const rooms6 = roomColumns(6);
const rooms6Items = makeBookings(leafIds(rooms6), { from: 0, to: 1440, perColumn: 120 });

export const AutoOn: Story = {
  name: "Auto on: 288 rows × 6 columns (1,728 cells)",
  render: () => (
    <Example
      note={{
        en: "Above the 1,500-cell threshold, so virtualization turns on by itself. Scroll: the scrollbar should not jump and rows should keep their height.",
        ko: "셀이 1,500개를 넘으므로 가상화가 저절로 켜집니다. 스크롤해 보세요. 스크롤바가 튀지 않고 행 높이도 그대로여야 합니다.",
      }}
      columns={rooms6}
      items={rooms6Items}
      {...DAY}
      frameHeight={480}
      aria-label="Virtualized"
    />
  ),
};

const rooms5 = roomColumns(5);
export const AutoOff: Story = {
  name: "Auto off: 288 rows × 5 columns (1,440 cells)",
  render: () => (
    <Example
      note={{
        en: "Below the threshold: everything is rendered (no .et-find elements, every row in the DOM).",
        ko: "기준 아래라서 전부 그려집니다(.et-find 요소가 없고 모든 행이 DOM에 있습니다).",
      }}
      columns={rooms5}
      items={makeBookings(leafIds(rooms5), { from: 0, to: 1440, perColumn: 120 })}
      {...DAY}
      frameHeight={480}
    />
  ),
};

const wide = dayRoomColumns(7, 6);
const wideItems = makeBookings(leafIds(wide), { from: 0, to: 1440, perColumn: 60, seed: 3 });

export const RowsAndColumns: Story = {
  name: "Rows and columns: 7 days × 6 rooms (12,096 cells)",
  render: () => (
    <Example
      note={{
        en: "Scroll sideways too: only nearby columns are rendered, and row heights do not change while scrolling sideways.",
        ko: "가로로도 스크롤해 보세요. 가까운 열만 그려지고, 가로로 스크롤해도 행 높이는 바뀌지 않습니다.",
      }}
      columns={wide}
      items={wideItems}
      {...DAY}
      frameHeight={520}
    />
  ),
};

const wrapItems = makeBookings(leafIds(wide), { from: 0, to: 1440, perColumn: 60, seed: 3, longTitles: true });

export const WrappingCards: Story = {
  name: "Wrapping cards (estimated row heights)",
  render: () => (
    <div className="sb-wrap">
      <Example
        note={{
          en: "Card text wraps, so off-screen rows are estimates. The scrollbar may adjust while scrolling, but the content must not jump, and scrolling sideways must not change row heights.",
          ko: "카드 글자가 줄바꿈되어서 화면 밖 행은 높이를 추정합니다. 스크롤하는 동안 스크롤바는 조금 조정될 수 있지만 내용이 튀면 안 되고, 가로 스크롤로 행 높이가 바뀌어도 안 됩니다.",
        }}
        columns={wide}
        items={wrapItems}
        {...DAY}
        frameHeight={520}
      />
    </div>
  ),
};

export const PageScroll: Story = {
  name: "Page as the scroll container",
  render: () => (
    <Example
      note={{
        en: "No scrolling box: the page itself scrolls. Virtualization follows the window scroll.",
        ko: "스크롤 상자가 없고 페이지 자체가 스크롤됩니다. 가상화는 창 스크롤을 따라갑니다.",
      }}
      columns={rooms6}
      items={rooms6Items}
      {...DAY}
    />
  ),
};

export const ForcedOff: Story = {
  name: "virtualize={false}",
  render: () => (
    <Example
      note={{
        en: "Same 1,728 cells with virtualization off, for comparison (everything rendered).",
        ko: "비교용으로 같은 1,728셀에서 가상화를 끈 모습입니다(전부 그려집니다).",
      }}
      columns={rooms6}
      items={rooms6Items}
      {...DAY}
      frameHeight={480}
      virtualize={false}
    />
  ),
};

export const Keyboard: Story = {
  name: "Keyboard and screen readers: clickable, 7 days × 6 rooms",
  render: () => (
    <Example
      note={{
        en: "Cells and cards are buttons. Tab into the table (focus starts on the 12:00 row, the current time), then use the arrow keys, Page Up/Down and Ctrl+Home/End: focus stays on the cell even when it moves far outside the rendered rows. Screen readers read the cell as “Mon, Room 1, 12:00”.",
        ko: "셀과 카드가 버튼입니다. Tab으로 표에 들어가면(포커스는 현재 시각인 12:00 행에서 시작합니다) 방향키, Page Up/Down, Ctrl+Home/End로 움직여 보세요. 그려진 행에서 한참 벗어나도 포커스는 그 셀에 남습니다. 스크린 리더는 이 셀을 “Mon, Room 1, 12:00”으로 읽습니다.",
      }}
      columns={wide}
      items={wideItems}
      {...DAY}
      now="12:00"
      frameHeight={520}
      aria-label="Weekly room bookings"
      onCellClick={fn()}
      onItemClick={fn()}
    />
  ),
};

function VirtualizedEditingDemo() {
  const [items, setItems] = useState(wideItems);
  const [log, setLog] = useState("—");
  const ref = useRef<ElasticTimetableHandle>(null);

  const onEdit = (e: ItemChangeEvent<(typeof wideItems)[number]>) => {
    setItems((prev) =>
      prev.map((x) => (x.id === e.item.id ? { ...x, column: e.column, start: e.start, end: e.end } : x)),
    );
    setLog(`${e.kind}: ${e.item.title} → ${e.column} (${formatMinutes(e.start)}–${formatMinutes(e.end)})`);
  };

  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.75rem" }}>
        <button type="button" onClick={() => ref.current?.scrollToTime("18:00", { block: "start" })}>
          <Bi en="scrollToTime('18:00')" ko="18:00으로 스크롤" />
        </button>
        <button type="button" onClick={() => ref.current?.scrollToNow({ block: "center" })}>
          <Bi en="scrollToNow (12:00)" ko="현재 시각으로 스크롤 (12:00)" />
        </button>
        <button type="button" onClick={() => ref.current?.scrollToColumn("day-6/room-5", { inline: "start" })}>
          <Bi en="scrollToColumn('day-6/room-5')" ko="Day 6 / Room 5 열로 스크롤" />
        </button>
      </div>
      <Example
        note={{
          en: "12,096-cell 2D virtualized table with drag move, bottom resize handle, and imperative scroll buttons (`scrollToTime`, `scrollToNow`, `scrollToColumn`). Sticky row/column headers stay pinned as you scroll.",
          ko: "12,096셀 2차원 가상화 표에서 드래그 이동·길이 조절과 명령형 스크롤 버튼(`scrollToTime`, `scrollToNow`, `scrollToColumn`)을 시험합니다. 스크롤해도 가로/세로 고정 헤더가 유지됩니다.",
        }}
        ref={ref}
        columns={wide}
        items={items}
        {...DAY}
        now="12:00"
        frameHeight={520}
        onItemMove={onEdit}
        onItemResize={onEdit}
        footer={log}
      />
    </div>
  );
}

export const VirtualizedEditing: Story = {
  name: "2D virtualized editing & imperative scroll",
  render: () => <VirtualizedEditingDemo />,
};

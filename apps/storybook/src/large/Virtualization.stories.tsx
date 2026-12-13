import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { dayRoomColumns, leafIds, makeBookings, roomColumns } from "../data";
import { Example } from "../helpers";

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
      note="Above the 1,500-cell threshold, so virtualization turns on by itself. Scroll: the scrollbar should not jump and rows should keep their height."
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
      note="Below the threshold: everything is rendered (no .et-find elements, every row in the DOM)."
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
      note="Scroll sideways too: only nearby columns are rendered, and row heights do not change while scrolling sideways."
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
        note="Card text wraps, so off-screen rows are estimates. The scrollbar may adjust while scrolling, but the content must not jump, and scrolling sideways must not change row heights."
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
      note="No scrolling box: the page itself scrolls. Virtualization follows the window scroll."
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
      note="Same 1,728 cells with virtualization off, for comparison (everything rendered)."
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
      note="Cells and cards are buttons. Tab into the table (focus starts on the 12:00 row, the current time), then use the arrow keys, Page Up/Down and Ctrl+Home/End: focus stays on the cell even when it moves far outside the rendered rows. Screen readers read the cell as “Mon, Room 1, 12:00”."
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

# React component API

[한국어](./api.ko.md)

Everything `<ElasticTimetable>` takes, how it behaves with the keyboard and with screen readers, how large tables are rendered, and the framework-free layout engine underneath. Every case named here has a live story in [Storybook](https://blueheart0.github.io/elastic-timetable/storybook/).

## Usage

```tsx
import { ElasticTimetable } from "@blueheart0/elastic-timetable-react";
import "@blueheart0/elastic-timetable-react/styles.css";

const columns = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];

const items = [
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2 },
  { id: "3", column: "b", start: "09:10", end: "09:20", title: "Lee · Review" },
];

export function Schedule() {
  return (
    <ElasticTimetable
      items={items}
      columns={columns}
      start="09:00"
      end="18:00"
      step={10}
      mode="start"
      now={new Date()}
      onItemClick={(item) => console.log(item)}
      onCellClick={({ column, start }) => console.log(column, start)}
      renderItem={({ item }) => <strong>{item.title}</strong>}
    />
  );
}
```

Nested columns:

```ts
const columns = [
  {
    id: "mon",
    label: "Mon",
    children: [
      { id: "mon/a", label: "Room A" },
      { id: "mon/b", label: "Room B" },
    ],
  },
  { id: "tue", label: "Tue", children: [{ id: "tue/a", label: "Room A" }] },
];
// items then use leaf ids: { column: "mon/a", ... }
```

## Props

| Prop                   | Type                                         | Default                     |                                                                       |
| ---------------------- | -------------------------------------------- | --------------------------- | --------------------------------------------------------------------- |
| `items`                | `TimetableItem[]`                            | —                           | `{ id, column, start, end, order? }` plus any fields you need         |
| `columns`              | `ColumnDef[]`                                | —                           | `{ id, label?, width?, minWidth?, children? }`                        |
| `start` / `end`        | `TimeInput`                                  | —                           | Visible range (end is exclusive)                                      |
| `step`                 | `number`                                     | —                           | Row size in minutes                                                   |
| `mode`                 | `"start" \| "repeat"`                        | `"start"`                   | How items covering several rows are shown                             |
| `minLines`             | `number`                                     | `1`                         | Minimum lines per row                                                 |
| `maxBarLanes`          | `number`                                     | `Infinity`                  | Max duration-bar lanes per column in `"start"` mode (`0`: hide)       |
| `nextDayColumn`        | `(columnId) => string \| undefined \| false` | same position in next group | Where the after-midnight part of an overnight item continues          |
| `now`                  | `TimeInput \| null`                          | —                           | Highlights the row containing this time                               |
| `renderItem`           | `({ item, placement }) => ReactNode`         | `item.title` or `item.id`   | Card content                                                          |
| `itemClassName`        | `(item) => string \| undefined`              | —                           | Extra classes on an item's cards and duration bar                     |
| `cellClassName`        | `(cell, column) => string \| undefined`      | —                           | Extra classes on a body cell (see `isCellDisabled`)                   |
| `renderTime`           | `(row) => ReactNode`                         | `"HH:mm"`                   | Time label                                                            |
| `renderColumnHeader`   | `(cell) => ReactNode`                        | `cell.label`                | Header content                                                        |
| `onItemClick`          | `(item, placement, info) => void`            | —                           | Makes cards buttons; `info` has `anchor`, `point`, `via`              |
| `onItemContextMenu`    | `(item, placement, info) => void`            | —                           | Right click, ContextMenu key, Shift+F10 on an item                    |
| `onItemMove`           | `(event) => void`                            | —                           | Drag / keyboard move; you write the values back                       |
| `onItemResize`         | `(event) => void`                            | —                           | Resize handles / Shift+Space / Alt+Shift+Space; same event            |
| `resizeEdges`          | `"end" \| "start" \| "both"`                 | `"end"`                     | Which card edge(s) expose resize handles (`start`, `end`, `both`)     |
| `canDropItem`          | `(event) => DropResult`                      | —                           | Return `false` or a refusal reason string while dragging              |
| `canDragItem`          | `(item, kind) => boolean`                    | —                           | Return `false` to lock an item                                        |
| `isCellDisabled`       | `(cell, column) => boolean`                  | —                           | Disables empty-cell clicks and refuses drops/selections over the cell |
| `onRangeSelect`        | `(event: RangeSelectEvent) => void`          | —                           | Drag across empty space or Shift+Arrow + Enter/Space to select a slot |
| `canSelectRange`       | `(event: RangeSelectEvent) => DropResult`    | —                           | Return `false` or a reason string to refuse a selected range          |
| `onExternalDrop`       | `(event: ExternalDropEvent) => void`         | —                           | Accept HTML5 `DragEvent` drops from outside the timetable             |
| `canDropExternal`      | `(event: ExternalDropEvent) => DropResult`   | —                           | Return `false` or a reason string while hovering an external drag     |
| `externalDropDuration` | `number \| ((dt: DataTransfer) => number)`   | `step`                      | Preview & drop duration in minutes for external drags                 |
| `ref`                  | `Ref<ElasticTimetableHandle>`                | —                           | `focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn`          |
| `getDragMessage`       | `(message) => string`                        | English                     | Screen-reader text of the keyboard move                               |
| `onCellClick`          | `({ column, row, start, end }) => void`      | —                           | Makes empty cell space a button                                       |
| `getCellLabel`         | `(cell, column) => string`                   | groups, label, `HH:mm`      | Accessible name of a cell button                                      |
| `timeColumnLabel`      | `string`                                     | `"Time"`                    | Screen-reader text of the top-left header                             |
| `aria-label`           | `string`                                     | `"Timetable"`               | Accessible name of the table                                          |
| `virtualize`           | `"auto" \| boolean`                          | `"auto"`                    | Render only rows/columns near the viewport (see below)                |
| `virtualizeThreshold`  | `number`                                     | `1500`                      | Body cells from which `"auto"` turns virtualization on                |
| `findInPage`           | `boolean`                                    | `true`                      | Keep Ctrl+F working for rows/columns not rendered                     |
| `getItemText`          | `(item) => string`                           | `item.title` or `item.id`   | Item text that find in page searches while not rendered               |

> **Note on `renderItem`:** In interactive tables (`onItemClick`, `onItemMove`, etc.), the card itself is rendered as a `<button>`. Do not nest interactive elements such as `<button>` or `<a href>` inside `renderItem`; open popovers or secondary actions from `onItemClick` or `onItemContextMenu` instead.

## Keyboard and screen readers

With `onItemClick`, `onItemMove` or `onCellClick` (or the other item handlers) the table becomes a `role="grid"` with a single Tab stop. The arrow keys move
through a cell's cards and on into the next row or column, Home / End go to the start or end of the row,
Ctrl+Home / Ctrl+End to the corners, and Page Up / Page Down move 10 rows; Enter or Space activates. In a virtualized
table the focused row is always rendered and scrolled into view. Cell buttons are named after the column's groups,
the column and the time (`"Mon, Room A, 09:00"`, change it with `getCellLabel`), and each card starts with its time
range for screen readers. Group headers span their columns (`aria-colspan`), so a cell is read under the right day
and column, also in a virtualized table, and the row of `now` is marked `aria-current="time"`. Without click handlers
the table is a plain `role="table"`.

Moving with the keyboard (with `onItemMove` / `onItemResize`): Space picks up the focused item, the arrow keys
(Page Up / Page Down for 10 rows) choose the target, Space or Enter drops it, Escape cancels, Shift+Space resizes
the end edge (and Alt+Shift+Space resizes the start edge when `resizeEdges` includes `"start"`). With `onItemClick`
set, Enter still clicks the item. Each step is announced through a live region (including any refusal reason);
change the text with `getDragMessage`. The context menu key and Shift+F10 call `onItemContextMenu`. Inside a
`dir="rtl"` container, Left and Right arrow keys reverse to match visual order.

## Moving and resizing items

Pass `onItemMove` to let people drag a card to another row or column, and `onItemResize` to resize items by pointer
or keyboard (`resizeEdges` defaults to `"end"`; pass `"start"` or `"both"` to enable top-edge handles as well). The
table never changes `items` (controlled): it reports the new values and you write them back.

```tsx
const [items, setItems] = useState(initialItems);
const apply = (e: ItemChangeEvent<MyItem>) =>
  setItems((list) =>
    list.map((x) => (x.id === e.item.id ? { ...x, column: e.column, start: e.start, end: e.end } : x)),
  );

<ElasticTimetable
  items={items}
  columns={columns}
  start="09:00"
  end="18:00"
  step={30}
  onItemMove={apply}
  onItemResize={apply}
  resizeEdges="both"
  canDropItem={(e) => (e.column === "closed" ? "Closed room" : true)} /* false or a string refuses the target */
  canDragItem={(item) => !item.locked} /* keep it stable, like renderItem */
  onRangeSelect={(e) => openCreateModal(e)}
  onExternalDrop={(e) => addFromPalette(e)}
/>;
```

The event has `kind` (`"move"` or `"resize"`), optional `edge` (`"start"` or `"end"` when resizing), `item`,
`placement` (the grabbed card), `column`, `start`, `end`,
`previous` (the same values before) and `via` (`"pointer"` or `"keyboard"`). `start` and `end` are minutes since
00:00 in the form of `TimetableItem`: `end` below `start` means the item runs past midnight, and `1440` is 24:00.
Convert them for your own data: `formatMinutes(e.start)` for `"HH:mm"`; for a `Date`, add `e.startOnAxis` minutes to
the column's date at 00:00 (`startOnAxis` and `endOnAxis` do not wrap, which matters on an axis past midnight).

How the special cases behave:

- A move keeps the item's length and its minutes inside the row (09:05 moved one row down is 09:35 with a 30-minute
  step). The start stays on the axis; the end may run past midnight as an item may, but a move that would cut
  the end off is refused (`allowed` is false: red preview, nothing is reported). That is the case when it runs past the
  axis end and no next-day column shows the rest. An item that is already cut off may stay so.
- A resize snaps the moved edge (`"end"` or `"start"`) to a row boundary (below 24 hours). Handles appear on the
  matching cards according to `resizeEdges`: `.et-resize-handle--start` on the first unclipped card and
  `.et-resize-handle--end` on the last unclipped card (in `"repeat"` mode, the first / last card respectively;
  `.et-card--resize-both` adjusts coarse touch targets to 28% per edge). The part of an overnight item in the next
  day's column keeps its end handle and resizes the end in that day.
- The part carried over into the next day's column cannot be moved, only resized.
- Dragging near the edge of a scroll container scrolls it, and a virtualized table keeps the dragged card rendered.
  Reading the pointer and the container's edges is input handling only; cards are still placed by CSS Grid.
- Letting go outside the body of the table (below it, on the header, on another element) cancels the drag, and the
  preview disappears while the pointer is there.
- The drop preview is an `.et-drop` grid item (`.et-drop--refused` when `canDropItem` returns `false` or a reason
  string; the reason renders in `.et-drop-reason` and is passed to `getDragMessage` as `message.reason`).
- With `onRangeSelect`, dragging across empty cells in one column—or pressing `Shift+ArrowUp`/`ArrowDown` then
  `Enter`/`Space`—draws an `.et-select` preview and emits `{ column, columnIndex, start, end, via }` without firing
  `onCellClick`. Disabled cells and `canSelectRange` (`boolean | string`) refuse invalid ranges.
- With `onExternalDrop`, HTML5 `DragEvent` drags from outside elements preview a slot sized by
  `externalDropDuration` (minutes or `(dataTransfer) => number`, default `step`), honor `isCellDisabled` and
  `canDropExternal` (`boolean | string`), and pass `{ column, columnIndex, row, start, end, dataTransfer }` on drop.
- Under `dir="rtl"` and `@media print`: CSS logical properties mirror columns, sticky time labels, duration bars, and
  `scrollToColumn` cleanly for RTL, while printing switches to a light scheme, unsticks headers, and hides interactive
  handles and previews.
- A press that moves less than 4 px stays a click. On touch screens, holding a card for 0.4 s picks it up (it gets
  the class `et-card--armed`) and the next movement drags it; a finger that moves before that scrolls the table. The
  resize handle drags at once. Releasing a held card without moving calls `onItemContextMenu` (when set).
- Update `items` in the same event handler (a plain `setState`). If you update later, for example after a request,
  the card jumps back for a moment; apply the change first and undo it with `e.previous` when the request fails:

```tsx
const applyWithRollback = async (e: ItemChangeEvent<MyItem>) => {
  const patch = (next: Pick<ItemChangeEvent<MyItem>, "column" | "start" | "end">) =>
    setItems((list) => list.map((x) => (x.id === e.item.id ? { ...x, ...next } : x)));
  patch({ column: e.column, start: e.start, end: e.end });
  try {
    await saveBooking(e.item.id, { column: e.column, start: e.start, end: e.end });
  } catch {
    patch(e.previous);
  }
};
```

Pass a `ref` to call imperative helpers on `ElasticTimetableHandle` (`focusItem`, `scrollToTime`, `scrollToNow`, and `scrollToColumn`, each returning `true` when the target exists):

```tsx
const table = useRef<ElasticTimetableHandle>(null);

<ElasticTimetable ref={table} onItemClick={(item) => openModal(item, () => table.current?.focusItem(item.id))} />;

table.current?.scrollToNow({ block: "center" });
table.current?.scrollToTime("14:00", { block: "start", behavior: "smooth" });
table.current?.scrollToColumn("room-b", { inline: "nearest" });
```

To open a menu or modal for an item, use `onItemClick` and `onItemContextMenu`. Their third argument has `anchor`
(the card, to attach a popover to and to return focus to), `point` (viewport position of the pointer, `null` from
the keyboard) and `via`:

```tsx
<ElasticTimetable
  onItemClick={(item, _p, info) => openModal(item, info.anchor)}
  onItemContextMenu={(item, _p, info) => openMenu(item, info.point ?? info.anchor.getBoundingClientRect())}
/>;
```

## Dates and date libraries

Times can be given as `Date` objects (local wall-clock time), as dayjs or Moment objects (their `hour()` and `minute()`
are read, so `dayjs.utc()` and `dayjs.tz()` keep their own time zone), as date-fns results (they are `Date`s), and as
Temporal or Luxon objects. Only the time of day counts: the date of an item is decided by its column.

Move and resize events hand back minutes. To store them as the same kind of value your items use:

```ts
import { minutesToDate, splitMinutes } from "@blueheart0/elastic-timetable-react";

const day = new Date(2026, 11, 1); // the date of the item's column
const apply = (e: ItemChangeEvent<Booking>) => {
  // Date: use startOnAxis / endOnAxis, so an end after midnight lands on the next day.
  const start = minutesToDate(day, e.startOnAxis);
  const end = minutesToDate(day, e.endOnAxis);
  // dayjs: dayjs(start), dayjs(end); date-fns: start and end are already Dates.
  // Strings: formatMinutes(e.start), formatMinutes(e.end). Temporal: Temporal.PlainTime.from(splitMinutes(e.start)).
};
```

`minutesToDate` counts wall-clock minutes from midnight, so a day with a DST change keeps the times you see in the
table. Adding minutes with `addMinutes` or `dayjs().add(n, "minute")` counts elapsed time instead and can be an hour off
on those days. dayjs and date-fns are not dependencies of the package.

## Large tables

From 1,500 body cells (rows × leaf columns) the table renders only the rows and columns near the visible area.
Placement is still CSS Grid: rows that are not rendered keep a grid track sized from their line count, and rows that
have been on screen keep their real height, so the scrollbar settles on the real size without the content jumping.
Works with any scrolling ancestor, including the page. Rows keep their full-table height when scrolling sideways, and
find in page still finds items that are not rendered (via `hidden="until-found"`, see `getItemText`). Pass
`virtualize={false}` to always render everything or `virtualize` to always virtualize. Measurements and limits:
[docs/performance.md](./performance.md).

## Theming and dark mode

Set `--et-*` custom properties on `.et` or any parent. Dark mode follows the OS by default; use the class
`et--light` / `et--dark`, or `--et-color-scheme: light | dark` on a parent to follow your app's own theme switch.

```css
.my-schedule {
  --et-line-height: 1.5rem;
  --et-column-min-width: 12rem;
  --et-card-bg: light-dark(#fff3bf, #3d2e00); /* one value per color scheme */
  --et-bar: #f59f00;
}
[data-theme="dark"] {
  --et-color-scheme: dark;
}
```

Every variable, its light and dark default, and what is layout rather than theme:
[docs/theming.md](./theming.md). Themes from [Astryx](https://github.com/facebook/astryx), each light
and dark: `themes/astryx.css` (class `et-theme-astryx`) follows an Astryx app's live tokens, and the presets
`themes/astryx-neutral.css`, `themes/astryx-y2k.css`, `themes/astryx-matcha.css` bring the same look to apps
without Astryx. Styling single parts, render functions, cascade layers, Tailwind and CSS Modules:
[docs/customizing.md](./customizing.md).

## Using the core directly

```ts
import { computeLayout } from "@blueheart0/elastic-timetable";

const layout = computeLayout(items, columns, {
  start: "09:00",
  end: "18:00",
  step: 10,
  mode: "start",
  maxBarLanes: 3,
});
layout.rows; // [{ index, start, end, lines }]  — `lines` is the row height in items
layout.placements; // cards { row, line, columnIndex, ... } and bars { rowStart, rowEnd, lane, ... }
layout.hiddenBars; // count of duration bars omitted per column by `maxBarLanes`
layout.skipped; // items outside the range or in unknown columns
```

Need React 18, Vue, Svelte, or plain DOM? Pass those placements directly into CSS Grid without depending on `@blueheart0/elastic-timetable-react`:

```ts
const grid = document.querySelector<HTMLElement>("#schedule")!;
grid.style.display = "grid";
grid.style.gridTemplateColumns = `4.5rem repeat(${layout.columns.length}, minmax(9rem, 1fr))`;

for (const p of layout.placements) {
  if (p.kind !== "card") continue;
  const card = document.createElement("div");
  card.style.gridRow = String(layout.headerRowCount + p.row + 1);
  card.style.gridColumn = String(p.columnIndex + 2);
  card.textContent = p.itemId;
  grid.append(card);
}
```

### Exported TypeScript types

- **Core (`@blueheart0/elastic-timetable`)**: `ColumnDef` (`width`, `minWidth`), `LeafColumn`, `ResizeEdge` (`"start" | "end"`, accepted by `resizeSpan(..., { edge })`), `TimetableItem`, `LayoutOptions`, `TimetableLayout`, `Placement`, `CardPlacement`, `BarPlacement`, `Row`, `HeaderCell`.
- **React (`@blueheart0/elastic-timetable-react`)**: `ElasticTimetableProps`, `ElasticTimetableHandle`, `ScrollToOptions`, `ItemChangeEvent`, `ResizeEdges` (`"end" | "start" | "both"`), `DropResult` (`boolean | string`), `DragMessage`, `RangeSelectEvent`, `ExternalDropEvent`, `CellInfo`, `RenderItemContext`, `ItemActionInfo`.

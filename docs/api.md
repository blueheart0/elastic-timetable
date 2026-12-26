# React component API

[한국어](./api.ko.md)

Every prop, keyboard and screen-reader behavior, move/resize flow, virtualization option, and direct core usage for `<ElasticTimetable>`. Interactive examples for every feature live in [Storybook](https://blueheart0.github.io/elastic-timetable/storybook/).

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
    <div className="et-snap-scroller">
      <ElasticTimetable
        items={items}
        columns={columns}
        start="09:00"
        end="18:00"
        step={10}
        mode="start"
        now={new Date()}
        responsive="snap"
        onItemClick={(item) => console.log(item)}
        onCellClick={({ column, start }) => console.log(column, start)}
        renderItem={({ item }) => <strong>{item.title}</strong>}
      />
    </div>
  );
}
```

![Three bookings at 09:00 in Studio A expand the 09:00 row across all rooms (auto-switches in dark mode)](./images/timetable-light.png)

When nesting columns (such as days × rooms), items reference leaf column `id` values.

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
// Item: { column: "mon/a", ... }
```

## Props

### Data and time axis

| Prop            | Type                  | Default                   | Description                                                                              |
| --------------- | --------------------- | ------------------------- | ---------------------------------------------------------------------------------------- |
| `items`         | `TimetableItem[]`     | —                         | `{ id, column, start, end, order? }` plus custom fields                                  |
| `columns`       | `ColumnDef[]`         | —                         | `{ id, label?, width?, minWidth?, pinned?: ColumnPin, children? }`                       |
| `start` / `end` | `TimeInput`           | —                         | Visible axis range (`end` exclusive)                                                     |
| `step`          | `number`              | —                         | Row duration in minutes                                                                  |
| `mode`          | `"start" \| "repeat"` | `"start"`                 | Multi-row item display mode                                                              |
| `minLines`      | `number`              | `1`                       | Minimum stacked lines per row                                                            |
| `maxBarLanes`   | `number`              | `Infinity`                | Max duration-bar lanes per column in `"start"` mode (`0` hides bars)                     |
| `nextDayColumn` | `NextDayColumnOption` | Next group, same position | Function that maps overnight carry-over to a target column. `false` disables carry-over. |
| `now`           | `TimeInput \| null`   | —                         | Highlights the row containing this time                                                  |
| `nowIndicator`  | `"row" \| "line"`     | `"row"`                   | Highlights row background (`"row"`) or draws proportional line (`"line"`)                |
| `timeAdapter`   | `TimeAdapter`         | `defaultTimeAdapter`      | Parses time inputs and formats built-in time labels and ranges.                          |

For members and recipes, see [Time formatting and `TimeAdapter`](#time-formatting-and-timeadapter).

### Rendering and cell styling

| Prop                        | Type                                                        | Default                      | Description                                                                                |
| --------------------------- | ----------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------ |
| `backgroundRanges`          | `readonly BackgroundRange[]`                                | —                            | Declarative `business` / `break` / `blocked` / `custom` bands                              |
| `collapseEmptyRanges`       | `boolean \| number`                                         | —                            | Collapses empty runs (`true` = 2+ rows) and collapsible bands                              |
| `renderCollapsedRange`      | `(range: CollapsedRangeSummary) => ReactNode`               | `defaultCollapsedRangeLabel` | Custom label content inside `.et-collapsed-toggle` button                                  |
| `onCollapsedRangeToggle`    | `(range: CollapsedRangeSummary, expanded: boolean) => void` | —                            | Fired when expanding a collapsed range summary row                                         |
| `collapsedGroupIds`         | `readonly string[]`                                         | —                            | Controls which column groups are collapsed.                                                |
| `defaultCollapsedGroupIds`  | `readonly string[]`                                         | —                            | Sets the initial collapsed group IDs in uncontrolled mode.                                 |
| `onCollapsedGroupIdsChange` | `(ids: string[]) => void`                                   | —                            | Receives the next list of IDs when a group is toggled.                                     |
| `responsive`                | `"none" \| "snap" \| "compact"`                             | `none`                       | `snap` enables column snapping. `compact` also reduces spacing on small screens.           |
| `activeItemId`              | `string \| null`                                            | —                            | Controlled highlight on all cards and bars of an item (`--active`)                         |
| `renderItem`                | `({ item, placement }) => ReactNode`                        | `item.title` or `item.id`    | Card content renderer                                                                      |
| `itemClassName`             | `(item) => string \| undefined`                             | —                            | Extra class on an item's cards and duration bar                                            |
| `cellClassName`             | `(cell, col) => string \| undefined`                        | —                            | Extra class on a body cell (pairs well with `isCellDisabled`)                              |
| `renderTime`                | `(row) => ReactNode`                                        | `"HH:mm"`                    | Time-axis label renderer                                                                   |
| `renderColumnHeader`        | `(cell, meta: ColumnHeaderMeta) => ReactNode`               | `cell.label` (+ `+N` badge)  | Header renderer; `meta` has `{ barLanes, hiddenBars, itemCount, totalMinutes, occupancy }` |
| `renderColumnFooter`        | `(column: LeafColumn, meta: ColumnHeaderMeta) => ReactNode` | —                            | Sticky summary footer cell renderer per leaf column                                        |
| `columnFooterLabel`         | `string`                                                    | `"Summary"` (sr-only)        | Row header text for `.et-row--footer`                                                      |

> **Note:** In interactive tables (`onItemClick`, `onItemMove`, etc.), each card renders as a `<button>`. Do not nest `<button>` or `<a href>` inside `renderItem`; open menus or secondary actions via `onItemClick` and `onItemContextMenu` instead.

### Interaction and editing

| Prop                   | Type                                            | Default | Description                                                          |
| ---------------------- | ----------------------------------------------- | ------- | -------------------------------------------------------------------- |
| `onItemClick`          | `(item, placement, info) => void`               | —       | Makes cards buttons (`info`: `anchor`, `point`, `via`)               |
| `onItemDoubleClick`    | `(item, placement, info) => void`               | —       | Double click on a card (ignores resize handles)                      |
| `onItemContextMenu`    | `(item, placement, info) => void`               | —       | Right click, `ContextMenu` key, or `Shift+F10`                       |
| `onItemHover`          | `(item \| null, placement \| null) => void`     | —       | Pointer hover changes on cards or duration bars (ignores touch)      |
| `onItemMove`           | `(event) => void`                               | —       | Pointer/keyboard move callback (controlled)                          |
| `selectedIds`          | `readonly string[] \| ReadonlySet<string>`      | —       | Controlled selected item ids (`.et-card--selected`, `data-selected`) |
| `onSelectionChange`    | `(ids, event: SelectionChangeEvent<T>) => void` | —       | Enables multi-select & `aria-multiselectable="true"` on grid         |
| `onItemsMove`          | `(event: BatchItemMoveEvent<T>) => void`        | —       | Batch move callback (also moves single items without `onItemMove`)   |
| `canDropItems`         | `(event: BatchItemMoveEvent<T>) => DropResult`  | —       | Batch drop guard (e.g. with `findOverlappingItems`)                  |
| `onItemResize`         | `(event) => void`                               | —       | Resize handle or keyboard resize callback (`ItemChangeEvent`)        |
| `onItemReorder`        | `(event: ItemReorderEvent<T>) => void`          | —       | Same-cell drag or `Alt+ArrowUp/Down` stacking `order` callback       |
| `canReorderItem`       | `(event: ItemReorderEvent<T>) => DropResult`    | —       | Return `false` or a reason string to refuse a reorder position       |
| `resizeEdges`          | `"end" \| "start" \| "both"`                    | `"end"` | Card edge(s) exposing resize handles                                 |
| `canDropItem`          | `(event) => DropResult`                         | —       | Return `false` or a refusal reason string while dragging             |
| `canDragItem`          | `(item, kind) => boolean`                       | —       | Return `false` to lock an item                                       |
| `isCellDisabled`       | `(cell, column) => boolean`                     | —       | Blocks empty-cell clicks and refuses drops/selections                |
| `onRangeSelect`        | `(event: RangeSelectEvent) => void`             | —       | Empty-cell drag or `Shift+Arrow` range selection                     |
| `canSelectRange`       | `(event: RangeSelectEvent) => DropResult`       | —       | Return `false` or a reason string to refuse a range selection        |
| `onExternalDrop`       | `(event: ExternalDropEvent) => void`            | —       | Accepts HTML5 `DragEvent` drops from outside                         |
| `canDropExternal`      | `(event: ExternalDropEvent) => DropResult`      | —       | Return `false` or a reason string during external drag hover         |
| `externalDropDuration` | `number \| ((dt) => number)`                    | `step`  | Preview and drop duration (minutes) for external drags               |
| `onCellClick`          | `(cell) => void`                                | —       | Makes empty cell space a button (`{ column, row, start, end }`)      |
| `onCellDoubleClick`    | `(cell) => void`                                | —       | Double click on an empty cell button (skipped on disabled cells)     |
| `onHeaderClick`        | `(cell, info: HeaderActionInfo) => void`        | —       | Clickable header button with `meta` (keeps `role="table"` alone)     |
| `resizableColumns`     | `boolean`                                       | `false` | Adds trailing resize handles on leaf column headers                  |
| `onColumnResize`       | `(event: ColumnResizeEvent) => void`            | —       | Controlled leaf column width resize callback (`applyColumnResize`)   |
| `onColumnReorder`      | `(event: ColumnReorderEvent) => void`           | —       | Sibling leaf column drag / `Alt+ArrowLeft/Right` reorder callback    |
| `canReorderColumn`     | `(event: ColumnReorderEvent) => DropResult`     | —       | Return `false` or a reason string to refuse a column reorder         |
| `ref`                  | `Ref<ElasticTimetableHandle>`                   | —       | `focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn`         |

### Virtualization and accessibility

| Prop                  | Type                         | Default                    | Description                                                                                      |
| --------------------- | ---------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------ |
| `virtualize`          | `"auto" \| boolean`          | `"auto"`                   | Render only rows and columns near the viewport                                                   |
| `virtualizeThreshold` | `number`                     | `1500`                     | Body cell count at which `"auto"` enables virtualization                                         |
| `findInPage`          | `boolean`                    | `true`                     | Keep `Ctrl+F` working for unrendered rows and columns                                            |
| `getItemText`         | `(item) => string`           | `item.title` or `item.id`  | Searchable text used for off-screen find in page                                                 |
| `messages`            | `Partial<TimetableMessages>` | `enMessages`               | Built-in or partial i18n message bundle (`enMessages`, `koMessages`, `jaMessages`, `arMessages`) |
| `getDragMessage`      | `(message) => string`        | `messages.dragMessage`     | Screen-reader announcements for keyboard editing                                                 |
| `getCellLabel`        | `(cell, column) => string`   | groups, label, time        | Accessible name for empty-cell buttons                                                           |
| `timeColumnLabel`     | `string`                     | `messages.timeColumnLabel` | Screen-reader label for the top-left corner header                                               |
| `aria-label`          | `string`                     | `messages.tableLabel`      | Accessible name of the table                                                                     |

## Keyboard and screen readers

Without click or edit handlers the table renders as `role="table"`. Passing `onItemClick`, `onItemMove`, `onCellClick`, or other handlers upgrades it to a single Tab-stop `role="grid"` (roving tabindex).

### Keyboard shortcuts

| Key                                    | Navigation mode                              | Keyboard move / resize mode                |
| -------------------------------------- | -------------------------------------------- | ------------------------------------------ |
| `ArrowUp` / `ArrowDown`                | Move across targets and rows                 | Shift target row up or down                |
| `ArrowLeft` / `ArrowRight`             | Move between columns (mirrors in RTL)        | Shift target column (mirrors in RTL)       |
| `Page Up` / `Page Down`                | Jump 10 rows                                 | Jump target 10 rows                        |
| `Home` / `End`                         | First / last column in the row               | —                                          |
| `Ctrl` / `Cmd` + `Home` / `End`        | Table corners                                | —                                          |
| `Space`                                | Activate or pick up item to move             | Drop item at target                        |
| `Enter`                                | Activate item or cell                        | Drop item (clicks if `onItemClick` is set) |
| `Shift+Space`                          | Start end-edge resize                        | —                                          |
| `Alt+Shift+Space`                      | Start start-edge resize (`"start"`/`"both"`) | —                                          |
| `Alt+ArrowUp` / `ArrowDown`            | Reorder card inside same cell                | —                                          |
| `Alt+ArrowLeft` / `ArrowRight`         | Reorder leaf column header (mirrors in RTL)  | —                                          |
| `ArrowLeft` / `ArrowRight` (on handle) | Resize column width (`Shift` for 48px step)  | —                                          |
| `Shift+ArrowUp` / `ArrowDown`          | Extend range selection on empty cells        | —                                          |
| `Ctrl`/`Cmd`+`A`                       | Select all items (`onSelectionChange`)       | —                                          |
| `Ctrl`/`Cmd`+`Space`                   | Toggle selection on focused card             | —                                          |
| `Shift+Enter`                          | Select visual range to focused card          | —                                          |
| `Escape`                               | Clear selection (when idle)                  | Cancel move, resize, or range selection    |
| `ContextMenu` / `Shift+F10`            | Call `onItemContextMenu`                     | —                                          |

### ARIA and RTL details

- Empty-cell buttons are named from group labels, column label, and start time (e.g. `"Mon, Room A, 09:00"`, customizable via `getCellLabel`).
- Each card starts with its time range for screen readers, and stacked cards inside a body or pinned-top cell are wrapped in `role="list"` / `role="listitem"` with `aria-posinset` and `aria-setsize`.
- Group headers expose `aria-colspan` and `aria-rowspan` so cells stay properly associated even when virtualized.
- The `now` row's time label and body cells carry `aria-current="time"`.
- In virtualized tables, the focused row and column remain rendered and scroll into view automatically.
- Each keyboard edit step, pinned-band move, column resize/reorder, and refusal reason announces through a live region. Pass `messages={koMessages}` / `messages={jaMessages}` / `messages={arMessages}` / `messages={enMessages}` (or a partial `TimetableMessages` override) to localize every built-in label and live-region announcement at once; explicit props such as `aria-label`, `timeColumnLabel`, `pinnedTopLabel`, `columnFooterLabel`, and `getDragMessage` take precedence.
- Inside `dir="rtl"`, arrow keys, layout direction, and virtualization offsets mirror automatically.

## Moving and resizing items

Pass `onItemMove` to drag cards across rows and columns, and `onItemResize` for pointer/keyboard resizing (`resizeEdges` defaults to `"end"`; pass `"start"` or `"both"` for top-edge handles). The table is strictly controlled: it reports proposed values and never mutates `items`.

![Dragging a card, refusal reason (.et-drop-reason), resizing an edge, and range selection](./images/api-editing-en.gif)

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
  onItemReorder={(e) => setItems((list) => applyItemReorder(list, e))}
  canReorderItem={(e) => (e.toIndex === 0 ? "Slot #1 pinned" : true)}
  resizeEdges="both"
  canDropItem={(e) => (e.column === "closed" ? "Closed room" : true)}
  canDragItem={(item) => !item.locked}
  onRangeSelect={(e) => openCreateModal(e)}
  onExternalDrop={(e) => addFromPalette(e)}
/>;
```

### `ItemChangeEvent` fields

| Field                       | Type / description                                                       |
| --------------------------- | ------------------------------------------------------------------------ |
| `kind`                      | `"move"` or `"resize"`                                                   |
| `edge`                      | `"start"` or `"end"` when resizing                                       |
| `item` / `placement`        | Source item and its placement before the change                          |
| `column`                    | Proposed leaf column ID                                                  |
| `start` / `end`             | Minutes since `00:00` (`end < start` means overnight; `1440` is `24:00`) |
| `startOnAxis` / `endOnAxis` | Unwrapped axis minutes for overnight-safe `Date` conversion              |
| `previous`                  | Previous `{ column, start, end }` for rollback                           |
| `via`                       | `"pointer"` or `"keyboard"`                                              |

### Move, resize, and refusal rules

- **Same-cell reordering:** `onItemReorder` emits `ItemReorderEvent<T>` (`item`, `placement`, `column`, `columnIndex`, `row`, `start`, `end`, `fromIndex`, `toIndex`, `orderedIds`, `beforeItemId`, `afterItemId`, `via`) and displays `.et-drop-line` with zero layout shift. Pass `applyItemReorder(items, e)` to assign sequential `order` values (`0, 1, 2, ...`). Dragging outside the cell seamlessly switches to `onItemMove` (or refuses in reorder-only mode). Use `Alt+ArrowUp` / `Alt+ArrowDown` anytime or `Space` + `ArrowUp` / `ArrowDown` when `onItemMove` is unset.
- **Sticky pinned top band & bidirectional drag:** Pass `pinnedTopItems` (or `[]` to keep an empty drop band) to render a sticky row above the timed body rows, labeled by `pinnedTopLabel` (default `"All day"`). Use `onItemMoveToPinnedTop` / `canMoveToPinnedTop` to move timed cards up into the band (or press `ArrowUp` from row 0 during keyboard drag), `onPinnedTopItemSchedule` / `canScheduleFromPinnedTop` to drag pinned items down into timed slots (duration resolved from `item.duration`, `pinnedTopDropDuration`, or `step`), and `onPinnedTopItemMove` / `canMovePinnedTopItem` with `applyPinnedTopMove` to reorder inside a column (`Alt+ArrowUp`/`ArrowDown`) or move across columns. Pinned cards keep `data-pinned-item` isolated from body `data-item` queries, and all leaf columns remain mounted in the pinned row even under horizontal virtualization.
- **Offset preservation:** Moving preserves duration and in-row offset (`09:05` down one 30-minute row lands on `09:35`).
- **Axis bounds and carry-over:** Starts stay inside the axis; moves clipping past the axis with no next-day column are refused (`allowed: false`). Carried-over overnight fragments cannot move and can only resize that day's end edge.
- **Resize handles:** Resizing snaps the moved edge to a row boundary under 24 hours. `.et-resize-handle--start` attaches to the first unclipped card and `.et-resize-handle--end` to the last (`.et-card--resize-both` sets coarse touch targets to 28% per edge).
- **Refusal reasons and disabled cells:** Returning `false` or a string from `canDropItem` marks previews with `.et-drop--refused`, displays the text in `.et-drop-reason`, and passes `message.reason` to `getDragMessage`. `isCellDisabled` blocks clicks, drops, resizes, and range selections on or across disabled cells.
- **Range selection and external drops:** `onRangeSelect` emits `{ column, columnIndex, start, end, via }` from empty-cell drags or `Shift+ArrowUp/Down` + `Enter/Space` (guarded by `canSelectRange`). `onExternalDrop` previews HTML5 drags sized by `externalDropDuration` (default `step`) and emits `{ column, columnIndex, row, start, end, dataTransfer }`.
- **Pointer, touch, RTL, and print:** Presses moving under `4px` stay clicks; releasing outside the body cancels. On touch screens, holding for `0.4s` arms dragging (`.et-card--armed`) and releasing without moving triggers `onItemContextMenu`. Edge dragging auto-scrolls, `dir="rtl"` mirrors navigation/layout, and `@media print` switches to a light palette with static headers.

For server persistence, update optimistically and roll back with `e.previous` on failure.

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

### Imperative scroll and popover anchors (`ref`)

| Method                               | Description                                                                          |
| ------------------------------------ | ------------------------------------------------------------------------------------ |
| `focusItem(id)`                      | Focuses an item card (renders and scrolls even outside the virtual window)           |
| `scrollToTime(time, options?)`       | Scrolls to the row for `time` (`block`: `"start" \| "center" \| "end" \| "nearest"`) |
| `scrollToNow(options?)`              | Scrolls to the `now` row                                                             |
| `scrollToColumn(columnId, options?)` | Horizontally scrolls to a leaf column (logical direction in RTL)                     |

Each helper returns `true` when the target exists. For popovers and context menus, use the third argument `{ anchor, point, via }` passed to `onItemClick` and `onItemContextMenu` (`point` is `null` for keyboard triggers).

```tsx
const table = useRef<ElasticTimetableHandle>(null);

<ElasticTimetable
  ref={table}
  onItemClick={(item, _p, info) => openModal(item, info.anchor, () => table.current?.focusItem(item.id))}
  onItemContextMenu={(item, _p, info) => openMenu(item, info.point ?? info.anchor.getBoundingClientRect())}
/>;

table.current?.scrollToNow({ block: "center" });
table.current?.scrollToTime("14:00", { block: "start", behavior: "smooth" });
table.current?.scrollToColumn("room-b", { inline: "nearest" });
```

## Dates and date libraries

Times accept `Date` (local wall-clock time), dayjs/Moment (`hour()`/`minute()` preserve `utc()` and `tz()` zones), date-fns (`Date`), and Temporal/Luxon objects. Only time of day counts; the column defines the date.

```ts
import { minutesToDate, splitMinutes } from "@blueheart0/elastic-timetable-react";

const day = new Date(2026, 11, 1); // date of the item's column
const apply = (e: ItemChangeEvent<Booking>) => {
  // Date: use startOnAxis / endOnAxis so overnight ends land on the next day.
  const start = minutesToDate(day, e.startOnAxis);
  const end = minutesToDate(day, e.endOnAxis);
  // Strings: formatMinutes(e.start), formatMinutes(e.end)
  // Temporal: Temporal.PlainTime.from(splitMinutes(e.start))
};
```

`minutesToDate` computes wall-clock minutes from midnight, keeping displayed times stable across DST transitions (whereas `addMinutes` adds elapsed time and can drift by an hour). Neither dayjs nor date-fns is a package dependency.

## Time formatting and `TimeAdapter`

Pass `timeAdapter` to change how times are written and read. The library adds no runtime dependency; without the prop, times are shown as `HH:mm`.

| Member            | Signature                                              | Default                                  |
| ----------------- | ------------------------------------------------------ | ---------------------------------------- |
| `formatTime`      | `(minutes: number) => string`                          | required                                 |
| `formatTimeRange` | `(startMinutes: number, endMinutes: number) => string` | two `formatTime` results with an en dash |
| `parseTime`       | `(input: TimeInput) => number`                         | `toMinutes`                              |

- `minutes` counts from 00:00 and can be `1440` or more on an axis past midnight, so wrap it with `splitMinutes`.
- The adapter applies to time-axis labels, empty-cell `aria-label`, the screen-reader time range on cards, collapsed range headers and toggles, drag, resize, pinned-top scheduling, external drop and range selection previews, keyboard drag announcements, and hidden find-in-page text of virtualized rows. `renderTime`, `renderCollapsedRange`, and `getCellLabel` still take precedence for what they render.
- A custom `parseTime` also drives layout, `backgroundRanges`, `now`, and `scrollToTime`. Move and resize events report plain numbers, so it must keep accepting `number` input.
- Create the adapter outside the component (or memoize it) so its reference stays stable.
- `resolveTimeAdapter(adapter?)` returns a `ResolvedTimeAdapter` with all three methods filled in, or `defaultTimeAdapter` when there is no adapter.

`createIntlTimeAdapter(locale?, options?)` is backed by `Intl.DateTimeFormat` and shows wall-clock time in any host time zone. `IntlTimeAdapterOptions`: `hour12`, `hourCycle`, `numberingSystem`, `hour` and `minute` (`"numeric" | "2-digit"`, default `"2-digit"`), and `rangeSeparator`. Ranges over midnight or a full day (including `24:00` ends) are formatted as two times joined by a dash.

### Recipes

The date libraries below are your app's dependencies, not the package's. Each recipe formats on a fixed date, so daylight saving time never shifts a label.

#### `Intl.DateTimeFormat`

```tsx
import { createIntlTimeAdapter, ElasticTimetable } from "@blueheart0/elastic-timetable-react";

const timeAdapter = createIntlTimeAdapter("en-US", { hour12: true });

<ElasticTimetable items={items} columns={columns} start="09:00" end="18:00" step={30} timeAdapter={timeAdapter} />;
```

#### dayjs

```ts
import { splitMinutes, type TimeAdapter } from "@blueheart0/elastic-timetable-react";
import dayjs from "dayjs";

const timeAdapter: TimeAdapter = {
  formatTime: (minutes) => {
    const { hour, minute } = splitMinutes(minutes);
    return dayjs(new Date(2000, 0, 1, hour, minute)).format("h:mm A");
  },
};
```

#### date-fns

```ts
import { splitMinutes, type TimeAdapter } from "@blueheart0/elastic-timetable-react";
import { format } from "date-fns";

const timeAdapter: TimeAdapter = {
  formatTime: (minutes) => {
    const { hour, minute } = splitMinutes(minutes);
    return format(new Date(2000, 0, 1, hour, minute), "h:mm a");
  },
};
```

#### Luxon

```ts
import { splitMinutes, type TimeAdapter } from "@blueheart0/elastic-timetable-react";
import { DateTime } from "luxon";

const timeAdapter: TimeAdapter = {
  formatTime: (minutes) =>
    DateTime.fromObject({ year: 2000, month: 1, day: 1, ...splitMinutes(minutes) }, { zone: "utc" }).toFormat("h:mm a"),
};
```

#### Temporal

```ts
import { splitMinutes, type TimeAdapter } from "@blueheart0/elastic-timetable-react";

// Requires a runtime with Temporal, or a polyfill.
const timeAdapter: TimeAdapter = {
  formatTime: (minutes) =>
    Temporal.PlainTime.from(splitMinutes(minutes)).toLocaleString("en-US", { hour: "numeric", minute: "2-digit" }),
};
```

### Arabic and RTL

Combine `dir="rtl"` (layout and arrow keys), `arMessages` (built-in labels and announcements), and an Arabic adapter (digits and day period).

```tsx
import { arMessages, createIntlTimeAdapter, ElasticTimetable } from "@blueheart0/elastic-timetable-react";

const timeAdapter = createIntlTimeAdapter("ar-SA", { numberingSystem: "arab" });

<div dir="rtl">
  <ElasticTimetable
    items={items}
    columns={columns}
    start="09:00"
    end="18:00"
    step={30}
    timeAdapter={timeAdapter}
    messages={arMessages}
  />
</div>;
```

## Undo / redo history (`createScheduleHistory`)

The table is controlled, so undo and redo live in your state. `createScheduleHistory(initial, options?)` is a small framework-independent store for that; it is exported by the core and all three adapters.

| Option    | Default     | Description                                                                                                               |
| --------- | ----------- | ------------------------------------------------------------------------------------------------------------------------- |
| `limit`   | `50`        | Maximum undo entries. `Infinity` removes the cap and `0` records none; negative or non-integer values throw `RangeError`. |
| `isEqual` | `Object.is` | Decides whether a new state is a change.                                                                                  |
| `clone`   | identity    | Copies states going in and out. Pass a deep copy if you mutate nested objects.                                            |

| API                             | Behavior                                                                                                                                             |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `push(next, label?)`            | Records a new state (a value or `(current) => next`) and clears the redo entries. Does nothing when `isEqual` reports no change.                     |
| `replace(next, label?)`         | Changes the current state without adding an undo entry; undo and redo entries are kept.                                                              |
| `undo()` / `redo()`             | Moves one step and returns the new state, or `undefined` when there is nothing to move to.                                                           |
| `batch(fn, label?)`             | Groups the synchronous `push` calls in `fn` into one undo step. Batches nest; if `fn` throws, its changes are rolled back and the error is rethrown. |
| `clear()`                       | Drops both undo and redo entries and keeps the current state.                                                                                        |
| `reset(initial, label?)`        | Replaces the current state and drops the whole history, for example after loading another day.                                                       |
| `getSnapshot()`                 | Returns `{ present, past, future, canUndo, canRedo, label? }`. The same object is returned until the history changes.                                |
| `subscribe(listener)`           | Calls `listener(snapshot)` after each change (once per outermost batch) and returns an unsubscribe function.                                         |
| `historyKeyAction(event)`       | Returns `"undo"` for `Ctrl/Cmd+Z`, `"redo"` for `Ctrl/Cmd+Shift+Z` or `Ctrl+Y`, otherwise `null`.                                                    |
| `applyItemChange(items, event)` | Returns a new array with the column, start and end of one `ItemChangeEvent` applied.                                                                 |

Attach the shortcut handler to an element around the schedule rather than to `window`, so text fields elsewhere keep their own undo.

```tsx
import {
  applyItemChange,
  applyItemReorder,
  createScheduleHistory,
  ElasticTimetable,
  historyKeyAction,
  type ItemChangeEvent,
} from "@blueheart0/elastic-timetable-react";
import { useState, useSyncExternalStore } from "react";

function Schedule() {
  const [history] = useState(() => createScheduleHistory(initialItems));
  const { present, canUndo, canRedo } = useSyncExternalStore(
    history.subscribe,
    history.getSnapshot,
    history.getSnapshot,
  );
  const change = (e: ItemChangeEvent<Booking>) => history.push((items) => applyItemChange(items, e), e.kind);

  return (
    <div
      onKeyDown={(event) => {
        const action = historyKeyAction(event);
        if (!action) return;
        event.preventDefault();
        history[action]();
      }}
    >
      <button type="button" disabled={!canUndo} onClick={() => history.undo()}>
        Undo
      </button>
      <button type="button" disabled={!canRedo} onClick={() => history.redo()}>
        Redo
      </button>
      <ElasticTimetable
        items={present}
        columns={columns}
        start="09:00"
        end="18:00"
        step={30}
        onItemMove={change}
        onItemResize={change}
        onItemReorder={(e) => history.push((items) => applyItemReorder(items, e), "reorder")}
      />
    </div>
  );
}
```

```vue
<script setup lang="ts">
import { createScheduleHistory } from "@blueheart0/elastic-timetable-vue";
import { onScopeDispose, shallowRef } from "vue";

const history = createScheduleHistory(initialItems);
const snapshot = shallowRef(history.getSnapshot());
onScopeDispose(history.subscribe((next) => (snapshot.value = next)));
// Template: :items="snapshot.present", :disabled="!snapshot.canUndo"
</script>
```

```svelte
<script lang="ts">
  import { createScheduleHistory } from "@blueheart0/elastic-timetable-svelte";

  const history = createScheduleHistory(initialItems);
  let snapshot = $state.raw(history.getSnapshot());
  $effect(() => {
    snapshot = history.getSnapshot();
    return history.subscribe((next) => (snapshot = next));
  });
  // Markup: items={snapshot.present}, disabled={!snapshot.canUndo}
</script>
```

## Large tables and theming summary

- **Automatic 2D virtualization:** From `1,500` body cells upward, only nearby rows and columns render via CSS Grid while keeping off-screen items searchable with `Ctrl+F` (`hidden="until-found"`, disable virtualization with `virtualize={false}`). See [Rendering performance](./performance.md).
- **Theming and dark mode:** Override `--et-*` variables and toggle color schemes via `.et--light`/`.et--dark` or `--et-color-scheme`. Ships the Astryx bridge (`themes/astryx.css`) and three standalone presets (`neutral`, `matcha`, `y2k`). See [Theming and dark mode](./theming.md) and [Customizing styles](./customizing.md).

## Using the core directly

![Core computeLayout pipeline](./images/api-core-flow-en.svg)

```ts
import { computeLayout } from "@blueheart0/elastic-timetable";

const layout = computeLayout(items, columns, {
  start: "09:00",
  end: "18:00",
  step: 10,
  mode: "start",
  maxBarLanes: 3,
});
layout.rows; // [{ index, start, end, lines }]
layout.placements; // cards { row, line, columnIndex, ... } and bars { rowStart, rowEnd, lane, ... }
layout.hiddenBars; // bars omitted per column by maxBarLanes
layout.skipped; // items outside range or in unknown columns
```

Use the official packages for React 19, Vue 3.5+, and Svelte 5 (see [Vue, Svelte & Web Component guides](./frameworks.md); other frameworks can also use the [Web Component](#web-component)). On React 18, plain DOM, or other frameworks, wire placements directly into CSS Grid with `@blueheart0/elastic-timetable` and `/dom` controllers.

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

- **Core (`@blueheart0/elastic-timetable`)**: `ColumnDef` (`width`, `minWidth`, `pinned`), `LeafColumn`, `ColumnPin`, `ColumnResizeEvent`, `ColumnReorderEvent`, `ColumnReorderPreview`, `ColumnSiblingInfo`, `ColumnReorderTarget`, `ResizeEdge` (`"start" | "end"`), `TimetableItem`, `LayoutOptions`, `TimetableLayout`, `Placement`, `CardPlacement`, `BarPlacement`, `Row`, `HeaderCell`, `PinnedTopItem`, `RenderPinnedTopItemContext`, `MoveToPinnedTopEvent`, `ScheduleFromPinnedTopEvent`, `PinnedTopMoveEvent`, `PinnedTopGroup`, `BackgroundRangeKind`, `BackgroundRange`, `BackgroundBandPlacement`, `ResolvedBackgroundRanges`, `CollapsedRangeSummary`, `CollapsedRangesOptions`, `CollapsedRangesResult`, `NowIndicatorMode`, `NowIndicatorPosition`, `OverlapCandidate`, `FindOverlappingOptions`, `SelectionAction`, `SelectionChangeEvent`, `ComputeNextSelectionOptions`, `ComputeNextSelectionResult`, `BatchMoveMember`, `BatchItemMoveEvent`, `BatchMoveBuildResult`, `TimeAdapter`, `ResolvedTimeAdapter`, `IntlTimeAdapterOptions`, `ScheduleHistory`, `ScheduleHistoryOptions`, `ScheduleHistorySnapshot`, `HistoryKeyAction`.
- **History helpers (`@blueheart0/elastic-timetable`)**: `createScheduleHistory`, `historyKeyAction`, `applyItemChange`.
- **Time and message helpers (`@blueheart0/elastic-timetable`)**: `createIntlTimeAdapter`, `resolveTimeAdapter`, `defaultTimeAdapter`, `enMessages`, `koMessages`, `jaMessages`, `arMessages`.
- **Column resize & reorder helpers (`@blueheart0/elastic-timetable`)**: `DEFAULT_COLUMN_RESIZE_MIN`, `DEFAULT_COLUMN_RESIZE_STEP`, `DEFAULT_COLUMN_RESIZE_LARGE_STEP`, `clampColumnWidth`, `computeResizedWidth`, `applyColumnResize`, `findReorderableSiblings`, `computeColumnReorderTarget`, `buildColumnReorder`, `applyColumnReorder`, `resolveColumnDropResult`.
- **Selection, batch & overlap helpers (`@blueheart0/elastic-timetable`)**: `findOverlappingItems`, `normalizeSelectedIds`, `orderedItemIds`, `computeNextSelection`, `collectBatchMembers`, `clampBatchTarget`, `buildBatchMove`, `applyItemsMove`, `computeGuardedCanDropBatch`.
- **Range helpers (`@blueheart0/elastic-timetable`)**: `collapsedRangeKey`, `resolveBackgroundRanges`, `composeCellDisabled`, `computeCollapsedRanges`, `defaultCollapsedRangeLabel`, `computeNowIndicator`.
- **React (`@blueheart0/elastic-timetable-react`)**: `ElasticTimetableProps`, `ElasticTimetableHandle`, `ScrollToOptions`, `ItemChangeEvent`, `ResizeEdges` (`"end" | "start" | "both"`), `DropResult` (`boolean | string`), `DragMessage`, `RangeSelectEvent`, `ExternalDropEvent`, `CellInfo`, `RenderItemContext`, `ItemActionInfo`.

## Web Component

`@blueheart0/elastic-timetable-wc` provides the `<elastic-timetable>` custom element. It has no third-party runtime dependencies and re-exports the core types and utilities of `@blueheart0/elastic-timetable`. Styles are `@blueheart0/elastic-timetable-wc/styles.css` and `themes/astryx*.css`. See the [Web Component guide](./frameworks.md#web-component) for an example.

### Exports

- `defineElasticTimetableElement(tagName = "elastic-timetable"): boolean` — Registers the element. SSR and Node safe; returns `false` on duplicate registration.
- `ELASTIC_TIMETABLE_TAG` — `"elastic-timetable"`
- `ElasticTimetableElement` — Element class that renders into the Light DOM and implements `ElasticTimetableHandle` (`focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn`) and adds `refresh`.

### Attributes and properties

- Observed HTML attributes: `start`, `end`, `step`, `mode`, `min-lines`, `max-bar-lanes`, `now`, `now-indicator`, `virtualize`, `virtualize-threshold`, `find-in-page`, `pinned-top-label`, `column-footer-label`, `time-column-label`, `resizable-columns`, `collapse-empty-ranges`, `collapsed-group-ids`, `default-collapsed-group-ids`, `responsive`, `dir`, `aria-label`
- The group ID attributes accept comma-separated values. Set `collapsedGroupIds` or `defaultCollapsedGroupIds` to an array in JavaScript.
- JS properties: `items`, `columns`, `backgroundRanges`, `pinnedTopItems`, `selectedIds`, `activeItemId`, `messages`, `timeAdapter`, `resizeEdges`, `nextDayColumn`, `externalDropDuration`, `pinnedTopDropDuration`, `isCellDisabled`, `cellClassName`, `itemClassName`, `getItemText`, `pinnedTopItemClassName`, `getPinnedTopItemText`, `getCellLabel`, `getDragMessage`
- Guard callback properties: `canDragItem`, `canDropItem`, `canDropItems`, `canReorderItem`, `canMoveToPinnedTop`, `canScheduleFromPinnedTop`, `canMovePinnedTopItem`, `canSelectRange`, `canDropExternal`, `canReorderColumn`
- Boolean attributes (`find-in-page`, `resizable-columns`) are on when present and off when set to `"false"`.

`pinnedTopItemClassName(item)` returns an optional CSS class for the pinned card. `getPinnedTopItemText(item)` supplies its drag announcement label and defaults to the item’s string `title` or its `id`. Use `renderPinnedTopItem` to customize visible card content.

### Event map

Each interaction is available as a callback property and as a bubbling, composed `CustomEvent`. To activate an event-driven feature, set its callback property or register a listener directly on `<elastic-timetable>`, for example with `timetable.addEventListener("et-item-move", ...)`. Activate the feature this way before handling its events through ancestor delegation.

`event.detail` is the same object the callback receives. Callbacks with several arguments are wrapped as follows; every other event passes the callback's event or cell object as is.

| Events                                                          | `event.detail`              |
| --------------------------------------------------------------- | --------------------------- |
| `et-item-click`, `et-item-double-click`, `et-item-context-menu` | `{ item, placement, info }` |
| `et-item-hover`                                                 | `{ item, placement }`       |
| `et-header-click`                                               | `{ cell, info }`            |
| `et-pinned-top-item-click`, `et-pinned-top-item-double-click`   | `{ item, info }`            |
| `et-pinned-top-cell-click`                                      | `LeafColumn`                |
| `et-selection-change`                                           | `SelectionChangeEvent`      |
| `et-collapsed-range-toggle`                                     | `{ range, expanded }`       |
| `et-collapsed-group-ids-change`                                 | `{ ids }`                   |

The `ElasticTimetableEventMap` type maps each event name to its `CustomEvent` type.

| Event                             | Callback property            |
| --------------------------------- | ---------------------------- |
| `et-item-click`                   | `onItemClick`                |
| `et-item-double-click`            | `onItemDoubleClick`          |
| `et-item-context-menu`            | `onItemContextMenu`          |
| `et-item-hover`                   | `onItemHover`                |
| `et-cell-click`                   | `onCellClick`                |
| `et-cell-double-click`            | `onCellDoubleClick`          |
| `et-header-click`                 | `onHeaderClick`              |
| `et-item-move`                    | `onItemMove`                 |
| `et-items-move`                   | `onItemsMove`                |
| `et-item-resize`                  | `onItemResize`               |
| `et-item-reorder`                 | `onItemReorder`              |
| `et-range-select`                 | `onRangeSelect`              |
| `et-external-drop`                | `onExternalDrop`             |
| `et-selection-change`             | `onSelectionChange`          |
| `et-column-resize`                | `onColumnResize`             |
| `et-column-reorder`               | `onColumnReorder`            |
| `et-item-move-to-pinned-top`      | `onItemMoveToPinnedTop`      |
| `et-pinned-top-item-click`        | `onPinnedTopItemClick`       |
| `et-pinned-top-item-double-click` | `onPinnedTopItemDoubleClick` |
| `et-pinned-top-cell-click`        | `onPinnedTopCellClick`       |
| `et-pinned-top-item-schedule`     | `onPinnedTopItemSchedule`    |
| `et-pinned-top-item-move`         | `onPinnedTopItemMove`        |
| `et-collapsed-range-toggle`       | `onCollapsedRangeToggle`     |
| `et-collapsed-group-ids-change`   | `onCollapsedGroupIdsChange`  |

### Renderers

The `renderItem`, `renderTime`, `renderColumnHeader`, `renderColumnFooter`, `renderPinnedTopItem`, and `renderCollapsedRange` properties return `string | Node | null`. Strings are inserted safely as `textContent`.

## Buffer before / after padding

| Prop           | Type     | Default | Description                                                                                                                            |
| -------------- | -------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `bufferBefore` | `number` | —       | Reserved padding time in minutes before the item (positive finite numbers take effect). Renders `.et-card-buffer--before` on the card. |
| `bufferAfter`  | `number` | —       | Reserved padding time in minutes after the item (positive finite numbers take effect). Renders `.et-card-buffer--after` on the card.   |

Both props are defined on [`TimetableItem`](/api/#timetableitem) and are included in CSV export (`exportToCsv`) and iCalendar export (`exportToIcs` when `includeBuffers: true`).

## Group ID linked highlighting

| Prop      | Type     | Default | Description                                                                                                                                                                                                |
| --------- | -------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `groupId` | `string` | —       | Optional linked reservation group id for multi-step highlighting across cards and duration bars. Cards and bars sharing the same `groupId` receive the `.et-card--linked` / `.et-bar--linked` CSS classes. |

Used together with `activeItemId` for controlled highlighting; see [Linked highlight & callbacks (V10)](#V10---linked-highlight--callbacks) in the behavior spec.

## Collapsible column groups

| Prop          | Type      | Default | Description                                                                                                                           |
| ------------- | --------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `collapsible` | `boolean` | —       | When set on a [`ColumnDef`](/api/#columndef) that has `children`, allows the group to be collapsed into a single summary leaf column. |

Related props: [`collapsedGroupIds`](#collapsedgroupids--defaultcollapsedgroupids--oncollapsedgroupidschange), [`defaultCollapsedGroupIds`](#defaultcollapsedgroupids), [`onCollapsedGroupIdsChange`](#oncollapsedgroupidschange).

## `collapsedGroupIds` / `defaultCollapsedGroupIds` / `onCollapsedGroupIdsChange`

| Prop                        | Type                      | Default | Description                                                                        |
| --------------------------- | ------------------------- | ------- | ---------------------------------------------------------------------------------- |
| `collapsedGroupIds`         | `readonly string[]`       | —       | Controlled ids of collapsible column groups currently rendered as summary leaves.  |
| `defaultCollapsedGroupIds`  | `readonly string[]`       | —       | Initial ids of collapsible column groups when `collapsedGroupIds` is uncontrolled. |
| `onCollapsedGroupIdsChange` | `(ids: string[]) => void` | —       | Fired when a collapsible column group is toggled open/closed.                      |

All three are defined on [`LayoutOptions`](/api/#layoutoptions) and passed through to [`ElasticTimetableProps`](#elastic timetable props).

## `responsive` preset

`responsive="snap"` adds `.et--snap-columns`, which sets `scroll-snap-align: start` on headers and cells. Put `.et-snap-scroller` on the horizontal scroll wrapper, as in the usage example, to apply `overflow-x: auto` and `scroll-snap-type: x mandatory`.

`responsive="compact"` adds `.et--compact-mobile` alongside the snap class. At viewport widths up to 640px, it uses smaller defaults for the time-axis width, minimum column width, cell padding, and font size.

## `findAvailableSlots` API

```ts
export function findAvailableSlots<T extends TimetableItem>(options: FindAvailableSlotsOptions<T>): AvailableSlot[];
```

```ts
export interface FindAvailableSlotsOptions<T extends TimetableItem = TimetableItem> {
  readonly columns: readonly ColumnDef[];
  readonly items: readonly T[];
  readonly start: TimeInput;
  readonly end: TimeInput;
  readonly step: number;
  readonly duration: number;
  readonly columnIds?: readonly string[];
  readonly nextDayColumn?: NextDayColumnOption;
  readonly backgroundRanges?: readonly BackgroundRange[];
  readonly blockedKinds?: readonly BackgroundRangeKind[];
  readonly isCellDisabled?: (column: LeafColumn, rowMinutes: number) => boolean;
  readonly includeBuffers?: boolean;
  readonly requestBufferBefore?: number;
  readonly requestBufferAfter?: number;
  readonly maxOverlap?: number;
  readonly after?: TimeInput;
  readonly limit?: number;
  readonly parseTime?: (input: TimeInput) => number;
  readonly formatTime?: (minutes: number) => string;
}
```

Returns `AvailableSlot[]` where each slot has `columnId`, `start`, `end`, `startLabel`, `endLabel`. Buffers from items are respected when `includeBuffers: true` (default). `requestBufferBefore` / `requestBufferAfter` shift the requested slot window. `maxOverlap` caps concurrent overlap count. `after` offsets the start of the search axis.

By default, `findAvailableSlots` accounts for overnight carry-over into the leaf at the same position in the next outermost group. Set `nextDayColumn` to a `(columnId) => string | undefined` function to supply your own target column IDs, or use `false` to disable carry-over. Return `undefined` from the function to skip carry-over for that column.

## `findOverlappingItems` API

`findOverlappingItems(items, candidate, options?)` returns items that overlap the candidate interval. Supply the same mapping function as `FindOverlappingOptions.nextDayColumn` to check items carried into the candidate’s column. Omitting the option or setting it to `false` checks only the candidate’s own column. Pass both `axisStart` and `axisEnd` to normalize times against the timetable axis.

## Export to iCalendar (`exportToIcs`)

```ts
export function exportToIcs<T extends TimetableItem>(
  items: readonly T[],
  columns: readonly ColumnDef[],
  options: ExportIcsOptions<T> = {},
): string;
```

```ts
export interface ExportIcsOptions<T extends TimetableItem = TimetableItem> {
  readonly prodId?: string;
  readonly date?: string | ((column: LeafColumn) => string);
  readonly getSummary?: (item: T, column: LeafColumn) => string | undefined;
  readonly getDescription?: (item: T, column: LeafColumn) => string | undefined;
  readonly getLocation?: (item: T, column: LeafColumn) => string | undefined;
  readonly includeBuffers?: boolean;
  readonly parseTime?: (input: TimeInput) => number;
  readonly axisStart?: TimeInput;
  readonly axisEnd?: TimeInput;
  readonly getUid?: (item: T, column: LeafColumn, startDate: string) => string;
}
```

Exports an RFC 5545 `VCALENDAR` string. The default date is `"1970-01-01"`. Set `date` to a `YYYY-MM-DD` string or a function that returns one per column. `DTSTART` and `DTEND` use floating time without a `TZID` or UTC `Z` suffix. Zero-duration events omit `DTEND`. Long lines fold at UTF-8 character boundaries using CRLF and a space. Each line is at most 75 octets, including the leading space on a continuation line.

With `axisStart` and `axisEnd`, an item shifts forward one day if it starts before the axis start or ends after the axis end. An end earlier than its start is treated as crossing midnight. `getUid(item, column, startDate)` supplies a custom UID and receives the adjusted start date in `YYYYMMDD` format. The default UID appends `@elastic-timetable` to the escaped item ID.

`prodId` defaults to `"-//elastic-timetable//EN"`. The summary defaults to the item ID and the location defaults to the column label. `includeBuffers` defaults to `true` and exports positive finite buffers as `X-ET-BUFFER-BEFORE` and `X-ET-BUFFER-AFTER`.

## Export to CSV (`exportToCsv`)

```ts
export function exportToCsv<T extends TimetableItem>(
  items: readonly T[],
  columns: readonly ColumnDef[],
  options: ExportCsvOptions<T> = {},
): string;
```

```ts
export interface ExportCsvOptions<T extends TimetableItem = TimetableItem> {
  readonly bom?: boolean;
  readonly extraColumns?: readonly CsvExtraColumn<T>[];
  readonly parseTime?: (input: TimeInput) => number;
  readonly formatTime?: (minutes: number) => string;
  readonly sanitizeFormulas?: boolean;
  readonly axisStart?: TimeInput;
  readonly axisEnd?: TimeInput;
}
```

Exports RFC 4180 CSV with CRLF line endings. Column order: `id`, `columnId`, `column`, `start`, `end`, `duration`, `bufferBefore`, `bufferAfter`, `groupId`, `order`, then any extra columns. `bufferBefore` / `bufferAfter` / `groupId` are always included (empty string when not set).

`sanitizeFormulas` defaults to `true` and prefixes a single quote to string headers and values that start with `=`, `+`, `-`, `@`, a tab, or a carriage return. `axisStart` and `axisEnd` normalize overnight times the same way as iCalendar export. `formatTime` receives the adjusted minute values.

### Renderers

The `renderItem`, `renderTime`, `renderColumnHeader`, `renderColumnFooter`, `renderPinnedTopItem`, and `renderCollapsedRange` properties return `string | Node | null`. Strings are inserted safely as `textContent`.

# React component API

[한국어](./api.ko.md)

Everything `<ElasticTimetable>` accepts, how it behaves with keyboards and screen readers, how large tables virtualize, and how to use the framework-free layout engine directly. Every rule and scenario below has a matching story in [Storybook](https://blueheart0.github.io/elastic-timetable/storybook/).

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

![Three bookings at 09:00 in Studio A expand the 09:00 row across all rooms (auto-switches in dark mode)](./images/timetable-light.png)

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
// Items reference leaf ids: { column: "mon/a", ... }
```

## Props

Props are grouped by purpose below.

### Data and time axis

| Prop            | Type                      | Default                   | Description                                                          |
| --------------- | ------------------------- | ------------------------- | -------------------------------------------------------------------- |
| `items`         | `TimetableItem[]`         | —                         | `{ id, column, start, end, order? }` plus custom fields              |
| `columns`       | `ColumnDef[]`             | —                         | `{ id, label?, width?, minWidth?, children? }`                       |
| `start` / `end` | `TimeInput`               | —                         | Visible axis range (`end` is exclusive)                              |
| `step`          | `number`                  | —                         | Row duration in minutes                                              |
| `mode`          | `"start" \| "repeat"`     | `"start"`                 | Multi-row item display mode                                          |
| `minLines`      | `number`                  | `1`                       | Minimum stacked lines per row                                        |
| `maxBarLanes`   | `number`                  | `Infinity`                | Max duration-bar lanes per column in `"start"` mode (`0` hides bars) |
| `nextDayColumn` | `(id) => string \| false` | Next group, same position | Target column for overnight carry-over (`undefined` uses default)    |
| `now`           | `TimeInput \| null`       | —                         | Highlights the row containing this time                              |

### Rendering and cell styling

| Prop                 | Type                                 | Default                   | Description                                         |
| -------------------- | ------------------------------------ | ------------------------- | --------------------------------------------------- |
| `renderItem`         | `({ item, placement }) => Node`      | `item.title` or `item.id` | Card content renderer                               |
| `itemClassName`      | `(item) => string \| undefined`      | —                         | Extra classes on an item's cards and duration bar   |
| `cellClassName`      | `(cell, col) => string \| undefined` | —                         | Extra classes on a body cell (see `isCellDisabled`) |
| `renderTime`         | `(row) => ReactNode`                 | `"HH:mm"`                 | Time-axis label renderer                            |
| `renderColumnHeader` | `(cell) => ReactNode`                | `cell.label`              | Column header content renderer                      |

> **Note on `renderItem`:** In interactive tables (`onItemClick`, `onItemMove`, etc.), each card renders as a `<button>`. Do not nest `<button>` or `<a href>` inside `renderItem`; open menus or secondary actions from `onItemClick` or `onItemContextMenu` instead.

### Interaction and editing

| Prop                   | Type                                       | Default | Description                                                          |
| ---------------------- | ------------------------------------------ | ------- | -------------------------------------------------------------------- |
| `onItemClick`          | `(item, placement, info) => void`          | —       | Makes cards buttons; `info` carries `anchor`, `point`, `via`         |
| `onItemContextMenu`    | `(item, placement, info) => void`          | —       | Right click, ContextMenu key, or Shift+F10 on an item                |
| `onItemMove`           | `(event) => void`                          | —       | Pointer/keyboard move callback (controlled; update `items` yourself) |
| `onItemResize`         | `(event) => void`                          | —       | Resize handle or keyboard resize callback (same `ItemChangeEvent`)   |
| `resizeEdges`          | `"end" \| "start" \| "both"`               | `"end"` | Card edge(s) that expose resize handles                              |
| `canDropItem`          | `(event) => DropResult`                    | —       | Return `false` or a refusal reason string while dragging             |
| `canDragItem`          | `(item, kind) => boolean`                  | —       | Return `false` to lock an item                                       |
| `isCellDisabled`       | `(cell, column) => boolean`                | —       | Disables empty-cell clicks and refuses drops/selections on the cell  |
| `onRangeSelect`        | `(event: RangeSelectEvent) => void`        | —       | Drag empty space or `Shift+Arrow` + `Enter`/`Space` to select a slot |
| `canSelectRange`       | `(event: RangeSelectEvent) => DropResult`  | —       | Return `false` or a reason string to refuse a range selection        |
| `onExternalDrop`       | `(event: ExternalDropEvent) => void`       | —       | Accept HTML5 `DragEvent` drops from outside elements                 |
| `canDropExternal`      | `(event: ExternalDropEvent) => DropResult` | —       | Return `false` or a reason string while hovering an external drag    |
| `externalDropDuration` | `number \| ((dt) => number)`               | `step`  | Preview and drop duration in minutes for external drags              |
| `onCellClick`          | `(cell) => void`                           | —       | Makes empty cell space a button (`{ column, row, start, end }`)      |
| `ref`                  | `Ref<ElasticTimetableHandle>`              | —       | `focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn`         |

### Virtualization and accessibility

| Prop                  | Type                       | Default                   | Description                                                |
| --------------------- | -------------------------- | ------------------------- | ---------------------------------------------------------- |
| `virtualize`          | `"auto" \| boolean`        | `"auto"`                  | Render only rows and columns near the viewport (see below) |
| `virtualizeThreshold` | `number`                   | `1500`                    | Body cell count at which `"auto"` enables virtualization   |
| `findInPage`          | `boolean`                  | `true`                    | Keep Ctrl+F working for off-screen rows and columns        |
| `getItemText`         | `(item) => string`         | `item.title` or `item.id` | Searchable text used for off-screen find in page           |
| `getDragMessage`      | `(message) => string`      | English                   | Screen-reader announcements for keyboard editing           |
| `getCellLabel`        | `(cell, column) => string` | groups, label, `HH:mm`    | Accessible name for empty-cell buttons                     |
| `timeColumnLabel`     | `string`                   | `"Time"`                  | Screen-reader label for the top-left corner header         |
| `aria-label`          | `string`                   | `"Timetable"`             | Accessible name of the table                               |

## Keyboard and screen readers

Without click or edit handlers the table renders as a plain `role="table"`. Passing `onItemClick`, `onItemMove`, `onCellClick`, or other item handlers upgrades it to a `role="grid"` with a single Tab stop (roving tabindex).

### Keyboard shortcuts

| Key                                | Navigation mode                              | Keyboard move / resize mode                |
| ---------------------------------- | -------------------------------------------- | ------------------------------------------ |
| `ArrowUp` / `ArrowDown`            | Move through targets and rows                | Shift target row up or down                |
| `ArrowLeft` / `ArrowRight`         | Move between columns (mirrors in RTL)        | Shift target column (mirrors in RTL)       |
| `Page Up` / `Page Down`            | Jump 10 rows                                 | Jump target 10 rows                        |
| `Home` / `End`                     | First / last column in the row               | —                                          |
| `Ctrl` (or `Cmd`) + `Home` / `End` | Table corners                                | —                                          |
| `Space`                            | Activate, or pick up item to move            | Drop item at target                        |
| `Enter`                            | Activate item or cell                        | Drop item (clicks if `onItemClick` is set) |
| `Shift+Space`                      | Start end-edge resize                        | —                                          |
| `Alt+Shift+Space`                  | Start start-edge resize (`"start"`/`"both"`) | —                                          |
| `Shift+ArrowUp` / `ArrowDown`      | Extend range selection on empty cells        | —                                          |
| `Escape`                           | —                                            | Cancel move, resize, or range selection    |
| `ContextMenu` / `Shift+F10`        | Call `onItemContextMenu`                     | —                                          |

### ARIA and RTL details

- Cell buttons are named from group labels, column label, and start time (for example `"Mon, Room A, 09:00"`, customizable via `getCellLabel`).
- Each card starts with its time range for screen readers.
- Group headers expose `aria-colspan` and `aria-rowspan` so cells remain properly associated even when virtualized.
- The row matching `now` carries `aria-current="time"`.
- In virtualized tables, the focused row and column remain rendered and scroll into view automatically.
- Each keyboard edit step (including refusal reasons) is announced through a live region; customize wording via `getDragMessage`.
- Inside `dir="rtl"`, `ArrowLeft` and `ArrowRight` reverse to match visual order.

## Moving and resizing items

Pass `onItemMove` to drag cards across rows and columns, and `onItemResize` to resize items by pointer or keyboard (`resizeEdges` defaults to `"end"`; pass `"start"` or `"both"` to expose top-edge handles). The table is strictly controlled: it reports proposed changes and never mutates `items`.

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
  resizeEdges="both"
  canDropItem={(e) => (e.column === "closed" ? "Closed room" : true)}
  canDragItem={(item) => !item.locked}
  onRangeSelect={(e) => openCreateModal(e)}
  onExternalDrop={(e) => addFromPalette(e)}
/>;
```

Every change event contains `kind` (`"move"` or `"resize"`), optional `edge` (`"start"` or `"end"` when resizing), `item`, `placement`, `column`, `start`, `end`, `previous`, and `via` (`"pointer"` or `"keyboard"`). `start` and `end` are minutes since 00:00: `end < start` means overnight, and `1440` is 24:00. Use `formatMinutes(e.start)` for `"HH:mm"`, or add `e.startOnAxis` / `e.endOnAxis` minutes to the column's 00:00 `Date` so overnight axes do not wrap.

### Moving and two-edge resizing

- Moving preserves item duration and in-row minute offset (moving `09:05` down one 30-minute row lands on `09:35`).
- Starts remain inside the visible axis. Moves whose end would be clipped with no next-day column to continue into are refused (`allowed: false`).
- Resizing snaps the moved edge (`"start"` or `"end"`) to a row boundary under 24 hours.
- `.et-resize-handle--start` attaches to the first unclipped card and `.et-resize-handle--end` to the last unclipped card (in `"repeat"` mode, the first/last card respectively; `.et-card--resize-both` sets coarse touch targets to 28% per edge).
- An overnight fragment carried into the next day's column cannot be moved; it can only resize that day's end edge.
- Releasing outside the table body cancels the drag, and the preview hides while the pointer is outside.

### Refusal reasons and disabled cells

- The drop preview renders as an `.et-drop` grid item. When `canDropItem` returns `false` or a reason string, it receives `.et-drop--refused`.
- A returned reason string renders inside `.et-drop-reason` and is forwarded to `getDragMessage` as `message.reason`.
- `isCellDisabled` disables empty-cell clicks and refuses drops, resizes, or range selections that land on or cross disabled cells.

### Range selection and external drops

- With `onRangeSelect`, dragging across empty cells in one column—or pressing `Shift+ArrowUp`/`ArrowDown` then `Enter`/`Space`—draws an `.et-select` preview and emits `{ column, columnIndex, start, end, via }` without firing `onCellClick`.
- `canSelectRange` (`boolean | string`) and `isCellDisabled` block invalid selections.
- With `onExternalDrop`, HTML5 `DragEvent` drags from outside preview a slot sized by `externalDropDuration` (default `step`), honor `isCellDisabled` and `canDropExternal` (`boolean | string`), and emit `{ column, columnIndex, row, start, end, dataTransfer }`.

### Touch, optimistic updates, and imperative scrolling

- A press moving less than `4px` stays a click.
- On touch screens, holding a card for `0.4s` arms it (`.et-card--armed`) so the next movement drags; moving earlier scrolls the table. Resize handles drag immediately, and releasing an armed card without moving calls `onItemContextMenu` if set.
- Dragging near scroll-container edges auto-scrolls, and virtualized tables keep the dragged card mounted.
- Update `items` synchronously inside the event handler to avoid a visual snap-back. When saving to a server, apply optimistically and roll back with `e.previous` on failure:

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

Pass a `ref` to call imperative helpers on `ElasticTimetableHandle` (`focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn`; each returns `true` when the target exists):

```tsx
const table = useRef<ElasticTimetableHandle>(null);

<ElasticTimetable ref={table} onItemClick={(item) => openModal(item, () => table.current?.focusItem(item.id))} />;

table.current?.scrollToNow({ block: "center" });
table.current?.scrollToTime("14:00", { block: "start", behavior: "smooth" });
table.current?.scrollToColumn("room-b", { inline: "nearest" });
```

For popovers and context menus, `onItemClick` and `onItemContextMenu` pass `{ anchor, point, via }` as their third argument (`point` is `null` for keyboard triggers):

```tsx
<ElasticTimetable
  onItemClick={(item, _p, info) => openModal(item, info.anchor)}
  onItemContextMenu={(item, _p, info) => openMenu(item, info.point ?? info.anchor.getBoundingClientRect())}
/>;
```

### RTL and print

- Under `dir="rtl"`, CSS logical properties mirror columns, sticky time labels, duration bars, virtualization offsets, and `scrollToColumn`.
- Under `@media print`, styles switch to a light palette, disable sticky headers, and hide resize handles and drag previews.

## Dates and date libraries

Times accept `Date` objects (local wall-clock time), dayjs or Moment objects (`hour()` and `minute()` preserve `dayjs.utc()` and `dayjs.tz()` zones), date-fns results (`Date`), and Temporal or Luxon objects. Only the time of day counts; the column determines the date.

Move and resize events return minutes. Convert them back into your preferred representation:

```ts
import { minutesToDate, splitMinutes } from "@blueheart0/elastic-timetable-react";

const day = new Date(2026, 11, 1); // the date of the item's column
const apply = (e: ItemChangeEvent<Booking>) => {
  // Date: use startOnAxis / endOnAxis so an end after midnight lands on the next day.
  const start = minutesToDate(day, e.startOnAxis);
  const end = minutesToDate(day, e.endOnAxis);
  // dayjs: dayjs(start), dayjs(end); date-fns: already Dates.
  // Strings: formatMinutes(e.start), formatMinutes(e.end).
  // Temporal: Temporal.PlainTime.from(splitMinutes(e.start)).
};
```

`minutesToDate` counts wall-clock minutes from midnight, keeping displayed times stable across DST transitions. `addMinutes` or `dayjs().add(n, "minute")` counts elapsed time and can drift by an hour on DST days. Neither dayjs nor date-fns is a package dependency.

## Large tables

Starting at 1,500 body cells (rows × leaf columns), the table renders only rows and columns near the viewport while keeping CSS Grid placement:

- Off-screen rows keep grid tracks sized from their line count, and previously viewed rows keep their measured height so scrollbars stabilize without jumping.
- Works with any scrolling ancestor, including the document window.
- Rows keep their full-table height during horizontal scrolling.
- Off-screen items stay searchable via Ctrl+F using `hidden="until-found"` (customizable with `getItemText`).
- Pass `virtualize={false}` to always render everything, or `virtualize` to always virtualize.

Measurements and limits: [docs/performance.md](./performance.md).

## Theming and dark mode

Set `--et-*` custom properties on `.et` or any ancestor. Dark mode follows the OS by default; override with `.et--light` / `.et--dark` or `--et-color-scheme: light | dark` on a parent.

```css
.my-schedule {
  --et-line-height: 1.5rem;
  --et-column-min-width: 12rem;
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-bar: #f59f00;
}
[data-theme="dark"] {
  --et-color-scheme: dark;
}
```

- Full variable reference: [docs/theming.md](./theming.md).
- Included [Astryx](https://github.com/facebook/astryx) light/dark themes: `themes/astryx.css` (`.et-theme-astryx`, live tokens) plus standalone presets `themes/astryx-neutral.css`, `themes/astryx-y2k.css`, and `themes/astryx-matcha.css`.
- Single-part overrides, render functions, cascade layers, Tailwind, and CSS Modules: [docs/customizing.md](./customizing.md).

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
layout.rows; // [{ index, start, end, lines }]
layout.placements; // cards { row, line, columnIndex, ... } and bars { rowStart, rowEnd, lane, ... }
layout.hiddenBars; // duration bars omitted per column by maxBarLanes
layout.skipped; // items outside the range or in unknown columns
```

For React 18, Vue, Svelte, or plain DOM, feed those placements directly into CSS Grid without `@blueheart0/elastic-timetable-react`:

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

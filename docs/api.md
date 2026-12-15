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

| Prop                  | Type                                         | Default                     |                                                               |
| --------------------- | -------------------------------------------- | --------------------------- | ------------------------------------------------------------- |
| `items`               | `TimetableItem[]`                            | —                           | `{ id, column, start, end, order? }` plus any fields you need |
| `columns`             | `ColumnDef[]`                                | —                           | `{ id, label?, children? }`                                   |
| `start` / `end`       | `TimeInput`                                  | —                           | Visible range (end is exclusive)                              |
| `step`                | `number`                                     | —                           | Row size in minutes                                           |
| `mode`                | `"start" \| "repeat"`                        | `"start"`                   | How items covering several rows are shown                     |
| `minLines`            | `number`                                     | `1`                         | Minimum lines per row                                         |
| `nextDayColumn`       | `(columnId) => string \| undefined \| false` | same position in next group | Where the after-midnight part of an overnight item continues  |
| `now`                 | `TimeInput \| null`                          | —                           | Highlights the row containing this time                       |
| `renderItem`          | `({ item, placement }) => ReactNode`         | `item.title` or `item.id`   | Card content                                                  |
| `itemClassName`       | `(item) => string \| undefined`              | —                           | Extra classes on an item's cards and duration bar             |
| `renderTime`          | `(row) => ReactNode`                         | `"HH:mm"`                   | Time label                                                    |
| `renderColumnHeader`  | `(cell) => ReactNode`                        | `cell.label`                | Header content                                                |
| `onItemClick`         | `(item, placement) => void`                  | —                           | Makes cards buttons                                           |
| `onCellClick`         | `({ column, row, start, end }) => void`      | —                           | Makes empty cell space a button                               |
| `getCellLabel`        | `(cell, column) => string`                   | groups, label, `HH:mm`      | Accessible name of a cell button                              |
| `timeColumnLabel`     | `string`                                     | `"Time"`                    | Screen-reader text of the top-left header                     |
| `aria-label`          | `string`                                     | `"Timetable"`               | Accessible name of the table                                  |
| `virtualize`          | `"auto" \| boolean`                          | `"auto"`                    | Render only rows/columns near the viewport (see below)        |
| `virtualizeThreshold` | `number`                                     | `1500`                      | Body cells from which `"auto"` turns virtualization on        |
| `findInPage`          | `boolean`                                    | `true`                      | Keep Ctrl+F working for rows/columns not rendered             |
| `getItemText`         | `(item) => string`                           | `item.title` or `item.id`   | Item text that find in page searches while not rendered       |

## Keyboard and screen readers

With `onItemClick` or `onCellClick` the table becomes a `role="grid"` with a single Tab stop. The arrow keys move
through a cell's cards and on into the next row or column, Home / End go to the start or end of the row,
Ctrl+Home / Ctrl+End to the corners, and Page Up / Page Down move 10 rows; Enter or Space activates. In a virtualized
table the focused row is always rendered and scrolled into view. Cell buttons are named after the column's groups,
the column and the time (`"Mon, Room A, 09:00"`, change it with `getCellLabel`), and each card starts with its time
range for screen readers. Group headers span their columns (`aria-colspan`), so a cell is read under the right day
and column, also in a virtualized table, and the row of `now` is marked `aria-current="time"`. Without click handlers
the table is a plain `role="table"`.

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

const layout = computeLayout(items, columns, { start: "09:00", end: "18:00", step: 10, mode: "start" });
layout.rows; // [{ index, start, end, lines }]  — `lines` is the row height in items
layout.placements; // cards { row, line, columnIndex, ... } and bars { rowStart, rowEnd, lane, ... }
layout.skipped; // items outside the range or in unknown columns
```

You can draw it with the DOM, a canvas or another framework.

# elastic-timetable

[한국어](./README.ko.md)

A timetable layout for **dense, multi-resource scheduling**: time rows have a fixed step, and when several items fall into the same row, **the row grows** — in every column at once — and stacks them in order. Cards never get squeezed side by side or hidden behind each other.

```
         │      Room A       │      Room B       │
  09:00  │ [1. Kim · Fitting]│ [1. Lee · Review] │  ← 3 items here, so this row is 3 lines tall
         │ [2. Park · Setup] │                   │    (in every column, so times stay aligned)
         │ [3. Cho · Consult]│                   │
  09:10  │ [1. Han · Shoot]  │                   │  ← 1 item, default height
  09:20  │                   │ [1. Oh · Wrap-up] │
```

Typical calendars keep the time axis fixed and split overlapping events into ever-narrower columns. That breaks down when many short bookings pile up on the same resources — clinics, studios, salons, meeting rooms, labs. elastic-timetable keeps every card full width and readable, and lets the axis stretch instead.

> **Status:** early development (v0.x). The API may change. Not published to npm yet. Changes are recorded in
> [CHANGELOG.md](./CHANGELOG.md).

## Features

- **Elastic rows** — a row is as tall as its busiest cell; all columns in that row grow together.
- **Stable stacking** — items in a cell are ordered by `order` (e.g. registration order), then input order.
- **Two modes for long items**
  - `"start"`: one card where the item starts, plus a duration bar alongside the rows it covers
  - `"repeat"`: the card repeats in every row it covers
- **Nested columns** — e.g. days × rooms, with a multi-level header.
- **Headless core** — `@blueheart0/elastic-timetable` is framework-agnostic, dependency-free TypeScript.
- **Flexible time input** — minutes, `"HH:mm"`, ISO strings, `Date`, or `Temporal` objects.
- **Accessible by default** — table semantics, real buttons for clickable items and cells, arrow-key navigation with a
  single Tab stop, screen-reader time ranges, checked with axe-core in a real browser.
- **Themeable** — plain CSS with `--et-*` custom properties, light and dark.

## Packages

| Package                                                   | Description                                          |
| --------------------------------------------------------- | ---------------------------------------------------- |
| [`@blueheart0/elastic-timetable`](./packages/core)        | Layout engine: items + columns → rows and placements |
| [`@blueheart0/elastic-timetable-react`](./packages/react) | React component and default styles (re-exports core) |

## Usage (React)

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

### Props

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

### Keyboard and screen readers

With `onItemClick` or `onCellClick` the table becomes a `role="grid"` with a single Tab stop. The arrow keys move
through a cell's cards and on into the next row or column, Home / End go to the start or end of the row,
Ctrl+Home / Ctrl+End to the corners, and Page Up / Page Down move 10 rows; Enter or Space activates. In a virtualized
table the focused row is always rendered and scrolled into view. Cell buttons are named after the column's groups,
the column and the time (`"Mon, Room A, 09:00"`, change it with `getCellLabel`), and each card starts with its time
range for screen readers. Group headers span their columns (`aria-colspan`), so a cell is read under the right day
and column, also in a virtualized table, and the row of `now` is marked `aria-current="time"`. Without click handlers
the table is a plain `role="table"`.

### Large tables

From 1,500 body cells (rows × leaf columns) the table renders only the rows and columns near the visible area.
Placement is still CSS Grid: rows that are not rendered keep a grid track sized from their line count, and rows that
have been on screen keep their real height, so the scrollbar settles on the real size without the content jumping.
Works with any scrolling ancestor, including the page. Rows keep their full-table height when scrolling sideways, and
find in page still finds items that are not rendered (via `hidden="until-found"`, see `getItemText`). Pass
`virtualize={false}` to always render everything or `virtualize` to always virtualize. Measurements and limits:
[docs/performance.md](./docs/performance.md).

### Theming and dark mode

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
[docs/theming.md](./docs/theming.md). Themes from [Astryx](https://github.com/facebook/astryx), each light
and dark: `themes/astryx.css` (class `et-theme-astryx`) follows an Astryx app's live tokens, and the presets
`themes/astryx-neutral.css`, `themes/astryx-y2k.css`, `themes/astryx-matcha.css` bring the same look to apps
without Astryx. Styling single parts, render functions, cascade layers, Tailwind and CSS Modules:
[docs/customizing.md](./docs/customizing.md).

## Using the core directly

```ts
import { computeLayout } from "@blueheart0/elastic-timetable";

const layout = computeLayout(items, columns, { start: "09:00", end: "18:00", step: 10, mode: "start" });
layout.rows; // [{ index, start, end, lines }]  — `lines` is the row height in items
layout.placements; // cards { row, line, columnIndex, ... } and bars { rowStart, rowEnd, lane, ... }
layout.skipped; // items outside the range or in unknown columns
```

Render it with anything — DOM, canvas, another framework.

## Development

Requires Node 22+ and pnpm.

```bash
pnpm install
pnpm dev        # demo app with hot reload of the library sources
pnpm storybook  # every layout rule and large-table case as a story (docs/storybook.md)
pnpm test       # unit tests (Vitest) and browser tests (*.browser.test.tsx, Chromium via Playwright)
pnpm test:coverage  # the same with coverage (report in coverage/, minimums in vitest.config.ts)
pnpm typecheck
pnpm lint       # Biome
pnpm build      # build the packages
pnpm check:packages  # after build: pack the packages and check them with publint and are-the-types-wrong
pnpm check:release   # both packages have the same version, and the changelogs have a section for it
```

CI also runs the Storybook in a real browser (every story renders, virtualization, find in page); see
[docs/storybook.md](./docs/storybook.md#browser-checks).

The exact layout rules (stacking order, span modes, clipping, …) are written down in
[docs/behavior.md](./docs/behavior.md). Each rule has an id, and the tests that guard it carry that id
in their name.

How a version is released to npm (manual workflow, dry run first) is in [docs/releasing.md](./docs/releasing.md).

Why rendering is done with CSS Grid instead of measured absolute positions, and how large tables can stay fast, is
measured in [docs/performance.md](./docs/performance.md) (benchmark app in `apps/bench`).

## Roadmap

- [x] Layout engine with elastic rows, stacking order and two span modes
- [x] React renderer with nested columns, now-row highlight, accessible clicks
- [ ] Drag to move items between rows and columns, resize by rows
- [x] Keyboard navigation (arrow keys, `role="grid"`)
- [ ] Limiting duration-bar lanes in very busy columns
- [ ] Documentation site and npm release

## License

[MIT](./LICENSE)

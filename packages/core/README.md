# @blueheart0/elastic-timetable

[Website and docs](https://blueheart0.github.io/elastic-timetable/) · [Core API](https://blueheart0.github.io/elastic-timetable/docs/api#using-the-core-directly) · [한국어](https://github.com/blueheart0/elastic-timetable/blob/main/packages/core/README.ko.md)

Framework-agnostic, dependency-free layout engine for **elastic timetables**: time rows have a fixed step, and when several items fall into the same row, the row grows (in every column at once) and stacks them in order instead of squeezing them side by side.

This package only computes the layout. For a ready-made React component, use [`@blueheart0/elastic-timetable-react`](https://www.npmjs.com/package/@blueheart0/elastic-timetable-react), which re-exports everything here.

> **Status:** early development (v0.x). The API may change.

## Install

```bash
npm install @blueheart0/elastic-timetable
```

ESM only. Ships TypeScript types.

## Usage

```ts
import { computeLayout } from "@blueheart0/elastic-timetable";

const columns = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];

const items = [
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2 },
  { id: "3", column: "b", start: "09:10", end: "09:20", title: "Lee · Review" },
];

const layout = computeLayout(items, columns, { start: "09:00", end: "18:00", step: 10, mode: "start" });

layout.rows; // [{ index, start, end, lines }]  (lines = row height in items)
layout.placements; // cards { row, line, columnIndex, ... } and bars { rowStart, rowEnd, lane, ... }
layout.skipped; // items outside the range or in unknown columns
```

Render the result with anything: DOM, canvas, another framework.

- **Time input**: minutes, `"HH:mm"`, ISO strings, `Date`, or `Temporal` objects.
- **Stacking order**: items in a cell are ordered by `order`, then input order.
- **`mode`**: `"start"` places one card where an item starts plus a duration bar over the rows it covers; `"repeat"` repeats the card in every row it covers.
- **Nested columns**: give a column `children` (e.g. days × rooms); items use leaf column ids.

The exact layout rules are documented in [Layout behavior specification](https://blueheart0.github.io/elastic-timetable/docs/behavior).

## Links

- [Project README](https://github.com/blueheart0/elastic-timetable/blob/main/README.md) ([한국어](https://github.com/blueheart0/elastic-timetable/blob/main/README.ko.md))
- [Changelog](https://github.com/blueheart0/elastic-timetable/blob/main/CHANGELOG.md)
- [Repository and issues](https://github.com/blueheart0/elastic-timetable)

## License

MIT

# @blueheart0/elastic-timetable

[Website and docs](https://blueheart0.github.io/elastic-timetable/) · [Core API](https://blueheart0.github.io/elastic-timetable/docs/api#using-the-core-directly) · [한국어](https://github.com/blueheart0/elastic-timetable/blob/main/packages/core/README.ko.md)

The framework-free, zero-dependency layout engine behind `elastic-timetable`. Rows share a fixed time step; when several items land in the same row, that row expands across every column and cards stack in order.

Provides layout calculation, framework-free DOM controllers (`./dom`), and shared stylesheets (`./styles.css`, `./themes/*.css`). For ready-made components, use [`@blueheart0/elastic-timetable-react`](https://www.npmjs.com/package/@blueheart0/elastic-timetable-react), [`@blueheart0/elastic-timetable-vue`](https://www.npmjs.com/package/@blueheart0/elastic-timetable-vue), or [`@blueheart0/elastic-timetable-svelte`](https://www.npmjs.com/package/@blueheart0/elastic-timetable-svelte).

> **Status:** early development (v0.x). The API may change.

## Install

```bash
npm install @blueheart0/elastic-timetable
```

ESM only, with bundled TypeScript types.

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

const layout = computeLayout(items, columns, {
  start: "09:00",
  end: "18:00",
  step: 10,
  mode: "start",
  maxBarLanes: 3,
});

layout.rows; // [{ index, start, end, lines }] (lines = row height in cards)
layout.placements; // cards { row, line, columnIndex, ... } and bars { rowStart, rowEnd, lane, ... }
layout.hiddenBars; // bars omitted per column by maxBarLanes
layout.skipped; // items outside range or in unknown columns
```

Feed the output into React 18, Angular, Solid, plain DOM/Canvas, or any other renderer.

- **Time input:** numeric minutes, `"HH:mm"`, ISO strings, `Date`, `Temporal`, and dayjs/Moment objects.
- **Stacking order:** sorted by `order` ascending, preserving input order on ties.
- **`mode`:** `"start"` places one card plus a vertical duration bar; `"repeat"` repeats the card in every covered row.
- **Nested columns and widths:** use `children` for multi-level headers (e.g. days × rooms) and optional leaf `width`/`minWidth`.

See the [layout behavior specification](https://blueheart0.github.io/elastic-timetable/docs/behavior) for every numbered rule (`R1`–`V12`).

## Links

- [Project README](https://github.com/blueheart0/elastic-timetable/blob/main/README.md) ([한국어](https://github.com/blueheart0/elastic-timetable/blob/main/README.ko.md))
- [Changelog](https://github.com/blueheart0/elastic-timetable/blob/main/CHANGELOG.md)
- [Repository and issues](https://github.com/blueheart0/elastic-timetable)

## License

MIT

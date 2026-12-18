# Layout behavior specification

[한국어](./behavior.ko.md)

This document pins down how `@blueheart0/elastic-timetable` lays out a timetable. These rules are what make
elastic-timetable different from an ordinary calendar grid, so they are treated as the contract of the
library: a change that breaks one of them is a breaking change.

Every rule has an id (`R1`, `S2`, …). Tests that guard a rule mention its id in their name, so
`pnpm test -t "S1"` runs the tests for that rule. The tests live in
[`packages/core/src/spec.test.ts`](../packages/core/src/spec.test.ts) and, for older cases, in
`layout.test.ts`, `columns.test.ts` and `time.test.ts`.

Some rules were settled by a decision on an earlier open question; see [Decisions](#decisions).

## Rows and the time axis

- **R1 – Fixed step.** The axis runs from `start` (inclusive) to `end` (exclusive) in rows of `step`
  minutes. If the range is not a multiple of `step`, the last row is shorter.
- **R2 – Elastic height.** A row's height in lines is the number of cards in its busiest cell. The
  height is shared by every column in that row, so times stay aligned across columns.
- **R3 – Minimum height.** A row is never shorter than `minLines` (default `1`). With `minLines: 0`,
  rows with no cards collapse.
- **R4 – Past midnight.** When `end` is before `start` (e.g. `start: "22:00", end: "02:00"`), the
  axis runs past midnight into the next day. Items whose start falls in the after-midnight part of
  the axis (e.g. `"00:30"`) are placed there. Numeric minutes can also go past 24:00 directly
  (`start: 1320, end: 1560`), but a numeric `end` that is not after `start` is rejected. Labels wrap
  (`formatMinutes(1500) === "01:00"`). An `end` equal to `start` is rejected.

## Which rows an item occupies

- **P1 – Start row.** An item belongs to the row that contains its start. An item starting mid-row
  snaps into that row.
- **P2 – End is exclusive.** An item that ends exactly on a row boundary does not occupy the next row.
- **P3 – Zero length.** An item whose end equals its start occupies one row.
- **P4 – Clipping.** An item that starts before or ends after the visible axis is cut to the axis
  and flagged with `clippedStart` / `clippedEnd`. An item entirely outside the axis is not placed and
  is reported in `skipped` with reason `"out-of-range"`.
- **P5 – Unknown column.** An item whose `column` is not a leaf column id (including the id of a
  group column) is reported in `skipped` with reason `"unknown-column"`.
- **P6 – Past midnight.** An item whose end is before its start (for example an overnight booking
  given as `"23:30"`–`"00:30"`) runs into the next day: its end is read as 24 hours later. On an axis
  that ends at midnight the item is clipped (`clippedEnd`); on an axis that runs past midnight (R4)
  it continues into the rows after 24:00.
- **P7 – Into the next day's column.** The part of an overnight item after midnight is also drawn in
  the next day's column, as far as that column's axis reaches, and marked `carriedOver` (and
  `clippedStart`, since it began the day before). By default, when the outermost columns are groups
  such as dates, a leaf continues in the leaf at the same position in the next group (room 2 of day 1
  → room 2 of day 2). `nextDayColumn` sets a custom mapping, or `false` turns this off. Nothing is
  drawn twice: the next column only gets the part its own axis covers, which starts at its
  `start` on the next day.

## Stacking inside a cell

- **S1 – Full width, never side by side.** Cards in the same cell are stacked top to bottom, one
  per line. They never overlap and never get narrower.
- **S2 – Stacking order.** Lines are ordered by `order` ascending. Items without `order` come after
  every item that has one. Ties keep the input order. The same comparison is used in every cell.
- **S3 – No gaps.** Lines in a cell are numbered from 0 with no gaps.
- **S4 – Lines are per cell.** In `"repeat"` mode a long item can sit on different lines in
  different rows, because each row's cell is packed on its own. This is intended: rows stay compact
  instead of keeping empty lines where shorter items ended.

## Items that cover several rows

- **M1 – `"start"` mode (default).** A multi-row item gets one card, in its start row, and counts
  toward that row's height only. A vertical bar runs alongside every row it covers.
- **M2 – Bar lanes.** Bars in a column are packed into lanes: each bar takes the lowest lane that is
  free at its start row. `barLanes[columnId]` is the number of lanes the column needs. Bars are
  drawn for the visible (clipped) part of an item.
- **M3 – `"repeat"` mode.** A multi-row item gets a card in every row it covers and counts toward
  the height of each of those rows. `isFirst` / `isLast` mark the first and last card. No bars are
  drawn.
- **M4 – Bar lane cap.** `maxBarLanes` sets an upper limit on the number of duration-bar lanes in any
  column (`"start"` mode). Bars that would require lane `>= maxBarLanes` are omitted, `barLanes[columnId]`
  is capped at `maxBarLanes`, and `hiddenBars[columnId]` counts the omitted bar placements per column.
  `0` hides all bars; `Infinity` (default) leaves them uncapped; negative or non-integer finite values
  throw a `RangeError`.

## Columns

- **C1 – Nested columns.** Column definitions with `children` are groups (e.g. a date) whose leaves
  are the real columns (e.g. rooms). Leaves are numbered left to right in depth-first order.
- **C2 – Header.** The header has one row per nesting level. A leaf that sits higher than the
  deepest level spans the remaining header rows.
- **C3 – Unique ids.** Column ids must be unique across all levels; a duplicate throws.
- **C4 – Empty group.** A column with an empty `children` array is a leaf.
- **C5 – Column widths.** A leaf column definition may set `width` or `minWidth` (numbers are pixels;
  strings are CSS Grid track or length values such as `"14rem"` or `"2fr"`). When set, the React renderer
  generates per-column CSS Grid tracks, scales `--_et-table-min-width`, and measures column offsets for 2D
  virtualization; otherwise all columns share `minmax(var(--et-column-min-width), 1fr)`.

## Time input

- **T1 – Time of day only.** Every accepted form (minutes, `"HH:mm"`, `"HH:mm:ss"`, ISO date-time,
  `Date`, Temporal-like `{ hour, minute }`, dayjs / Moment objects) is reduced to minutes since 00:00. The date an item
  belongs to is decided by its column, not by its time.
- **T2 – Seconds.** Seconds become a fraction of a minute.
- **T3 – Strict parsing.** Strings must be a whole `"H:mm"`, `"HH:mm"`, `"HH:mm:ss(.sss)"` or ISO
  date-time (an offset such as `Z` / `+09:00` and a bracketed zone are allowed). Hours run 0–23,
  minutes and seconds 0–59, and `24:00` is allowed as the end of a day. Anything else, such as
  `"25:99"` or `"9:30abc"`, throws a `RangeError`. `{ hour, minute }` objects are checked the same way.

## Input validation

- **I1 – Unique item ids.** Two items with the same `id` throw an error.
- **I2 – Finite order.** An `order` that is `NaN` or infinite throws a `RangeError`.

## React rendering

- **V1 – Aligned rows.** Every column in a row is rendered with the row's shared line count, so a
  busy cell in one column makes the whole row taller.
- **V2 – Accessibility.** The timetable uses table roles; each card carries its time range for
  screen readers; items and cells become real buttons only when click handlers are passed; bars are
  hidden from assistive technology. A cell button is named after the column's group labels, the
  column and the row's start time (`"Mon, Room A, 09:00"`). Header cells carry `aria-colspan` /
  `aria-rowspan` for the columns and header rows they cover, because screen readers place cells by
  these spans, not by the CSS grid; in a virtualized row an empty cell spans the columns left out.
  The row header and cells of the `now` row have `aria-current="time"`.
- **V3 – Keyboard.** With a click handler the table is a `role="grid"` with one Tab stop (roving
  tabindex). A cell's focus targets are its own button (with `onCellClick`) and then its cards top to
  bottom (with `onItemClick`); a cell with neither is focused itself. Up / Down walk through those
  targets and on into the cell above or below, Left / Right move to the first target of the
  neighbouring column, Home / End to the row's first / last column, Ctrl (or Cmd) + Home / End to the
  table's corners, Page Up / Down by 10 rows. The focus stop starts at the current row (`now`). In a
  virtualized table the focused row and column are always rendered, so focus is never lost and
  focusing scrolls the target into view.
- **V4 – Moving and resizing.** With `onItemMove` / `onItemResize` the table reports what a drop would
  change and never changes `items`. Moving shifts the item by whole rows and keeps its length and the
  minutes inside the row; the start stays on the axis. A move whose end would be cut off (past the axis
  end with no next-day column to show the rest) is refused, so the reported end is always one the table can
  draw; running past midnight into a next-day column is fine. Letting go outside the table's body cancels. Resizing snaps the end to a row boundary: at least the start row, at most the last row, under
  24 hours. The result is written as `column`, `start`, `end` in the form of `TimetableItem` (`end` below
  `start` runs past midnight, `1440` is 24:00), so feeding it back to `computeLayout` lands the item on the
  target row. The part of an overnight item carried into the next day's column cannot be moved; it can be
  resized (the end of that day). The preview and the resize handle are placed by CSS Grid like the bars,
  and the handle belongs to the card that carries the end (the last card in `"repeat"` mode, none when the
  item runs past the axis end). A press that moves less than 4 px is a click.
- **V5 – Keyboard move.** With `onItemMove` / `onItemResize`, Space on a card picks it up (Enter still
  clicks when `onItemClick` is set), arrow keys and Page Up / Down choose the target, Space or Enter drops,
  Escape cancels, Shift+Space resizes. Each step is announced through a `role="status"` region next to the
  grid, and after a drop focus follows the item to where `items` placed it.
- **V6 – Click and menu information.** `onItemClick` and `onItemContextMenu` get `{ anchor, point, via }`:
  the card to attach a popover to, the pointer position (`null` from the keyboard) and how it was started.
- **V7 – Cell styling, disabled cells and imperative scrolling.** `cellClassName` adds classes to individual
  body cells. `isCellDisabled` marks cells with `.et-cell--disabled`, `[data-disabled]`, and
  `aria-disabled="true"` (kept focusable in `role="grid"` roving tabindex so arrow navigation passes through
  without getting stuck), suppresses `onCellClick`, and refuses drops or resizes whose placement lands on or
  crosses any disabled cell. The imperative `ref` handle exposes `focusItem`, `scrollToTime`, `scrollToNow`,
  and `scrollToColumn`, working across both plain and virtualized tables.
- **V8 – Advanced editing, RTL and print.** `resizeEdges` exposes handles on `"end"`, `"start"`, or `"both"`
  edges (keyboard `Shift+Space` and `Alt+Shift+Space` for the start edge; `edge` is reported on the change
  event). Guard callbacks (`canDropItem`, `canSelectRange`, `canDropExternal`) return `boolean | string`: a
  string rejects the target and renders `.et-drop-reason` in the preview and in live announcements.
  `onRangeSelect` lets pointer drags across empty cells or `Shift+ArrowUp`/`ArrowDown` + `Enter`/`Space`
  select a single-column time range without triggering `onCellClick`. `onExternalDrop` accepts HTML5
  `DragEvent` drops sized by `externalDropDuration`. Under `dir="rtl"`, CSS Grid, sticky headers/time labels,
  virtualization, `scrollToColumn`, and Left/Right arrow navigation adapt logically, and `@media print` forces a
  light palette, disables sticky headers, and hides drag handles and previews.

## Decisions

These rules started as open questions and were decided by the project owner.

- **Q1 → P6.** An item whose end is before its start continues into the next day.
- **Q2 → T3.** Malformed or out-of-range time strings throw.
- **Q3 → I1.** Duplicate item ids throw.
- **Q4 → I2.** Non-finite `order` throws.
- **Q5 → S4.** In `"repeat"` mode lines are re-packed per row; a long item does not keep its line.
- **Q6 → R4.** A string axis whose end is before its start runs past midnight.

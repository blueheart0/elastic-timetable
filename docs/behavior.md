# Layout behavior specification

[한국어](./behavior.ko.md)

This document pins down how `@blueheart0/elastic-timetable` lays out a timetable. Because these rules distinguish elastic-timetable from an ordinary calendar grid, they act as the library contract: breaking any rule is a breaking change.

Each rule has an id (`R1`, `S2`, …). Tests protecting a rule include its id in their name, so `pnpm test -t "S1"` runs tests for that rule. Spec tests live in [`packages/core/src/spec.test.ts`](../packages/core/src/spec.test.ts); older cases live in `layout.test.ts`, `columns.test.ts`, and `time.test.ts`.

Some rules came from resolving earlier open questions; see [Decisions](#decisions).

## Rows and the time axis

- **R1 – Fixed step.** The axis runs from `start` (inclusive) to `end` (exclusive) in rows of `step` minutes. If the range is not a multiple of `step`, the last row is shorter.
- **R2 – Elastic height.** A row's height in lines equals the number of cards in its busiest cell. Every column shares this height so times stay aligned across columns.
- **R3 – Minimum height.** A row is never shorter than `minLines` (default `1`). With `minLines: 0`, empty rows collapse.
- **R4 – Past midnight.** When `end` is before `start` (for example `start: "22:00", end: "02:00"`), the axis continues past midnight into the next day.
  - Items starting in the after-midnight segment (for example `"00:30"`) are placed there.
  - Numeric minutes may exceed `24:00` directly (`start: 1320, end: 1560`), while numeric `end <= start` is rejected.
  - Formatted labels wrap at midnight (`formatMinutes(1500) === "01:00"`).
  - An `end` equal to `start` is always rejected.

## Which rows an item occupies

- **P1 – Start row.** An item belongs to the row containing its start. Items starting mid-row snap into that row.
- **P2 – End is exclusive.** An item ending exactly on a row boundary does not occupy the next row.
- **P3 – Zero length.** An item whose end equals its start still occupies one row.
- **P4 – Clipping.** An item extending outside the visible axis is clipped to the axis bounds.
  - Clipped ends set `clippedStart` / `clippedEnd`.
  - Items completely outside the axis are excluded and reported in `skipped` with reason `"out-of-range"`.
- **P5 – Unknown column.** An item whose `column` is not a leaf column id (including a group id) is reported in `skipped` with reason `"unknown-column"`.
- **P6 – Past midnight.** An item whose end precedes its start (for example `"23:30"`–`"00:30"`) runs into the next day (`end + 24h`).
  - On an axis ending at midnight, the item is clipped (`clippedEnd`).
  - On an axis crossing midnight (R4), it continues into rows after `24:00`.
- **P7 – Into the next day's column.** The after-midnight portion of an overnight item also renders in the next day's column as far as that column's axis reaches.
  - The continuation is flagged `carriedOver` and `clippedStart`.
  - By default, when outer columns are groups (such as dates), each leaf continues at the same index in the next group (day 1 room 2 → day 2 room 2).
  - `nextDayColumn` overrides the mapping; returning `false` disables carry-over.
  - Nothing is drawn twice: the continuation covers only the part starting at the next column's own `start`.

## Stacking inside a cell

- **S1 – Full width, never side by side.** Cards in a cell stack vertically, one per line. They never overlap or narrow.
- **S2 – Stacking order.** Lines sort by `order` ascending; items without `order` follow items with one; ties keep input order. Every cell uses this rule.
- **S3 – No gaps.** Lines within a cell are numbered consecutively from `0`.
- **S4 – Lines are per cell.** In `"repeat"` mode, a long item may occupy different lines in different rows because each cell packs independently. This keeps rows compact instead of reserving blank lines after shorter items end.

## Items that cover several rows

- **M1 – `"start"` mode (default).** A multi-row item renders one card in its start row and counts toward that row's height only. A vertical bar spans every covered row alongside it.
- **M2 – Bar lanes.** Duration bars in a column pack into lanes using the lowest lane free at each bar's start row. `barLanes[columnId]` reports lanes needed; bars draw only for the visible clipped span.
- **M3 – `"repeat"` mode.** A multi-row item renders a card in every covered row and contributes to each row's height. `isFirst` / `isLast` mark boundary cards; no bars are drawn.
- **M4 – Bar lane cap.** `maxBarLanes` caps simultaneous bar lanes per column in `"start"` mode.
  - Bars requiring lane `>= maxBarLanes` are omitted, `barLanes[columnId]` is capped, and `hiddenBars[columnId]` counts omitted bars per column.
  - `0` hides all bars; `Infinity` (default) imposes no cap.
  - Negative or non-integer finite values throw a `RangeError`.

## Columns

- **C1 – Nested columns.** Definitions with `children` act as groups (for example dates); leaves are real columns numbered left-to-right in depth-first order.
- **C2 – Header.** The header creates one row per nesting level. Leaves shallower than the deepest level span the remaining header rows.
- **C3 – Unique ids.** Column ids must be unique across all levels; duplicates throw.
- **C4 – Empty group.** A column with `children: []` is treated as a leaf.
- **C5 – Column widths.** Leaf columns may specify `width` or `minWidth` (numbers are pixels; strings are CSS Grid track or length values such as `"14rem"` or `"2fr"`).
  - When set, the React renderer generates per-column CSS Grid tracks, scales `--_et-table-min-width`, and measures column offsets for 2D virtualization.
  - When omitted, all columns share `minmax(var(--et-column-min-width), 1fr)`.

## Time input

- **T1 – Time of day only.** Every supported format—minutes, `"HH:mm"`, `"HH:mm:ss"`, ISO date-time, `Date`, Temporal-like `{ hour, minute }`, and dayjs / Moment objects—converts to minutes since 00:00. The column decides the date.
- **T2 – Seconds.** Seconds convert to fractional minutes.
- **T3 – Strict parsing.** Time inputs are validated strictly; invalid values throw a `RangeError`.
  - Strings must match `"H:mm"`, `"HH:mm"`, `"HH:mm:ss(.sss)"`, or an ISO date-time (offsets such as `Z` / `+09:00` and bracketed zones allowed).
  - Hours must be `0–23`; minutes and seconds `0–59`. `24:00` is accepted as end-of-day.
  - Inputs like `"25:99"` or `"9:30abc"` throw. `{ hour, minute }` objects follow the same bounds.

## Input validation

- **I1 – Unique item ids.** Duplicate item `id` values throw an error.
- **I2 – Finite order.** `NaN` or infinite `order` values throw a `RangeError`.

## React rendering

- **V1 – Aligned rows.** Every column in a row uses the row's shared line count so busy cells grow the entire row together.
- **V2 – Accessibility.** The timetable preserves table semantics while making interactive elements real buttons.
  - Cards include their time range for screen readers; items and empty cells become buttons only when click handlers are provided; duration bars stay hidden from assistive technology.
  - Empty-cell buttons are named from group labels, column label, and row start time (`"Mon, Room A, 09:00"`).
  - Header cells expose `aria-colspan` / `aria-rowspan` so screen readers associate columns accurately; virtualized rows insert spanning placeholders for omitted columns.
  - The row header and cells matching `now` carry `aria-current="time"`.
- **V3 – Keyboard.** With click handlers, the table becomes a `role="grid"` with a single Tab stop (roving tabindex).
  - Focus stops inside a cell visit its cell button (`onCellClick`), then its cards top-to-bottom (`onItemClick`); cells with neither receive focus directly.
  - `ArrowUp` / `ArrowDown` walk targets across rows; `ArrowLeft` / `ArrowRight` jump to the neighboring column's first target.
  - `Home` / `End` jump to row ends; `Ctrl` (or `Cmd`) + `Home` / `End` jump to table corners; `Page Up` / `Page Down` step 10 rows.
  - Initial Tab focus lands on the `now` row when present. Virtualized tables always keep the focused row and column mounted and scroll them into view.
- **V4 – Moving and resizing.** With `onItemMove` / `onItemResize`, the table reports proposed changes without mutating `items`.
  - Moving shifts items by whole rows, keeping duration and in-row minute offset. The start stays on the axis.
  - Moves that would clip the end without a next-day column are refused; crossing midnight into a next-day column is allowed. Dropping outside the body cancels.
  - Resizing snaps edges to row boundaries between start row and axis end, strictly under 24 hours.
  - Results use `TimetableItem` format (`column`, `start`, `end`, where `end < start` wraps midnight and `1440` is 24:00), round-tripping cleanly through `computeLayout`.
  - Overnight carry-over fragments cannot be moved, only resized on that day's end edge.
  - Previews and handles use CSS Grid placement. A press moving less than `4px` stays a click.
- **V5 – Keyboard move.** With `onItemMove` / `onItemResize`, `Space` picks up a card (`Enter` still clicks when `onItemClick` is set).
  - Arrow keys and `Page Up` / `Page Down` choose the target; `Space` or `Enter` drops; `Escape` cancels; `Shift+Space` resizes.
  - Each step announces through an adjacent `role="status"` live region, and focus follows the dropped item after state updates.
- **V6 – Click and menu information.** `onItemClick` and `onItemContextMenu` pass `{ anchor, point, via }`: popover anchor card, pointer coordinates (`null` for keyboard), and input source.
- **V7 – Cell styling, disabled cells and imperative scrolling.**
  - `cellClassName` adds classes to individual body cells.
  - `isCellDisabled` applies `.et-cell--disabled`, `[data-disabled]`, and `aria-disabled="true"` (kept focusable for roving tabindex navigation), suppresses `onCellClick`, and refuses drops/resizes touching any disabled cell.
  - The `ref` handle exposes `focusItem`, `scrollToTime`, `scrollToNow`, and `scrollToColumn` for both plain and virtualized tables.
- **V8 – Advanced editing, RTL and print.**
  - `resizeEdges` exposes handles on `"end"`, `"start"`, or `"both"` edges (`Shift+Space` / `Alt+Shift+Space`; events include `edge`).
  - Returning a string from `canDropItem`, `canSelectRange`, or `canDropExternal` refuses the target and renders `.et-drop-reason` in both the preview and live announcements.
  - `onRangeSelect` supports pointer drags across empty cells or `Shift+ArrowUp`/`ArrowDown` + `Enter`/`Space` without triggering `onCellClick`.
  - `onExternalDrop` accepts HTML5 `DragEvent` drops sized by `externalDropDuration`.
  - Under `dir="rtl"`, CSS Grid, sticky headers/labels, virtualization, `scrollToColumn`, and Left/Right arrow keys mirror logically.
  - `@media print` switches to a light palette, disables sticky headers, and hides handles and previews.

## Decisions

Rules settled from earlier open questions:

- **Q1 → P6.** An item whose end is before its start continues into the next day.
- **Q2 → T3.** Malformed or out-of-range time strings throw.
- **Q3 → I1.** Duplicate item ids throw.
- **Q4 → I2.** Non-finite `order` throws.
- **Q5 → S4.** In `"repeat"` mode lines re-pack per row; long items do not keep the same line.
- **Q6 → R4.** A string axis whose end is before its start runs past midnight.

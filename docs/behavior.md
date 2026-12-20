# Layout behavior specification

[한국어](./behavior.ko.md)

This page defines the layout contract of `@blueheart0/elastic-timetable`. Each rule has an ID (`R1`–`V11`) shared with tests and Storybook stories; breaking any rule is treated as a breaking change.

> **Core principles**
> - **Elastic row height:** Every column in a row shares the line count of its busiest cell so timestamps stay aligned.
> - **Full-width stacking:** Cards in the same cell stack vertically by `order` instead of overlapping or shrinking horizontally.
> - **Two multi-row modes:** `start` (default) draws one card with side bars; `repeat` renders a card in every covered row.

## Time axis and rows (R1–R4)

| ID     | Rule           | Behavior                                                                                                                                                                                                                                                                |
| ------ | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **R1** | Fixed step     | The axis runs from `start` (inclusive) to `end` (exclusive) in `step`-minute rows. If the range is not a multiple of `step`, the final row is shorter.                                                                                                                  |
| **R2** | Elastic height | A row's height in lines equals the card count of its busiest cell. All columns share that height.                                                                                                                                                                       |
| **R3** | Minimum height | Rows never shrink below `minLines` (default 1). With `minLines: 0`, empty rows collapse.                                                                                                                                                                                |
| **R4** | Past midnight  | When string `end` precedes `start` (for example 22:00–02:00), the axis continues past midnight. Numeric minutes may exceed 24:00 directly (`1320`–`1560`), while numeric `end <= start` is always rejected. Labels wrap at `00:00` (`formatMinutes(1500) === "01:00"`). |

![Adding items at 09:00 expands every column together and stacks cards top-to-bottom by order](./images/behavior-elastic-en.gif)

## Item placement and overnight (P1–P7)

| ID     | Rule                | Behavior                                                                                                                                                                                                                                                                               |
| ------ | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **P1** | Start row           | An item belongs to the row containing its start time. Mid-row starts snap into that row.                                                                                                                                                                                               |
| **P2** | End is exclusive    | An item ending exactly on a row boundary does not occupy the next row.                                                                                                                                                                                                                 |
| **P3** | Zero length         | An item whose end equals its start still occupies one row.                                                                                                                                                                                                                             |
| **P4** | Clipping            | Ends outside the axis are clipped and flagged with `clippedStart` / `clippedEnd`. Fully out-of-range items are reported in `skipped` as `out-of-range`.                                                                                                                                |
| **P5** | Unknown column      | An item whose `column` is not a leaf column ID (including group IDs) is reported in `skipped` as `unknown-column`.                                                                                                                                                                     |
| **P6** | Overnight item      | When `end` precedes `start` (for example 23:30–00:30), the end wraps forward by 24 hours. Axes ending at midnight clip with `clippedEnd`; axes crossing midnight (R4) continue past `24:00`.                                                                                           |
| **P7** | Next-day carry-over | The after-midnight portion also renders in the next day's column as far as that column's axis reaches, flagged with `carriedOver` and `clippedStart`. By default it maps to the same leaf index in the next top-level group; `nextDayColumn` overrides it or disables it with `false`. |

![Nested columns (Day 1, Day 2), per-column widths (175px / 1fr), and overnight carry-over into the next day column](./images/behavior-overnight-en.png)

## Stacking and multi-row modes (S1–S4, M1–M4)

### Stacking inside a cell (S1–S4)

| ID     | Rule             | Behavior                                                                                                         |
| ------ | ---------------- | ---------------------------------------------------------------------------------------------------------------- |
| **S1** | Full width       | Cards in a cell stack one per line top to bottom; they never overlap or narrow.                                  |
| **S2** | Stacking order   | Sorted by `order` ascending, with unordered items last. Ties preserve input order.                               |
| **S3** | No gaps          | Line indices inside each cell are numbered consecutively from 0.                                                 |
| **S4** | Per-cell packing | In `repeat` mode, a long item may sit on different lines across rows so shorter ended items leave no blank rows. |

### Multi-row items (M1–M4)

| ID     | Rule                   | Behavior                                                                                                                                                                                                           |
| ------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **M1** | `start` mode (default) | One card renders in the start row and counts toward that row only. A vertical bar spans every covered row alongside it.                                                                                            |
| **M2** | Bar lanes              | Bars pack into the lowest lane free at their start row. `barLanes[columnId]` reports lanes used; bars draw only within the visible clipped range.                                                                  |
| **M3** | `repeat` mode          | A card renders in every covered row and contributes to each row's height. `isFirst` / `isLast` mark boundaries; no bars are drawn.                                                                                 |
| **M4** | Bar lane cap           | `maxBarLanes` caps bar lanes per column in `start` mode. Omitted bars are counted in `hiddenBars[columnId]` (`0` hides all, `Infinity` removes the cap, negative or non-integer finite values throw `RangeError`). |

![Comparison of start mode (3 bar lanes), maxBarLanes={1} cap (hiddenBars: 2), and repeat mode](./images/behavior-modes-en.gif)

## Columns, time input, and validation (C1–C5, T1–T3, I1–I2)

### Columns (C1–C5)

| ID     | Rule           | Behavior                                                                                                                                                                                                                                   |
| ------ | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **C1** | Nested columns | Definitions with `children` act as groups (such as dates); leaves are real columns numbered left-to-right in depth-first order.                                                                                                            |
| **C2** | Header rows    | Each nesting level creates one header row. Shallower leaves span the remaining header rows.                                                                                                                                                |
| **C3** | Unique IDs     | Column IDs must be unique across all levels; duplicates throw.                                                                                                                                                                             |
| **C4** | Empty group    | A column with `children: []` is treated as a leaf.                                                                                                                                                                                         |
| **C5** | Column widths  | Leaf `width` / `minWidth` (pixel numbers or CSS Grid track strings) generate per-column tracks, update `--_et-table-min-width`, and feed 2D virtualization offsets. When omitted, columns share `minmax(var(--et-column-min-width), 1fr)`. |

### Time input and validation (T1–T3, I1–I2)

| ID     | Rule             | Behavior                                                                                                                                                                                                                |
| ------ | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **T1** | Time of day only | Numeric minutes, `HH:mm(:ss)`, ISO date-time, `Date`, Temporal-like `{ hour, minute }`, and dayjs/Moment objects all convert to minutes since 00:00. The column defines the date.                                       |
| **T2** | Seconds          | Seconds convert to fractional minutes.                                                                                                                                                                                  |
| **T3** | Strict parsing   | Hours must be 0–23, minutes and seconds 0–59, with `24:00` allowed as end-of-day. Offsets (`Z`, `+09:00`) and bracketed zones are accepted; invalid strings or objects such as `25:99` or `9:30abc` throw `RangeError`. |
| **I1** | Unique item IDs  | Duplicate item `id` values throw an error.                                                                                                                                                                              |
| **I2** | Finite `order`   | `NaN` or infinite `order` throws `RangeError`.                                                                                                                                                                          |

## Rendering contract (V1–V11)

See [component API](./api.md) and [Customizing styles](./customizing.md) for props, shortcuts, ref methods, and CSS classes.

| ID      | Area                         | Contract                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **V1**  | Aligned rows                 | Every column in a row uses the shared line count so busy cells expand the full row together.                                                                                                                                                                                                                                                                                                                       |
| **V2**  | Accessibility                | Cards and empty cells become buttons only when click handlers are provided, and bars stay hidden from assistive technology. `aria-colspan` / `aria-rowspan` and `now` row `aria-current="time"` are maintained; omitted virtualized columns use spanning placeholders.                                                                                                                                             |
| **V3**  | Keyboard navigation          | Interactive tables act as a single Tab-stop `role="grid"` (roving tabindex). Arrows, `Home` / `End`, `Ctrl/Cmd` + `Home` / `End`, and `Page Up/Down` navigate and always scroll focused virtualized cells into view.                                                                                                                                                                                               |
| **V4**  | Move and resize              | `onItemMove` / `onItemResize` emit proposed values ready for `computeLayout` without mutating `items`. Presses under `4px` stay clicks; carry-over fragments cannot be moved and only resize on the end edge.                                                                                                                                                                                                      |
| **V5**  | Keyboard editing             | `Space` picks up (`Shift+Space` resizes), arrows / `Page Up/Down` move, `Space` / `Enter` commits, and `Escape` cancels. Progress announces through a `role="status"` live region.                                                                                                                                                                                                                                 |
| **V6**  | Click and menu info          | `onItemClick` and `onItemContextMenu` receive `{ anchor, point, via }` (`point` is `null` for keyboard input).                                                                                                                                                                                                                                                                                                     |
| **V7**  | Cell control and scroll      | `cellClassName` styles body cells; `isCellDisabled` keeps focus intact while blocking clicks and drops. `ref` exposes `focusItem`, `scrollToTime`, `scrollToNow`, and `scrollToColumn` on plain and virtualized tables.                                                                                                                                                                                            |
| **V8**  | Advanced editing, RTL, print | Supports `resizeEdges`, string refusal reasons (`.et-drop-reason`), `onRangeSelect`, and `onExternalDrop`. `dir="rtl"` mirrors layout, arrow keys, virtualization, and scrolling; `@media print` uses a light palette, static headers, and hides editing UI.                                                                                                                                                       |
| **V9**  | Same-cell reordering         | `onItemReorder` lets users reorder cards inside a cell via pointer drag (`.et-drop-line` insertion indicator with zero height shift), `Alt+ArrowUp` / `Alt+ArrowDown`, or pickup mode when `onItemMove` is unset. `canReorderItem` returns `false` or a reason string; `applyItemReorder` updates `order` sequentially.                                                                                            |
| **V10** | Linked highlight & callbacks | Hovering or focusing a card or bar links matching cards, duration bars, and overnight carry-over parts (`.et-card--linked`, `.et-bar--linked`), while `activeItemId` applies controlled `--active` classes. `hiddenBars` shows a `+N` header badge and `meta` (`{ barLanes, hiddenBars, itemCount }`); `onItemDoubleClick`, `onCellDoubleClick`, `onHeaderClick`, and `onItemHover` emit fine-grained events.      |
| **V11** | Pinned top band              | `pinnedTopItems` renders a sticky row above the timed body rows (all leaf columns remain mounted even under horizontal virtualization; `data-pinned-item` stays separate from body `data-item`). Supports bidirectional pointer and keyboard drag with body slots (`onItemMoveToPinnedTop`, `onPinnedTopItemSchedule`), same-band reorder/move (`onPinnedTopItemMove`, `applyPinnedTopMove`), and refusal reasons. |

## Verifying rules with tests

Unit tests live in [`spec.test.ts`](../packages/core/src/spec.test.ts) and Gherkin BDD specs live in [`layout-rules.feature`](../packages/core/src/features/layout-rules.feature). Run one rule with `pnpm test -t "S1"` or the full BDD suite with `pnpm test:bdd`; visual examples are listed in the [Storybook guide](./storybook.md).

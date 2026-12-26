import { normalizeItemMinutes } from "./layout.js";
import { toMinutes } from "./time.js";
import type { TimeInput, TimetableItem, TimetableLayout } from "./types.js";

const MINUTES_PER_DAY = 24 * 60;

/** An item's place on the axis, in minutes (`Row.start` units; may be 1440 or more on an axis past midnight). */
export interface ItemSpan {
  readonly column: string;
  readonly start: number;
  /** Never before `start`: an item running past midnight has an `end` above 1440 here. */
  readonly end: number;
}

/** New values for a {@link TimetableItem}, ready to be written back (minutes since 00:00). */
export interface ItemTimes {
  readonly column: string;
  /** `0 <= start < 1440`. */
  readonly start: number;
  /** Same rule as `TimetableItem.end`: `end < start` means the item runs past midnight; `1440` is 24:00. */
  readonly end: number;
  /** Start and end on the unwrapped axis, for dates: add them to the column's date at 00:00. */
  readonly startOnAxis: number;
  readonly endOnAxis: number;
}

const axisOf = (layout: TimetableLayout) => {
  const first = layout.rows[0];
  const last = layout.rows[layout.rows.length - 1];
  if (!first || !last) throw new RangeError("The layout has no rows");
  return { axisStart: first.start, axisEnd: last.end, rowCount: layout.rows.length };
};

/** Where an item sits on the layout's axis, using the same rules as `computeLayout`. */
export function itemSpan(
  layout: TimetableLayout,
  item: TimetableItem,
  parseTime: (input: TimeInput) => number = toMinutes,
): ItemSpan {
  const { axisStart, axisEnd } = axisOf(layout);
  const [start, end] = normalizeItemMinutes(item, axisStart, axisEnd, parseTime);
  return { column: item.column, start, end };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Moves a span by whole rows and keeps its length (and its minutes inside the row), so moving never changes
 * a duration. The start stays on the axis; the end is not clamped, so an item may run past the axis end or past
 * midnight. Pass `column` to move it to another leaf column.
 */
export function moveSpan(layout: TimetableLayout, span: ItemSpan, rowDelta: number, column?: string): ItemSpan {
  const { axisStart, axisEnd, rowCount } = axisOf(layout);
  const step = layout.step;
  const startRow = Math.floor((span.start - axisStart) / step);
  // A start that is already outside the axis is not pushed further out.
  const newRow = clamp(startRow + rowDelta, Math.min(startRow, 0), Math.max(startRow, rowCount - 1));
  let start = span.start + (newRow - startRow) * step;
  if (start >= axisEnd) start = layout.rows[rowCount - 1]?.start ?? start;
  const shift = start - span.start;
  return { column: column ?? span.column, start, end: span.end + shift };
}

/** Which edge of a span {@link resizeSpan} adjusts. */
export type ResizeEdge = "start" | "end";

/**
 * Moves the start or end edge of a span by whole rows and snaps it to a row boundary. The shortest result
 * covers one row; the longest stops before 24 hours or at the axis bounds. With `carriedOver`, the span is
 * the part after midnight in the next day's column (only the end edge can be resized there).
 * Returns the same span when the adjusted edge stays in its row.
 */
export function resizeSpan(
  layout: TimetableLayout,
  span: ItemSpan,
  rowDelta: number,
  options: { readonly carriedOver?: boolean; readonly edge?: ResizeEdge } = {},
): ItemSpan {
  const { axisStart, rowCount } = axisOf(layout);
  const step = layout.step;
  const edge = options.edge ?? "end";
  if (edge === "start") {
    if (options.carriedOver) return span;
    const startRow = Math.floor((span.start - axisStart) / step);
    const endRow = span.end > span.start ? Math.ceil((span.end - axisStart) / step) - 1 : startRow;
    const maxRow = Math.min(rowCount - 1, endRow);
    let minRow = 0;
    while (minRow < maxRow && span.end - (layout.rows[minRow]?.start ?? 0) >= MINUTES_PER_DAY) minRow++;
    const newRow = clamp(startRow + rowDelta, minRow, Math.max(minRow, maxRow));
    if (newRow === startRow) return span;
    return { ...span, start: layout.rows[newRow]?.start ?? span.start };
  }
  const offset = options.carriedOver ? MINUTES_PER_DAY : 0;
  const startRow = Math.floor((span.start - axisStart) / step);
  const endRow = span.end > span.start ? Math.ceil((span.end - offset - axisStart) / step) - 1 : startRow;
  const minRow = options.carriedOver ? 0 : Math.max(startRow, 0);
  let maxRow = rowCount - 1;
  while (maxRow > minRow && (layout.rows[maxRow]?.end ?? 0) + offset >= span.start + MINUTES_PER_DAY) maxRow--;
  const newRow = clamp(endRow + rowDelta, minRow, Math.max(minRow, maxRow));
  if (newRow === endRow) return span;
  return { ...span, end: (layout.rows[newRow]?.end ?? span.end) + offset };
}

/** Turns a span into values to store on the item. */
export function toItemTimes(span: ItemSpan): ItemTimes {
  const day = Math.floor(span.start / MINUTES_PER_DAY);
  const start = span.start - day * MINUTES_PER_DAY;
  const e = span.end - day * MINUTES_PER_DAY;
  return {
    column: span.column,
    start,
    end: e > MINUTES_PER_DAY && span.end - span.start < MINUTES_PER_DAY ? e - MINUTES_PER_DAY : e,
    startOnAxis: span.start,
    endOnAxis: span.end,
  };
}

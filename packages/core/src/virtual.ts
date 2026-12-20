import type { Row } from "./types.js";

/**
 * Windowing math for large tables. Pieces are still placed by CSS Grid: virtualization only
 * decides *which* rows and columns are rendered. Rows outside the window keep their own grid
 * track, sized from the row's `lines` with the theme's CSS variables, so nothing is measured.
 */

/** Tables with at least this many body cells (rows × leaf columns) are virtualized by `virtualize="auto"`. */
export const DEFAULT_VIRTUALIZE_THRESHOLD = 1500;

/** Rows / columns rendered beyond each edge of the visible area. */
export const OVERSCAN_ROWS = 4;
export const OVERSCAN_COLUMNS = 1;

/** Rows and columns rendered before the visible area is known (server render, first client render). */
export const INITIAL_ROWS = 40;
export const INITIAL_COLUMNS = 16;

export type VirtualizeOption = boolean | "auto";

export function shouldVirtualize(
  option: VirtualizeOption,
  rowCount: number,
  columnCount: number,
  threshold: number,
): boolean {
  if (option === "auto") return rowCount * columnCount >= threshold;
  return option;
}

/** Theme sizes in px, read once from the theme's CSS variables. */
export interface ThemeMetrics {
  readonly lineHeight: number;
  readonly lineGap: number;
  readonly cellPadding: number;
  readonly timeWidth: number;
  readonly columnMinWidth: number;
}

/** Default theme at a 16px root font size. */
export const DEFAULT_METRICS: ThemeMetrics = {
  lineHeight: 28,
  lineGap: 2,
  cellPadding: 2,
  timeWidth: 72,
  columnMinWidth: 144,
};

/** Cells have a 1px bottom border on top of their min-height (see styles.css). */
const ROW_BORDER = 1;

/** A row's height in px when its cards are one line each (the default theme). */
export function rowHeight(lines: number, m: ThemeMetrics): number {
  const l = Math.max(1, lines);
  return l * m.lineHeight + (l - 1) * m.lineGap + 2 * m.cellPadding + ROW_BORDER;
}

/**
 * Row sizes in px: the measured size for rows that have been rendered, otherwise the one-line
 * estimate scaled by how far measured rows were from their estimate (wrapping cards make rows taller).
 * `measured[r]` is `NaN` for rows never rendered.
 */
export interface RowSizes {
  readonly sizes: Float64Array;
  /** `offsets[r]` is the top of row `r` below the header, `offsets[rows.length]` the body height. */
  readonly offsets: Float64Array;
  /** Measured ÷ estimated over the measured rows (`1` when nothing is measured yet). */
  readonly ratio: number;
}

export function rowSizes(
  rows: readonly Row[],
  m: ThemeMetrics,
  measured?: Float64Array,
  hiddenRows?: ReadonlySet<number>,
): RowSizes {
  let measuredSum = 0;
  let estimatedSum = 0;
  if (measured) {
    for (let r = 0; r < rows.length; r++) {
      if (hiddenRows?.has(r)) continue;
      const h = measured[r] ?? Number.NaN;
      if (Number.isNaN(h)) continue;
      measuredSum += h;
      estimatedSum += rowHeight(rows[r]?.lines ?? 1, m);
    }
  }
  // Ignore sub-pixel noise so one-line cards keep the exact CSS estimate.
  const raw = estimatedSum > 0 ? measuredSum / estimatedSum : 1;
  const ratio = Math.abs(raw - 1) < 0.001 ? 1 : raw;
  const sizes = new Float64Array(rows.length);
  const offsets = new Float64Array(rows.length + 1);
  for (let r = 0; r < rows.length; r++) {
    if (hiddenRows?.has(r)) {
      sizes[r] = 0;
    } else {
      const h = measured?.[r] ?? Number.NaN;
      sizes[r] = Number.isNaN(h) ? rowHeight(rows[r]?.lines ?? 1, m) * ratio : h;
    }
    offsets[r + 1] = (offsets[r] ?? 0) + (sizes[r] ?? 0);
  }
  return { sizes, offsets, ratio };
}

/** Rows `[first, last)` that intersect `[top, bottom)` (px from the top of the body), plus overscan. */
export function visibleRows(
  offsets: Float64Array,
  top: number,
  bottom: number,
  overscan = OVERSCAN_ROWS,
): [number, number] {
  const count = offsets.length - 1;
  if (count <= 0) return [0, 0];
  // First row whose bottom edge is below `top`.
  let lo = 0;
  let hi = count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((offsets[mid + 1] ?? 0) > top) hi = mid;
    else lo = mid + 1;
  }
  let last = lo;
  while (last < count && (offsets[last] ?? 0) < bottom) last++;
  const first = Math.min(lo, count - 1);
  return [Math.max(0, first - overscan), Math.min(count, Math.max(last, first + 1) + overscan)];
}

/**
 * Columns `[first, last)` that intersect `[left, right)` (px from the left edge of the first column), plus overscan.
 * Columns share the width equally (`minmax(min, 1fr)`), so positions follow from the table's width.
 */
export function visibleColumns(
  columnCount: number,
  tableWidth: number,
  left: number,
  right: number,
  m: ThemeMetrics,
  overscan = OVERSCAN_COLUMNS,
  offsets?: Float64Array,
): [number, number] {
  if (columnCount <= 0) return [0, 0];
  if (offsets && offsets.length === columnCount + 1) {
    return visibleRows(offsets, left, right, overscan);
  }
  const width = Math.max(m.columnMinWidth, (tableWidth - m.timeWidth) / columnCount, 1);
  const first = Math.min(columnCount - 1, Math.max(0, Math.floor(left / width)));
  const last = Math.min(columnCount, Math.max(first + 1, Math.ceil(right / width)));
  return [Math.max(0, first - overscan), Math.min(columnCount, last + overscan)];
}

/** A computed track for a row that is not rendered: the one-line size in the theme's own units. */
export const estimatedTrack = (lines: number) => {
  const l = Math.max(1, lines);
  return `calc(${l} * var(--_et-line-height) + ${l - 1} * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + ${ROW_BORDER}px)`;
};

/**
 * `grid-template-rows` for the body: `auto` for rendered rows `[first, last)`, `track(r)` for the others.
 * Runs of equal tracks are merged with `repeat()`.
 */
export function bodyRowTracks(
  rows: readonly Row[],
  first: number,
  last: number,
  track: (row: number) => string = (r) => estimatedTrack(rows[r]?.lines ?? 1),
  hiddenRows?: ReadonlySet<number>,
): string {
  const parts: string[] = [];
  let token = "";
  let count = 0;
  const flush = () => {
    if (count) parts.push(count === 1 ? token : `repeat(${count}, ${token})`);
  };
  for (let r = 0; r < rows.length; r++) {
    const t = hiddenRows?.has(r) ? "0px" : r >= first && r < last ? "auto" : track(r);
    if (t === token) count++;
    else {
      flush();
      token = t;
      count = 1;
    }
  }
  flush();
  return parts.join(" ");
}

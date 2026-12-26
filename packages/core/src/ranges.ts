/**
 * Pure helpers for declarative background time ranges, collapsible empty/non-working intervals,
 * and proportional current-time indicator placement.
 */
import { formatMinutes, normalizeTimeInterval, toMinutes } from "./time.js";
import type { LeafColumn, Row, TimeInput, TimetableLayout } from "./types.js";
import { type CellInfo, findRowForTime } from "./view.js";

const MINUTES_PER_DAY = 24 * 60;

export type BackgroundRangeKind = "business" | "break" | "blocked" | "custom";

export interface BackgroundRange {
  readonly id?: string;
  /** Target leaf column id(s). Omit to apply across all leaf columns. */
  readonly column?: string | readonly string[];
  readonly start: TimeInput;
  readonly end: TimeInput;
  readonly kind?: BackgroundRangeKind;
  readonly label?: string;
  readonly className?: string;
  /** Defaults to `true` when `kind === "blocked"`, otherwise `false`. */
  readonly disabled?: boolean;
  /** Refusal reason shown when interaction with a disabled cell in this range is blocked. */
  readonly reason?: string;
  /** When `true` and covering every leaf column without items or `now`, the range may collapse. */
  readonly collapsible?: boolean;
}

export interface BackgroundBandPlacement {
  readonly key: string;
  readonly id?: string;
  readonly kind: BackgroundRangeKind;
  readonly column: string;
  readonly columnIndex: number;
  readonly rowStart: number;
  /** Inclusive. */
  readonly rowEnd: number;
  /** Minutes since 00:00 (clipped to the visible axis). */
  readonly start: number;
  /** Minutes since 00:00 (clipped to the visible axis). */
  readonly end: number;
  readonly label?: string;
  readonly className?: string;
  readonly disabled: boolean;
  readonly reason?: string;
  readonly collapsible: boolean;
}

export interface ResolvedBackgroundRanges {
  readonly bands: readonly BackgroundBandPlacement[];
  readonly disabledCellReasons: ReadonlyMap<string, string | true>;
}

export interface CollapsedRangeSummary {
  readonly rowStart: number;
  /** Inclusive. */
  readonly rowEnd: number;
  /** Minutes since 00:00. */
  readonly start: number;
  /** Minutes since 00:00. */
  readonly end: number;
  readonly rowCount: number;
  readonly label?: string;
}

export interface CollapsedRangesOptions {
  readonly collapseEmptyRanges?: boolean | number | undefined;
  readonly backgroundRanges?: readonly BackgroundBandPlacement[] | undefined;
  readonly nowRow?: number | undefined;
  readonly expandedKeys?: ReadonlySet<string> | undefined;
}

export interface CollapsedRangesResult {
  readonly byStartRow: ReadonlyMap<number, CollapsedRangeSummary>;
  readonly hiddenRows: ReadonlySet<number>;
  readonly ownerByRow: ReadonlyMap<number, number>;
  readonly ranges: readonly CollapsedRangeSummary[];
}

export type NowIndicatorMode = "row" | "line";

export interface NowIndicatorPosition {
  readonly row: number;
  /** Normalized offset within the row, clamped to `[0, 1]`. */
  readonly offset: number;
  readonly minutes: number;
}

export const collapsedRangeKey = (rowStart: number, rowEnd: number): string => `${rowStart}:${rowEnd}`;

/** Resolves declarative `backgroundRanges` against the computed timetable layout. */
export function resolveBackgroundRanges(
  ranges: readonly BackgroundRange[] | undefined,
  layout: TimetableLayout,
  parseTime: (input: TimeInput) => number = toMinutes,
): ResolvedBackgroundRanges {
  const bands: BackgroundBandPlacement[] = [];
  const disabledCellReasons = new Map<string, string | true>();
  if (!ranges || ranges.length === 0 || layout.rows.length === 0 || layout.columns.length === 0) {
    return { bands, disabledCellReasons };
  }

  const firstRow = layout.rows[0] as Row;
  const lastRow = layout.rows[layout.rows.length - 1] as Row;
  const axisStart = firstRow.start;
  const axisEnd = lastRow.end;
  const rowCount = layout.rows.length;
  const step = layout.step;
  const colById = new Map<string, LeafColumn>();
  for (const col of layout.columns) {
    colById.set(col.id, col);
    for (const childId of col.collapsedChildIds ?? []) colById.set(childId, col);
  }

  for (const [index, range] of ranges.entries()) {
    const [s, e] = normalizeTimeInterval(range.start, range.end, axisStart, axisEnd, parseTime);
    if (e <= s) continue;

    const clippedStart = Math.max(axisStart, s);
    const clippedEnd = Math.min(axisEnd, e);
    if (clippedEnd <= clippedStart) continue;

    const rowStart = Math.floor((clippedStart - axisStart) / step);
    const rowEnd = Math.min(rowCount - 1, Math.ceil((clippedEnd - axisStart) / step) - 1);
    if (rowEnd < rowStart) continue;

    let targetCols: readonly LeafColumn[];
    if (range.column === undefined) {
      targetCols = layout.columns;
    } else if (typeof range.column === "string") {
      const col = colById.get(range.column);
      targetCols = col ? [col] : [];
    } else {
      const targets = new Set(range.column.map((id) => colById.get(id)));
      targetCols = layout.columns.filter((c) => targets.has(c));
    }
    if (targetCols.length === 0) continue;

    const kind: BackgroundRangeKind = range.kind ?? "custom";
    const disabled = range.disabled ?? kind === "blocked";
    const reason = range.reason ?? (disabled ? range.label : undefined);
    const collapsible = range.collapsible === true;

    for (const col of targetCols) {
      bands.push({
        key: `${range.id ?? index}:${col.id}:${rowStart}:${rowEnd}`,
        ...(range.id === undefined ? {} : { id: range.id }),
        kind,
        column: col.id,
        columnIndex: col.index,
        rowStart,
        rowEnd,
        start: (layout.rows[rowStart] as Row).start,
        end: (layout.rows[rowEnd] as Row).end,
        ...(range.label === undefined ? {} : { label: range.label }),
        ...(range.className === undefined ? {} : { className: range.className }),
        disabled,
        ...(reason === undefined ? {} : { reason }),
        collapsible,
      });

      if (disabled) {
        for (let r = rowStart; r <= rowEnd; r++) {
          const cellKey = `${r}:${col.index}`;
          const existing = disabledCellReasons.get(cellKey);
          if (existing === undefined || (typeof existing !== "string" && reason !== undefined)) {
            disabledCellReasons.set(cellKey, reason ?? true);
          }
        }
      }
    }
  }

  return { bands, disabledCellReasons };
}

/** Composes user-supplied `isCellDisabled` with disabled cells derived from `backgroundRanges`. */
export function composeCellDisabled(
  isCellDisabled: ((cell: CellInfo, column: LeafColumn) => boolean) | undefined,
  disabledCellReasons: ReadonlyMap<string, string | true>,
): {
  readonly isCellDisabled: ((cell: CellInfo, column: LeafColumn) => boolean) | undefined;
  readonly getCellDisabledReason: ((cell: CellInfo, column: LeafColumn) => string | undefined) | undefined;
} {
  if (disabledCellReasons.size === 0) {
    return { isCellDisabled, getCellDisabledReason: undefined };
  }
  return {
    isCellDisabled: (cell, col) =>
      Boolean(isCellDisabled?.(cell, col)) || disabledCellReasons.has(`${cell.row}:${col.index}`),
    getCellDisabledReason: (cell, col) => {
      const value = disabledCellReasons.get(`${cell.row}:${col.index}`);
      return typeof value === "string" ? value : undefined;
    },
  };
}

/** Computes contiguous empty or full-width collapsible background ranges that can collapse to summary rows. */
export function computeCollapsedRanges(
  layout: TimetableLayout,
  options: CollapsedRangesOptions = {},
): CollapsedRangesResult {
  const byStartRow = new Map<number, CollapsedRangeSummary>();
  const hiddenRows = new Set<number>();
  const ownerByRow = new Map<number, number>();
  const ranges: CollapsedRangeSummary[] = [];

  const opt = options.collapseEmptyRanges;
  const minRun = typeof opt === "number" ? Math.max(1, Math.floor(opt)) : opt === true ? 2 : 0;
  const bands = options.backgroundRanges ?? [];
  const hasCollapsibleBand = bands.some((b) => b.collapsible);
  if ((minRun === 0 && !hasCollapsibleBand) || layout.rows.length === 0 || layout.columns.length === 0) {
    return { byStartRow, hiddenRows, ownerByRow, ranges };
  }

  const occupiedRows = new Set<number>();
  for (const p of layout.placements) {
    if (p.kind !== "card") continue;
    const lastRow = layout.mode === "repeat" ? p.row : p.row + p.rowSpan - 1;
    for (let r = p.row; r <= lastRow; r++) occupiedRows.add(r);
  }
  if (options.nowRow !== undefined && options.nowRow >= 0) occupiedRows.add(options.nowRow);

  const colCount = layout.columns.length;
  const collapsibleColsByRow = new Map<number, Set<number>>();
  const labeledColsByRow = new Map<number, { label: string; cols: Set<number> }[]>();
  const collapsibleLabeledColsByRow = new Map<number, { label: string; cols: Set<number> }[]>();
  const recordLabel = (
    target: Map<number, { label: string; cols: Set<number> }[]>,
    row: number,
    label: string,
    columnIndex: number,
  ) => {
    const list = target.get(row) ?? [];
    let entry = list.find((item) => item.label === label);
    if (!entry) {
      entry = { label, cols: new Set<number>() };
      list.push(entry);
      target.set(row, list);
    }
    entry.cols.add(columnIndex);
  };
  for (const band of bands) {
    for (let r = band.rowStart; r <= band.rowEnd; r++) {
      if (band.disabled && !band.collapsible) {
        occupiedRows.add(r);
      }
      if (band.collapsible) {
        const set = collapsibleColsByRow.get(r) ?? new Set<number>();
        set.add(band.columnIndex);
        collapsibleColsByRow.set(r, set);
      }
      if (band.label) {
        recordLabel(band.collapsible ? collapsibleLabeledColsByRow : labeledColsByRow, r, band.label, band.columnIndex);
      }
    }
  }

  const collapsibleRangeRows = new Set<number>();
  for (const [r, cols] of collapsibleColsByRow) {
    if (cols.size === colCount && !occupiedRows.has(r)) collapsibleRangeRows.add(r);
  }
  const fullRowLabelByRow = new Map<number, string>();
  for (const [r, list] of labeledColsByRow) {
    const full = list.find((entry) => entry.cols.size === colCount);
    if (full) fullRowLabelByRow.set(r, full.label);
  }
  for (const [r, list] of collapsibleLabeledColsByRow) {
    const full = list.find((entry) => entry.cols.size === colCount);
    if (full) fullRowLabelByRow.set(r, full.label);
  }

  const commitRun = (runStart: number, runEnd: number, label: string | undefined, allCollapsible: boolean) => {
    const rowCount = runEnd - runStart + 1;
    if (!allCollapsible && !(minRun > 0 && rowCount >= minRun)) return;
    if (options.expandedKeys?.has(collapsedRangeKey(runStart, runEnd))) return;
    const startRow = layout.rows[runStart] as Row;
    const endRow = layout.rows[runEnd] as Row;
    const summary: CollapsedRangeSummary = {
      rowStart: runStart,
      rowEnd: runEnd,
      start: startRow.start,
      end: endRow.end,
      rowCount,
      ...(label === undefined ? {} : { label }),
    };
    ranges.push(summary);
    byStartRow.set(runStart, summary);
    for (let r = runStart; r <= runEnd; r++) {
      ownerByRow.set(r, runStart);
      if (r > runStart) hiddenRows.add(r);
    }
  };

  let runStart = -1;
  let runLabel: string | undefined;
  let allCollapsible = true;
  for (let r = 0; r < layout.rows.length; r++) {
    const collapsibleRow = collapsibleRangeRows.has(r);
    const eligible = !occupiedRows.has(r) && (minRun > 0 || collapsibleRow);
    const label = fullRowLabelByRow.get(r);
    if (!eligible) {
      if (runStart >= 0) {
        commitRun(runStart, r - 1, runLabel, allCollapsible);
        runStart = -1;
      }
      continue;
    }
    if (runStart < 0) {
      runStart = r;
      runLabel = label;
      allCollapsible = collapsibleRow;
    } else if (label !== runLabel) {
      commitRun(runStart, r - 1, runLabel, allCollapsible);
      runStart = r;
      runLabel = label;
      allCollapsible = collapsibleRow;
    } else {
      allCollapsible = allCollapsible && collapsibleRow;
    }
  }
  if (runStart >= 0) {
    commitRun(runStart, layout.rows.length - 1, runLabel, allCollapsible);
  }

  return { byStartRow, hiddenRows, ownerByRow, ranges };
}

/** Default toggle label for a collapsed empty or background time range. */
export function defaultCollapsedRangeLabel(
  range: CollapsedRangeSummary,
  formatTimeRange?: (startMinutes: number, endMinutes: number) => string,
): string {
  const span = formatTimeRange
    ? formatTimeRange(range.start, range.end)
    : `${formatMinutes(range.start)}–${formatMinutes(range.end)}`;
  if (range.label) return `${span} · ${range.label}`;
  return `${span} · ${range.rowCount} ${range.rowCount === 1 ? "empty slot" : "empty slots"}`;
}

/** Resolves the proportional vertical offset of `now` within its containing row. */
export function computeNowIndicator(
  rows: readonly Row[],
  now: TimeInput | null | undefined,
  parseTime: (input: TimeInput) => number = toMinutes,
): NowIndicatorPosition | null {
  if (now == null) return null;
  const row = findRowForTime(rows, now, parseTime);
  if (row < 0) return null;
  const target = rows[row] as Row;
  let minutes = parseTime(now);
  if (minutes < target.start) minutes += MINUTES_PER_DAY;
  const duration = target.end - target.start;
  const rawOffset = duration > 0 ? (minutes - target.start) / duration : 0;
  const offset = Math.min(1, Math.max(0, rawOffset));
  return { row, offset, minutes };
}

import { flattenColumns, nextDayColumns } from "./columns.js";
import { normalizeTimeInterval, toMinutes } from "./time.js";
import type {
  BarPlacement,
  CardPlacement,
  ColumnDef,
  LayoutOptions,
  LeafColumn,
  NextDayColumnOption,
  Placement,
  Row,
  TimeInput,
  TimetableItem,
  TimetableLayout,
} from "./types.js";

/** Returns the linked reservation group id of an item, if any. */
export function getGroupId(item: { readonly groupId?: string }): string | undefined {
  return item.groupId;
}

function normalizeBuffer(value: number | undefined): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
}

const MINUTES_PER_DAY = 24 * 60;

interface Span {
  readonly item: TimetableItem;
  readonly inputIndex: number;
  readonly columnId: string;
  readonly columnIndex: number;
  /** The part of an overnight item carried over into the next day's column. */
  readonly carriedOver: boolean;
  /** Rows on the full (unclipped) axis. */
  readonly firstRow: number;
  readonly lastRow: number;
  /** Rows after clipping to the visible axis. */
  readonly rowStart: number;
  readonly rowEnd: number;
}

/**
 * An item's start and end in minutes on the axis: an item starting after midnight on an axis that runs
 * past midnight belongs to the next day, and an end before the start runs past midnight (R4, P2).
 */
export function normalizeItemMinutes(
  item: TimetableItem,
  axisStart: number,
  axisEnd: number,
  parseTime: (input: TimeInput) => number = toMinutes,
): [number, number] {
  return normalizeTimeInterval(item.start, item.end, axisStart, axisEnd, parseTime);
}

export function resolveNextDayColumn(
  leaves: readonly LeafColumn[],
  nextDayColumn: NextDayColumnOption | undefined,
): (id: string) => string | undefined {
  if (nextDayColumn === false) return () => undefined;
  if (nextDayColumn !== undefined) return nextDayColumn;
  const autoNextDay = nextDayColumns(leaves);
  return (id) => autoNextDay.get(id);
}

/** Returns the portion visible on the next column's axis, shifted back by a day. */
export function carryOverInterval(start: number, end: number, axisStart: number): [number, number] | null {
  if (end <= MINUTES_PER_DAY) return null;
  const carriedStart = Math.max(start, axisStart + MINUTES_PER_DAY) - MINUTES_PER_DAY;
  const carriedEnd = end - MINUTES_PER_DAY;
  return carriedEnd > carriedStart ? [carriedStart, carriedEnd] : null;
}

function compareOrder(a: Span, b: Span): number {
  const ao = a.item.order ?? Number.POSITIVE_INFINITY;
  const bo = b.item.order ?? Number.POSITIVE_INFINITY;
  if (ao !== bo) return ao < bo ? -1 : 1;
  return a.inputIndex - b.inputIndex;
}

/**
 * Lays out items on an elastic timetable.
 *
 * Rows have a fixed time step. When several items fall into the same row, the row grows
 * (in every column at once) and the items are stacked top to bottom by `order`,
 * so cards never overlap or get narrower.
 */
export function computeLayout(
  items: readonly TimetableItem[],
  columnDefs: readonly ColumnDef[],
  options: LayoutOptions,
): TimetableLayout {
  const mode = options.mode ?? "start";
  const step = options.step;
  if (!Number.isFinite(step)) throw new RangeError(`step must be finite (got ${step})`);
  if (step <= 0) throw new RangeError(`step must be greater than 0 (got ${step})`);
  const parseTime = options.parseTime ?? toMinutes;
  const axisStart = parseTime(options.start);
  let axisEnd = parseTime(options.end);
  if (!Number.isFinite(axisStart) || !Number.isFinite(axisEnd)) {
    throw new RangeError("start and end must be finite");
  }
  // An end before the start means the axis runs past midnight (e.g. "22:00" to "02:00").
  if (axisEnd < axisStart && typeof options.end !== "number") axisEnd += MINUTES_PER_DAY;
  if (!(axisEnd > axisStart)) throw new RangeError("end must be after start");
  const rowCount = Math.max(1, Math.ceil((axisEnd - axisStart) / step));
  if (rowCount > 100_000) throw new RangeError("layout row count must not exceed 100,000");
  const requestedMinLines = options.minLines ?? 1;
  if (!Number.isFinite(requestedMinLines)) throw new RangeError("minLines must be finite");
  const minLines = Math.max(0, Math.floor(requestedMinLines));
  const maxBarLanes = options.maxBarLanes;
  if (
    maxBarLanes !== undefined &&
    maxBarLanes !== Number.POSITIVE_INFINITY &&
    (!Number.isInteger(maxBarLanes) || maxBarLanes < 0)
  ) {
    throw new RangeError(`maxBarLanes must be a non-negative integer (got ${maxBarLanes})`);
  }

  const { leaves, header, headerRowCount } = flattenColumns(columnDefs, options.collapsedGroupIds);
  const columnIndexById = new Map(leaves.map((c) => [c.id, c.index]));
  /** Routes items belonging to any hidden child of a collapsed group into its summary column. */
  const collapsedChildTargets = new Map<string, { readonly id: string; readonly index: number }>();
  for (const leaf of leaves) {
    if (!leaf.isCollapsedGroup || !leaf.collapsedChildIds) continue;
    for (const childId of leaf.collapsedChildIds) {
      collapsedChildTargets.set(childId, { id: leaf.id, index: leaf.index });
    }
  }
  const nextDayOf = resolveNextDayColumn(leaves, options.nextDayColumn);

  const skipped: { itemId: string; reason: "out-of-range" | "unknown-column" }[] = [];
  const spans: Span[] = [];
  /** Adds the span for [s, e) in one column, or returns false when it misses the axis. */
  const addSpan = (
    item: TimetableItem,
    inputIndex: number,
    columnId: string,
    columnIndex: number,
    s: number,
    e: number,
    carriedOver: boolean,
  ): boolean => {
    const firstRow = Math.floor((s - axisStart) / step);
    // An item ending exactly on a row boundary does not occupy the next row.
    const lastRow = e > s ? Math.ceil((e - axisStart) / step) - 1 : firstRow;
    if (lastRow < 0 || firstRow >= rowCount) return false;
    spans.push({
      item,
      inputIndex,
      columnId,
      columnIndex,
      carriedOver,
      // A carried-over part always began on the previous day, so it counts as clipped at the start.
      firstRow: carriedOver ? -1 : firstRow,
      lastRow,
      rowStart: Math.max(0, firstRow),
      rowEnd: Math.min(rowCount - 1, lastRow),
    });
    return true;
  };
  const seenIds = new Set<string>();
  items.forEach((item, inputIndex) => {
    if (seenIds.has(item.id)) throw new Error(`Duplicate item id: "${item.id}"`);
    seenIds.add(item.id);
    if (item.order !== undefined && !Number.isFinite(item.order)) {
      throw new RangeError(`order must be a finite number (item "${item.id}" has ${item.order})`);
    }
    const collapsedTarget = collapsedChildTargets.get(item.column);
    const columnIndex = columnIndexById.get(item.column) ?? collapsedTarget?.index;
    if (columnIndex === undefined) {
      skipped.push({ itemId: item.id, reason: "unknown-column" });
      return;
    }
    const columnId = collapsedTarget?.id ?? item.column;
    const [s, e] = normalizeItemMinutes(item, axisStart, axisEnd, parseTime);
    let placed = addSpan(item, inputIndex, columnId, columnIndex, s, e, false);
    // The part after midnight also shows in the next day's column, as far as that column's axis reaches.
    const carriedInterval = carryOverInterval(s, e, axisStart);
    if (carriedInterval) {
      const nextId = nextDayOf(columnId);
      const nextIndex = nextId === undefined ? undefined : columnIndexById.get(nextId);
      if (nextId !== undefined && nextIndex !== undefined) {
        const carried = addSpan(item, inputIndex, nextId, nextIndex, ...carriedInterval, true);
        placed = placed || carried;
      }
    }
    if (!placed) skipped.push({ itemId: item.id, reason: "out-of-range" });
  });
  spans.sort(compareOrder);

  // Only cells that hold cards, keyed by `row * columns + column`; each list is in stacking order.
  // Empty cells cost nothing, so a fine step with many columns stays cheap.
  const columnCount = leaves.length;
  const cells = new Map<number, Span[]>();
  const rowLines = new Array<number>(rowCount).fill(minLines);
  for (const span of spans) {
    const lastShownRow = mode === "repeat" ? span.rowEnd : span.rowStart;
    for (let r = span.rowStart; r <= lastShownRow; r++) {
      const key = r * columnCount + span.columnIndex;
      const list = cells.get(key) ?? [];
      list.push(span);
      cells.set(key, list);
      if (list.length > (rowLines[r] ?? 0)) rowLines[r] = list.length;
    }
  }

  const rows: Row[] = rowLines.map((lines, index) => ({
    index,
    start: axisStart + index * step,
    end: Math.min(axisEnd, axisStart + (index + 1) * step),
    lines,
  }));

  const placements: Placement[] = [];
  const bufferFields = (item: TimetableItem) => {
    const before = normalizeBuffer(item.bufferBefore);
    const after = normalizeBuffer(item.bufferAfter);
    return {
      ...(before === undefined ? {} : { bufferBefore: before, bufferBeforeRows: Math.ceil(before / step) }),
      ...(after === undefined ? {} : { bufferAfter: after, bufferAfterRows: Math.ceil(after / step) }),
    };
  };
  // Row by row, then column by column, as the placements have always been ordered.
  for (const key of [...cells.keys()].sort((a, b) => a - b)) {
    const row = Math.floor(key / columnCount);
    const columnIndex = key % columnCount;
    cells.get(key)?.forEach((span, line) => {
      const card: CardPlacement = {
        kind: "card",
        itemId: span.item.id,
        column: span.columnId,
        columnIndex,
        row,
        line,
        rowSpan: span.rowEnd - span.rowStart + 1,
        isFirst: mode === "start" || row === span.rowStart,
        isLast: mode === "start" || row === span.rowEnd,
        clippedStart: span.firstRow < 0,
        clippedEnd: span.lastRow >= rowCount,
        carriedOver: span.carriedOver,
        ...bufferFields(span.item),
      };
      placements.push(card);
    });
  }

  const barLanesMap = new Map<string, number>(leaves.map((c) => [c.id, 0]));
  const hiddenBarsMap = new Map<string, number>(leaves.map((c) => [c.id, 0]));
  if (mode === "start") {
    // Greedy interval colouring per column: each bar takes the lowest lane free at its start row.
    const byColumn = new Map<number, Span[]>();
    for (const span of spans) {
      if (span.rowEnd === span.rowStart) continue;
      const list = byColumn.get(span.columnIndex) ?? [];
      list.push(span);
      byColumn.set(span.columnIndex, list);
    }
    for (const [columnIndex, list] of byColumn) {
      list.sort((a, b) => a.rowStart - b.rowStart || compareOrder(a, b));
      const laneFreeFrom: number[] = [];
      for (const span of list) {
        let lane = laneFreeFrom.findIndex((freeFrom) => freeFrom <= span.rowStart);
        if (lane === -1) lane = laneFreeFrom.length;
        if (maxBarLanes !== undefined && lane >= maxBarLanes) {
          hiddenBarsMap.set(span.columnId, (hiddenBarsMap.get(span.columnId) ?? 0) + 1);
          continue;
        }
        laneFreeFrom[lane] = span.rowEnd + 1;
        const bar: BarPlacement = {
          kind: "bar",
          itemId: span.item.id,
          column: span.columnId,
          columnIndex,
          rowStart: span.rowStart,
          rowEnd: span.rowEnd,
          lane,
          carriedOver: span.carriedOver,
          ...bufferFields(span.item),
        };
        placements.push(bar);
      }
      const columnId = list[0]?.columnId;
      if (columnId !== undefined) barLanesMap.set(columnId, laneFreeFrom.length);
    }
  }
  const barLanes: Record<string, number> = Object.fromEntries(barLanesMap);
  const hiddenBars: Record<string, number> = Object.fromEntries(hiddenBarsMap);

  return {
    mode,
    step,
    rows,
    columns: leaves,
    header,
    headerRowCount,
    placements,
    barLanes,
    hiddenBars,
    skipped,
  };
}

/** Returns the time range covered by a row, e.g. to turn a drop target into a new start time. */
export function rowRange(layout: TimetableLayout, row: number): { start: number; end: number } {
  const r = layout.rows[row];
  if (!r) throw new RangeError(`Row ${row} does not exist`);
  return { start: r.start, end: r.end };
}

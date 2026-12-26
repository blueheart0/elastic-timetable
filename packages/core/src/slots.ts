import { flattenColumns } from "./columns.js";
import { carryOverInterval, normalizeItemMinutes, resolveNextDayColumn } from "./layout.js";
import type { BackgroundRange, BackgroundRangeKind } from "./ranges.js";
import { formatMinutes, normalizeTimeInterval, toMinutes } from "./time.js";
import type { ColumnDef, LeafColumn, NextDayColumnOption, TimeInput, TimetableItem } from "./types.js";

const MINUTES_PER_DAY = 24 * 60;

export interface AvailableSlot {
  readonly columnId: string;
  readonly start: number;
  readonly end: number;
  readonly startLabel: string;
  readonly endLabel: string;
}

export interface FindAvailableSlotsOptions<T extends TimetableItem = TimetableItem> {
  readonly columns: readonly ColumnDef[];
  readonly items: readonly T[];
  readonly start: TimeInput;
  readonly end: TimeInput;
  readonly step: number;
  readonly duration: number;
  readonly columnIds?: readonly string[];
  readonly nextDayColumn?: NextDayColumnOption;
  readonly backgroundRanges?: readonly BackgroundRange[];
  readonly blockedKinds?: readonly BackgroundRangeKind[];
  readonly isCellDisabled?: (column: LeafColumn, rowMinutes: number) => boolean;
  readonly includeBuffers?: boolean;
  readonly requestBufferBefore?: number;
  readonly requestBufferAfter?: number;
  readonly maxOverlap?: number;
  readonly after?: TimeInput;
  readonly limit?: number;
  readonly parseTime?: (input: TimeInput) => number;
  readonly formatTime?: (minutes: number) => string;
}

interface Interval {
  readonly start: number;
  readonly end: number;
}

interface ColumnAvailability {
  readonly column: LeafColumn;
  readonly items: Interval[];
  readonly blocked: Interval[];
}

function positiveBuffer(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

function overlaps(interval: Interval, start: number, end: number): boolean {
  return interval.start < end && interval.end > start;
}

function exceedsOverlapLimit(items: readonly Interval[], start: number, end: number, limit: number): boolean {
  if (limit === Infinity) return false;
  if (limit === 0) return items.some((item) => overlaps(item, start, end));

  const points: { time: number; delta: number }[] = [];
  for (const item of items) {
    if (!overlaps(item, start, end)) continue;
    points.push({ time: Math.max(start, item.start), delta: 1 }, { time: Math.min(end, item.end), delta: -1 });
  }
  // End points sort before starts at the same time so touching intervals never overlap.
  points.sort((a, b) => a.time - b.time || a.delta - b.delta);
  let count = 0;
  for (const point of points) {
    count += point.delta;
    if (count > limit) return true;
  }
  return false;
}

/** Finds contiguous, conflict-free slots of `duration` minutes on the timetable axis. */
export function findAvailableSlots<T extends TimetableItem>(options: FindAvailableSlotsOptions<T>): AvailableSlot[] {
  const { duration, step } = options;
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new RangeError(`duration must be positive and finite (got ${duration})`);
  }
  if (!Number.isFinite(step) || step <= 0) {
    throw new RangeError(`step must be positive and finite (got ${step})`);
  }

  const parseTime = options.parseTime ?? toMinutes;
  const formatTime = options.formatTime ?? formatMinutes;
  const axisStart = parseTime(options.start);
  let axisEnd = parseTime(options.end);
  if (axisEnd < axisStart) axisEnd += MINUTES_PER_DAY;
  if (!(axisEnd > axisStart)) throw new RangeError("end must be after start");

  const rawLimit = options.limit;
  const limit =
    rawLimit === undefined
      ? Number.POSITIVE_INFINITY
      : Number.isFinite(rawLimit)
        ? Math.max(0, Math.floor(rawLimit))
        : rawLimit === Number.POSITIVE_INFINITY
          ? Number.POSITIVE_INFINITY
          : 0;
  if (limit <= 0) return [];

  const { leaves } = flattenColumns(options.columns);
  const selectedIds = options.columnIds ? new Set(options.columnIds) : undefined;
  const allStates: ColumnAvailability[] = leaves.map((column) => ({ column, items: [], blocked: [] }));
  const states = selectedIds ? allStates.filter(({ column }) => selectedIds.has(column.id)) : allStates;
  if (states.length === 0) return [];

  const availability = new Map(allStates.map((state) => [state.column.id, state]));
  const nextDayOf = resolveNextDayColumn(leaves, options.nextDayColumn);
  const includeBuffers = options.includeBuffers ?? true;

  for (const item of options.items) {
    const state = availability.get(item.column);
    if (!state) continue;
    const [s, e] = normalizeItemMinutes(item, axisStart, axisEnd, parseTime);
    const before = includeBuffers ? positiveBuffer(item.bufferBefore) : 0;
    const after = includeBuffers ? positiveBuffer(item.bufferAfter) : 0;
    const interval = { start: s - before, end: e + after };
    if (interval.end <= interval.start) continue;
    state.items.push(interval);
    const carried = carryOverInterval(interval.start, interval.end, axisStart);
    if (carried) {
      const nextId = nextDayOf(item.column);
      if (nextId !== undefined) {
        availability.get(nextId)?.items.push({ start: carried[0], end: carried[1] });
      }
    }
  }

  const blockedKinds = new Set(options.blockedKinds ?? ["blocked"]);
  for (const range of options.backgroundRanges ?? []) {
    const kind = range.kind ?? "custom";
    const blocked = range.disabled ?? blockedKinds.has(kind);
    if (!blocked) continue;
    const [s, e] = normalizeTimeInterval(range.start, range.end, axisStart, axisEnd, parseTime);
    if (e <= s) continue;

    let targets: ColumnAvailability[];
    if (range.column === undefined) {
      targets = states;
    } else if (typeof range.column === "string") {
      const state = availability.get(range.column);
      targets = state ? [state] : [];
    } else {
      const ids = new Set(range.column);
      targets = states.filter((state) => ids.has(state.column.id));
    }
    for (const target of targets) {
      target.blocked.push({ start: s, end: e });
    }
  }

  const requestBefore = positiveBuffer(options.requestBufferBefore);
  const requestAfter = positiveBuffer(options.requestBufferAfter);
  const rawMaxOverlap = options.maxOverlap ?? 0;
  const maxOverlap =
    rawMaxOverlap === Number.POSITIVE_INFINITY
      ? Number.POSITIVE_INFINITY
      : Number.isFinite(rawMaxOverlap)
        ? Math.max(0, rawMaxOverlap)
        : 0;

  let after = options.after === undefined ? Number.NEGATIVE_INFINITY : parseTime(options.after);
  if (after < axisStart && after + MINUTES_PER_DAY <= axisEnd) after += MINUTES_PER_DAY;

  const rowCount = Math.ceil((axisEnd - axisStart) / step);
  const maxStart = axisEnd - duration;
  const slots: AvailableSlot[] = [];

  for (let i = 0; slots.length < limit; i++) {
    const start = axisStart + i * step;
    if (start > maxStart + 1e-9) break;
    if (start < after) continue;
    const end = start + duration;
    const requestStart = start - requestBefore;
    const requestEnd = end + requestAfter;

    for (const state of states) {
      const { column } = state;
      if (state.blocked.some((range) => overlaps(range, requestStart, requestEnd))) continue;

      if (exceedsOverlapLimit(state.items, requestStart, requestEnd, maxOverlap)) continue;

      if (options.isCellDisabled) {
        const firstRow = Math.max(0, Math.floor((requestStart - axisStart) / step));
        const lastRow = Math.min(rowCount - 1, Math.ceil((requestEnd - axisStart) / step) - 1);
        let disabled = false;
        for (let row = firstRow; row <= lastRow; row++) {
          if (options.isCellDisabled(column, axisStart + row * step)) {
            disabled = true;
            break;
          }
        }
        if (disabled) continue;
      }

      slots.push({
        columnId: column.id,
        start,
        end,
        startLabel: formatTime(start),
        endLabel: formatTime(end),
      });
      if (slots.length >= limit) break;
    }
  }

  return slots;
}

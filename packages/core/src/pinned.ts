/**
 * Pure layout and edit helpers for the sticky pinned top band (all-day events / unscheduled queue).
 */
import type { InputVia } from "./drag.js";
import { type ItemTimes, itemSpan, toItemTimes } from "./edit.js";
import { toMinutes } from "./time.js";
import type { CardPlacement, LeafColumn, SkippedItem, TimeInput, TimetableItem, TimetableLayout } from "./types.js";

/** An item placed in the sticky pinned top band above the timed body rows. */
export interface PinnedTopItem {
  readonly id: string;
  /** Id of the leaf column this item belongs to. */
  readonly column: string;
  /** Stacking order inside the column's pinned cell (lower comes first). */
  readonly order?: number;
  /** Default duration in minutes when scheduled into a timed body slot. */
  readonly duration?: number;
  /** Optional linked reservation group id for multi-step highlighting across columns. */
  readonly groupId?: string;
}

export interface RenderPinnedTopItemContext<P extends PinnedTopItem = PinnedTopItem> {
  readonly item: P;
  readonly column: LeafColumn;
  readonly index: number;
}

/** Proposed move of a timed body card into the sticky pinned top band. */
export interface MoveToPinnedTopEvent<T extends TimetableItem> {
  readonly item: T;
  readonly placement: CardPlacement;
  readonly column: string;
  readonly columnIndex: number;
  readonly previous: ItemTimes;
  readonly via: InputVia;
}

/** Proposed scheduling of a pinned top item into a timed body slot. */
export interface ScheduleFromPinnedTopEvent<P extends PinnedTopItem> {
  readonly item: P;
  readonly column: string;
  readonly columnIndex: number;
  readonly row: number;
  readonly start: number;
  readonly end: number;
  readonly via: InputVia;
}

/** Proposed reorder or cross-column move inside the sticky pinned top band. */
export interface PinnedTopMoveEvent<P extends PinnedTopItem> {
  readonly item: P;
  readonly fromColumn: string;
  readonly fromColumnIndex: number;
  readonly column: string;
  readonly columnIndex: number;
  readonly fromIndex: number;
  readonly toIndex: number;
  readonly orderedIds: readonly string[];
  readonly via: InputVia;
}

export interface PinnedTopGroup<P extends PinnedTopItem> {
  readonly itemsByColumn: ReadonlyMap<string, readonly P[]>;
  readonly skipped: readonly SkippedItem[];
  readonly maxLines: number;
}

interface IndexedPinned<P extends PinnedTopItem> {
  readonly item: P;
  readonly inputIndex: number;
}

function comparePinnedOrder<P extends PinnedTopItem>(a: IndexedPinned<P>, b: IndexedPinned<P>): number {
  const ao = a.item.order ?? Number.POSITIVE_INFINITY;
  const bo = b.item.order ?? Number.POSITIVE_INFINITY;
  if (ao !== bo) return ao < bo ? -1 : 1;
  return a.inputIndex - b.inputIndex;
}

/** Validates, groups, and sorts pinned top items per leaf column (`I1`/`I2`/`S1` parity). */
export function groupPinnedTopItems<P extends PinnedTopItem>(
  items: readonly P[],
  columns: readonly LeafColumn[],
): PinnedTopGroup<P> {
  const seen = new Set<string>();
  const visibleIds = new Map<string, string>();
  for (const col of columns) {
    visibleIds.set(col.id, col.id);
    for (const childId of col.collapsedChildIds ?? []) visibleIds.set(childId, col.id);
  }
  const buckets = new Map<string, IndexedPinned<P>[]>();
  const skipped: SkippedItem[] = [];

  for (const [i, item] of items.entries()) {
    if (seen.has(item.id)) throw new Error(`Duplicate pinned top item id: "${item.id}"`);
    seen.add(item.id);
    if (item.order !== undefined && !Number.isFinite(item.order)) {
      throw new RangeError(`Pinned top item "${item.id}" has non-finite order: ${item.order}`);
    }
    const visibleId = visibleIds.get(item.column);
    if (visibleId === undefined) {
      skipped.push({ itemId: item.id, reason: "unknown-column" });
      continue;
    }
    const list = buckets.get(visibleId) ?? [];
    list.push({ item, inputIndex: i });
    buckets.set(visibleId, list);
  }

  const itemsByColumn = new Map<string, readonly P[]>();
  let maxLines = 1;
  for (const [colId, list] of buckets) {
    list.sort(comparePinnedOrder);
    itemsByColumn.set(
      colId,
      list.map((entry) => entry.item),
    );
    if (list.length > maxLines) maxLines = list.length;
  }
  return { itemsByColumn, skipped, maxLines };
}

/** Resolves the duration in minutes when scheduling a pinned top item into a body slot. */
export function resolvePinnedTopDuration<P extends PinnedTopItem>(
  item: P,
  step: number,
  fallback?: number | ((item: P) => number),
): number {
  if (typeof item.duration === "number" && Number.isFinite(item.duration) && item.duration > 0) {
    return item.duration;
  }
  const raw = typeof fallback === "function" ? fallback(item) : fallback;
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return raw;
  }
  return step;
}

/** Builds a body-to-pinned-top move event, or `null` for carried-over fragments or unknown columns. */
export function buildMoveToPinnedTop<T extends TimetableItem>(
  layout: TimetableLayout,
  item: T,
  placement: CardPlacement,
  columnIndex: number,
  via: InputVia,
  parseTime: (input: TimeInput) => number = toMinutes,
): MoveToPinnedTopEvent<T> | null {
  if (placement.carriedOver) return null;
  const col = layout.columns[columnIndex];
  if (!col || col.isCollapsedGroup) return null;
  const previous = toItemTimes(itemSpan(layout, item, parseTime));
  return { item, placement, column: col.id, columnIndex, previous, via };
}

/** Builds a pinned-top-to-body schedule event clamped to the visible axis end, or `null` when out of bounds. */
export function buildScheduleFromPinnedTop<P extends PinnedTopItem>(
  layout: TimetableLayout,
  item: P,
  row: number,
  columnIndex: number,
  via: InputVia,
  fallbackDuration?: number | ((item: P) => number),
): ScheduleFromPinnedTopEvent<P> | null {
  const col = layout.columns[columnIndex];
  const startRow = layout.rows[row];
  if (!col || col.isCollapsedGroup || !startRow) return null;
  const duration = resolvePinnedTopDuration(item, layout.step, fallbackDuration);
  const rowSpan = Math.ceil(duration / layout.step);
  const rowEnd = Math.min(layout.rows.length - 1, row + rowSpan - 1);
  const endRow = layout.rows[rowEnd] as (typeof layout.rows)[number];
  return {
    item,
    column: col.id,
    columnIndex,
    row,
    start: startRow.start,
    end: endRow.end,
    via,
  };
}

/** Builds a same-column reorder or cross-column move event inside the pinned top band. */
export function buildPinnedTopMove<P extends PinnedTopItem>(
  columns: readonly LeafColumn[],
  itemsByColumn: ReadonlyMap<string, readonly P[]>,
  item: P,
  toColumnIndex: number,
  toIndex: number,
  via: InputVia,
): PinnedTopMoveEvent<P> | null {
  const fromCol = columns.find((c) => c.id === item.column || c.collapsedChildIds?.includes(item.column));
  const toCol = columns[toColumnIndex];
  if (!fromCol || !toCol || toCol.isCollapsedGroup) return null;
  const fromList = itemsByColumn.get(fromCol.id) ?? [];
  const fromIndex = fromList.findIndex((entry) => entry.id === item.id);
  if (fromIndex < 0) return null;

  if (fromCol.id === toCol.id) {
    if (toIndex < 0 || toIndex >= fromList.length || toIndex === fromIndex) return null;
    const orderedIds = fromList.map((entry) => entry.id);
    orderedIds.splice(toIndex, 0, ...orderedIds.splice(fromIndex, 1));
    return {
      item,
      fromColumn: fromCol.id,
      fromColumnIndex: fromCol.index,
      column: toCol.id,
      columnIndex: toCol.index,
      fromIndex,
      toIndex,
      orderedIds,
      via,
    };
  }

  const destList = itemsByColumn.get(toCol.id) ?? [];
  const clampedIndex = Math.min(destList.length, Math.max(0, toIndex));
  const orderedIds = destList.map((entry) => entry.id);
  orderedIds.splice(clampedIndex, 0, item.id);
  return {
    item,
    fromColumn: item.column,
    fromColumnIndex: fromCol.index,
    column: toCol.id,
    columnIndex: toCol.index,
    fromIndex,
    toIndex: clampedIndex,
    orderedIds,
    via,
  };
}

/** Immutably updates `column` and sequential `order` values (`0, 1, 2, ...`) after a pinned top move/reorder. */
export function applyPinnedTopMove<P extends PinnedTopItem>(
  items: readonly P[],
  event: Pick<PinnedTopMoveEvent<P>, "item" | "column" | "orderedIds">,
): P[] {
  const orderById = new Map(event.orderedIds.map((id, index) => [id, index]));
  return items.map((entry) => {
    const order = orderById.get(entry.id);
    if (order === undefined) return entry;
    return entry.id === event.item.id ? { ...entry, column: event.column, order } : { ...entry, order };
  });
}

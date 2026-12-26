/**
 * Pure helpers for overlap detection, multi-item selection, and batch drag moves.
 */
import type { DragTarget, InputVia, ItemChangeEvent } from "./drag.js";
import { itemSpan, moveSpan, toItemTimes } from "./edit.js";
import { carryOverInterval } from "./layout.js";
import { normalizeTimeInterval, toMinutes } from "./time.js";
import type { CardPlacement, NextDayColumnOption, TimeInput, TimetableItem, TimetableLayout } from "./types.js";

const MINUTES_PER_DAY = 24 * 60;

export interface OverlapCandidate {
  readonly id?: string | undefined;
  readonly column: string;
  readonly start: TimeInput;
  readonly end: TimeInput;
}

export interface FindOverlappingOptions {
  readonly excludeIds?: ReadonlySet<string> | readonly string[] | undefined;
  readonly includeSelf?: boolean | undefined;
  readonly nextDayColumn?: NextDayColumnOption | undefined;
  readonly axisStart?: TimeInput | undefined;
  readonly axisEnd?: TimeInput | undefined;
  readonly parseTime?: ((input: TimeInput) => number) | undefined;
}

const spansOverlap = (s1: number, e1: number, s2: number, e2: number): boolean => {
  if (e1 === s1 && e2 === s2) return s1 === s2;
  if (e1 === s1) return s1 >= s2 && s1 < e2;
  if (e2 === s2) return s2 >= s1 && s2 < e1;
  return s1 < e2 && s2 < e1;
};

/** Finds items in the same column whose half-open time interval overlaps `candidate`. */
export function findOverlappingItems<T extends TimetableItem>(
  items: readonly T[],
  candidate: OverlapCandidate,
  options?: FindOverlappingOptions,
): T[] {
  const exclude = new Set<string>(options?.excludeIds);
  if (candidate.id !== undefined && !options?.includeSelf) exclude.add(candidate.id);

  const parseTime = options?.parseTime ?? toMinutes;
  const hasAxis = options?.axisStart !== undefined && options?.axisEnd !== undefined;
  let axisStart = 0;
  let axisEnd = 0;
  if (hasAxis) {
    axisStart = parseTime(options.axisStart as TimeInput);
    axisEnd = parseTime(options.axisEnd as TimeInput);
    if (axisEnd < axisStart && typeof options.axisEnd !== "number") axisEnd += MINUTES_PER_DAY;
  }

  const normalize = (start: TimeInput, end: TimeInput): [number, number] =>
    normalizeTimeInterval(start, end, axisStart, axisEnd, parseTime);
  const nextDayOf = options?.nextDayColumn;

  const [cs, ce] = normalize(candidate.start, candidate.end);
  const result: T[] = [];
  for (const item of items) {
    if (exclude.has(item.id)) continue;
    const sameColumn = item.column === candidate.column;
    const carriesHere = nextDayOf && nextDayOf(item.column) === candidate.column;
    if (!sameColumn && !carriesHere) continue;

    const [s, e] = normalize(item.start, item.end);
    const carried = carriesHere ? carryOverInterval(s, e, axisStart) : null;
    if ((sameColumn && spansOverlap(cs, ce, s, e)) || (carried && spansOverlap(cs, ce, ...carried))) {
      result.push(item);
    }
  }
  return result;
}

export type SelectionAction = "replace" | "toggle" | "range" | "add" | "clear" | "all";

export interface SelectionChangeEvent<T extends TimetableItem> {
  readonly action: SelectionAction;
  readonly item: T | null;
  readonly placement: CardPlacement | null;
  readonly previousIds: readonly string[];
  readonly selectedIds: readonly string[];
  readonly via: InputVia;
}

export interface ComputeNextSelectionOptions<T extends TimetableItem> {
  readonly currentIds: readonly string[];
  readonly orderedIds: readonly string[];
  readonly action: "replace" | "toggle" | "range" | "clear" | "all";
  readonly targetId?: string | undefined;
  readonly anchorId?: string | null | undefined;
  readonly additive?: boolean | undefined;
  readonly item?: T | null | undefined;
  readonly placement?: CardPlacement | null | undefined;
  readonly via: InputVia;
}

export interface ComputeNextSelectionResult<T extends TimetableItem> {
  readonly selectedIds: readonly string[];
  readonly nextAnchorId: string | null;
  readonly event: SelectionChangeEvent<T>;
  readonly changed: boolean;
}

/** Deduplicates selected ids while preserving input order. */
export function normalizeSelectedIds(ids: readonly string[] | ReadonlySet<string> | undefined): readonly string[] {
  if (!ids) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/** Returns unique item ids in visual grid order (row, column, line), preferring non-carried-over cards. */
export function orderedItemIds(layout: TimetableLayout): string[] {
  const cards = layout.placements
    .filter((p): p is CardPlacement => p.kind === "card")
    .sort((a, b) => a.row - b.row || a.columnIndex - b.columnIndex || a.line - b.line);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const card of cards) {
    if (!card.carriedOver && !seen.has(card.itemId)) {
      seen.add(card.itemId);
      out.push(card.itemId);
    }
  }
  for (const card of cards) {
    if (!seen.has(card.itemId)) {
      seen.add(card.itemId);
      out.push(card.itemId);
    }
  }
  return out;
}

/** Computes the next selection list, updated range anchor, and change payload. */
export function computeNextSelection<T extends TimetableItem>(
  options: ComputeNextSelectionOptions<T>,
): ComputeNextSelectionResult<T> {
  const { currentIds, orderedIds, action, targetId, anchorId, additive, via } = options;
  const previousIds = [...currentIds];
  let selectedIds: string[] = previousIds;
  let nextAnchorId: string | null = anchorId ?? null;

  if (action === "clear") {
    selectedIds = [];
    nextAnchorId = null;
  } else if (action === "all") {
    selectedIds = [...orderedIds];
    nextAnchorId = orderedIds[0] ?? null;
  } else if (targetId !== undefined) {
    if (action === "replace") {
      selectedIds = [targetId];
      nextAnchorId = targetId;
    } else if (action === "toggle") {
      selectedIds = previousIds.includes(targetId)
        ? previousIds.filter((id) => id !== targetId)
        : [...previousIds, targetId];
      nextAnchorId = targetId;
    } else {
      const anchor = anchorId ?? previousIds[previousIds.length - 1] ?? targetId;
      const fromIdx = orderedIds.indexOf(anchor);
      const toIdx = orderedIds.indexOf(targetId);
      const slice =
        fromIdx >= 0 && toIdx >= 0
          ? orderedIds.slice(Math.min(fromIdx, toIdx), Math.max(fromIdx, toIdx) + 1)
          : [targetId];
      if (additive) {
        const seen = new Set(previousIds);
        selectedIds = [...previousIds];
        for (const id of slice) {
          if (!seen.has(id)) {
            seen.add(id);
            selectedIds.push(id);
          }
        }
      } else {
        selectedIds = slice;
      }
      nextAnchorId = anchor;
    }
  }

  const changed =
    selectedIds.length !== previousIds.length || selectedIds.some((id, index) => id !== previousIds[index]);
  return {
    selectedIds,
    nextAnchorId,
    changed,
    event: {
      action,
      item: options.item ?? null,
      placement: options.placement ?? null,
      previousIds,
      selectedIds,
      via,
    },
  };
}

export interface BatchMoveMember<T extends TimetableItem> {
  readonly item: T;
  readonly placement: CardPlacement;
}

export interface BatchItemMoveEvent<T extends TimetableItem> {
  readonly kind: "move";
  readonly primary: ItemChangeEvent<T>;
  readonly changes: readonly ItemChangeEvent<T>[];
  readonly rowDelta: number;
  readonly columnDelta: number;
  readonly via: InputVia;
}

export interface BatchMoveBuildResult<T extends TimetableItem> {
  readonly event: BatchItemMoveEvent<T>;
  readonly outOfBounds: boolean;
}

/** Collects movable members participating in a drag starting from `primary`. */
export function collectBatchMembers<T extends TimetableItem>(
  layout: TimetableLayout,
  itemById: ReadonlyMap<string, T>,
  primary: BatchMoveMember<T>,
  selectedIdSet: ReadonlySet<string>,
  canDragItem?: (item: T, kind: "move" | "resize") => boolean,
): BatchMoveMember<T>[] {
  if (primary.placement.carriedOver) return [];
  if (!selectedIdSet.has(primary.item.id)) return [primary];

  const cardById = new Map<string, CardPlacement>();
  for (const p of layout.placements) {
    if (p.kind === "card" && !p.carriedOver && !cardById.has(p.itemId)) {
      cardById.set(p.itemId, p);
    }
  }
  const members: BatchMoveMember<T>[] = [];
  const seen = new Set<string>();
  for (const id of orderedItemIds(layout)) {
    if (!selectedIdSet.has(id)) continue;
    const item = itemById.get(id);
    if (!item || canDragItem?.(item, "move") === false) continue;
    const placement = id === primary.item.id ? primary.placement : cardById.get(id);
    if (!placement) continue;
    seen.add(id);
    members.push({ item, placement });
  }
  if (!seen.has(primary.item.id) && canDragItem?.(primary.item, "move") !== false) {
    members.push(primary);
  }
  return members;
}

/** Clamps a batch drag target so every member remains within row and column bounds. */
export function clampBatchTarget<T extends TimetableItem>(
  layout: TimetableLayout,
  members: readonly BatchMoveMember<T>[],
  primaryPlacement: CardPlacement,
  target: DragTarget,
): DragTarget {
  const rowCount = layout.rows.length;
  const colCount = layout.columns.length;
  if (members.length === 0 || rowCount === 0 || colCount === 0) return target;

  let minRowDelta = Number.NEGATIVE_INFINITY;
  let maxRowDelta = Number.POSITIVE_INFINITY;
  let minColDelta = Number.NEGATIVE_INFINITY;
  let maxColDelta = Number.POSITIVE_INFINITY;
  for (const m of members) {
    minRowDelta = Math.max(minRowDelta, -m.placement.row);
    maxRowDelta = Math.min(maxRowDelta, rowCount - 1 - m.placement.row);
    minColDelta = Math.max(minColDelta, -m.placement.columnIndex);
    maxColDelta = Math.min(maxColDelta, colCount - 1 - m.placement.columnIndex);
  }

  const rowDelta = Math.min(maxRowDelta, Math.max(minRowDelta, target.row - primaryPlacement.row));
  const colDelta = Math.min(maxColDelta, Math.max(minColDelta, target.column - primaryPlacement.columnIndex));
  return {
    row: primaryPlacement.row + rowDelta,
    column: primaryPlacement.columnIndex + colDelta,
  };
}

/** Builds a batch move event relative to `primary`, flagging when any member would exceed axis/column bounds. */
export function buildBatchMove<T extends TimetableItem>(
  layout: TimetableLayout,
  primary: BatchMoveMember<T>,
  members: readonly BatchMoveMember<T>[],
  target: DragTarget,
  via: InputVia,
  parseTime: (input: TimeInput) => number = toMinutes,
): BatchMoveBuildResult<T> | null {
  const rowDelta = target.row - primary.placement.row;
  const columnDelta = target.column - primary.placement.columnIndex;
  if (rowDelta === 0 && columnDelta === 0) return null;

  const rowCount = layout.rows.length;
  const colCount = layout.columns.length;
  if (members.length === 0 || rowCount === 0 || colCount === 0) return null;

  let outOfBounds = false;
  const changes: ItemChangeEvent<T>[] = [];
  let primaryChange: ItemChangeEvent<T> | undefined;
  for (const member of members) {
    const destRow = member.placement.row + rowDelta;
    const destCol = member.placement.columnIndex + columnDelta;
    if (destRow < 0 || destRow >= rowCount || destCol < 0 || destCol >= colCount) outOfBounds = true;
    const clampedRow = Math.min(rowCount - 1, Math.max(0, destRow));
    const clampedCol = Math.min(colCount - 1, Math.max(0, destCol));
    const span = itemSpan(layout, member.item, parseTime);
    const previous = toItemTimes(span);
    const dest = layout.columns[clampedCol];
    if (destCol !== member.placement.columnIndex && dest?.isCollapsedGroup) return null;
    const colId = clampedCol === member.placement.columnIndex ? span.column : (dest?.id ?? span.column);
    const next = moveSpan(layout, span, clampedRow - member.placement.row, colId);
    const change: ItemChangeEvent<T> = {
      ...toItemTimes(next),
      kind: "move",
      item: member.item,
      placement: member.placement,
      previous,
      via,
    };
    changes.push(change);
    if (member.item.id === primary.item.id) primaryChange = change;
  }
  const resolvedPrimary = primaryChange ?? changes[0];
  if (!resolvedPrimary) return null;
  return {
    event: { kind: "move", primary: resolvedPrimary, changes, rowDelta, columnDelta, via },
    outOfBounds,
  };
}

/** Immutably applies a {@link BatchItemMoveEvent} to an items array. */
export function applyItemsMove<T extends TimetableItem>(
  items: readonly T[],
  event: Pick<BatchItemMoveEvent<T>, "changes">,
): T[] {
  const byId = new Map(event.changes.map((c) => [c.item.id, c]));
  return items.map((entry) => {
    const change = byId.get(entry.id);
    return change ? { ...entry, column: change.column, start: change.start, end: change.end } : entry;
  });
}

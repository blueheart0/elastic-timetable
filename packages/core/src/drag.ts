/**
 * The logic of moving and resizing items that needs no DOM: which times a drop target means, which cells
 * the preview covers, and what the keys do. `useItemEdit` connects it to pointer and keyboard events.
 */
import { type ItemTimes, itemSpan, moveSpan, type ResizeEdge, resizeSpan, toItemTimes } from "./edit.js";
import type { MoveToPinnedTopEvent } from "./pinned.js";
import type { BatchItemMoveEvent } from "./selection.js";
import { formatMinutes, toMinutes } from "./time.js";
import type { CardPlacement, LeafColumn, Placement, TimeInput, TimetableItem, TimetableLayout } from "./types.js";

export type EditKind = "move" | "resize";
export type ResizeEdges = "end" | "start" | "both";
export type DropResult = boolean | string;
export type InputVia = "pointer" | "keyboard";

/** Normalizes a `canDropItem` / `canSelectRange` / `canDropExternal` return value into allowed + optional reason. */
export function normalizeDropResult(result: DropResult | undefined): {
  readonly allowed: boolean;
  readonly reason?: string;
} {
  if (result === undefined || result === true) return { allowed: true };
  if (result === false) return { allowed: false };
  const trimmed = result.trim();
  return trimmed ? { allowed: false, reason: trimmed } : { allowed: false };
}

/** What a drop would change. Its `column`, `start` and `end` can be written back to the item as they are. */
export interface ItemChangeEvent<T extends TimetableItem> extends ItemTimes {
  readonly kind: EditKind;
  /** Which edge is adjusted when `kind === "resize"`. */
  readonly edge?: ResizeEdge;
  readonly item: T;
  /** The card that was grabbed. */
  readonly placement: CardPlacement;
  /** The item's values before the change, in the same form. */
  readonly previous: ItemTimes;
  readonly via: InputVia;
}

/** Proposed reordering of a card inside its own cell. */
export interface ItemReorderEvent<T extends TimetableItem> {
  readonly item: T;
  readonly placement: CardPlacement;
  readonly column: string;
  readonly columnIndex: number;
  readonly row: number;
  readonly start: number;
  readonly end: number;
  readonly fromIndex: number;
  readonly toIndex: number;
  readonly orderedIds: readonly string[];
  readonly beforeItemId: string | null;
  readonly afterItemId: string | null;
  readonly via: InputVia;
}

/** Where a menu or modal for an item can anchor. */
export interface ItemActionInfo {
  /** The item's card, to anchor a popover to and to return focus to. */
  readonly anchor: HTMLElement;
  /** Pointer position in viewport coordinates, `null` when the action came from the keyboard. */
  readonly point: { readonly x: number; readonly y: number } | null;
  readonly via: InputVia;
}

export type DragMessageType = "instructions" | "pickup" | "over" | "drop" | "cancel" | "unavailable";

/** Context for the text that is announced to screen readers while an item is moved with the keyboard. */
export interface DragMessage<T extends TimetableItem> {
  readonly type: DragMessageType;
  readonly kind: EditKind;
  /** `null` for `"instructions"`. */
  readonly item: T | null;
  /** What dropping now would do, `null` when nothing would change. */
  readonly candidate: ItemChangeEvent<T> | null;
  /** Proposed same-cell reorder when announcing reorder operations. */
  readonly reorder?: ItemReorderEvent<T> | null;
  /** Proposed move into the sticky pinned top band. */
  readonly moveToPinnedTop?: MoveToPinnedTopEvent<T> | null;
  /** Proposed batch move when dragging multiple selected items. */
  readonly batchMove?: BatchItemMoveEvent<T> | null;
  /** Number of items included in a multi-item drag operation. */
  readonly selectedCount?: number;
  /** `false` when `canDropItem`, `canDropItems`, `canReorderItem`, or `canMoveToPinnedTop` refuses the candidate. */
  readonly allowed: boolean;
  /** Optional refusal reason returned as a string from drop/reorder guards. */
  readonly reason?: string;
  readonly column: LeafColumn | undefined;
  /** The item's text, for example its title. */
  readonly label: string;
  /** Formats a time range in the announcement. Defaults to `"HH:mm–HH:mm"`. */
  readonly formatTimeRange?: (startMinutes: number, endMinutes: number) => string;
}

/** A drop target: body row and leaf column (indices). */
export interface DragTarget {
  readonly row: number;
  readonly column: number;
}

/** The row an item's end is in, as seen from the card that carries the resize handle. */
export const endRowOf = (layout: TimetableLayout, placement: CardPlacement): number =>
  layout.mode === "repeat" ? placement.row : placement.row + placement.rowSpan - 1;

/** The values a drop on `target` would give the item, or `null` when it would not change anything. */
export function buildChange<T extends TimetableItem>(
  layout: TimetableLayout,
  item: T,
  placement: CardPlacement,
  kind: EditKind,
  target: DragTarget,
  via: InputVia,
  edge: ResizeEdge = "end",
  parseTime: (input: TimeInput) => number = toMinutes,
): ItemChangeEvent<T> | null {
  const span = itemSpan(layout, item, parseTime);
  const previous = toItemTimes(span);
  let next = span;
  if (kind === "move") {
    // The overnight part in the next day's column has no single column of its own to move from.
    if (placement.carriedOver) return null;
    const dest = layout.columns[target.column];
    if (target.column !== placement.columnIndex && dest?.isCollapsedGroup) return null;
    const column = target.column === placement.columnIndex ? span.column : (dest?.id ?? span.column);
    next = moveSpan(layout, span, target.row - placement.row, column);
    if (next.start === span.start && next.column === span.column) return null;
  } else {
    const baseRow = edge === "start" ? placement.row : endRowOf(layout, placement);
    next = resizeSpan(layout, span, target.row - baseRow, { carriedOver: placement.carriedOver, edge });
    if (next === span) return null;
  }
  return { ...toItemTimes(next), kind, ...(kind === "resize" ? { edge } : {}), item, placement, previous, via };
}

/** Clamps a target row index to the valid bounds of a move or resize so keyboard movement never drifts past limits. */
export function clampDragRow(
  layout: TimetableLayout,
  item: TimetableItem,
  placement: CardPlacement,
  kind: EditKind,
  row: number,
  edge: ResizeEdge = "end",
  parseTime: (input: TimeInput) => number = toMinutes,
): number {
  const span = itemSpan(layout, item, parseTime);
  const axisStart = layout.rows[0]?.start ?? 0;
  if (kind === "move") {
    const moved = moveSpan(layout, span, row - placement.row);
    const origRow = Math.floor((span.start - axisStart) / layout.step);
    const movedRow = Math.floor((moved.start - axisStart) / layout.step);
    return Math.min(layout.rows.length - 1, Math.max(0, placement.row + (movedRow - origRow)));
  }
  const curRow = edge === "start" ? placement.row : endRowOf(layout, placement);
  const resized = resizeSpan(layout, span, row - curRow, { carriedOver: placement.carriedOver, edge });
  if (resized === span) return curRow;
  const offset = placement.carriedOver ? 24 * 60 : 0;
  return edge === "start"
    ? Math.floor((resized.start - axisStart) / layout.step)
    : Math.ceil((resized.end - offset - axisStart) / layout.step) - 1;
}

/** A rectangle of the preview, in body rows and leaf columns. */
export interface PreviewSegment {
  readonly columnIndex: number;
  readonly rowStart: number;
  /** Inclusive. */
  readonly rowEnd: number;
  readonly carriedOver: boolean;
}

/** The cells a laid-out item covers, one segment per column (and one more for the part after midnight). */
export function previewSegments(placements: readonly Placement[]): PreviewSegment[] {
  const map = new Map<string, { columnIndex: number; rowStart: number; rowEnd: number; carriedOver: boolean }>();
  for (const p of placements) {
    const start = p.kind === "card" ? p.row : p.rowStart;
    const end = p.kind === "card" ? p.row : p.rowEnd;
    const key = `${p.columnIndex}:${p.carriedOver}`;
    const seg = map.get(key);
    if (seg) {
      seg.rowStart = Math.min(seg.rowStart, start);
      seg.rowEnd = Math.max(seg.rowEnd, end);
    } else map.set(key, { columnIndex: p.columnIndex, rowStart: start, rowEnd: end, carriedOver: p.carriedOver });
  }
  return [...map.values()];
}

/** Pixels the pointer must move before a press becomes a drag; below it, the press stays a click. */
export const DRAG_THRESHOLD = 4;
export const exceedsThreshold = (dx: number, dy: number): boolean => Math.hypot(dx, dy) >= DRAG_THRESHOLD;

/** Rows that PageUp / PageDown move a dragged item by. */
export const DRAG_PAGE_ROWS = 10;

export type DragKeyAction =
  | { readonly type: "move"; readonly rows: number; readonly columns: number }
  | { readonly type: "commit" }
  | { readonly type: "cancel" }
  | { readonly type: "ignore" };

/** What a key does while an item is held with the keyboard. Other keys keep their meaning (Tab leaves and cancels). */
export function dragKeyAction(key: string, kind: EditKind): DragKeyAction | null {
  switch (key) {
    case "ArrowUp":
      return { type: "move", rows: -1, columns: 0 };
    case "ArrowDown":
      return { type: "move", rows: 1, columns: 0 };
    case "ArrowLeft":
      return kind === "move" ? { type: "move", rows: 0, columns: -1 } : { type: "ignore" };
    case "ArrowRight":
      return kind === "move" ? { type: "move", rows: 0, columns: 1 } : { type: "ignore" };
    case "PageUp":
      return { type: "move", rows: -DRAG_PAGE_ROWS, columns: 0 };
    case "PageDown":
      return { type: "move", rows: DRAG_PAGE_ROWS, columns: 0 };
    case "Enter":
    case " ":
      return { type: "commit" };
    case "Escape":
      return { type: "cancel" };
    case "Home":
    case "End":
      return { type: "ignore" };
    default:
      return null;
  }
}

/** Returns the insertion gap index (0..cardMidpoints.length) for pointer Y inside a cell. */
export function resolveReorderGap(y: number, cardMidpoints: readonly number[]): number {
  const idx = cardMidpoints.findIndex((mid) => y < mid);
  return idx === -1 ? cardMidpoints.length : idx;
}

/** Converts an insertion gap index to the target item index, or `null` when order does not change. */
export function reorderGapToIndex(fromIndex: number, gap: number, count: number): number | null {
  if (count < 2 || fromIndex < 0 || fromIndex >= count) return null;
  const clamped = Math.min(count, Math.max(0, gap));
  if (clamped === fromIndex || clamped === fromIndex + 1) return null;
  return clamped < fromIndex ? clamped : clamped - 1;
}

/** Converts a target item index back to the visual insertion gap index before/after neighboring cards. */
export const reorderIndexToGap = (fromIndex: number, toIndex: number): number =>
  toIndex < fromIndex ? toIndex : toIndex + 1;

/** Builds a same-cell reorder event for moving `item` to `toIndex`, or `null` when invalid or unchanged. */
export function buildReorder<T extends TimetableItem>(
  layout: TimetableLayout,
  item: T,
  placement: CardPlacement,
  cellCards: readonly CardPlacement[],
  toIndex: number,
  via: InputVia,
): ItemReorderEvent<T> | null {
  if (placement.carriedOver || cellCards.length < 2) return null;
  const fromIndex = cellCards.findIndex((c) => c.itemId === placement.itemId);
  if (fromIndex < 0 || toIndex < 0 || toIndex >= cellCards.length || toIndex === fromIndex) return null;
  const row = layout.rows[placement.row];
  if (!row) return null;
  const orderedIds = cellCards.map((c) => c.itemId);
  orderedIds.splice(toIndex, 0, ...orderedIds.splice(fromIndex, 1));
  return {
    item,
    placement,
    column: placement.column,
    columnIndex: placement.columnIndex,
    row: placement.row,
    start: row.start,
    end: row.end,
    fromIndex,
    toIndex,
    orderedIds,
    beforeItemId: orderedIds[toIndex - 1] ?? null,
    afterItemId: orderedIds[toIndex + 1] ?? null,
    via,
  };
}

/** Applies an {@link ItemReorderEvent} by assigning sequential `order` values (`0, 1, 2, ...`) to `orderedIds`. */
export function applyItemReorder<T extends TimetableItem>(
  items: readonly T[],
  event: Pick<ItemReorderEvent<T>, "orderedIds">,
): T[] {
  const orderById = new Map(event.orderedIds.map((id, index) => [id, index]));
  return items.map((entry) => {
    const order = orderById.get(entry.id);
    return order === undefined ? entry : { ...entry, order };
  });
}

const defaultRange = (start: number, end: number) => `${formatMinutes(start)}–${formatMinutes(end)}`;

/** Default (English) text for {@link DragMessage}. Replace it with `getDragMessage` to translate. */
export function defaultDragMessage<T extends TimetableItem>(m: DragMessage<T>): string {
  const formatRange = m.formatTimeRange ?? defaultRange;
  const range = (c: { readonly start: number; readonly end: number }) => formatRange(c.start, c.end);
  if (m.type === "instructions") {
    return "Press Space to pick up, arrow keys to move, Space or Enter to drop, Escape to cancel. Shift and Space resizes.";
  }
  const batchCount = Math.max(m.selectedCount ?? 0, m.batchMove?.changes.length ?? 0);
  if (m.type === "cancel") return batchCount > 1 ? `${batchCount} items: cancelled` : `${m.label}: cancelled`;
  if (m.moveToPinnedTop !== undefined && m.moveToPinnedTop !== null) {
    const colLabel = [...(m.column?.pathLabels ?? []), m.column?.label ?? m.moveToPinnedTop.column]
      .filter(Boolean)
      .join(", ");
    if (m.type === "over") {
      return m.allowed ? colLabel : m.reason ? `${colLabel}, not allowed: ${m.reason}` : `${colLabel}, not allowed`;
    }
    return `${m.label} moved to ${colLabel}`;
  }
  if (m.reorder !== undefined) {
    if (m.type === "pickup") return `Reordering ${m.label}. Up and Down change order, Enter confirms.`;
    if (m.type === "unavailable") return `${m.label} cannot be reordered here`;
    if (m.type === "over") {
      if (!m.reorder) return "No change";
      const pos = `position ${m.reorder.toIndex + 1} of ${m.reorder.orderedIds.length}`;
      return m.allowed ? pos : m.reason ? `${pos}, not allowed: ${m.reason}` : `${pos}, not allowed`;
    }
    return m.reorder
      ? `${m.label} moved to position ${m.reorder.toIndex + 1} of ${m.reorder.orderedIds.length}`
      : `${m.label} dropped, no change`;
  }
  if (batchCount > 1) {
    const where = m.batchMove
      ? [...(m.column?.pathLabels ?? []), m.column?.label, range(m.batchMove.primary)].filter(Boolean).join(", ")
      : "";
    if (m.type === "pickup") {
      return `${batchCount} items picked up (${m.label}). Arrow keys move them, Enter drops them.`;
    }
    if (m.type === "over") {
      if (!m.batchMove) return "No change";
      const targetText = `${where} (${batchCount} items)`;
      return m.allowed
        ? targetText
        : m.reason
          ? `${targetText}, not allowed: ${m.reason}`
          : `${targetText}, not allowed`;
    }
    if (m.type === "drop") {
      return m.batchMove ? `${batchCount} items moved to ${where}` : `${batchCount} items dropped, no change`;
    }
  }
  const where = m.candidate
    ? [...(m.column?.pathLabels ?? []), m.column?.label, range(m.candidate)].filter(Boolean).join(", ")
    : "";
  switch (m.type) {
    case "pickup":
      return m.kind === "move"
        ? `${m.label} picked up. Arrow keys move it, Enter drops it.`
        : `Resizing ${m.label}. Up and Down change the end, Enter confirms.`;
    case "over":
      if (!m.candidate) return "No change";
      return m.allowed ? where : m.reason ? `${where}, not allowed: ${m.reason}` : `${where}, not allowed`;
    case "drop":
      return m.candidate
        ? `${m.label} ${m.kind === "move" ? "moved to" : "now"} ${where}`
        : `${m.label} dropped, no change`;
    case "unavailable":
      return `${m.label} cannot be ${m.kind === "move" ? "moved" : "resized"} here`;
  }
}

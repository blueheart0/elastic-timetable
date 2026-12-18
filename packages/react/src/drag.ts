/**
 * The logic of moving and resizing items that needs no DOM: which times a drop target means, which cells
 * the preview covers, and what the keys do. `useItemEdit` connects it to pointer and keyboard events.
 */
import {
  type CardPlacement,
  formatMinutes,
  type ItemTimes,
  itemSpan,
  type LeafColumn,
  moveSpan,
  type Placement,
  type ResizeEdge,
  resizeSpan,
  type TimetableItem,
  type TimetableLayout,
  toItemTimes,
} from "@blueheart0/elastic-timetable";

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
  /** `false` when `canDropItem` refuses the candidate. */
  readonly allowed: boolean;
  /** Optional refusal reason returned as a string from `canDropItem`. */
  readonly reason?: string;
  readonly column: LeafColumn | undefined;
  /** The item's text, for example its title. */
  readonly label: string;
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
): ItemChangeEvent<T> | null {
  const span = itemSpan(layout, item);
  const previous = toItemTimes(span);
  let next = span;
  if (kind === "move") {
    // The overnight part in the next day's column has no single column of its own to move from.
    if (placement.carriedOver) return null;
    const column = layout.columns[target.column]?.id ?? span.column;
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
): number {
  const span = itemSpan(layout, item);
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

const range = (c: { readonly start: number; readonly end: number }) =>
  `${formatMinutes(c.start)}–${formatMinutes(c.end)}`;

/** Default (English) text for {@link DragMessage}. Replace it with `getDragMessage` to translate. */
export function defaultDragMessage<T extends TimetableItem>(m: DragMessage<T>): string {
  const where = m.candidate
    ? [...(m.column?.pathLabels ?? []), m.column?.label, range(m.candidate)].filter(Boolean).join(", ")
    : "";
  switch (m.type) {
    case "instructions":
      return "Press Space to pick up, arrow keys to move, Space or Enter to drop, Escape to cancel. Shift and Space resizes.";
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
    case "cancel":
      return `${m.label}: cancelled`;
    case "unavailable":
      return `${m.label} cannot be ${m.kind === "move" ? "moved" : "resized"} here`;
  }
}

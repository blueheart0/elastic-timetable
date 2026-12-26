/**
 * Framework-agnostic view model helpers and shared public types used by React, Vue, and Svelte adapters.
 */
import {
  type DragTarget,
  type DropResult,
  type EditKind,
  type InputVia,
  type ItemActionInfo,
  type ItemChangeEvent,
  type ItemReorderEvent,
  normalizeDropResult,
  type PreviewSegment,
  previewSegments,
  type ResizeEdges,
} from "./drag.js";
import type { ResizeEdge } from "./edit.js";
import { computeLayout } from "./layout.js";
import type { MoveToPinnedTopEvent } from "./pinned.js";
import type { BatchItemMoveEvent, BatchMoveMember } from "./selection.js";
import { formatMinutes, toMinutes } from "./time.js";
import type {
  BarPlacement,
  CardPlacement,
  ColumnDef,
  ColumnPin,
  LayoutOptions,
  LeafColumn,
  Placement,
  Row,
  SpanMode,
  TimeInput,
  TimetableItem,
  TimetableLayout,
} from "./types.js";

export interface CellInfo {
  readonly column: string;
  readonly row: number;
  /** Minutes since 00:00. */
  readonly start: number;
  readonly end: number;
}

/** An external HTML5 drag item dropped onto a body cell. */
export interface ExternalDropEvent {
  readonly column: string;
  readonly columnIndex: number;
  readonly row: number;
  readonly start: number;
  readonly end: number;
  readonly dataTransfer: DataTransfer;
}

/** Options for imperative {@link ElasticTimetableHandle} scroll methods. */
export interface ScrollToOptions {
  readonly block?: "start" | "center" | "nearest";
  readonly inline?: "start" | "center" | "nearest";
  readonly behavior?: ScrollBehavior;
}

/** What `ref` (React/Vue) or `bind:this` (Svelte) gives access to. */
export interface ElasticTimetableHandle {
  /**
   * Moves keyboard focus to an item's card, for example back to where a modal was opened from. Returns `false`
   * when the item has no card or cards are not focusable (no item handler is set).
   */
  readonly focusItem: (id: string) => boolean;
  /**
   * Scrolls the table's vertical scroll container (or page) to the row containing `time`, keeping it clear of
   * sticky headers. Returns `false` when `time` falls outside the visible axis. Works in virtualized tables too.
   */
  readonly scrollToTime: (time: TimeInput, options?: Pick<ScrollToOptions, "block" | "behavior">) => boolean;
  /** Scrolls to the row containing `now`, returning `false` when `now` is unset or outside the axis. */
  readonly scrollToNow: (options?: Pick<ScrollToOptions, "block" | "behavior">) => boolean;
  /**
   * Scrolls the horizontal scroll container (or page) to column `columnId` (leaf or group header), clear of the
   * sticky time column. Returns `false` when no column has that id.
   */
  readonly scrollToColumn: (columnId: string, options?: Pick<ScrollToOptions, "inline" | "behavior">) => boolean;
}

export interface RenderItemContext<T> {
  readonly item: T;
  readonly placement: CardPlacement;
}

/** Aggregated column metadata passed to header/footer renderers, slots, snippets, and `onHeaderClick`. */
export interface ColumnHeaderMeta {
  /** Number of visible bar lanes allocated to this column (for group headers: sum across descendant leaves). */
  readonly barLanes: number;
  /** Number of duration bars omitted by `maxBarLanes` (for group headers: sum across descendant leaves). */
  readonly hiddenBars: number;
  /** Number of distinct items placed in this column (for group headers: distinct items across descendant leaves). */
  readonly itemCount: number;
  /** Total visible-axis minutes covered by items placed in this column (for group headers: sum across descendant leaves). */
  readonly totalMinutes: number;
  /** Fraction (`0`–`1`) of visible-axis rows occupied by at least one item (for group headers: mean across descendant leaves). */
  readonly occupancy: number;
}

/** Where a menu or popover triggered from a column header can anchor, plus that column's metadata. */
export interface HeaderActionInfo extends ItemActionInfo {
  readonly meta: ColumnHeaderMeta;
}

/** A cell range dragged or keyboard-selected over empty timetable space. */
export interface RangeSelectEvent {
  readonly column: string;
  readonly columnIndex: number;
  readonly startRow: number;
  readonly endRow: number;
  readonly start: number;
  readonly end: number;
  readonly via: InputVia;
}

export interface RangeSelectSession {
  readonly via: InputVia;
  readonly columnIndex: number;
  readonly column: string;
  readonly anchorRow: number;
  readonly focusRow: number;
  readonly startRow: number;
  readonly endRow: number;
  readonly start: number;
  readonly end: number;
  readonly allowed: boolean;
  readonly reason?: string;
  readonly outside: boolean;
}

/** Visual insertion indicator for a same-cell card reorder in progress. */
export interface ReorderPreview {
  readonly row: number;
  readonly columnIndex: number;
  readonly gap: number;
  readonly top?: number;
  readonly allowed: boolean;
  readonly reason?: string;
}

/** A drag or keyboard move/resize/reorder in progress. */
export interface EditSession<T extends TimetableItem> {
  readonly kind: EditKind;
  readonly edge?: ResizeEdge;
  readonly via: InputVia;
  readonly item: T;
  readonly placement: CardPlacement;
  readonly target: DragTarget;
  /** `null` while the target would not change anything. */
  readonly change: ItemChangeEvent<T> | null;
  readonly reorder?: ItemReorderEvent<T> | null;
  readonly reorderPreview?: ReorderPreview | null;
  readonly reorderOnly?: boolean;
  readonly pinnedTopColumn?: number | null;
  readonly moveToPinnedTop?: MoveToPinnedTopEvent<T> | null;
  readonly batchMembers?: readonly BatchMoveMember<T>[] | undefined;
  readonly batchMove?: BatchItemMoveEvent<T> | null | undefined;
  readonly batchOutOfBounds?: boolean | undefined;
  readonly allowed: boolean;
  readonly reason?: string;
  /** The pointer is outside the table's body: letting go here cancels, so there is no target to show. */
  readonly outside: boolean;
}

export interface ExternalDragState {
  readonly columnIndex: number;
  readonly rowStart: number;
  readonly rowEnd: number;
  readonly start: number;
  readonly end: number;
  readonly allowed: boolean;
  readonly reason?: string;
}

export interface DragPreview {
  readonly segments: readonly PreviewSegment[];
  readonly labelIndex: number;
  readonly allowed: boolean;
  readonly reason?: string;
  readonly label: string;
}

export interface FindRowEntry {
  readonly row: Row;
  readonly gridRow: number;
  readonly rendered: boolean;
  readonly byColumn: readonly (readonly [columnIndex: number, text: string])[];
}

export interface PlacementIndex {
  readonly cardsByCell: Map<string, CardPlacement[]>;
  readonly cardsByRow: Map<number, CardPlacement[]>;
  readonly rowsByItem: Map<string, Set<number>>;
  readonly bars: BarPlacement[];
}

export interface GuardedDropOptions<T extends TimetableItem> extends LayoutOptions {
  readonly columns: readonly ColumnDef[];
  readonly isCellDisabled: ((cell: CellInfo, column: LeafColumn) => boolean) | undefined;
  readonly getCellDisabledReason?: ((cell: CellInfo, column: LeafColumn) => string | undefined) | undefined;
  readonly canDropItem: ((event: ItemChangeEvent<T>) => DropResult) | undefined;
  readonly canDropItems?: ((event: BatchItemMoveEvent<T>) => DropResult) | undefined;
}

/** Rows that PageUp / PageDown move focus by. */
export const PAGE_ROWS = 10;

export const defaultGetItemText = (item: { readonly id: string }): string => {
  const label = (item as { title?: unknown }).title;
  return typeof label === "string" ? label : item.id;
};

export const defaultGetCellLabel = (
  cell: CellInfo,
  column: LeafColumn,
  formatTime: (minutes: number) => string = formatMinutes,
): string => [...column.pathLabels, column.label, formatTime(cell.start)].join(", ");

const defaultFormatRange = (start: number, end: number): string => `${formatMinutes(start)}–${formatMinutes(end)}`;

export const timeRange = (
  item: TimetableItem,
  formatTimeRange: (startMinutes: number, endMinutes: number) => string = defaultFormatRange,
  parseTime: (input: TimeInput) => number = toMinutes,
): string => formatTimeRange(parseTime(item.start), parseTime(item.end));

export function findRowForTime(
  rows: readonly Row[],
  time: TimeInput,
  parseTime: (input: TimeInput) => number = toMinutes,
): number {
  const minutes = parseTime(time);
  const find = (m: number) => rows.findIndex((r) => m >= r.start && m < r.end);
  // On an axis past midnight, rows after 24:00 start at 1440 or more (R4).
  const row = find(minutes);
  return row >= 0 ? row : find(minutes + 24 * 60);
}

export const formatCssLength = (value: number | string): string => (typeof value === "number" ? `${value}px` : value);

const safeColumnLength = (value: LeafColumn["width"]): string | undefined =>
  value === undefined || (typeof value === "string" && /[;{}]/.test(value)) ? undefined : formatCssLength(value);

export function columnTrack(col: LeafColumn): string {
  const minWidth = safeColumnLength(col.minWidth);
  const min = minWidth ?? "var(--_et-column-min-width)";
  const width = safeColumnLength(col.width);
  if (width === undefined) return `minmax(${min}, 1fr)`;
  const trimmed = width.trim();
  if (/^minmax\(/i.test(trimmed)) return width;
  if (/^[\d.]+fr$/i.test(trimmed)) return `minmax(${min}, ${trimmed})`;
  return minWidth !== undefined ? `minmax(${min}, ${width})` : width;
}

export function columnMinExpr(col: LeafColumn): string {
  const minWidth = safeColumnLength(col.minWidth);
  if (minWidth !== undefined) return minWidth;
  const width = safeColumnLength(col.width);
  if (width !== undefined) {
    const trimmed = width.trim();
    if (
      !/fr$/i.test(trimmed) &&
      !/^minmax\(/i.test(trimmed) &&
      !/^(auto|min-content|max-content)$/i.test(trimmed) &&
      !trimmed.includes("%")
    ) {
      return width;
    }
  }
  return "var(--_et-column-min-width)";
}

export function buildGridColumnStyles(
  columns: readonly LeafColumn[],
  hasCustomColumnWidths: boolean,
  widthOverrides?: ReadonlyMap<string, number>,
): Record<string, string> {
  const columnCount = columns.length;
  const effectiveCols =
    widthOverrides && widthOverrides.size > 0
      ? columns.map((col) => {
          const override = widthOverrides.get(col.id);
          return override === undefined ? col : { ...col, width: override };
        })
      : columns;
  if (hasCustomColumnWidths || (widthOverrides !== undefined && widthOverrides.size > 0)) {
    return {
      "--_et-columns": String(columnCount),
      "--_et-table-min-width": `calc(var(--_et-time-width) + ${effectiveCols.map(columnMinExpr).join(" + ")} + 1px)`,
      "grid-template-columns": `var(--_et-time-width) ${effectiveCols.map(columnTrack).join(" ")}`,
    };
  }
  return {
    "--_et-columns": String(columnCount),
    "grid-template-columns": `var(--_et-time-width) repeat(${columnCount}, minmax(var(--_et-column-min-width), 1fr))`,
  };
}

export function indexPlacements(layout: TimetableLayout): PlacementIndex {
  const cardsByCell = new Map<string, CardPlacement[]>();
  const rowsByItem = new Map<string, Set<number>>();
  const bars: BarPlacement[] = [];
  for (const p of layout.placements) {
    if (p.kind === "bar") {
      bars.push(p);
      continue;
    }
    const key = `${p.row}:${p.columnIndex}`;
    const list = cardsByCell.get(key) ?? [];
    list.push(p);
    cardsByCell.set(key, list);

    const rows = rowsByItem.get(p.itemId) ?? new Set<number>();
    rows.add(p.row);
    rowsByItem.set(p.itemId, rows);
  }
  for (const list of cardsByCell.values()) list.sort((a, b) => a.line - b.line);

  const cardsByRow = new Map<number, CardPlacement[]>();
  for (const list of cardsByCell.values()) {
    for (const p of list) {
      const row = cardsByRow.get(p.row) ?? [];
      row.push(p);
      cardsByRow.set(p.row, row);
    }
  }
  return { cardsByCell, cardsByRow, rowsByItem, bars };
}

export function computeColumnHeaderMeta(layout: TimetableLayout): ReadonlyMap<string, ColumnHeaderMeta> {
  const leafItems = new Map<string, Set<string>>();
  const leafMinutes = new Map<string, number>();
  const leafOccupiedRows = new Map<string, Set<number>>();
  const rowCount = layout.rows.length;
  for (const p of layout.placements) {
    if (p.kind !== "card") continue;
    const set = leafItems.get(p.column) ?? new Set<string>();
    set.add(p.itemId);
    leafItems.set(p.column, set);
    const occupied = leafOccupiedRows.get(p.column) ?? new Set<number>();
    let addedMinutes = 0;
    if (layout.mode === "start") {
      const endRow = Math.min(rowCount - 1, p.row + p.rowSpan - 1);
      for (let r = p.row; r <= endRow; r++) {
        const row = layout.rows[r];
        if (!row) continue;
        addedMinutes += row.end - row.start;
        occupied.add(r);
      }
    } else {
      const row = layout.rows[p.row];
      if (row) {
        addedMinutes += row.end - row.start;
        occupied.add(p.row);
      }
    }
    leafMinutes.set(p.column, (leafMinutes.get(p.column) ?? 0) + addedMinutes);
    leafOccupiedRows.set(p.column, occupied);
  }
  const meta = new Map<string, ColumnHeaderMeta>();
  for (const cell of layout.header) {
    if (cell.isLeaf) {
      meta.set(cell.id, {
        barLanes: layout.barLanes[cell.id] ?? 0,
        hiddenBars: layout.hiddenBars[cell.id] ?? 0,
        itemCount: leafItems.get(cell.id)?.size ?? 0,
        totalMinutes: leafMinutes.get(cell.id) ?? 0,
        occupancy: rowCount > 0 ? (leafOccupiedRows.get(cell.id)?.size ?? 0) / rowCount : 0,
      });
      continue;
    }
    let barLanes = 0;
    let hiddenBars = 0;
    let totalMinutes = 0;
    let occupancySum = 0;
    const descendants = layout.columns.slice(cell.columnStart, cell.columnStart + cell.columnSpan);
    const distinct = new Set<string>();
    for (const col of descendants) {
      barLanes += layout.barLanes[col.id] ?? 0;
      hiddenBars += layout.hiddenBars[col.id] ?? 0;
      totalMinutes += leafMinutes.get(col.id) ?? 0;
      occupancySum += rowCount > 0 ? (leafOccupiedRows.get(col.id)?.size ?? 0) / rowCount : 0;
      for (const id of leafItems.get(col.id) ?? []) distinct.add(id);
    }
    meta.set(cell.id, {
      barLanes,
      hiddenBars,
      itemCount: distinct.size,
      totalMinutes,
      occupancy: descendants.length > 0 ? occupancySum / descendants.length : 0,
    });
  }
  return meta;
}

/** Shared CSS modifier classes for pinned column headers, cells, and footers. */
export function pinnedColumnClassNames(
  pinned: ColumnPin | undefined,
  isStartEdge: boolean,
  isEndEdge: boolean,
): string[] {
  if (pinned === "start") {
    return isStartEdge ? ["et-col--pinned-start", "et-col--pinned-start-edge"] : ["et-col--pinned-start"];
  }
  if (pinned === "end") {
    return isEndEdge ? ["et-col--pinned-end", "et-col--pinned-end-edge"] : ["et-col--pinned-end"];
  }
  return [];
}

export const defaultHiddenBarsLabel = (count: number): string =>
  count === 1 ? "+1 hidden duration bar" : `+${count} hidden duration bars`;

export function computeRowsToRender(first: number, last: number, activeRow?: number, pinnedRow?: number): number[] {
  const rowsToRender: number[] = [];
  const outside = [...new Set([activeRow, pinnedRow].filter((r): r is number => r !== undefined))].sort(
    (a, b) => a - b,
  );
  for (const r of outside) if (r < first) rowsToRender.push(r);
  for (let r = first; r < last; r++) rowsToRender.push(r);
  for (const r of outside) if (r >= last) rowsToRender.push(r);
  return rowsToRender;
}

export function computeCardCapabilities<T extends TimetableItem>(
  placement: CardPlacement,
  item: T,
  movable: boolean,
  resizable: boolean,
  resizeEdges: ResizeEdges,
  canDragItem?: (item: T, kind: EditKind) => boolean,
  reorderable = false,
  cellCardCount = 0,
): {
  readonly canMove: boolean;
  readonly canReorder: boolean;
  readonly canResizeStart: boolean;
  readonly canResizeEnd: boolean;
} {
  const allowMove = !placement.carriedOver && canDragItem?.(item, "move") !== false;
  const canMove = movable && allowMove;
  const canReorder = reorderable && allowMove && cellCardCount > 1;
  const allowResize = resizable && canDragItem?.(item, "resize") !== false;
  const canResizeStart =
    allowResize &&
    (resizeEdges === "start" || resizeEdges === "both") &&
    placement.isFirst &&
    !placement.clippedStart &&
    !placement.carriedOver;
  const canResizeEnd =
    allowResize && (resizeEdges === "end" || resizeEdges === "both") && placement.isLast && !placement.clippedEnd;
  return { canMove, canReorder, canResizeStart, canResizeEnd };
}

function layoutOfCandidate<T extends TimetableItem>(
  item: T,
  change: ItemChangeEvent<T>,
  options: GuardedDropOptions<T>,
): TimetableLayout {
  return computeLayout([{ ...item, column: change.column, start: change.start, end: change.end }], options.columns, {
    start: options.start,
    end: options.end,
    step: options.step,
    mode: options.mode ?? "start",
    ...(options.parseTime === undefined ? {} : { parseTime: options.parseTime }),
    minLines: options.minLines ?? 1,
    ...(options.maxBarLanes === undefined ? {} : { maxBarLanes: options.maxBarLanes }),
    ...(options.nextDayColumn === undefined ? {} : { nextDayColumn: options.nextDayColumn }),
    ...(options.collapsedGroupIds === undefined ? {} : { collapsedGroupIds: options.collapsedGroupIds }),
  });
}

/**
 * A move that would cut the end off (past the axis end with no next-day column to show the rest) is refused,
 * so the end the table reports is always one it can draw. Also blocks drops onto or crossing disabled cells.
 */
export function computeGuardedCanDrop<T extends TimetableItem>(
  event: ItemChangeEvent<T>,
  layout: TimetableLayout,
  options: GuardedDropOptions<T>,
): DropResult {
  const mode: SpanMode = options.mode ?? "start";
  const candidate =
    event.kind === "move" || options.isCellDisabled !== undefined
      ? layoutOfCandidate(event.item, event, options)
      : null;
  if (event.kind === "move" && candidate) {
    const cut = (placements: readonly Placement[]) => {
      const cards = placements.filter((p): p is CardPlacement => p.kind === "card");
      const carried = cards.filter((p) => p.carriedOver);
      return carried.length > 0 ? carried.some((p) => p.clippedEnd) : cards.some((p) => p.clippedEnd);
    };
    const wasCut = cut(layout.placements.filter((p) => p.itemId === event.item.id));
    if (!wasCut && cut(candidate.placements)) return false;
  }
  if (options.isCellDisabled && candidate) {
    for (const p of candidate.placements) {
      if (p.kind !== "card") continue;
      const col = layout.columns.find((c) => c.id === p.column || c.collapsedChildIds?.includes(p.column));
      if (!col) continue;
      const lastRow = p.row + (mode === "repeat" ? 0 : p.rowSpan - 1);
      for (let r = p.row; r <= lastRow; r++) {
        const row = layout.rows[r];
        if (!row) continue;
        const cellInfo: CellInfo = { column: col.id, row: r, start: row.start, end: row.end };
        if (options.isCellDisabled(cellInfo, col)) {
          return options.getCellDisabledReason?.(cellInfo, col) ?? false;
        }
      }
    }
  }
  return options.canDropItem?.(event) ?? true;
}

/** Guards a batch move by checking bounds, each member's drop constraints, and `options.canDropItems`. */
export function computeGuardedCanDropBatch<T extends TimetableItem>(
  batch: BatchItemMoveEvent<T>,
  outOfBounds: boolean,
  layout: TimetableLayout,
  options: GuardedDropOptions<T>,
): DropResult {
  if (outOfBounds) return false;
  for (const change of batch.changes) {
    const res = computeGuardedCanDrop(change, layout, options);
    if (!normalizeDropResult(res).allowed) return res;
  }
  return options.canDropItems?.(batch) ?? true;
}

export function computeDragPreview<T extends TimetableItem>(
  session: EditSession<T> | null,
  options: GuardedDropOptions<T>,
  formatBatchCount: (count: number) => string = (count) => `${count} items`,
  formatTimeRange: (startMinutes: number, endMinutes: number) => string = defaultFormatRange,
): DragPreview | null {
  if (!session?.change || session.outside) return null;
  if (session.batchMove && session.batchMove.changes.length > 1) {
    const primary = session.batchMove.primary;
    const ordered = [primary, ...session.batchMove.changes.filter((c) => c.item.id !== primary.item.id)];
    const segments: PreviewSegment[] = [];
    for (const change of ordered) {
      const preview = layoutOfCandidate(change.item, change, options);
      segments.push(...previewSegments(preview.placements));
    }
    const labelIndex = Math.max(
      0,
      segments.findIndex((seg) => seg.carriedOver === session.placement.carriedOver),
    );
    return {
      segments,
      labelIndex,
      allowed: session.allowed,
      ...(session.reason === undefined ? {} : { reason: session.reason }),
      label: `${formatTimeRange(primary.start, primary.end)} (${formatBatchCount(session.batchMove.changes.length)})`,
    };
  }
  const preview = layoutOfCandidate(session.item, session.change, options);
  const segments = previewSegments(preview.placements);
  const labelIndex = Math.max(
    0,
    segments.findIndex((seg) => seg.carriedOver === session.placement.carriedOver),
  );
  return {
    segments,
    labelIndex,
    allowed: session.allowed,
    ...(session.reason === undefined ? {} : { reason: session.reason }),
    label: formatTimeRange(session.change.start, session.change.end),
  };
}

export function buildFindRowEntries<T extends TimetableItem>(
  layout: TimetableLayout,
  firstRow: number,
  lastRow: number,
  firstColumn: number,
  lastColumn: number,
  allCards: boolean,
  cardsByRow: ReadonlyMap<number, readonly CardPlacement[]>,
  itemById: ReadonlyMap<string, T>,
  getItemText: (item: T) => string,
  rowOffset = 0,
): FindRowEntry[] {
  const entries: FindRowEntry[] = [];
  const columnCount = layout.columns.length;
  for (const row of layout.rows) {
    const rendered = row.index >= firstRow && row.index < lastRow;
    if (rendered && (allCards || (firstColumn === 0 && lastColumn === columnCount))) continue;
    const byColumn = new Map<number, string[]>();
    for (const p of cardsByRow.get(row.index) ?? []) {
      if (
        rendered &&
        ((p.columnIndex >= firstColumn && p.columnIndex < lastColumn) ||
          layout.columns[p.columnIndex]?.pinned !== undefined)
      ) {
        continue;
      }
      const item = itemById.get(p.itemId);
      const text = item ? getItemText(item) : "";
      if (!text) continue;
      const list = byColumn.get(p.columnIndex) ?? [];
      list.push(text);
      byColumn.set(p.columnIndex, list);
    }
    if (rendered && byColumn.size === 0) continue;
    entries.push({
      row,
      gridRow: layout.headerRowCount + rowOffset + row.index + 1,
      rendered,
      byColumn: [...byColumn].map(([col, texts]) => [col, texts.join("\n")] as const),
    });
  }
  return entries;
}

export const sameExternalDragState = (a: ExternalDragState | null, b: ExternalDragState | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.columnIndex === b.columnIndex &&
    a.rowStart === b.rowStart &&
    a.rowEnd === b.rowEnd &&
    a.allowed === b.allowed &&
    a.reason === b.reason);

export function serializeStyleObject(styles: Record<string, string | number | undefined>): string {
  return Object.entries(styles)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}: ${value}`)
    .join("; ");
}

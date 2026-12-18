// biome-ignore-all lint/a11y/useSemanticElements: the layout needs CSS Grid (rows that size to their tallest cell, bars spanning rows), which native <table> elements cannot provide, so ARIA table roles carry the semantics instead.
// biome-ignore-all lint/a11y/useFocusableInteractive: row/columnheader/rowheader are static structure inside role="table" or role="grid"; in a grid, focus moves between the cells' buttons and cards (roving tabindex, see keyboard.ts), not onto rows or headers.
import {
  type BarPlacement,
  type CardPlacement,
  type ColumnDef,
  computeLayout,
  formatMinutes,
  type HeaderCell,
  type LayoutOptions,
  type LeafColumn,
  type Placement,
  type Row,
  type TimeInput,
  type TimetableItem,
  type TimetableLayout,
  toMinutes,
} from "@blueheart0/elastic-timetable";
import {
  type CSSProperties,
  type DragEvent,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  memo,
  type ReactNode,
  type Ref,
  useCallback,
  useDeferredValue,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type DragMessage,
  type DropResult,
  type EditKind,
  type ItemActionInfo,
  type ItemChangeEvent,
  normalizeDropResult,
  previewSegments,
  type ResizeEdges,
} from "./drag.js";
import {
  clampPosition,
  type GridPosition,
  type GridShape,
  nextPosition,
  parsePosition,
  positionKey,
  targetCount,
} from "./keyboard.js";
import { useItemEdit } from "./useItemEdit.js";
import { type RangeSelectEvent, useRangeSelect } from "./useRangeSelect.js";
import { clippingAncestors, useVirtualWindow } from "./useVirtualWindow.js";
import { DEFAULT_VIRTUALIZE_THRESHOLD, shouldVirtualize, type VirtualizeOption } from "./virtual.js";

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

/** What `ref` gives access to. */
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

/** Layout options are passed straight to `computeLayout`, so their meaning is documented once, on `LayoutOptions`. */
export interface ElasticTimetableProps<T extends TimetableItem> extends LayoutOptions {
  readonly items: readonly T[];
  readonly columns: readonly ColumnDef[];
  /** Gives access to {@link ElasticTimetableHandle}, e.g. `focusItem` and `scrollToTime`. */
  readonly ref?: Ref<ElasticTimetableHandle>;
  /** Highlights the row containing this time. Pass `null` to disable. */
  readonly now?: TimeInput | null;
  /**
   * Render only the rows and columns near the visible area. Pieces are still placed by CSS Grid;
   * rows that are not rendered keep their grid track, sized from their line count.
   *
   * - `"auto"` (default): on when the table has at least `virtualizeThreshold` body cells
   * - `true` / `false`: always on / off
   *
   * Row sizes outside the visible area are exact for one-line cards (the default theme). Cards that
   * wrap or are taller than `--et-line-height` make them estimates (the scrollbar may adjust while scrolling).
   */
  readonly virtualize?: VirtualizeOption;
  /** Body cells (rows × leaf columns) from which `virtualize="auto"` turns on. Defaults to `1500`. */
  readonly virtualizeThreshold?: number;
  /**
   * Keep find in page (Ctrl+F / Cmd+F) working for rows and columns a virtualized table does not render,
   * by adding their text hidden with `hidden="until-found"`. Defaults to `true`.
   */
  readonly findInPage?: boolean;
  /**
   * Text of an item for find in page (Ctrl+F / Cmd+F) while it is not rendered (virtualized tables).
   * Defaults to `item.title` when it is a string, otherwise the id. Return `""` to leave an item out.
   */
  readonly getItemText?: (item: T) => string;
  readonly renderItem?: (ctx: RenderItemContext<T>) => ReactNode;
  /**
   * Extra class names for an item's cards and duration bar, e.g. a category: `(item) => \`kind-${item.kind}\``.
   * Return `undefined` or `""` for none. Keep the function stable (module level or `useCallback`), like
   * `renderItem`, so rows are not re-rendered on every render.
   */
  readonly itemClassName?: (item: T) => string | undefined;
  /** Extra class names for a body cell, e.g. blocked/break slots. Keep the function stable, like `renderItem`. */
  readonly cellClassName?: (cell: CellInfo, column: LeafColumn) => string | undefined;
  /**
   * Return `true` to mark a cell disabled (blocks `onCellClick` and refuses drops that start on or cross it while
   * keeping keyboard grid navigation intact). Keep the function stable.
   */
  readonly isCellDisabled?: (cell: CellInfo, column: LeafColumn) => boolean;
  readonly renderTime?: (row: Row) => ReactNode;
  readonly renderColumnHeader?: (cell: HeaderCell) => ReactNode;
  /**
   * Called when an item is clicked (or activated with Enter). `info.anchor` is the item's card, to anchor a
   * popover to and to return focus to; `info.point` is the pointer position, `null` for the keyboard.
   */
  readonly onItemClick?: (item: T, placement: CardPlacement, info: ItemActionInfo) => void;
  /**
   * Called for a right click, a long press-free context menu key (ContextMenu, Shift+F10) on an item.
   * The browser's own menu is replaced. Use it to open your own menu or modal.
   */
  readonly onItemContextMenu?: (item: T, placement: CardPlacement, info: ItemActionInfo) => void;
  /**
   * Turns on moving items by dragging a card (or with the keyboard: Space, arrow keys, Enter). The table never
   * changes `items`; write `event.column`, `event.start` and `event.end` into your state. Only the part of an
   * overnight item that sits in its own column can be moved; the part carried over into the next column cannot.
   */
  readonly onItemMove?: (event: ItemChangeEvent<T>) => void;
  /**
   * Turns on resizing: a handle on an item's card (or Shift+Space / Alt+Shift+Space, then Up / Down). The moved edge
   * snaps to a row boundary. Same writing back as `onItemMove`.
   */
  readonly onItemResize?: (event: ItemChangeEvent<T>) => void;
  /** Which card edge(s) show resize handles when `onItemResize` is set. Defaults to `"end"`. */
  readonly resizeEdges?: ResizeEdges;
  /**
   * Checked while an item is held, for each target. Return `false` or a non-empty refusal reason string to refuse it:
   * the preview is marked invalid (displaying any refusal reason) and dropping calls nothing. Keep it free of side effects.
   */
  readonly canDropItem?: (event: ItemChangeEvent<T>) => DropResult;
  /** Return `false` to lock an item against `"move"` or `"resize"`. Keep the function stable, like `renderItem`. */
  readonly canDragItem?: (item: T, kind: EditKind) => boolean;
  /** Text read out to screen readers while an item is moved with the keyboard. Defaults to English. */
  readonly getDragMessage?: (message: DragMessage<T>) => string;
  readonly onCellClick?: (cell: CellInfo) => void;
  /**
   * Called after dragging across empty cells in one column (or keyboard Shift+Up/Down then Enter/Space) to create
   * or select a time range without clicking each cell individually.
   */
  readonly onRangeSelect?: (event: RangeSelectEvent) => void;
  /** Return `false` or a refusal reason string while drag-selecting a range. */
  readonly canSelectRange?: (event: RangeSelectEvent) => DropResult;
  /** Called when an external HTML5 draggable element is dropped onto a cell. */
  readonly onExternalDrop?: (event: ExternalDropEvent) => void;
  /** Return `false` or a refusal reason string while hovering an external HTML5 drag over cells. */
  readonly canDropExternal?: (event: ExternalDropEvent) => DropResult;
  /** Duration in minutes (or getter from `DataTransfer`) used for external drag previews and drops. Defaults to `step`. */
  readonly externalDropDuration?: number | ((dataTransfer: DataTransfer) => number);
  /**
   * Accessible name of a cell's button (with `onCellClick`). Defaults to the column's group labels, its
   * label and the row's start time, e.g. `"Mon 1 Dec, Room A, 09:00"`.
   */
  readonly getCellLabel?: (cell: CellInfo, column: LeafColumn) => string;
  /** Screen-reader text of the empty top-left header above the time labels. Defaults to `"Time"`. */
  readonly timeColumnLabel?: string;
  /** Accessible name of the table. Defaults to `"Timetable"`. */
  readonly "aria-label"?: string;
  readonly className?: string;
  readonly style?: CSSProperties;
}

const defaultGetItemText = (item: TimetableItem): string => {
  const label = (item as { title?: unknown }).title;
  return typeof label === "string" ? label : item.id;
};
const defaultRenderItem = <T extends TimetableItem>({ item }: RenderItemContext<T>): ReactNode =>
  defaultGetItemText(item);
// Module-level defaults keep the same identity across renders, so memoized rows are not re-rendered.
const defaultRenderTime = (row: Row): ReactNode => formatMinutes(row.start);
const defaultRenderColumnHeader = (cell: HeaderCell): ReactNode => cell.label;

const defaultGetCellLabel = (cell: CellInfo, column: LeafColumn): string =>
  [...column.pathLabels, column.label, formatMinutes(cell.start)].join(", ");

/** Rows that PageUp / PageDown move focus by. */
const PAGE_ROWS = 10;

const timeRange = (item: TimetableItem) =>
  `${formatMinutes(toMinutes(item.start))}–${formatMinutes(toMinutes(item.end))}`;

function findRowForTime(rows: readonly Row[], time: TimeInput): number {
  const minutes = toMinutes(time);
  const find = (m: number) => rows.findIndex((r) => m >= r.start && m < r.end);
  // On an axis past midnight, rows after 24:00 start at 1440 or more (R4).
  const row = find(minutes);
  return row >= 0 ? row : find(minutes + 24 * 60);
}

// useLayoutEffect warns during server rendering; sticky header measurements only run in the browser.
const useIsomorphicLayoutEffect = typeof document === "undefined" ? () => {} : useLayoutEffect;

const formatCssLength = (value: number | string) => (typeof value === "number" ? `${value}px` : value);

function columnTrack(col: LeafColumn): string {
  const min = col.minWidth !== undefined ? formatCssLength(col.minWidth) : "var(--_et-column-min-width)";
  if (col.width === undefined) return `minmax(${min}, 1fr)`;
  if (typeof col.width === "number") {
    return col.minWidth !== undefined ? `minmax(${min}, ${col.width}px)` : `${col.width}px`;
  }
  const trimmed = col.width.trim();
  if (/^minmax\(/i.test(trimmed)) return col.width;
  if (/^[\d.]+fr$/i.test(trimmed)) return `minmax(${min}, ${trimmed})`;
  return col.minWidth !== undefined ? `minmax(${min}, ${col.width})` : col.width;
}

function columnMinExpr(col: LeafColumn): string {
  if (col.minWidth !== undefined) return formatCssLength(col.minWidth);
  if (typeof col.width === "number") return `${col.width}px`;
  if (typeof col.width === "string") {
    const trimmed = col.width.trim();
    if (
      !/fr$/i.test(trimmed) &&
      !/^minmax\(/i.test(trimmed) &&
      !/^(auto|min-content|max-content)$/i.test(trimmed) &&
      !trimmed.includes("%")
    ) {
      return col.width;
    }
  }
  return "var(--_et-column-min-width)";
}

/**
 * A timetable whose rows grow to fit concurrent items: items in the same row are stacked
 * top to bottom instead of being squeezed side by side, and every column in that row
 * grows together so times stay aligned.
 */
export function ElasticTimetable<T extends TimetableItem>(props: ElasticTimetableProps<T>) {
  const {
    items,
    columns,
    start,
    end,
    step,
    mode = "start",
    minLines = 1,
    maxBarLanes,
    nextDayColumn,
    now,
    virtualize = "auto",
    virtualizeThreshold = DEFAULT_VIRTUALIZE_THRESHOLD,
    renderItem = defaultRenderItem,
    itemClassName,
    cellClassName,
    isCellDisabled,
    renderTime = defaultRenderTime,
    renderColumnHeader = defaultRenderColumnHeader,
    findInPage = true,
    getItemText = defaultGetItemText,
    onItemClick,
    onItemContextMenu,
    onItemMove,
    onItemResize,
    resizeEdges = "end",
    canDropItem,
    canDragItem,
    getDragMessage,
    onCellClick,
    onRangeSelect,
    canSelectRange,
    onExternalDrop,
    canDropExternal,
    externalDropDuration,
    ref,
    getCellLabel = defaultGetCellLabel,
    timeColumnLabel = "Time",
    className,
    style,
  } = props;

  const layout = useMemo(
    () =>
      computeLayout(items, columns, {
        start,
        end,
        step,
        mode,
        minLines,
        ...(maxBarLanes === undefined ? {} : { maxBarLanes }),
        ...(nextDayColumn === undefined ? {} : { nextDayColumn }),
      }),
    [items, columns, start, end, step, mode, minLines, maxBarLanes, nextDayColumn],
  );
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const nowRow = useMemo(
    () => (now === null || now === undefined ? -1 : findRowForTime(layout.rows, now)),
    [now, layout.rows],
  );

  // cardsByCell["row:column"] = cards in stacking order
  const cardsByCell = useMemo(() => {
    const map = new Map<string, CardPlacement[]>();
    for (const p of layout.placements) {
      if (p.kind !== "card") continue;
      const key = `${p.row}:${p.columnIndex}`;
      const list = map.get(key) ?? [];
      list.push(p);
      map.set(key, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.line - b.line);
    return map;
  }, [layout.placements]);

  const cardsByRow = useMemo(() => {
    const map = new Map<number, CardPlacement[]>();
    for (const list of cardsByCell.values()) {
      for (const p of list) {
        const row = map.get(p.row) ?? [];
        row.push(p);
        map.set(p.row, row);
      }
    }
    return map;
  }, [cardsByCell]);

  const bars = useMemo(() => layout.placements.filter((p): p is BarPlacement => p.kind === "bar"), [layout.placements]);

  const rowCount = layout.rows.length;
  const columnCount = layout.columns.length;
  const virtual = shouldVirtualize(virtualize, rowCount, columnCount, virtualizeThreshold);
  const describedById = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const cornerRef = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => ({ root: rootRef, probe: probeRef, corner: cornerRef }), []);
  const hasCustomColumnWidths = useMemo(
    () => layout.columns.some((c) => c.width !== undefined || c.minWidth !== undefined),
    [layout.columns],
  );
  const visible = useVirtualWindow(virtual, refs, layout.rows, columnCount, hasCustomColumnWidths);
  const [first, last, firstColumn, lastColumn] = virtual ? visible.range : [0, rowCount, 0, columnCount];
  // Cards that wrap: rendered rows also render the cards of off-screen columns, so a row is as tall as in
  // the full table and sideways scrolling never changes it.
  const allCards = virtual && visible.contentVaries;

  // Keyboard navigation (role="grid") when cells or cards are clickable/selectable: one tab stop, arrow keys move focus.
  const itemTargets =
    onItemClick !== undefined ||
    onItemContextMenu !== undefined ||
    onItemMove !== undefined ||
    onItemResize !== undefined;
  const interactive = onCellClick !== undefined || onRangeSelect !== undefined || itemTargets;
  const isRtl = useCallback(
    () => rootRef.current !== null && getComputedStyle(rootRef.current).direction === "rtl",
    [],
  );
  /** The layout of one item with the values a drop would give it: the drop preview, and the end check below. */
  const layoutOfChange = useCallback(
    (item: T, change: ItemChangeEvent<T>) =>
      computeLayout([{ ...item, column: change.column, start: change.start, end: change.end }], columns, {
        start,
        end,
        step,
        mode,
        minLines,
        ...(maxBarLanes === undefined ? {} : { maxBarLanes }),
        ...(nextDayColumn === undefined ? {} : { nextDayColumn }),
      }),
    [columns, start, end, step, mode, minLines, maxBarLanes, nextDayColumn],
  );
  /**
   * A move that would cut the end off (it runs past the axis end and no next-day column shows the rest) is
   * refused, so the end the table reports is always one it can draw. An item that is already cut off may stay so.
   */
  const guardedCanDrop = useCallback(
    (event: ItemChangeEvent<T>): DropResult => {
      const candidate =
        event.kind === "move" || isCellDisabled !== undefined ? layoutOfChange(event.item, event) : null;
      if (event.kind === "move" && candidate) {
        // Cut off: the end passes the axis end and no card in a next-day column carries it on, or the carried
        // part passes that column's axis end too.
        const cut = (placements: readonly Placement[]) => {
          const cards = placements.filter((p): p is CardPlacement => p.kind === "card");
          const carried = cards.filter((p) => p.carriedOver);
          return carried.length > 0 ? carried.some((p) => p.clippedEnd) : cards.some((p) => p.clippedEnd);
        };
        const wasCut = cut(layout.placements.filter((p) => p.itemId === event.item.id));
        if (!wasCut && cut(candidate.placements)) return false;
      }
      if (isCellDisabled && candidate) {
        for (const p of candidate.placements) {
          if (p.kind !== "card") continue;
          const col = layout.columns[p.columnIndex];
          if (!col) continue;
          const lastRow = p.row + (mode === "repeat" ? 0 : p.rowSpan - 1);
          for (let r = p.row; r <= lastRow; r++) {
            const row = layout.rows[r];
            if (row && isCellDisabled({ column: col.id, row: r, start: row.start, end: row.end }, col)) {
              return false;
            }
          }
        }
      }
      return canDropItem?.(event) ?? true;
    },
    [layout, layoutOfChange, canDropItem, isCellDisabled, mode],
  );
  const edit = useItemEdit<T>({
    layout,
    itemById,
    cardsByCell,
    rootRef,
    cornerRef,
    onItemMove,
    onItemResize,
    resizeEdges,
    canDropItem: guardedCanDrop,
    canDragItem,
    getDragMessage,
    getItemText,
    hasItemClick: onItemClick !== undefined,
    onItemContextMenu,
    isRtl,
  });
  const rangeSelect = useRangeSelect({
    layout,
    rootRef,
    cornerRef,
    isCellDisabled,
    onRangeSelect,
    canSelectRange,
  });
  interface ExternalDragState {
    readonly columnIndex: number;
    readonly rowStart: number;
    readonly rowEnd: number;
    readonly start: number;
    readonly end: number;
    readonly allowed: boolean;
    readonly reason?: string;
  }
  const [externalDrag, setExternalDrag] = useState<ExternalDragState | null>(null);
  const externalEventFromDrag = useCallback(
    (
      event: DragEvent<HTMLDivElement>,
    ): { readonly payload: ExternalDropEvent; readonly state: ExternalDragState } | null => {
      if (!event.dataTransfer) return null;
      const cell = (event.target as HTMLElement).closest<HTMLElement>(".et-cell");
      if (!cell || !rootRef.current?.contains(cell)) return null;
      const col = layout.columns.find((c) => c.id === cell.dataset.column);
      const row = Number(cell.dataset.row);
      if (!col || !Number.isInteger(row) || row < 0 || row >= layout.rows.length) return null;
      const rawDuration =
        typeof externalDropDuration === "function"
          ? externalDropDuration(event.dataTransfer)
          : (externalDropDuration ?? layout.step);
      const duration = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : layout.step;
      const rowSpan = Math.max(1, Math.ceil(duration / layout.step));
      const rowEnd = Math.min(layout.rows.length - 1, row + rowSpan - 1);
      const startMin = layout.rows[row]?.start ?? 0;
      const endMin = layout.rows[rowEnd]?.end ?? startMin + layout.step;
      const payload: ExternalDropEvent = {
        column: col.id,
        columnIndex: col.index,
        row,
        start: startMin,
        end: endMin,
        dataTransfer: event.dataTransfer,
      };
      let blocked = false;
      if (isCellDisabled) {
        for (let r = row; r <= rowEnd; r++) {
          const rowObj = layout.rows[r];
          if (rowObj && isCellDisabled({ column: col.id, row: r, start: rowObj.start, end: rowObj.end }, col)) {
            blocked = true;
            break;
          }
        }
      }
      const res = blocked ? { allowed: false } : normalizeDropResult(canDropExternal?.(payload));
      return {
        payload,
        state: {
          columnIndex: col.index,
          rowStart: row,
          rowEnd,
          start: startMin,
          end: endMin,
          allowed: res.allowed,
          ...(res.reason === undefined ? {} : { reason: res.reason }),
        },
      };
    },
    [layout, externalDropDuration, isCellDisabled, canDropExternal],
  );
  const onDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (!onExternalDrop || edit.session) return;
      const computed = externalEventFromDrag(event);
      if (!computed) {
        if (externalDrag) setExternalDrag(null);
        return;
      }
      event.preventDefault();
      event.dataTransfer.dropEffect = computed.state.allowed ? "copy" : "none";
      const s = computed.state;
      setExternalDrag((prev) =>
        prev &&
        prev.columnIndex === s.columnIndex &&
        prev.rowStart === s.rowStart &&
        prev.rowEnd === s.rowEnd &&
        prev.allowed === s.allowed &&
        prev.reason === s.reason
          ? prev
          : s,
      );
    },
    [onExternalDrop, edit.session, externalEventFromDrag, externalDrag],
  );
  const onDragLeave = useCallback((event: DragEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (!(next instanceof Node && rootRef.current?.contains(next))) {
      setExternalDrag(null);
    }
  }, []);
  const onDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (!onExternalDrop || edit.session) return;
      const computed = externalEventFromDrag(event);
      setExternalDrag(null);
      if (!computed) return;
      event.preventDefault();
      if (computed.state.allowed) onExternalDrop(computed.payload);
    },
    [onExternalDrop, edit.session, externalEventFromDrag],
  );
  const shape = useMemo<GridShape>(
    () => ({
      rowCount,
      columnCount,
      pageSize: PAGE_ROWS,
      targets: (row, column) =>
        targetCount(cardsByCell.get(`${row}:${column}`)?.length ?? 0, onCellClick !== undefined, itemTargets),
    }),
    [rowCount, columnCount, cardsByCell, onCellClick, itemTargets],
  );
  const [, setFocusRequest] = useState(0);
  const [focusPos, setFocusPos] = useState<GridPosition | null>(null);
  const active = interactive
    ? clampPosition(focusPos ?? { row: Math.max(0, nowRow), column: 0, index: 0 }, shape)
    : null;
  const moveFocus = useRef(false);
  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (edit.onKeyDown(event)) return;
      if (rangeSelect.onKeyDown(event)) return;
      edit.pendingFocus.current = null;
      if (onItemContextMenu && (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey))) {
        const card = (event.target as HTMLElement).closest<HTMLElement>(".et-card");
        const found = card && edit.cardPlacement(card);
        if (card && found) {
          event.preventDefault();
          edit.markContextKey();
          onItemContextMenu(found.item, found.placement, { anchor: card, point: null, via: "keyboard" });
          return;
        }
      }
      const from = parsePosition((event.target as HTMLElement).closest<HTMLElement>("[data-et-pos]")?.dataset.etPos);
      const to =
        from &&
        nextPosition(from, { key: event.key, ctrlKey: event.ctrlKey, metaKey: event.metaKey, rtl: isRtl() }, shape);
      if (!to) return;
      event.preventDefault();
      moveFocus.current = true;
      setFocusPos(to);
    },
    [shape, edit, rangeSelect, onItemContextMenu, isRtl],
  );
  const onContextMenu = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const card = (event.target as HTMLElement).closest<HTMLElement>(".et-card");
      if (!card) return;
      // The long press of a touch is handled by the hook; the browser's own menu for it is dropped.
      if (edit.touchPress.current) return event.preventDefault();
      if (!onItemContextMenu) return;
      event.preventDefault();
      if (edit.contextFromKey()) return;
      const found = edit.cardPlacement(card);
      if (found) {
        onItemContextMenu(found.item, found.placement, {
          anchor: card,
          point: { x: event.clientX, y: event.clientY },
          via: "pointer",
        });
      }
    },
    [edit, onItemContextMenu],
  );
  const onClickCapture = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (edit.shouldSuppressClick() || rangeSelect.shouldSuppressClick()) {
        event.stopPropagation();
        event.preventDefault();
      }
    },
    [edit, rangeSelect],
  );
  const onBlur = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      edit.onBlur(event.target, event.relatedTarget, event.currentTarget);
      rangeSelect.onBlur(event.target, event.relatedTarget);
    },
    [edit, rangeSelect],
  );
  const onFocus = useCallback((event: FocusEvent<HTMLDivElement>) => {
    const pos = parsePosition((event.target as HTMLElement).closest<HTMLElement>("[data-et-pos]")?.dataset.etPos);
    if (pos)
      setFocusPos((prev) =>
        prev && positionKey(prev.row, prev.column, prev.index) === positionKey(pos.row, pos.column, pos.index)
          ? prev
          : pos,
      );
  }, []);
  // After a key moved focus, focus the target once it is rendered. The target's row and column are always
  // rendered, even in a virtualized table, and focusing it scrolls it into view.
  useLayoutEffect(() => {
    if (!moveFocus.current || !active) return;
    moveFocus.current = false;
    rootRef.current
      ?.querySelector<HTMLElement>(`[data-et-pos="${positionKey(active.row, active.column, active.index)}"]`)
      ?.focus();
  });

  // After a keyboard drop, focus follows the item to where the caller's update put it.
  useLayoutEffect(() => {
    const pending = edit.pendingFocus.current;
    if (pending === null) return;
    const card =
      layout.placements.find(
        (p): p is CardPlacement =>
          p.kind === "card" && p.itemId === pending.id && p.carriedOver === pending.carriedOver,
      ) ?? layout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === pending.id);
    const prev = itemById.has(pending.id) ? card : undefined;
    if (!prev) return;
    const line = cardsByCell.get(`${prev.row}:${prev.columnIndex}`)?.indexOf(prev) ?? 0;
    edit.pendingFocus.current = null;
    moveFocus.current = true;
    setFocusPos({ row: prev.row, column: prev.columnIndex, index: (onCellClick ? 1 : 0) + line });
  }, [layout, edit.pendingFocus, itemById, cardsByCell, onCellClick]);

  const scrollToRow = useCallback(
    (rowIndex: number, options?: Pick<ScrollToOptions, "block" | "behavior">) => {
      const root = rootRef.current;
      if (!root || rowIndex < 0 || rowIndex >= layout.rows.length) return false;
      const { scroller: yScroller } = clippingAncestors(root);
      const headerHeight = cornerRef.current?.offsetHeight ?? 0;
      const yBox = yScroller ? yScroller.getBoundingClientRect() : null;
      const visibleTop = (yBox && yScroller ? yBox.top + yScroller.clientTop : 0) + headerHeight;
      const visibleHeight = (yScroller ? yScroller.clientHeight : window.innerHeight) - headerHeight;
      const label = root.querySelector<HTMLElement>(`:scope > .et-row > .et-time[data-row="${rowIndex}"]`);
      let top: number;
      let height: number;
      if (label) {
        const rect = label.getBoundingClientRect();
        top = rect.top;
        height = rect.height;
      } else {
        const box = visible.rowBox(rowIndex);
        if (!box) return false;
        top = root.getBoundingClientRect().top + root.clientTop + headerHeight + box.top;
        height = box.height;
      }
      const block = options?.block ?? "start";
      const relTop = top - visibleTop;
      const delta =
        block === "start"
          ? relTop
          : block === "center"
            ? relTop - (visibleHeight - height) / 2
            : relTop < 0
              ? relTop
              : relTop + height > visibleHeight
                ? relTop + height - visibleHeight
                : 0;
      const currentTop = yScroller ? yScroller.scrollTop : window.scrollY;
      (yScroller ?? window).scrollTo({ top: Math.max(0, currentTop + delta), behavior: options?.behavior ?? "auto" });
      return true;
    },
    [layout.rows.length, visible],
  );

  useImperativeHandle(
    ref,
    () => ({
      focusItem: (id) => {
        const card = itemTargets
          ? (layout.placements.find(
              (p): p is CardPlacement => p.kind === "card" && p.itemId === id && !p.carriedOver,
            ) ?? layout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === id))
          : undefined;
        if (!card) return false;
        const line = cardsByCell.get(`${card.row}:${card.columnIndex}`)?.indexOf(card) ?? 0;
        moveFocus.current = true;
        setFocusPos({ row: card.row, column: card.columnIndex, index: (onCellClick ? 1 : 0) + line });
        // Render again even when the focus stop is already there, so the effect below focuses it.
        setFocusRequest((n) => n + 1);
        return true;
      },
      scrollToTime: (time, options) => scrollToRow(findRowForTime(layout.rows, time), options),
      scrollToNow: (options) => (nowRow >= 0 ? scrollToRow(nowRow, options) : false),
      scrollToColumn: (columnId, options) => {
        const root = rootRef.current;
        if (!root) return false;
        const escaped = typeof CSS !== "undefined" ? CSS.escape(columnId) : columnId;
        const header = root.querySelector<HTMLElement>(`:scope > .et-row > .et-header[data-column="${escaped}"]`);
        if (!header) return false;
        const { xScroller } = clippingAncestors(root);
        const timeWidth = cornerRef.current?.offsetWidth ?? 0;
        const xBox = xScroller ? xScroller.getBoundingClientRect() : null;
        const containerLeft = xBox && xScroller ? xBox.left + xScroller.clientLeft : 0;
        const containerWidth = xScroller ? xScroller.clientWidth : window.innerWidth;
        const visibleWidth = containerWidth - timeWidth;
        const rect = header.getBoundingClientRect();
        const inline = options?.inline ?? "start";
        let delta: number;
        if (isRtl()) {
          const visibleRight = containerLeft + containerWidth - timeWidth;
          delta =
            inline === "start"
              ? rect.right - visibleRight
              : inline === "center"
                ? rect.right - visibleRight + (visibleWidth - rect.width) / 2
                : rect.right > visibleRight
                  ? rect.right - visibleRight
                  : rect.left < containerLeft
                    ? rect.left - containerLeft
                    : 0;
        } else {
          const visibleLeft = containerLeft + timeWidth;
          const relLeft = rect.left - visibleLeft;
          delta =
            inline === "start"
              ? relLeft
              : inline === "center"
                ? relLeft - (visibleWidth - rect.width) / 2
                : relLeft < 0
                  ? relLeft
                  : relLeft + rect.width > visibleWidth
                    ? relLeft + rect.width - visibleWidth
                    : 0;
        }
        if (delta !== 0) {
          (xScroller ?? window).scrollBy({
            left: delta,
            behavior: options?.behavior ?? "auto",
          });
        }
        return true;
      },
    }),
    [itemTargets, layout, cardsByCell, onCellClick, scrollToRow, nowRow, isRtl],
  );

  const dropAnchorRef = useRef<HTMLSpanElement>(null);
  const session = edit.session;
  const drag = useMemo(() => {
    // Outside the table a drop does nothing, so there is nothing to preview.
    if (!session?.change || session.outside) return null;
    const { item, change } = session;
    const preview = layoutOfChange(item, change);
    const segments = previewSegments(preview.placements);
    const labelIndex = Math.max(
      0,
      segments.findIndex((seg) => seg.carriedOver === session.placement.carriedOver),
    );
    return {
      segments,
      labelIndex,
      allowed: session.allowed,
      reason: session.reason,
      label: `${formatMinutes(change.start)}–${formatMinutes(change.end)}`,
    };
  }, [session, layoutOfChange]);
  const pinned = session ? session.placement : null;

  const scrollKey = session?.via === "keyboard" ? `${session.target.row}:${session.target.column}` : "";
  useLayoutEffect(() => {
    if (!scrollKey) return;
    const el = dropAnchorRef.current ?? rootRef.current?.querySelector<HTMLElement>(".et-card--dragging");
    if (!el) return;
    el.style.scrollMarginTop = `${(cornerRef.current?.offsetHeight ?? 0) + 4}px`;
    el.style.scrollMarginInlineStart = `${(cornerRef.current?.offsetWidth ?? 0) + 4}px`;
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [scrollKey]);

  const headerRows = layout.headerRowCount;
  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    if (headerRows <= 1 || !root) return;
    const rows = Array.from({ length: headerRows - 1 }, (_, level) =>
      root.querySelector<HTMLElement>(`:scope > .et-row > .et-header[data-et-header-row="${level}"]`),
    );
    const measure = () => {
      let y = 0;
      for (let level = 0; level < rows.length; level++) {
        y += rows[level]?.getBoundingClientRect().height ?? 0;
        root.style.setProperty(`--_et-header-top-${level + 1}`, `${y}px`);
      }
    };
    measure();
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measure);
      for (const cell of rows) if (cell) ro.observe(cell);
    }
    return () => {
      ro?.disconnect();
      for (let level = 1; level < headerRows; level++) {
        root.style.removeProperty(`--_et-header-top-${level}`);
      }
    };
  }, [headerRows, layout.header]);

  const gridColumns: Record<string, string | number> = hasCustomColumnWidths
    ? {
        "--_et-columns": columnCount,
        "--_et-table-min-width": `calc(var(--_et-time-width) + ${layout.columns.map(columnMinExpr).join(" + ")} + 1px)`,
        gridTemplateColumns: `var(--_et-time-width) ${layout.columns.map(columnTrack).join(" ")}`,
      }
    : {
        "--_et-columns": columnCount,
        gridTemplateColumns: `var(--_et-time-width) repeat(${columnCount}, minmax(var(--_et-column-min-width), 1fr))`,
      };
  const gridStyle: CSSProperties = {
    ...style,
    ...gridColumns,
    gridTemplateRows: `repeat(${headerRows}, auto) ${virtual ? visible.tracks : `repeat(${rowCount}, auto)`}`,
  };
  const bodyRow = (rowIndex: number) => headerRows + rowIndex + 1;
  const bodyColumn = (columnIndex: number) => columnIndex + 2;

  const headerByRow = Array.from({ length: headerRows }, (_, level) =>
    layout.header.filter((h) => h.headerRow === level),
  );

  const bodyRows: ReactNode[] = [];
  // The focused row is rendered even outside the window, so focus is never lost while scrolling.
  // The row of an item being dragged is rendered too: its card holds the pointer capture.
  const rowsToRender: number[] = [];
  const outside = [...new Set([active?.row, pinned?.row].filter((r): r is number => r !== undefined))].sort(
    (a, b) => a - b,
  );
  for (const r of outside) if (r < first) rowsToRender.push(r);
  for (let r = first; r < last; r++) rowsToRender.push(r);
  for (const r of outside) if (r >= last) rowsToRender.push(r);
  for (const r of rowsToRender) {
    const row = layout.rows[r];
    if (!row) continue;
    const isActiveRow = active?.row === row.index;
    bodyRows.push(
      <BodyRow<T>
        key={`r${row.index}`}
        row={row}
        gridRow={bodyRow(row.index)}
        isNow={row.index === nowRow}
        columns={layout.columns}
        firstColumn={firstColumn}
        lastColumn={lastColumn}
        allCards={allCards}
        withColumnIndex={virtual}
        barLanes={layout.barLanes}
        cardsByCell={cardsByCell}
        itemById={itemById}
        renderItem={renderItem}
        itemClassName={itemClassName}
        cellClassName={cellClassName}
        isCellDisabled={isCellDisabled}
        renderTime={renderTime}
        onItemClick={onItemClick}
        onCellClick={onCellClick}
        getCellLabel={getCellLabel}
        interactive={interactive}
        cardsFocusable={itemTargets}
        movable={onItemMove !== undefined}
        resizable={onItemResize !== undefined}
        resizeEdges={resizeEdges}
        canDragItem={canDragItem}
        draggingItemId={session?.item.id}
        describedBy={edit.editable ? describedById : undefined}
        pinColumn={pinned?.row === row.index ? pinned.columnIndex : -1}
        activeColumn={isActiveRow && active ? active.column : -1}
        activeIndex={isActiveRow && active ? active.index : -1}
      />,
    );
  }

  // Text of what is not rendered, hidden until find in page matches it. Built in a background render
  // (deferred values), so it never delays showing or scrolling the table.
  const findReady = useDeferredValue(virtual && findInPage, false);
  const findFirst = useDeferredValue(first);
  const findLast = useDeferredValue(last);
  const findFirstColumn = useDeferredValue(firstColumn);
  const findLastColumn = useDeferredValue(lastColumn);
  const findAllCards = useDeferredValue(allCards);
  const findCards = useDeferredValue(cardsByRow);
  const findItems = useDeferredValue(itemById);
  const findRows: ReactNode[] = [];
  if (virtual && findInPage && findReady) {
    for (const row of layout.rows) {
      const rendered = row.index >= findFirst && row.index < findLast;
      if (rendered && (findAllCards || (findFirstColumn === 0 && findLastColumn === columnCount))) continue;
      findRows.push(
        <FindRow<T>
          key={`f${row.index}`}
          row={row}
          gridRow={bodyRow(row.index)}
          rendered={rendered}
          firstColumn={rendered ? findFirstColumn : 0}
          lastColumn={rendered ? findLastColumn : 0}
          cards={findCards.get(row.index)}
          itemById={findItems}
          getItemText={getItemText}
        />,
      );
    }
  }

  const grid = (
    // biome-ignore lint/a11y/noStaticElementInteractions: the role is "table" or "grid" (set below); the handlers are only attached for "grid", which is interactive.
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-label is supported by both "table" and "grid"; the rule cannot see the role through the expression.
    <div
      ref={rootRef}
      className={[
        "et",
        `et--${mode}`,
        virtual && "et--virtual",
        edit.editable && "et--editable",
        session && "et--dragging",
        session && `et--${session.kind}`,
        session?.kind === "resize" && (session.edge === "start" ? "et--resize-start" : "et--resize-end"),
        rangeSelect.session && "et--selecting",
        ((session && (!session.allowed || session.outside)) ||
          (rangeSelect.session && (!rangeSelect.session.allowed || rangeSelect.session.outside)) ||
          (externalDrag && !externalDrag.allowed)) &&
          "et--drop-refused",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={gridStyle}
      role={interactive ? "grid" : "table"}
      aria-label={props["aria-label"] ?? "Timetable"}
      onKeyDown={interactive ? onKeyDown : undefined}
      onKeyUp={
        edit.editable || onRangeSelect
          ? (event) => {
              edit.onKeyUp(event);
              rangeSelect.onKeyUp(event);
            }
          : undefined
      }
      onFocus={interactive ? onFocus : undefined}
      onBlur={edit.editable || onRangeSelect ? onBlur : undefined}
      onPointerDown={
        edit.editable || onItemContextMenu || onRangeSelect
          ? (event) => {
              edit.onPointerDown(event);
              rangeSelect.onPointerDown(event);
            }
          : undefined
      }
      onClickCapture={edit.editable || onItemContextMenu || onRangeSelect ? onClickCapture : undefined}
      onContextMenu={onItemContextMenu || edit.editable ? onContextMenu : undefined}
      onDragStart={edit.editable ? preventDefault : undefined}
      onDragOver={onExternalDrop ? onDragOver : undefined}
      onDragLeave={onExternalDrop ? onDragLeave : undefined}
      onDrop={onExternalDrop ? onDrop : undefined}
      aria-rowcount={headerRows + rowCount}
      aria-colcount={columnCount + 1}
    >
      {headerByRow.map((cells, level) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: header rows are identified by their depth, which never reorders.
        <div role="row" className="et-row" key={`h${level}`} aria-rowindex={level + 1}>
          {level === 0 && (
            <div
              ref={cornerRef}
              className="et-corner"
              role="columnheader"
              aria-rowspan={headerRows > 1 ? headerRows : undefined}
              aria-colindex={virtual ? 1 : undefined}
              style={{ gridRow: `1 / span ${headerRows}`, gridColumn: 1 }}
            >
              <span className="et-sr-only">{timeColumnLabel}</span>
            </div>
          )}
          {cells.map((cell) => (
            <div
              key={cell.id}
              role="columnheader"
              className={cell.isLeaf ? "et-header et-header--leaf" : "et-header et-header--group"}
              data-column={cell.id}
              data-et-col-index={cell.isLeaf ? cell.columnStart : undefined}
              data-et-header-row={headerRows > 1 && cell.rowSpan === 1 ? cell.headerRow : undefined}
              aria-colindex={virtual ? bodyColumn(cell.columnStart) : undefined}
              aria-colspan={cell.columnSpan > 1 ? cell.columnSpan : undefined}
              aria-rowspan={cell.rowSpan > 1 ? cell.rowSpan : undefined}
              style={{
                gridRow: `${cell.headerRow + 1} / span ${cell.rowSpan}`,
                gridColumn: `${bodyColumn(cell.columnStart)} / span ${cell.columnSpan}`,
                ...(cell.headerRow > 0 ? { top: `var(--_et-header-top-${cell.headerRow}, 0px)` } : {}),
              }}
            >
              {renderColumnHeader(cell)}
            </div>
          ))}
        </div>
      ))}

      {bodyRows}

      {bars.map((p) => {
        if (!(p.rowEnd >= first && p.rowStart < last && p.columnIndex >= firstColumn && p.columnIndex < lastColumn)) {
          return null;
        }
        const item = itemClassName && itemById.get(p.itemId);
        const extra = item ? itemClassName(item) : undefined;
        return (
          <div
            key={`bar:${p.itemId}:${p.column}:${p.carriedOver ? "next" : "same"}`}
            className={extra ? `et-bar ${extra}` : "et-bar"}
            aria-hidden="true"
            data-item={p.itemId}
            style={
              {
                gridRow: `${bodyRow(p.rowStart)} / ${bodyRow(p.rowEnd) + 1}`,
                gridColumn: bodyColumn(p.columnIndex),
                "--et-bar-lane": p.lane,
              } as CSSProperties
            }
          />
        );
      })}

      {drag?.segments.map((seg, i) => (
        <div
          key={`${seg.columnIndex}:${seg.carriedOver}`}
          className={["et-drop", !drag.allowed && "et-drop--refused", seg.carriedOver && "et-drop--continued"]
            .filter(Boolean)
            .join(" ")}
          aria-hidden="true"
          style={{
            gridRow: `${bodyRow(seg.rowStart)} / ${bodyRow(seg.rowEnd) + 1}`,
            gridColumn: bodyColumn(seg.columnIndex),
          }}
        >
          {i === drag.labelIndex && (
            <span ref={dropAnchorRef} className="et-drop-label">
              {drag.label}
              {!drag.allowed && drag.reason && <span className="et-drop-reason"> · {drag.reason}</span>}
            </span>
          )}
        </div>
      ))}

      {!drag && externalDrag && (
        <div
          className={["et-drop", !externalDrag.allowed && "et-drop--refused"].filter(Boolean).join(" ")}
          aria-hidden="true"
          style={{
            gridRow: `${bodyRow(externalDrag.rowStart)} / ${bodyRow(externalDrag.rowEnd) + 1}`,
            gridColumn: bodyColumn(externalDrag.columnIndex),
          }}
        >
          <span className="et-drop-label">
            {`${formatMinutes(externalDrag.start)}–${formatMinutes(externalDrag.end)}`}
            {!externalDrag.allowed && externalDrag.reason && (
              <span className="et-drop-reason"> · {externalDrag.reason}</span>
            )}
          </span>
        </div>
      )}

      {rangeSelect.session && !rangeSelect.session.outside && (
        <div
          className={["et-select", !rangeSelect.session.allowed && "et-select--refused"].filter(Boolean).join(" ")}
          aria-hidden="true"
          style={{
            gridRow: `${bodyRow(rangeSelect.session.startRow)} / ${bodyRow(rangeSelect.session.endRow) + 1}`,
            gridColumn: bodyColumn(rangeSelect.session.columnIndex),
          }}
        >
          <span className="et-select-label">
            {`${formatMinutes(rangeSelect.session.start)}–${formatMinutes(rangeSelect.session.end)}`}
            {!rangeSelect.session.allowed && rangeSelect.session.reason && (
              <span className="et-drop-reason"> · {rangeSelect.session.reason}</span>
            )}
          </span>
        </div>
      )}

      {findRows}

      {virtual && <div ref={probeRef} className="et-probe" aria-hidden="true" />}
    </div>
  );
  if (!edit.editable) return grid;
  // The announcements sit beside the grid, not in it: a grid may only contain rows.
  return (
    <>
      {grid}
      <div className="et-sr-only">
        <div role="status" aria-live="polite" aria-atomic="true">
          {edit.liveText}
        </div>
        <div id={describedById}>{edit.instructions}</div>
      </div>
    </>
  );
}

const preventDefault = (event: { preventDefault: () => void }) => event.preventDefault();

interface BodyRowProps<T extends TimetableItem> {
  readonly row: Row;
  readonly gridRow: number;
  readonly isNow: boolean;
  readonly columns: TimetableLayout["columns"];
  /** Rendered columns: [firstColumn, lastColumn). */
  readonly firstColumn: number;
  readonly lastColumn: number;
  /** Also render the cells with cards outside [firstColumn, lastColumn), so they size the row. */
  readonly allCards: boolean;
  /** Adds aria-colindex, needed when not every column is rendered. */
  readonly withColumnIndex: boolean;
  readonly barLanes: TimetableLayout["barLanes"];
  readonly cardsByCell: ReadonlyMap<string, readonly CardPlacement[]>;
  readonly itemById: ReadonlyMap<string, T>;
  readonly renderItem: (ctx: RenderItemContext<T>) => ReactNode;
  readonly itemClassName: ((item: T) => string | undefined) | undefined;
  readonly cellClassName: ((cell: CellInfo, column: LeafColumn) => string | undefined) | undefined;
  readonly isCellDisabled: ((cell: CellInfo, column: LeafColumn) => boolean) | undefined;
  readonly renderTime: (row: Row) => ReactNode;
  readonly onItemClick: ((item: T, placement: CardPlacement, info: ItemActionInfo) => void) | undefined;
  /** Cards are focusable buttons: they react to a click, a context menu, or can be moved. */
  readonly cardsFocusable: boolean;
  readonly movable: boolean;
  readonly resizable: boolean;
  readonly resizeEdges: ResizeEdges;
  readonly canDragItem: ((item: T, kind: EditKind) => boolean) | undefined;
  /** Id of the item being dragged, to mark its cards. */
  readonly draggingItemId: string | undefined;
  /** Id of the element with the keyboard instructions. */
  readonly describedBy: string | undefined;
  /** Column that must be rendered although it is outside the window (the drag source), or -1. */
  readonly pinColumn: number;
  readonly onCellClick: ((cell: CellInfo) => void) | undefined;
  readonly getCellLabel: (cell: CellInfo, column: LeafColumn) => string;
  /** role="grid": cells are gridcells and take part in arrow-key navigation. */
  readonly interactive: boolean;
  /** Column and target of the focus stop in this row, or -1 when it is in another row. */
  readonly activeColumn: number;
  readonly activeIndex: number;
}

/** One body row. Memoized so that scrolling a virtualized table only renders the rows that come into view. */
const BodyRow = memo(function BodyRow<T extends TimetableItem>(props: BodyRowProps<T>) {
  const {
    row,
    gridRow,
    isNow,
    columns,
    firstColumn,
    lastColumn,
    allCards,
    withColumnIndex,
    barLanes,
    cardsByCell,
    itemById,
    renderItem,
    itemClassName,
    cellClassName,
    isCellDisabled,
    renderTime,
    onItemClick,
    cardsFocusable,
    movable,
    resizable,
    resizeEdges,
    canDragItem,
    draggingItemId,
    describedBy,
    pinColumn,
    onCellClick,
    getCellLabel,
    interactive,
    activeColumn,
    activeIndex,
  } = props;
  const cells: ReactNode[] = [];
  // Screen readers place a cell by its position among the row's cells, not by aria-colindex (WebKit, checked
  // with the macOS accessibility API), so columns left out of a virtualized row are stood in for by one empty
  // cell spanning them. Without it, a cell after the gap is announced under another column's header.
  const bodyColumnOf = (index: number) => index + 2;
  let nextColumn = 0;
  const gapBefore = (index: number) => {
    if (!withColumnIndex || index <= nextColumn) return;
    cells.push(
      // biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-colindex and aria-colspan are supported by both "cell" and "gridcell"; the rule cannot see the role through the expression.
      <div
        key={`gap${nextColumn}`}
        role={interactive ? "gridcell" : "cell"}
        className="et-gap"
        aria-colindex={bodyColumnOf(nextColumn)}
        aria-colspan={index - nextColumn}
        style={{ gridRow, gridColumn: `${bodyColumnOf(nextColumn)} / span ${index - nextColumn}` }}
      />,
    );
  };
  // Also walk the other columns when they render cards (allCards) or hold the focus stop.
  const outsideColumn = (c: number) => c >= 0 && (c < firstColumn || c >= lastColumn);
  const everyColumn = allCards || outsideColumn(activeColumn) || outsideColumn(pinColumn);
  for (let c = everyColumn ? 0 : firstColumn; c < (everyColumn ? columns.length : lastColumn); c++) {
    const column = columns[c];
    if (!column) continue;
    const found = cardsByCell.get(`${row.index}:${column.index}`);
    if ((c < firstColumn || c >= lastColumn) && !found && c !== activeColumn && c !== pinColumn) continue;
    const cellCards = found ?? [];
    const lanes = barLanes[column.id] ?? 0;
    const info: CellInfo = { column: column.id, row: row.index, start: row.start, end: row.end };
    const disabled = isCellDisabled?.(info, column) ?? false;
    const extraCellClass = cellClassName?.(info, column);
    const cellClasses = ["et-cell", isNow && "et-cell--now", disabled && "et-cell--disabled", extraCellClass]
      .filter(Boolean)
      .join(" ");
    gapBefore(column.index);
    nextColumn = column.index + 1;
    const isActiveCell = c === activeColumn;
    // Roving tabindex: only the focus stop of the grid is in the tab order.
    const tabIndexOf = (index: number) => (isActiveCell && index === activeIndex ? 0 : -1);
    const focusSelf = interactive && targetCount(cellCards.length, onCellClick !== undefined, cardsFocusable) === 0;
    const cardOffset = onCellClick ? 1 : 0;
    cells.push(
      // biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-colindex is supported by both "cell" and "gridcell"; the rule cannot see the role through the expression.
      <div
        key={column.id}
        role={interactive ? "gridcell" : "cell"}
        className={cellClasses}
        aria-current={isNow ? "time" : undefined}
        aria-disabled={disabled ? "true" : undefined}
        tabIndex={focusSelf ? tabIndexOf(0) : undefined}
        data-et-pos={focusSelf ? positionKey(row.index, c, 0) : undefined}
        data-column={column.id}
        data-row={row.index}
        data-disabled={disabled ? "" : undefined}
        aria-colindex={withColumnIndex ? column.index + 2 : undefined}
        style={
          {
            gridRow,
            gridColumn: column.index + 2,
            "--et-lines": row.lines,
            "--et-bar-lanes": lanes,
          } as CSSProperties
        }
      >
        {onCellClick && (
          // Covers the whole cell behind the cards, so empty space is clickable and keyboard reachable.
          <button
            type="button"
            className="et-cell-hit"
            aria-label={getCellLabel(info, column)}
            aria-disabled={disabled ? "true" : undefined}
            tabIndex={tabIndexOf(0)}
            data-et-pos={positionKey(row.index, c, 0)}
            onClick={() => {
              if (!disabled) onCellClick(info);
            }}
          />
        )}
        {cellCards.map((placement, line) => {
          const item = itemById.get(placement.itemId);
          if (!item) return null;
          const classes = ["et-card"];
          if (!placement.isFirst) classes.push("et-card--continued");
          if (!placement.isLast) classes.push("et-card--continues");
          const extra = itemClassName?.(item);
          if (extra) classes.push(extra);
          const content = (
            <>
              <span className="et-sr-only">{timeRange(item)} </span>
              {renderItem({ item, placement })}
            </>
          );
          const canMove = movable && !placement.carriedOver && canDragItem?.(item, "move") !== false;
          const allowResize = resizable && canDragItem?.(item, "resize") !== false;
          const canResizeStart =
            allowResize &&
            (resizeEdges === "start" || resizeEdges === "both") &&
            placement.isFirst &&
            !placement.clippedStart &&
            !placement.carriedOver;
          const canResizeEnd =
            allowResize &&
            (resizeEdges === "end" || resizeEdges === "both") &&
            placement.isLast &&
            !placement.clippedEnd;
          if (canResizeStart && canResizeEnd) classes.push("et-card--resize-both");
          if (draggingItemId === placement.itemId) classes.push("et-card--dragging");
          const shared = {
            className: classes.join(" "),
            "data-item": placement.itemId,
            "data-line": placement.line,
          };
          return cardsFocusable ? (
            <button
              key={`${placement.itemId}:${placement.row}`}
              type="button"
              {...shared}
              data-et-draggable={canMove ? "" : undefined}
              aria-describedby={canMove || canResizeStart || canResizeEnd ? describedBy : undefined}
              tabIndex={tabIndexOf(cardOffset + line)}
              data-et-pos={positionKey(row.index, c, cardOffset + line)}
              onClick={(event) =>
                onItemClick?.(item, placement, {
                  anchor: event.currentTarget,
                  point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
                  via: event.detail === 0 ? "keyboard" : "pointer",
                })
              }
            >
              {canResizeStart && (
                <span className="et-resize-handle et-resize-handle--start" data-et-resize="start" aria-hidden="true" />
              )}
              {content}
              {canResizeEnd && (
                <span className="et-resize-handle et-resize-handle--end" data-et-resize="end" aria-hidden="true" />
              )}
            </button>
          ) : (
            <div key={`${placement.itemId}:${placement.row}`} {...shared}>
              {content}
            </div>
          );
        })}
      </div>,
    );
  }
  return (
    <div role="row" className="et-row" aria-rowindex={gridRow}>
      <div
        role="rowheader"
        className={isNow ? "et-time et-time--now" : "et-time"}
        aria-current={isNow ? "time" : undefined}
        data-row={row.index}
        aria-colindex={withColumnIndex ? 1 : undefined}
        style={{ gridRow, gridColumn: 1 }}
      >
        {renderTime(row)}
      </div>
      {cells}
    </div>
  );
}) as <T extends TimetableItem>(props: BodyRowProps<T>) => ReactNode;

/** Marks a placeholder so the browser's find in page can reveal it (React renders `hidden` as a boolean). */
const armFind = (el: HTMLDivElement | null) => {
  if (el && !("armed" in el.dataset)) {
    el.setAttribute("hidden", "until-found");
    el.dataset.armed = "";
  }
};

interface FindRowProps<T extends TimetableItem> {
  readonly row: Row;
  readonly gridRow: number;
  /** The row is rendered; only its columns outside the window need text here. */
  readonly rendered: boolean;
  readonly firstColumn: number;
  readonly lastColumn: number;
  readonly cards: readonly CardPlacement[] | undefined;
  readonly itemById: ReadonlyMap<string, T>;
  readonly getItemText: (item: T) => string;
}

/**
 * The searchable text of what a virtualized table does not render: one element per row, laid on the
 * row's own grid track as a subgrid so each text sits in its column. It stays `hidden="until-found"`,
 * which costs no layout; when find in page matches it, the browser reveals it and scrolls there, and
 * the table renders the real row in its place.
 */
const FindRow = memo(function FindRow<T extends TimetableItem>(props: FindRowProps<T>) {
  const { row, gridRow, rendered, firstColumn, lastColumn, cards, itemById, getItemText } = props;
  const byColumn = new Map<number, string[]>();
  for (const p of cards ?? []) {
    if (rendered && p.columnIndex >= firstColumn && p.columnIndex < lastColumn) continue;
    const item = itemById.get(p.itemId);
    const text = item ? getItemText(item) : "";
    if (!text) continue;
    const list = byColumn.get(p.columnIndex) ?? [];
    list.push(text);
    byColumn.set(p.columnIndex, list);
  }
  if (rendered && byColumn.size === 0) return null;
  return (
    <div ref={armFind} className="et-find" data-row={row.index} style={{ gridRow }}>
      {!rendered && <div style={{ gridColumn: 1 }}>{formatMinutes(row.start)}</div>}
      {[...byColumn].map(([column, texts]) => (
        <div key={column} style={{ gridColumn: column + 2 }}>
          {texts.join("\n")}
        </div>
      ))}
    </div>
  );
}) as <T extends TimetableItem>(props: FindRowProps<T>) => ReactNode;

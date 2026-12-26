// biome-ignore-all lint/a11y/useSemanticElements: the layout needs CSS Grid (rows that size to their tallest cell, bars spanning rows), which native <table> elements cannot provide, so ARIA table roles carry the semantics instead.
// biome-ignore-all lint/a11y/useFocusableInteractive: row/columnheader/rowheader are static structure inside role="table" or role="grid"; in a grid, focus moves between the cells' buttons and cards (roving tabindex, see keyboard.ts), not onto rows or headers.
import {
  type BackgroundRange,
  type BatchItemMoveEvent,
  type CardPlacement,
  type CellInfo,
  type CollapsedRangeSummary,
  type ColumnDef,
  type ColumnHeaderMeta,
  type ColumnPin,
  type ColumnReorderEvent,
  type ColumnResizeEvent,
  collapsedRangeKey,
  composeCellDisabled,
  computeCollapsedRanges,
  computeLayout,
  computeNowIndicator,
  DEFAULT_COLUMN_RESIZE_MIN,
  DEFAULT_VIRTUALIZE_THRESHOLD,
  type DragMessage,
  type DropResult,
  type EditKind,
  type ElasticTimetableHandle,
  type ExternalDropEvent,
  findReorderableSiblings,
  getGroupId,
  groupPinnedTopItems,
  type HeaderActionInfo,
  type HeaderCell,
  type ItemActionInfo,
  type ItemChangeEvent,
  type ItemReorderEvent,
  type LayoutOptions,
  type LeafColumn,
  type MoveToPinnedTopEvent,
  type NowIndicatorMode,
  type PinnedTopItem,
  type PinnedTopMoveEvent,
  type RangeSelectEvent,
  type RenderItemContext,
  type RenderPinnedTopItemContext,
  type ResizeEdges,
  type ResolvedTimeAdapter,
  type Row,
  resolveBackgroundRanges,
  resolveMessages,
  resolveTimeAdapter,
  type ScheduleFromPinnedTopEvent,
  type ScrollToOptions,
  type SelectionChangeEvent,
  type TimeAdapter,
  type TimeInput,
  type TimetableItem,
  type TimetableLayout,
  type TimetableMessages,
  type VirtualizeOption,
} from "@blueheart0/elastic-timetable";
import {
  bodyRowTracks,
  buildFindRowEntries,
  buildGridColumnStyles,
  clampPosition,
  computeCardCapabilities,
  computeColumnHeaderMeta,
  computeDragPreview,
  computeGuardedCanDrop,
  computeGuardedCanDropBatch,
  computeNextSelection,
  computePinnedColumnEdges,
  computeRowsToRender,
  defaultGetCellLabel,
  defaultGetItemText,
  defaultHiddenBarsLabel,
  type ExternalDragState,
  findRowForTime,
  type GridPosition,
  type GridShape,
  type HoveredItemTarget,
  indexPlacements,
  isElementRtl,
  nextPosition,
  normalizeSelectedIds,
  observeStickyColumns,
  observeStickyHeaders,
  orderedItemIds,
  PAGE_ROWS,
  parsePosition,
  pinnedColumnClassNames,
  positionKey,
  type ReorderPreview,
  resolveExternalDrag,
  resolveItemTarget,
  sameExternalDragState,
  sameHoveredTarget,
  scrollKeyboardDragPreviewIntoView,
  scrollToColumn as scrollToColumnDom,
  scrollToRow as scrollToRowDom,
  shouldVirtualize,
  targetCount,
  timeRange,
} from "@blueheart0/elastic-timetable/dom";
import {
  type CSSProperties,
  type DragEvent,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  memo,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useColumnEdit } from "./useColumnEdit.js";
import { useItemEdit } from "./useItemEdit.js";
import { usePinnedEdit } from "./usePinnedEdit.js";
import { useRangeSelect } from "./useRangeSelect.js";
import { useVirtualWindow } from "./useVirtualWindow.js";

export type {
  BackgroundRange,
  BatchItemMoveEvent,
  CellInfo,
  CollapsedRangeSummary,
  ColumnPin,
  ElasticTimetableHandle,
  ExternalDropEvent,
  NowIndicatorMode,
  PinnedTopItem,
  RenderItemContext,
  RenderPinnedTopItemContext,
  ScrollToOptions,
  SelectionChangeEvent,
};

/** Layout options are passed straight to `computeLayout`, so their meaning is documented once, on `LayoutOptions`. */
export interface ElasticTimetableProps<T extends TimetableItem, P extends PinnedTopItem = PinnedTopItem>
  extends LayoutOptions {
  readonly items: readonly T[];
  readonly columns: readonly ColumnDef[];
  /** Controlled list or set of selected item ids. */
  readonly selectedIds?: readonly string[] | ReadonlySet<string>;
  /** Fired when selection changes via click, modifier click, range select, Ctrl/Cmd+A, Escape, or empty-cell click. */
  readonly onSelectionChange?: (selectedIds: readonly string[], event: SelectionChangeEvent<T>) => void;
  /** Fired when dragging multiple selected items (or any movable item when `onItemMove` is unset). */
  readonly onItemsMove?: (event: BatchItemMoveEvent<T>) => void;
  /** Return `false` or a refusal reason string to reject a batch move. */
  readonly canDropItems?: (event: BatchItemMoveEvent<T>) => DropResult;
  /** Declarative business/break/blocked/custom background time bands. */
  readonly backgroundRanges?: readonly BackgroundRange[];
  /** Collapses contiguous empty rows (`true` = 2+, or a minimum run length) and full-width collapsible bands. */
  readonly collapseEmptyRanges?: boolean | number;
  /** Controlled ids of collapsible column groups currently rendered as summary leaves. */
  readonly collapsedGroupIds?: readonly string[];
  /** Initial ids of collapsible column groups when `collapsedGroupIds` is uncontrolled. */
  readonly defaultCollapsedGroupIds?: readonly string[];
  /** Fired when a collapsible column group is toggled. */
  readonly onCollapsedGroupIdsChange?: (ids: string[]) => void;
  /** Mobile/responsive display preset. `"snap"` snaps columns while scrolling, `"compact"` tightens mobile spacing. */
  readonly responsive?: "none" | "snap" | "compact";
  /** Custom label content for a collapsed range toggle button. */
  readonly renderCollapsedRange?: (range: CollapsedRangeSummary) => ReactNode;
  /** Fired when the user toggles a collapsed range open. */
  readonly onCollapsedRangeToggle?: (range: CollapsedRangeSummary, expanded: boolean) => void;
  /** Items pinned in a sticky band above the timed body rows (e.g. all-day or unscheduled queue). Pass `[]` for an empty drop band. */
  readonly pinnedTopItems?: readonly P[];
  /** Label shown in the pinned top band's row header. Defaults to `"All day"`. */
  readonly pinnedTopLabel?: string;
  /** Default duration in minutes (or resolver) when scheduling a pinned top item without `duration`. */
  readonly pinnedTopDropDuration?: number | ((item: P) => number);
  readonly pinnedTopItemClassName?: (item: P) => string | undefined;
  readonly getPinnedTopItemText?: (item: P) => string;
  readonly renderPinnedTopItem?: (ctx: RenderPinnedTopItemContext<P>) => ReactNode;
  readonly onPinnedTopItemClick?: (item: P, info: ItemActionInfo) => void;
  readonly onPinnedTopItemDoubleClick?: (item: P, info: ItemActionInfo) => void;
  readonly onPinnedTopCellClick?: (column: LeafColumn) => void;
  readonly onItemMoveToPinnedTop?: (event: MoveToPinnedTopEvent<T>) => void;
  readonly canMoveToPinnedTop?: (event: MoveToPinnedTopEvent<T>) => DropResult;
  readonly onPinnedTopItemSchedule?: (event: ScheduleFromPinnedTopEvent<P>) => void;
  readonly canScheduleFromPinnedTop?: (event: ScheduleFromPinnedTopEvent<P>) => DropResult;
  readonly onPinnedTopItemMove?: (event: PinnedTopMoveEvent<P>) => void;
  readonly canMovePinnedTopItem?: (event: PinnedTopMoveEvent<P>) => DropResult;
  /** Gives access to {@link ElasticTimetableHandle}, e.g. `focusItem` and `scrollToTime`. */
  readonly ref?: Ref<ElasticTimetableHandle>;
  /** Highlights the row containing this time. Pass `null` to disable. */
  readonly now?: TimeInput | null;
  /** Formats and parses timetable times. */
  readonly timeAdapter?: TimeAdapter;
  /** Visual style of `now`: highlight the row background (`"row"`, default) or draw a proportional line (`"line"`). */
  readonly nowIndicator?: NowIndicatorMode;
  /** Highlights all cards and duration bars belonging to this item id (controlled active state). */
  readonly activeItemId?: string | null;
  readonly virtualize?: VirtualizeOption;
  readonly virtualizeThreshold?: number;
  readonly findInPage?: boolean;
  readonly getItemText?: (item: T) => string;
  readonly renderItem?: (ctx: RenderItemContext<T>) => ReactNode;
  readonly itemClassName?: (item: T) => string | undefined;
  readonly cellClassName?: (cell: CellInfo, column: LeafColumn) => string | undefined;
  readonly isCellDisabled?: (cell: CellInfo, column: LeafColumn) => boolean;
  readonly renderTime?: (row: Row) => ReactNode;
  readonly renderColumnHeader?: (cell: HeaderCell, meta: ColumnHeaderMeta) => ReactNode;
  /** Renders a sticky summary footer cell for each leaf column. */
  readonly renderColumnFooter?: (column: LeafColumn, meta: ColumnHeaderMeta) => ReactNode;
  /** Row header text for the summary footer row. Defaults to visually hidden `"Summary"`. */
  readonly columnFooterLabel?: string;
  readonly onItemClick?: (item: T, placement: CardPlacement, info: ItemActionInfo) => void;
  readonly onItemDoubleClick?: (item: T, placement: CardPlacement, info: ItemActionInfo) => void;
  readonly onItemContextMenu?: (item: T, placement: CardPlacement, info: ItemActionInfo) => void;
  readonly onItemHover?: (item: T | null, placement: CardPlacement | null) => void;
  readonly onItemMove?: (event: ItemChangeEvent<T>) => void;
  readonly onItemResize?: (event: ItemChangeEvent<T>) => void;
  readonly onItemReorder?: (event: ItemReorderEvent<T>) => void;
  readonly canReorderItem?: (event: ItemReorderEvent<T>) => DropResult;
  readonly resizeEdges?: ResizeEdges;
  readonly canDropItem?: (event: ItemChangeEvent<T>) => DropResult;
  readonly canDragItem?: (item: T, kind: EditKind) => boolean;
  readonly getDragMessage?: (message: DragMessage<T>) => string;
  readonly onCellClick?: (cell: CellInfo) => void;
  readonly onCellDoubleClick?: (cell: CellInfo) => void;
  readonly onHeaderClick?: (cell: HeaderCell, info: HeaderActionInfo) => void;
  /** Enables interactive column width resize handles. Defaults to `onColumnResize !== undefined`. */
  readonly resizableColumns?: boolean;
  /** Fired when a column width is resized via pointer drag or keyboard arrows on its resize handle. */
  readonly onColumnResize?: (event: ColumnResizeEvent) => void;
  /** Fired when a leaf column is reordered among its same-group, same-pin siblings. */
  readonly onColumnReorder?: (event: ColumnReorderEvent) => void;
  /** Return `false` or a refusal reason string to reject a column reorder. */
  readonly canReorderColumn?: (event: ColumnReorderEvent) => DropResult;
  readonly onRangeSelect?: (event: RangeSelectEvent) => void;
  readonly canSelectRange?: (event: RangeSelectEvent) => DropResult;
  readonly onExternalDrop?: (event: ExternalDropEvent) => void;
  readonly canDropExternal?: (event: ExternalDropEvent) => DropResult;
  readonly externalDropDuration?: number | ((dataTransfer: DataTransfer) => number);
  readonly getCellLabel?: (cell: CellInfo, column: LeafColumn) => string;
  readonly timeColumnLabel?: string;
  /** Built-in or custom i18n message preset (`enMessages`, `koMessages`, `jaMessages`, or partial override). */
  readonly messages?: Partial<TimetableMessages>;
  readonly "aria-label"?: string;
  readonly dir?: "ltr" | "rtl" | "auto";
  readonly className?: string;
  readonly style?: CSSProperties;
}

const defaultRenderItem = <T extends TimetableItem>({ item }: RenderItemContext<T>): ReactNode =>
  defaultGetItemText(item);
const defaultRenderPinnedTopItem = <P extends PinnedTopItem>({ item }: RenderPinnedTopItemContext<P>): ReactNode =>
  defaultGetItemText(item);
const defaultRenderColumnHeader = (
  cell: HeaderCell,
  meta: ColumnHeaderMeta,
  formatHiddenBars: (count: number) => string = defaultHiddenBarsLabel,
): ReactNode => {
  if (!cell.isLeaf || meta.hiddenBars <= 0) return cell.label;
  const label = formatHiddenBars(meta.hiddenBars);
  return (
    <>
      {cell.label}
      <span className="et-header-badge" data-hidden-bars={meta.hiddenBars} title={label}>
        <span aria-hidden="true">+{meta.hiddenBars}</span>
        <span className="et-sr-only"> ({label})</span>
      </span>
    </>
  );
};
const EMPTY_HEADER_META: ColumnHeaderMeta = {
  barLanes: 0,
  hiddenBars: 0,
  itemCount: 0,
  totalMinutes: 0,
  occupancy: 0,
};
const EMPTY_EXPANDED_KEYS = new Set<string>();

// useLayoutEffect warns during server rendering; sticky header measurements only run in the browser.
const useIsomorphicLayoutEffect = typeof document === "undefined" ? () => {} : useLayoutEffect;

export function ElasticTimetable<T extends TimetableItem, P extends PinnedTopItem = PinnedTopItem>(
  props: ElasticTimetableProps<T, P>,
) {
  const {
    items,
    columns,
    selectedIds,
    onSelectionChange,
    onItemsMove,
    canDropItems,
    backgroundRanges,
    collapseEmptyRanges,
    collapsedGroupIds,
    defaultCollapsedGroupIds,
    onCollapsedGroupIdsChange,
    responsive,
    renderCollapsedRange: renderCollapsedRangeProp,
    onCollapsedRangeToggle,
    pinnedTopItems,
    pinnedTopLabel: pinnedTopLabelProp,
    pinnedTopDropDuration,
    pinnedTopItemClassName,
    getPinnedTopItemText = defaultGetItemText,
    renderPinnedTopItem = defaultRenderPinnedTopItem,
    onPinnedTopItemClick,
    onPinnedTopItemDoubleClick,
    onPinnedTopCellClick,
    onItemMoveToPinnedTop,
    canMoveToPinnedTop,
    onPinnedTopItemSchedule,
    canScheduleFromPinnedTop,
    onPinnedTopItemMove,
    canMovePinnedTopItem,
    start,
    end,
    step,
    mode = "start",
    minLines = 1,
    maxBarLanes,
    nextDayColumn,
    now,
    timeAdapter,
    parseTime: parseTimeProp,
    nowIndicator = "row",
    activeItemId,
    virtualize = "auto",
    virtualizeThreshold = DEFAULT_VIRTUALIZE_THRESHOLD,
    renderItem = defaultRenderItem,
    itemClassName,
    cellClassName,
    isCellDisabled,
    renderTime: renderTimeProp,
    renderColumnHeader: renderColumnHeaderProp,
    renderColumnFooter,
    columnFooterLabel,
    findInPage = true,
    getItemText = defaultGetItemText,
    onItemClick,
    onItemDoubleClick,
    onItemContextMenu,
    onItemHover,
    onItemMove,
    onItemResize,
    onItemReorder,
    canReorderItem,
    resizeEdges = "end",
    canDropItem,
    canDragItem,
    getDragMessage,
    onCellClick,
    onCellDoubleClick,
    onHeaderClick,
    resizableColumns,
    onColumnResize,
    onColumnReorder,
    canReorderColumn,
    onRangeSelect,
    canSelectRange,
    onExternalDrop,
    canDropExternal,
    externalDropDuration,
    ref,
    getCellLabel: getCellLabelProp,
    timeColumnLabel: timeColumnLabelProp,
    messages,
    dir,
    className,
    style,
  } = props;

  const resolvedTimeAdapter = useMemo(() => {
    const adapter = resolveTimeAdapter(timeAdapter);
    return !timeAdapter?.parseTime && parseTimeProp ? { ...adapter, parseTime: parseTimeProp } : adapter;
  }, [timeAdapter, parseTimeProp]);
  const { formatTime, formatTimeRange, parseTime } = resolvedTimeAdapter;
  const renderTime = useMemo(
    () => renderTimeProp ?? ((row: Row) => formatTime(row.start)),
    [renderTimeProp, formatTime],
  );
  const getCellLabel = useMemo(
    () => getCellLabelProp ?? ((cell: CellInfo, column: LeafColumn) => defaultGetCellLabel(cell, column, formatTime)),
    [getCellLabelProp, formatTime],
  );
  const resolvedMessages = useMemo(() => resolveMessages(messages), [messages]);
  const timeColumnLabel = timeColumnLabelProp ?? resolvedMessages.timeColumnLabel;
  const pinnedTopLabel = pinnedTopLabelProp ?? resolvedMessages.pinnedTopLabel;
  const renderCollapsedRange =
    renderCollapsedRangeProp ??
    ((summary: CollapsedRangeSummary) => resolvedMessages.collapsedRangeLabel(summary, formatTimeRange));
  const effectiveGetDragMessage = getDragMessage ?? resolvedMessages.dragMessage;
  const renderColumnHeader = useCallback(
    (cell: HeaderCell, meta: ColumnHeaderMeta): ReactNode =>
      renderColumnHeaderProp
        ? renderColumnHeaderProp(cell, meta)
        : defaultRenderColumnHeader(cell, meta, resolvedMessages.hiddenBarsLabel),
    [renderColumnHeaderProp, resolvedMessages.hiddenBarsLabel],
  );

  const [uncontrolledCollapsedGroupIds, setUncontrolledCollapsedGroupIds] = useState<readonly string[]>(
    defaultCollapsedGroupIds ?? [],
  );
  const effectiveCollapsedGroupIds = collapsedGroupIds ?? uncontrolledCollapsedGroupIds;
  const toggleCollapsedGroup = useCallback(
    (groupId: string) => {
      const next = effectiveCollapsedGroupIds.includes(groupId)
        ? effectiveCollapsedGroupIds.filter((id) => id !== groupId)
        : [...effectiveCollapsedGroupIds, groupId];
      if (collapsedGroupIds === undefined) setUncontrolledCollapsedGroupIds(next);
      onCollapsedGroupIdsChange?.(next);
    },
    [collapsedGroupIds, effectiveCollapsedGroupIds, onCollapsedGroupIdsChange],
  );

  const layout = useMemo(
    () =>
      computeLayout(items, columns, {
        start,
        end,
        step,
        mode,
        minLines,
        parseTime,
        ...(maxBarLanes === undefined ? {} : { maxBarLanes }),
        ...(nextDayColumn === undefined ? {} : { nextDayColumn }),
        collapsedGroupIds: effectiveCollapsedGroupIds,
      }),
    [
      items,
      columns,
      start,
      end,
      step,
      mode,
      minLines,
      maxBarLanes,
      nextDayColumn,
      parseTime,
      effectiveCollapsedGroupIds,
    ],
  );
  const selectedIdList = useMemo(() => normalizeSelectedIds(selectedIds), [selectedIds]);
  const selectedIdSet = useMemo(() => new Set(selectedIdList), [selectedIdList]);
  const selectionEnabled = selectedIds !== undefined || onSelectionChange !== undefined;
  const visualOrderIds = useMemo(() => orderedItemIds(layout), [layout]);
  const selectionAnchorRef = useRef<string | null>(null);
  const applySelection = useCallback(
    (
      action: "replace" | "toggle" | "range" | "clear" | "all",
      targetId: string | undefined,
      item: T | null,
      placement: CardPlacement | null,
      via: "pointer" | "keyboard",
      additive = false,
    ) => {
      if (!onSelectionChange) return;
      const result = computeNextSelection<T>({
        currentIds: selectedIdList,
        orderedIds: visualOrderIds,
        action,
        targetId,
        anchorId: selectionAnchorRef.current,
        additive,
        item,
        placement,
        via,
      });
      selectionAnchorRef.current = result.nextAnchorId;
      if (result.changed) onSelectionChange(result.selectedIds, result.event);
    },
    [onSelectionChange, selectedIdList, visualOrderIds],
  );
  const hasPinnedTop = pinnedTopItems !== undefined;
  const pinnedTopGroup = useMemo(
    () => (pinnedTopItems ? groupPinnedTopItems(pinnedTopItems, layout.columns) : null),
    [pinnedTopItems, layout.columns],
  );
  const pinnedItemById = useMemo(
    () => new Map((pinnedTopItems ?? []).map((item) => [item.id, item])),
    [pinnedTopItems],
  );
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const nowInfo = useMemo(() => computeNowIndicator(layout.rows, now, parseTime), [layout.rows, now, parseTime]);
  const nowRow = nowInfo?.row ?? -1;
  const resolvedRanges = useMemo(
    () => resolveBackgroundRanges(backgroundRanges, layout, parseTime),
    [backgroundRanges, layout, parseTime],
  );
  const { isCellDisabled: effectiveIsCellDisabled, getCellDisabledReason } = useMemo(
    () => composeCellDisabled(isCellDisabled, resolvedRanges.disabledCellReasons),
    [isCellDisabled, resolvedRanges.disabledCellReasons],
  );
  const [expandedKeys, setExpandedKeys] = useState<ReadonlySet<string>>(EMPTY_EXPANDED_KEYS);
  const collapseEnabled = Boolean(collapseEmptyRanges);
  const prevCollapseEnabledRef = useRef(collapseEnabled);
  useEffect(() => {
    if (!prevCollapseEnabledRef.current && collapseEnabled) {
      setExpandedKeys((prev) => (prev.size === 0 ? prev : EMPTY_EXPANDED_KEYS));
    }
    prevCollapseEnabledRef.current = collapseEnabled;
  }, [collapseEnabled]);
  const collapsed = useMemo(
    () =>
      computeCollapsedRanges(layout, {
        collapseEmptyRanges,
        backgroundRanges: resolvedRanges.bands,
        nowRow,
        expandedKeys,
      }),
    [layout, collapseEmptyRanges, resolvedRanges.bands, nowRow, expandedKeys],
  );
  const { cardsByCell, cardsByRow, rowsByItem, bars } = useMemo(() => indexPlacements(layout), [layout]);
  const headerMeta = useMemo(() => computeColumnHeaderMeta(layout), [layout]);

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
  const pinnedTopKey = hasPinnedTop ? (pinnedTopGroup?.maxLines ?? 1) : 0;
  const visible = useVirtualWindow(
    virtual,
    refs,
    layout.rows,
    columnCount,
    hasCustomColumnWidths,
    pinnedTopKey,
    collapsed.hiddenRows,
  );
  const [first, last, firstColumn, lastColumn] = virtual ? visible.range : [0, rowCount, 0, columnCount];
  const allCards = virtual && visible.contentVaries;

  const itemTargets =
    onItemClick !== undefined ||
    onItemDoubleClick !== undefined ||
    onItemContextMenu !== undefined ||
    onSelectionChange !== undefined ||
    onItemMove !== undefined ||
    onItemsMove !== undefined ||
    onItemResize !== undefined ||
    onItemReorder !== undefined ||
    (hasPinnedTop && onItemMoveToPinnedTop !== undefined);
  const cellTargets = onCellClick !== undefined || onCellDoubleClick !== undefined;
  const interactive = cellTargets || onRangeSelect !== undefined || itemTargets;
  const isRtl = useCallback(() => isElementRtl(rootRef.current), []);

  const layoutOptions = useMemo(
    () => ({
      columns,
      start,
      end,
      step,
      mode,
      minLines,
      parseTime,
      ...(maxBarLanes === undefined ? {} : { maxBarLanes }),
      ...(nextDayColumn === undefined ? {} : { nextDayColumn }),
      collapsedGroupIds: effectiveCollapsedGroupIds,
      isCellDisabled: effectiveIsCellDisabled,
      getCellDisabledReason,
      canDropItem,
      canDropItems,
    }),
    [
      columns,
      start,
      end,
      step,
      mode,
      minLines,
      parseTime,
      maxBarLanes,
      nextDayColumn,
      effectiveCollapsedGroupIds,
      effectiveIsCellDisabled,
      getCellDisabledReason,
      canDropItem,
      canDropItems,
    ],
  );

  const guardedCanDrop = useCallback(
    (event: ItemChangeEvent<T>): DropResult => computeGuardedCanDrop(event, layout, layoutOptions),
    [layout, layoutOptions],
  );
  const guardedCanDropItems = useCallback(
    (event: BatchItemMoveEvent<T>, outOfBounds: boolean): DropResult =>
      computeGuardedCanDropBatch(event, outOfBounds, layout, layoutOptions),
    [layout, layoutOptions],
  );

  const edit = useItemEdit<T>({
    layout,
    itemById,
    cardsByCell,
    rootRef,
    cornerRef,
    selectedIds: selectedIdSet,
    onItemMove,
    onItemsMove,
    onItemResize,
    onItemReorder,
    canReorderItem,
    hasPinnedTop,
    onItemMoveToPinnedTop,
    canMoveToPinnedTop,
    resizeEdges,
    canDropItem: guardedCanDrop,
    canDropItems: guardedCanDropItems,
    canDragItem,
    getDragMessage: effectiveGetDragMessage,
    formatTimeRange,
    parseTime,
    getItemText,
    hasItemClick: onItemClick !== undefined || onSelectionChange !== undefined,
    onItemContextMenu,
    isRtl,
  });
  const emptyPinnedMap = useMemo(() => new Map<string, readonly P[]>(), []);
  const pinnedEdit = usePinnedEdit<P>({
    layout,
    itemsByColumn: pinnedTopGroup?.itemsByColumn ?? emptyPinnedMap,
    itemById: pinnedItemById,
    rootRef,
    cornerRef,
    isCellDisabled: effectiveIsCellDisabled,
    getCellDisabledReason,
    pinnedTopDropDuration,
    onPinnedTopItemSchedule,
    canScheduleFromPinnedTop,
    onPinnedTopItemMove,
    canMovePinnedTopItem,
    getPinnedTopItemText,
    hasPinnedTopItemClick: onPinnedTopItemClick !== undefined,
    isRtl,
    formatAnnouncement: resolvedMessages.pinnedMoveMessage,
  });
  const rangeSelect = useRangeSelect({
    layout,
    rootRef,
    cornerRef,
    isCellDisabled: effectiveIsCellDisabled,
    getCellDisabledReason,
    onRangeSelect,
    canSelectRange,
    formatTimeRange,
  });
  const canResizeColumns = resizableColumns ?? onColumnResize !== undefined;
  const columnEdit = useColumnEdit({
    layout,
    getRoot: () => rootRef.current,
    isRtl,
    resizableColumns: canResizeColumns && onColumnResize !== undefined,
    onColumnResize,
    onColumnReorder,
    canReorderColumn,
    messages: resolvedMessages,
  });

  const [externalDrag, setExternalDrag] = useState<ExternalDragState | null>(null);
  const externalEventFromDrag = useCallback(
    (event: DragEvent<HTMLDivElement>) =>
      resolveExternalDrag(rootRef.current, event.target, event.dataTransfer, {
        layout,
        externalDropDuration,
        isCellDisabled: effectiveIsCellDisabled,
        getCellDisabledReason,
        canDropExternal,
      }),
    [layout, externalDropDuration, effectiveIsCellDisabled, getCellDisabledReason, canDropExternal],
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
      setExternalDrag((prev) => (sameExternalDragState(prev, computed.state) ? prev : computed.state));
    },
    [onExternalDrop, edit.session, externalEventFromDrag, externalDrag],
  );
  const onDragLeave = useCallback((event: DragEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (!(next instanceof Node && rootRef.current?.contains(next))) setExternalDrag(null);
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
      isHiddenRow: collapsed.hiddenRows.size > 0 ? (row) => collapsed.hiddenRows.has(row) : undefined,
      targets: (row, column) =>
        collapsed.byStartRow.has(row)
          ? 1
          : targetCount(cardsByCell.get(`${row}:${column}`)?.length ?? 0, cellTargets, itemTargets),
    }),
    [rowCount, columnCount, cardsByCell, cellTargets, itemTargets, collapsed.hiddenRows, collapsed.byStartRow],
  );
  const [, setFocusRequest] = useState(0);
  const [focusPos, setFocusPos] = useState<GridPosition | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null);
  const lastHoverRef = useRef<HoveredItemTarget<T> | null>(null);
  const onItemHoverRef = useRef(onItemHover);
  onItemHoverRef.current = onItemHover;
  const linkedItemId = hoveredItemId ?? focusedItemId;
  const effectiveActiveItemId = activeItemId ?? linkedItemId;
  const activeGroupItem =
    effectiveActiveItemId === null
      ? undefined
      : (itemById.get(effectiveActiveItemId) ?? pinnedItemById.get(effectiveActiveItemId));
  const activeGroupId = activeGroupItem ? getGroupId(activeGroupItem) : undefined;
  const active = interactive
    ? clampPosition(focusPos ?? { row: Math.max(0, nowRow), column: 0, index: 0 }, shape)
    : null;
  const moveFocus = useRef(false);
  const expandedFocusRow = useRef<number | null>(null);

  const setHoverTarget = useCallback((next: HoveredItemTarget<T> | null, pinnedId?: string) => {
    setHoveredItemId(next?.item.id ?? pinnedId ?? null);
    if (sameHoveredTarget(lastHoverRef.current, next)) return;
    lastHoverRef.current = next;
    onItemHoverRef.current?.(next ? next.item : null, next ? next.placement : null);
  }, []);

  useEffect(() => {
    if (hoveredItemId !== null && !itemById.has(hoveredItemId) && !pinnedItemById.has(hoveredItemId)) {
      setHoverTarget(null);
    }
    if (focusedItemId !== null && !itemById.has(focusedItemId) && !pinnedItemById.has(focusedItemId)) {
      setFocusedItemId(null);
    }
  }, [itemById, pinnedItemById, hoveredItemId, focusedItemId, setHoverTarget]);

  const onPointerOver = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "touch") return;
      const pinned =
        event.target instanceof Element ? event.target.closest<HTMLElement>(".et-pinned-card[data-pinned-item]") : null;
      setHoverTarget(
        resolveItemTarget(rootRef.current, event.target, layout, itemById, cardsByCell),
        pinned?.dataset.pinnedItem,
      );
    },
    [layout, itemById, cardsByCell, setHoverTarget],
  );
  const onPointerOut = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "touch") return;
      const related = event.relatedTarget;
      if (related instanceof Node && rootRef.current?.contains(related)) {
        if (
          (related instanceof Element && related.closest(".et-pinned-card[data-pinned-item]")) ||
          resolveItemTarget(rootRef.current, related, layout, itemById, cardsByCell)
        )
          return;
      }
      setHoverTarget(null);
    },
    [layout, itemById, cardsByCell, setHoverTarget],
  );
  const onPointerLeave = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "touch") return;
      setHoverTarget(null);
    },
    [setHoverTarget],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (columnEdit.onKeyDown(event)) return;
      if (pinnedEdit.onKeyDown(event)) return;
      if (edit.onKeyDown(event)) return;
      if (rangeSelect.onKeyDown(event)) return;
      edit.pendingFocus.current = null;
      pinnedEdit.pendingFocus.current = null;
      if (onSelectionChange && !edit.session && !pinnedEdit.session && !rangeSelect.session) {
        if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "a") {
          event.preventDefault();
          applySelection("all", undefined, null, null, "keyboard");
          return;
        }
        if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key === "Escape" && selectedIdList.length > 0) {
          event.preventDefault();
          applySelection("clear", undefined, null, null, "keyboard");
          return;
        }
        const focusedCard =
          event.target instanceof Element ? event.target.closest<HTMLElement>(".et-card[data-item]") : null;
        if (focusedCard) {
          const foundCard = edit.cardPlacement(focusedCard);
          if (foundCard) {
            if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key === " ") {
              event.preventDefault();
              applySelection("toggle", foundCard.item.id, foundCard.item, foundCard.placement, "keyboard");
              return;
            }
            if (event.shiftKey && !event.altKey && event.key === "Enter") {
              event.preventDefault();
              applySelection(
                "range",
                foundCard.item.id,
                foundCard.item,
                foundCard.placement,
                "keyboard",
                event.ctrlKey || event.metaKey,
              );
              return;
            }
          }
        }
      }
      if (onItemContextMenu && (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey))) {
        const card = (event.target as HTMLElement).closest<HTMLElement>(".et-card[data-item]");
        const found = card && edit.cardPlacement(card);
        if (card && found) {
          event.preventDefault();
          edit.markContextKey();
          onItemContextMenu(found.item, found.placement, { anchor: card, point: null, via: "keyboard" });
          return;
        }
      }
      const from = parsePosition((event.target as HTMLElement).closest<HTMLElement>("[data-et-pos]")?.dataset.etPos);
      if (from && collapsed.byStartRow.has(from.row) && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        return;
      }
      const to =
        from &&
        nextPosition(from, { key: event.key, ctrlKey: event.ctrlKey, metaKey: event.metaKey, rtl: isRtl() }, shape);
      if (!to) return;
      event.preventDefault();
      moveFocus.current = true;
      setFocusPos(to);
    },
    [
      shape,
      columnEdit,
      edit,
      pinnedEdit,
      rangeSelect,
      onSelectionChange,
      selectedIdList.length,
      applySelection,
      onItemContextMenu,
      isRtl,
      collapsed.byStartRow,
    ],
  );
  const onRootClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (!onSelectionChange || selectedIdList.length === 0) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(".et-cell") && !target.closest(".et-card")) {
        applySelection("clear", undefined, null, null, event.detail === 0 ? "keyboard" : "pointer");
      }
    },
    [onSelectionChange, selectedIdList.length, applySelection],
  );
  const onContextMenu = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const card = (event.target as HTMLElement).closest<HTMLElement>(".et-card[data-item]");
      if (!card) return;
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
      if (columnEdit.onClickCapture(event)) return;
      if (edit.shouldSuppressClick() || pinnedEdit.shouldSuppressClick() || rangeSelect.shouldSuppressClick()) {
        event.stopPropagation();
        event.preventDefault();
      }
    },
    [columnEdit, edit, pinnedEdit, rangeSelect],
  );
  const onBlur = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      if (edit.editable || pinnedEdit.editable || onRangeSelect) {
        edit.onBlur(event.target, event.relatedTarget, event.currentTarget);
        pinnedEdit.onBlur(event.target, event.relatedTarget, event.currentTarget);
        rangeSelect.onBlur(event.target, event.relatedTarget);
      }
      const related = event.relatedTarget;
      if (!(related instanceof Node && event.currentTarget.contains(related))) setFocusedItemId(null);
    },
    [edit, pinnedEdit, rangeSelect, onRangeSelect],
  );
  const onFocus = useCallback((event: FocusEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const card = target.closest<HTMLElement>(".et-card[data-item]");
    const pinned = target.closest<HTMLElement>(".et-pinned-card[data-pinned-item]");
    setFocusedItemId(card?.dataset.item ?? pinned?.dataset.pinnedItem ?? null);
    const pos = parsePosition(target.closest<HTMLElement>("[data-et-pos]")?.dataset.etPos);
    if (pos) {
      setFocusPos((prev) =>
        prev && positionKey(prev.row, prev.column, prev.index) === positionKey(pos.row, pos.column, pos.index)
          ? prev
          : pos,
      );
    }
  }, []);

  useLayoutEffect(() => {
    const expandedRow = expandedFocusRow.current;
    if (expandedRow !== null) {
      expandedFocusRow.current = null;
      const cellTarget = rootRef.current?.querySelector<HTMLElement>(
        `[data-et-pos="${positionKey(expandedRow, 0, 0)}"]`,
      );
      const timeHeader = rootRef.current?.querySelector<HTMLElement>(
        `.et-time[data-row="${expandedRow}"]:not(.et-time--collapsed)`,
      );
      if (!cellTarget && timeHeader) timeHeader.tabIndex = -1;
      (cellTarget ?? timeHeader)?.focus();
    }
    if (!moveFocus.current || !active) return;
    moveFocus.current = false;
    const targetKey = collapsed.byStartRow.has(active.row)
      ? positionKey(active.row, 0, 0)
      : positionKey(active.row, active.column, active.index);
    rootRef.current?.querySelector<HTMLElement>(`[data-et-pos="${targetKey}"]`)?.focus();
  });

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
    setFocusPos({ row: prev.row, column: prev.columnIndex, index: (cellTargets ? 1 : 0) + line });
  }, [layout, edit.pendingFocus, itemById, cardsByCell, cellTargets]);

  useLayoutEffect(() => {
    const pendingId = pinnedEdit.pendingFocus.current;
    if (!pendingId || !pinnedTopGroup) return;
    const escaped = typeof CSS !== "undefined" ? CSS.escape(pendingId) : pendingId;
    const el = rootRef.current?.querySelector<HTMLElement>(`.et-pinned-card[data-pinned-item="${escaped}"]`);
    if (el) {
      pinnedEdit.pendingFocus.current = null;
      el.focus();
    }
  }, [pinnedTopGroup, pinnedEdit.pendingFocus]);

  const scrollToRow = useCallback(
    (rowIndex: number, options?: Pick<ScrollToOptions, "block" | "behavior">) =>
      scrollToRowDom(rootRef.current, cornerRef.current, rowIndex, layout.rows.length, visible.rowBox, options),
    [layout.rows.length, visible.rowBox],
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
        setFocusPos({ row: card.row, column: card.columnIndex, index: (cellTargets ? 1 : 0) + line });
        setFocusRequest((n) => n + 1);
        return true;
      },
      scrollToTime: (time, options) => {
        const rawRow = findRowForTime(layout.rows, time, parseTime);
        return rawRow >= 0 ? scrollToRow(collapsed.ownerByRow.get(rawRow) ?? rawRow, options) : false;
      },
      scrollToNow: (options) => (nowRow >= 0 ? scrollToRow(nowRow, options) : false),
      scrollToColumn: (columnId, options) => scrollToColumnDom(rootRef.current, cornerRef.current, columnId, options),
    }),
    [itemTargets, layout, cardsByCell, cellTargets, scrollToRow, nowRow, collapsed.ownerByRow, parseTime],
  );

  const dropAnchorRef = useRef<HTMLSpanElement>(null);
  const session = edit.session;
  const pinnedSession = pinnedEdit.session;
  const columnEditable = (canResizeColumns && onColumnResize !== undefined) || onColumnReorder !== undefined;
  const anyEditable = edit.editable || pinnedEdit.editable || columnEditable;
  const drag = useMemo(
    () => computeDragPreview(session, layoutOptions, resolvedMessages.batchItemsCount, formatTimeRange),
    [session, layoutOptions, resolvedMessages.batchItemsCount, formatTimeRange],
  );
  const pinned = session ? session.placement : null;

  const scrollKey =
    session?.via === "keyboard"
      ? `b:${session.pinnedTopColumn ?? session.target.row}:${session.target.column}`
      : pinnedSession?.via === "keyboard" && pinnedSession.schedule
        ? `p:${pinnedSession.schedule.row}:${pinnedSession.schedule.columnIndex}`
        : "";
  useLayoutEffect(() => {
    if (!scrollKey) return;
    scrollKeyboardDragPreviewIntoView(rootRef.current, cornerRef.current, dropAnchorRef.current);
  }, [scrollKey]);

  const headerRows = layout.headerRowCount;
  const topBandRows = hasPinnedTop ? 1 : 0;
  const topRows = headerRows + topBandRows;
  const hasFooter = renderColumnFooter !== undefined;
  const pinnedEdges = useMemo(() => computePinnedColumnEdges(layout.columns), [layout.columns]);
  useIsomorphicLayoutEffect(
    () => observeStickyHeaders(rootRef.current, headerRows, hasPinnedTop),
    [headerRows, layout.header, hasPinnedTop],
  );
  useIsomorphicLayoutEffect(() => observeStickyColumns(rootRef.current, layout.columns), [layout.columns]);

  const widthOverrides = useMemo(
    () => (columnEdit.resizing ? new Map([[columnEdit.resizing.columnId, columnEdit.resizing.width]]) : undefined),
    [columnEdit.resizing],
  );
  const columnStyles = buildGridColumnStyles(layout.columns, hasCustomColumnWidths, widthOverrides);
  const nonVirtualTracks =
    collapsed.hiddenRows.size > 0
      ? bodyRowTracks(layout.rows, 0, layout.rows.length, undefined, collapsed.hiddenRows)
      : `repeat(${rowCount}, auto)`;
  const gridStyle: CSSProperties = {
    ...style,
    ...({
      "--_et-columns": columnStyles["--_et-columns"],
      ...(columnStyles["--_et-table-min-width"]
        ? { "--_et-table-min-width": columnStyles["--_et-table-min-width"] }
        : {}),
      gridTemplateColumns: columnStyles["grid-template-columns"],
    } as CSSProperties),
    gridTemplateRows: `repeat(${topRows}, auto) ${virtual ? visible.tracks : nonVirtualTracks}${hasFooter ? " auto" : ""}`,
  };
  const bodyRow = (rowIndex: number) => topRows + rowIndex + 1;
  const bodyColumn = (columnIndex: number) => columnIndex + 2;
  const footerGridRow = topRows + rowCount + 1;

  const headerByRow = Array.from({ length: headerRows }, (_, level) =>
    layout.header.filter((h) => h.headerRow === level),
  );

  const pinnedCardsFocusable =
    onPinnedTopItemClick !== undefined ||
    onPinnedTopItemDoubleClick !== undefined ||
    onPinnedTopItemSchedule !== undefined ||
    onPinnedTopItemMove !== undefined;

  const applySelectionRef = useRef(applySelection);
  applySelectionRef.current = applySelection;
  const handleCardSelect = useCallback(
    (
      action: "replace" | "toggle" | "range",
      targetId: string,
      item: T,
      placement: CardPlacement,
      via: "pointer" | "keyboard",
      additive = false,
    ) => applySelectionRef.current(action, targetId, item, placement, via, additive),
    [],
  );
  const draggingIdSet = useMemo(
    () =>
      session
        ? session.batchMembers && session.batchMembers.length > 1
          ? new Set(session.batchMembers.map((m) => m.item.id))
          : new Set([session.item.id])
        : null,
    [session],
  );
  const selectedRows = useMemo(() => {
    if (selectedIdSet.size === 0) return null;
    const map = new Map<number, Set<string>>();
    for (const id of selectedIdSet) {
      const rows = rowsByItem.get(id);
      if (!rows) continue;
      for (const rowIndex of rows) {
        let set = map.get(rowIndex);
        if (!set) {
          set = new Set();
          map.set(rowIndex, set);
        }
        set.add(id);
      }
    }
    return map;
  }, [selectedIdSet, rowsByItem]);
  const draggingRows = useMemo(() => {
    if (!draggingIdSet) return null;
    const map = new Map<number, Set<string>>();
    for (const id of draggingIdSet) {
      const rows = rowsByItem.get(id);
      if (!rows) continue;
      for (const rowIndex of rows) {
        let set = map.get(rowIndex);
        if (!set) {
          set = new Set();
          map.set(rowIndex, set);
        }
        set.add(id);
      }
    }
    return map;
  }, [draggingIdSet, rowsByItem]);

  const activeItemRows = activeItemId ? rowsByItem.get(activeItemId) : undefined;
  const linkedItemRows = linkedItemId ? rowsByItem.get(linkedItemId) : undefined;
  const rowsToRender = computeRowsToRender(first, last, active?.row, pinned?.row);
  const showNowHighlight = nowIndicator === "row";
  const bodyRows: ReactNode[] = [];
  for (const r of rowsToRender) {
    if (collapsed.hiddenRows.has(r)) continue;
    const row = layout.rows[r];
    if (!row) continue;
    const summary = collapsed.byStartRow.get(row.index);
    const isActiveRow = active?.row === row.index;
    if (summary) {
      const rangeKey = collapsedRangeKey(summary.rowStart, summary.rowEnd);
      const gRow = bodyRow(row.index);
      bodyRows.push(
        <div role="row" className="et-row et-row--collapsed" key={`c${row.index}`} aria-rowindex={gRow}>
          <div
            role="rowheader"
            className="et-time et-time--collapsed"
            data-row={row.index}
            aria-colindex={virtual ? 1 : undefined}
            style={{ gridRow: gRow, gridColumn: 1 }}
          >
            {resolvedTimeAdapter.formatTimeRange(summary.start, summary.end)}
          </div>
          {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-colindex and aria-colspan are supported by both "cell" and "gridcell"; the rule cannot see the role through the expression. */}
          <div
            role={interactive ? "gridcell" : "cell"}
            className="et-collapsed-cell"
            data-collapsed-range={rangeKey}
            aria-colindex={virtual ? 2 : undefined}
            aria-colspan={columnCount}
            style={{ gridRow: gRow, gridColumn: "2 / -1" }}
          >
            <button
              type="button"
              className="et-collapsed-toggle"
              aria-expanded={false}
              tabIndex={interactive ? (isActiveRow ? 0 : -1) : undefined}
              data-et-pos={interactive ? positionKey(row.index, 0, 0) : undefined}
              onClick={() => {
                expandedFocusRow.current = row.index;
                if (interactive) setFocusPos({ row: row.index, column: 0, index: 0 });
                setExpandedKeys((prev) => {
                  const next = new Set(prev);
                  next.add(rangeKey);
                  return next;
                });
                onCollapsedRangeToggle?.(summary, true);
              }}
            >
              {renderCollapsedRange(summary)}
            </button>
          </div>
        </div>,
      );
      continue;
    }
    bodyRows.push(
      <BodyRow<T>
        key={`r${row.index}`}
        row={row}
        gridRow={bodyRow(row.index)}
        isNow={row.index === nowRow}
        showNowHighlight={showNowHighlight}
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
        isCellDisabled={effectiveIsCellDisabled}
        renderTime={renderTime}
        timeAdapter={resolvedTimeAdapter}
        onItemClick={onItemClick}
        onItemDoubleClick={onItemDoubleClick}
        onCardSelect={onSelectionChange ? handleCardSelect : undefined}
        selectionEnabled={selectionEnabled}
        rowSelectedIds={selectedRows?.get(row.index)}
        rowDraggingIds={draggingRows?.get(row.index)}
        onCellClick={onCellClick}
        onCellDoubleClick={onCellDoubleClick}
        getCellLabel={getCellLabel}
        interactive={interactive}
        cardsFocusable={itemTargets}
        cellTargets={cellTargets}
        movable={
          onItemMove !== undefined || onItemsMove !== undefined || (hasPinnedTop && onItemMoveToPinnedTop !== undefined)
        }
        resizable={onItemResize !== undefined}
        reorderable={onItemReorder !== undefined}
        resizeEdges={resizeEdges}
        canDragItem={canDragItem}
        rowActiveItemId={activeItemId && activeItemRows?.has(row.index) ? activeItemId : undefined}
        rowLinkedItemId={linkedItemId && linkedItemRows?.has(row.index) ? linkedItemId : undefined}
        activeGroupId={activeGroupId}
        effectiveActiveItemId={effectiveActiveItemId ?? undefined}
        reorderPreview={
          session && !session.outside && session.reorderPreview?.row === row.index ? session.reorderPreview : null
        }
        describedBy={edit.editable ? describedById : undefined}
        pinColumn={pinned?.row === row.index ? pinned.columnIndex : -1}
        pinnedEdges={pinnedEdges}
        activeColumn={isActiveRow && active ? active.column : -1}
        activeIndex={isActiveRow && active ? active.index : -1}
      />,
    );
  }

  const findReady = useDeferredValue(virtual && findInPage, false);
  const findFirst = useDeferredValue(first);
  const findLast = useDeferredValue(last);
  const findFirstColumn = useDeferredValue(firstColumn);
  const findLastColumn = useDeferredValue(lastColumn);
  const findAllCards = useDeferredValue(allCards);
  const findCards = useDeferredValue(cardsByRow);
  const findItems = useDeferredValue(itemById);
  const findEntries = useMemo(
    () =>
      virtual && findInPage && findReady
        ? buildFindRowEntries(
            layout,
            findFirst,
            findLast,
            findFirstColumn,
            findLastColumn,
            findAllCards,
            findCards,
            findItems,
            getItemText,
            topBandRows,
          )
        : [],
    [
      virtual,
      findInPage,
      findReady,
      layout,
      findFirst,
      findLast,
      findFirstColumn,
      findLastColumn,
      findAllCards,
      findCards,
      findItems,
      getItemText,
      topBandRows,
    ],
  );

  const grid = (
    // biome-ignore lint/a11y/noStaticElementInteractions: the role is "table" or "grid" (set below); pointer hover handlers only mirror visual link state and do not capture focus or clicks.
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-label is supported by both "table" and "grid"; the rule cannot see the role through the expression.
    <div
      ref={rootRef}
      className={[
        "et",
        `et--${mode}`,
        virtual && "et--virtual",
        anyEditable && "et--editable",
        columnEdit.resizing && "et--col-resizing",
        columnEdit.reordering && "et--col-reordering",
        (session || pinnedSession) && "et--dragging",
        session && `et--${session.kind}`,
        pinnedSession && "et--move",
        session?.kind === "resize" && (session.edge === "start" ? "et--resize-start" : "et--resize-end"),
        rangeSelect.session && "et--selecting",
        externalDrag && "et--external-dragging",
        (responsive === "snap" || responsive === "compact") && "et--snap-columns",
        responsive === "compact" && "et--compact-mobile",
        ((session && (!session.allowed || session.outside)) ||
          (pinnedSession && (!pinnedSession.allowed || pinnedSession.outside)) ||
          (rangeSelect.session && (!rangeSelect.session.allowed || rangeSelect.session.outside)) ||
          (externalDrag && !externalDrag.allowed)) &&
          "et--drop-refused",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={gridStyle}
      role={interactive ? "grid" : "table"}
      aria-multiselectable={interactive && onSelectionChange !== undefined ? "true" : undefined}
      aria-label={props["aria-label"] ?? resolvedMessages.tableLabel}
      dir={dir}
      onClick={onSelectionChange ? onRootClick : undefined}
      onKeyDown={interactive || pinnedEdit.editable || columnEditable ? onKeyDown : undefined}
      onKeyUp={
        anyEditable || onRangeSelect
          ? (event) => {
              edit.onKeyUp(event);
              pinnedEdit.onKeyUp(event);
              rangeSelect.onKeyUp(event);
            }
          : undefined
      }
      onFocus={interactive || hasPinnedTop ? onFocus : undefined}
      onBlur={interactive || anyEditable || hasPinnedTop ? onBlur : undefined}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
      onPointerLeave={onPointerLeave}
      onPointerDown={
        anyEditable || onItemContextMenu || onRangeSelect
          ? (event) => {
              columnEdit.onPointerDown(event);
              pinnedEdit.onPointerDown(event);
              edit.onPointerDown(event);
              rangeSelect.onPointerDown(event);
            }
          : undefined
      }
      onClickCapture={anyEditable || onItemContextMenu || onRangeSelect ? onClickCapture : undefined}
      onContextMenu={onItemContextMenu || edit.editable ? onContextMenu : undefined}
      onDragStart={anyEditable ? preventDefault : undefined}
      onDragOver={onExternalDrop ? onDragOver : undefined}
      onDragLeave={onExternalDrop ? onDragLeave : undefined}
      onDrop={onExternalDrop ? onDrop : undefined}
      aria-rowcount={topRows + rowCount + (hasFooter ? 1 : 0)}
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
          {cells.map((cell) => {
            const meta = headerMeta.get(cell.id) ?? EMPTY_HEADER_META;
            const endColIndex = cell.columnStart + cell.columnSpan - 1;
            const pinClasses = pinnedColumnClassNames(
              cell.pinned,
              cell.pinned === "start" && endColIndex === pinnedEdges.startEdgeIndex,
              cell.pinned === "end" && cell.columnStart === pinnedEdges.endEdgeIndex,
            );
            const leafCol = cell.isLeaf ? layout.columns[cell.columnStart] : undefined;
            const canReorderCol =
              cell.isLeaf &&
              onColumnReorder !== undefined &&
              (findReorderableSiblings(layout.columns, cell.id)?.siblings.length ?? 0) > 1;
            const canResizeCol = cell.isLeaf && canResizeColumns && onColumnResize !== undefined;
            const isDraggingCol = columnEdit.reordering?.columnId === cell.id;
            const dropLine =
              columnEdit.reordering?.preview?.targetColumnIndex === cell.columnStart
                ? columnEdit.reordering.preview
                : null;
            const headerClasses = [
              "et-header",
              cell.isLeaf ? "et-header--leaf" : "et-header--group",
              cell.pinned && `et-header--pinned-${cell.pinned}`,
              ...pinClasses,
              onHeaderClick && "et-header--clickable",
              canReorderCol && "et-header--reorderable",
              isDraggingCol && "et-header--dragging",
              cell.collapsible && "et-header--collapsible",
              cell.collapsed && "et-header--collapsed-group",
            ]
              .filter(Boolean)
              .join(" ");
            const headerContent = renderColumnHeader(cell, meta);
            const headerBody = onHeaderClick ? (
              <button
                type="button"
                className="et-header-button"
                onClick={(event) =>
                  onHeaderClick(cell, {
                    anchor: event.currentTarget,
                    point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
                    via: event.detail === 0 ? "keyboard" : "pointer",
                    meta,
                  })
                }
              >
                {headerContent}
              </button>
            ) : (
              headerContent
            );
            const currentResizingWidth =
              columnEdit.resizing?.columnId === cell.id ? columnEdit.resizing.width : undefined;
            const colMinWidth =
              typeof leafCol?.minWidth === "number"
                ? Math.max(1, Math.round(leafCol.minWidth))
                : DEFAULT_COLUMN_RESIZE_MIN;
            const colValNow = Math.round(
              currentResizingWidth ?? (typeof leafCol?.width === "number" ? leafCol.width : 144),
            );
            return (
              <div
                key={cell.id}
                role="columnheader"
                className={headerClasses}
                data-column={cell.id}
                data-pinned={cell.pinned}
                data-collapsed-group={cell.collapsed ? "true" : undefined}
                data-et-col-index={cell.isLeaf ? cell.columnStart : undefined}
                data-et-col-reorder={canReorderCol ? cell.id : undefined}
                data-et-header-row={headerRows > 1 && cell.rowSpan === 1 ? cell.headerRow : undefined}
                tabIndex={canReorderCol && !onHeaderClick ? 0 : undefined}
                aria-colindex={virtual ? bodyColumn(cell.columnStart) : undefined}
                aria-colspan={cell.columnSpan > 1 ? cell.columnSpan : undefined}
                aria-rowspan={cell.rowSpan > 1 ? cell.rowSpan : undefined}
                style={{
                  gridRow: `${cell.headerRow + 1} / span ${cell.rowSpan}`,
                  gridColumn: `${bodyColumn(cell.columnStart)} / span ${cell.columnSpan}`,
                  ...(cell.headerRow > 0 ? { top: `var(--_et-header-top-${cell.headerRow}, 0px)` } : {}),
                  ...(cell.pinned === "start"
                    ? { insetInlineStart: `var(--_et-pin-start-${cell.columnStart}, var(--_et-time-width))` }
                    : cell.pinned === "end"
                      ? { insetInlineEnd: `var(--_et-pin-end-${endColIndex}, 0px)` }
                      : {}),
                }}
              >
                {cell.collapsible ? (
                  <span className="et-header-collapse">
                    {headerBody}
                    <button
                      type="button"
                      className="et-header-collapse-btn"
                      aria-expanded={!cell.collapsed}
                      aria-label={
                        cell.collapsed
                          ? resolvedMessages.expandGroupLabel(cell.label, cell.collapsedChildCount ?? 0)
                          : resolvedMessages.collapseGroupLabel(cell.label)
                      }
                      onClick={() => toggleCollapsedGroup(cell.id)}
                    />
                    {cell.collapsed && (
                      <span className="et-header-collapse-count" aria-hidden="true">
                        {cell.collapsedChildCount}
                      </span>
                    )}
                  </span>
                ) : (
                  headerBody
                )}
                {canResizeCol && (
                  <span
                    className="et-col-resize-handle"
                    data-et-col-resize={cell.id}
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={resolvedMessages.resizeColumnLabel(cell.label)}
                    aria-valuemin={colMinWidth}
                    aria-valuenow={colValNow}
                    aria-valuemax={Math.max(1200, colValNow)}
                    tabIndex={0}
                  />
                )}
                {dropLine && (
                  <span
                    className={[
                      "et-col-drop-line",
                      `et-col-drop-line--${dropLine.edge}`,
                      !dropLine.allowed && "et-col-drop-line--refused",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })}
        </div>
      ))}

      {hasPinnedTop && (
        <div role="row" className="et-row et-row--pinned-top" aria-rowindex={headerRows + 1}>
          <div
            role="rowheader"
            className="et-pinned-label"
            aria-colindex={virtual ? 1 : undefined}
            style={{ gridRow: headerRows + 1, gridColumn: 1 }}
          >
            {pinnedTopLabel}
          </div>
          {layout.columns.map((col) => {
            const colItems = pinnedTopGroup?.itemsByColumn.get(col.id) ?? [];
            const bodyDrop = session && !session.outside && session.pinnedTopColumn === col.index;
            const pinnedDrop =
              pinnedSession && !pinnedSession.outside && pinnedSession.targetPinnedColumn === col.index;
            const isDropTarget = Boolean(bodyDrop || pinnedDrop);
            const dropAllowed = bodyDrop ? session.allowed : pinnedDrop ? pinnedSession.allowed : true;
            const dropReason = bodyDrop ? session.reason : pinnedDrop ? pinnedSession.reason : undefined;
            const reorderPreview =
              pinnedSession && !pinnedSession.outside && pinnedSession.pinnedReorderPreview?.columnIndex === col.index
                ? pinnedSession.pinnedReorderPreview
                : null;
            const pinClasses = pinnedColumnClassNames(
              col.pinned,
              col.index === pinnedEdges.startEdgeIndex,
              col.index === pinnedEdges.endEdgeIndex,
            );
            return (
              // biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-colindex is supported by both "cell" and "gridcell"; the rule cannot see the role through the expression.
              <div
                key={col.id}
                role={interactive ? "gridcell" : "cell"}
                className={[
                  "et-pinned-cell",
                  col.pinned && `et-pinned-cell--pinned-${col.pinned}`,
                  ...pinClasses,
                  isDropTarget && (dropAllowed ? "et-pinned-cell--drop" : "et-pinned-cell--drop-refused"),
                ]
                  .filter(Boolean)
                  .join(" ")}
                data-pinned-column={col.id}
                data-pinned={col.pinned}
                aria-colindex={virtual ? bodyColumn(col.index) : undefined}
                style={{
                  gridRow: headerRows + 1,
                  gridColumn: bodyColumn(col.index),
                  ...(col.pinned === "start"
                    ? { insetInlineStart: `var(--_et-pin-start-${col.index}, var(--_et-time-width))` }
                    : col.pinned === "end"
                      ? { insetInlineEnd: `var(--_et-pin-end-${col.index}, 0px)` }
                      : {}),
                }}
              >
                {onPinnedTopCellClick && (
                  <button
                    type="button"
                    className="et-cell-hit"
                    aria-label={`${pinnedTopLabel}, ${col.label}`}
                    onClick={() => onPinnedTopCellClick(col)}
                  />
                )}
                {colItems.length > 0 && (
                  <div role="list" className="et-card-list">
                    {colItems.map((pItem, idx) => {
                      const extra = pinnedTopItemClassName?.(pItem);
                      const groupLinked =
                        activeGroupId !== undefined &&
                        pItem.id !== effectiveActiveItemId &&
                        getGroupId(pItem) === activeGroupId;
                      const cardClasses = [
                        "et-card",
                        "et-pinned-card",
                        activeItemId === pItem.id && "et-card--active",
                        pinnedSession?.item.id === pItem.id && "et-card--dragging",
                        groupLinked && "et-card--group-linked",
                        extra,
                      ]
                        .filter(Boolean)
                        .join(" ");
                      const content = renderPinnedTopItem({ item: pItem, column: col, index: idx });
                      return (
                        <div
                          key={pItem.id}
                          role="listitem"
                          className="et-card-item"
                          aria-posinset={idx + 1}
                          aria-setsize={colItems.length}
                        >
                          {pinnedCardsFocusable ? (
                            <button
                              type="button"
                              className={cardClasses}
                              data-pinned-item={pItem.id}
                              data-group-linked={groupLinked ? "true" : undefined}
                              data-et-pinned-draggable={pinnedEdit.editable ? "" : undefined}
                              aria-describedby={pinnedEdit.editable ? describedById : undefined}
                              onClick={
                                onPinnedTopItemClick
                                  ? (event) =>
                                      onPinnedTopItemClick(pItem, {
                                        anchor: event.currentTarget,
                                        point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
                                        via: event.detail === 0 ? "keyboard" : "pointer",
                                      })
                                  : undefined
                              }
                              onDoubleClick={
                                onPinnedTopItemDoubleClick
                                  ? (event) =>
                                      onPinnedTopItemDoubleClick(pItem, {
                                        anchor: event.currentTarget,
                                        point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
                                        via: event.detail === 0 ? "keyboard" : "pointer",
                                      })
                                  : undefined
                              }
                            >
                              {content}
                            </button>
                          ) : (
                            <div
                              className={cardClasses}
                              data-pinned-item={pItem.id}
                              data-group-linked={groupLinked ? "true" : undefined}
                            >
                              {content}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {isDropTarget && !dropAllowed && dropReason && (
                  <span className="et-pinned-drop-label">
                    <span className="et-drop-reason">{dropReason}</span>
                  </span>
                )}
                {reorderPreview && (
                  <div
                    className={["et-drop-line", !reorderPreview.allowed && "et-drop-line--refused"]
                      .filter(Boolean)
                      .join(" ")}
                    aria-hidden="true"
                    data-gap={reorderPreview.gap}
                    style={
                      {
                        "--et-drop-line-index": reorderPreview.gap,
                        ...(reorderPreview.top === undefined
                          ? {}
                          : { "--et-drop-line-top": `${reorderPreview.top}px` }),
                      } as CSSProperties
                    }
                  >
                    {!reorderPreview.allowed && reorderPreview.reason && (
                      <span className="et-drop-line-label">
                        <span className="et-drop-reason">{reorderPreview.reason}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {resolvedRanges.bands.map((band) => {
        if (
          !(
            band.rowEnd >= first &&
            band.rowStart < last &&
            band.columnIndex >= firstColumn &&
            band.columnIndex < lastColumn
          )
        ) {
          return null;
        }
        const owner = collapsed.ownerByRow.get(band.rowStart);
        if (owner !== undefined && collapsed.ownerByRow.get(band.rowEnd) === owner) {
          return null;
        }
        const bandClasses = ["et-bg-range", `et-bg-range--${band.kind}`, band.className].filter(Boolean).join(" ");
        return (
          <div
            key={`bg:${band.key}`}
            className={bandClasses}
            aria-hidden="true"
            data-range-kind={band.kind}
            data-range-id={band.id}
            style={{
              gridRow: `${bodyRow(band.rowStart)} / ${bodyRow(band.rowEnd) + 1}`,
              gridColumn: bodyColumn(band.columnIndex),
            }}
          >
            {band.label && <span className="et-bg-range-label">{band.label}</span>}
          </div>
        );
      })}

      {bodyRows}

      {bars.map((p) => {
        const col = layout.columns[p.columnIndex];
        const isPinned = col?.pinned !== undefined;
        if (
          !(
            p.rowEnd >= first &&
            p.rowStart < last &&
            (isPinned || (p.columnIndex >= firstColumn && p.columnIndex < lastColumn))
          )
        ) {
          return null;
        }
        const item = itemById.get(p.itemId);
        const extra = item && itemClassName ? itemClassName(item) : undefined;
        const groupLinked =
          activeGroupId !== undefined &&
          p.itemId !== effectiveActiveItemId &&
          item !== undefined &&
          getGroupId(item) === activeGroupId;
        const barClasses = [
          "et-bar",
          col?.pinned && `et-bar--pinned-${col.pinned}`,
          linkedItemId === p.itemId && "et-bar--linked",
          activeItemId === p.itemId && "et-bar--active",
          selectedIdSet.has(p.itemId) && "et-bar--selected",
          groupLinked && "et-bar--group-linked",
          extra,
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <div
            key={`bar:${p.itemId}:${p.column}:${p.carriedOver ? "next" : "same"}`}
            className={barClasses}
            aria-hidden="true"
            data-item={p.itemId}
            data-group-linked={groupLinked ? "true" : undefined}
            data-carried-over={p.carriedOver ? "" : undefined}
            style={
              {
                gridRow: `${bodyRow(p.rowStart)} / ${bodyRow(p.rowEnd) + 1}`,
                gridColumn: bodyColumn(p.columnIndex),
                "--et-bar-lane": p.lane,
                ...(col?.pinned === "start"
                  ? { "--et-pin-offset": `var(--_et-pin-start-${p.columnIndex}, var(--_et-time-width))` }
                  : col?.pinned === "end"
                    ? {
                        "--et-pin-offset": `var(--_et-pin-end-${p.columnIndex}, 0px)`,
                        "--et-pin-width": `var(--_et-col-width-${p.columnIndex}, var(--_et-column-min-width))`,
                      }
                    : {}),
              } as Record<string, string | number> as CSSProperties
            }
          />
        );
      })}

      {nowIndicator === "line" && nowInfo !== null && rowsToRender.includes(nowInfo.row) && (
        <div
          className="et-now-line"
          aria-hidden="true"
          data-now-row={nowInfo.row}
          style={
            {
              gridRow: bodyRow(nowInfo.row),
              "--et-now-offset": `${(nowInfo.offset * 100).toFixed(4)}%`,
            } as CSSProperties
          }
        />
      )}

      {drag?.segments.map((seg, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: batch drags can emit stateless preview rects with identical coordinates for different items.
          key={`${seg.columnIndex}:${seg.rowStart}:${seg.rowEnd}:${seg.carriedOver}:${i}`}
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

      {!drag &&
        pinnedSession &&
        !pinnedSession.outside &&
        pinnedSession.schedule &&
        pinnedSession.scheduleRowEnd !== null && (
          <div
            className={["et-drop", !pinnedSession.allowed && "et-drop--refused"].filter(Boolean).join(" ")}
            aria-hidden="true"
            style={{
              gridRow: `${bodyRow(pinnedSession.schedule.row)} / ${bodyRow(pinnedSession.scheduleRowEnd) + 1}`,
              gridColumn: bodyColumn(pinnedSession.schedule.columnIndex),
            }}
          >
            <span ref={dropAnchorRef} className="et-drop-label">
              {resolvedTimeAdapter.formatTimeRange(pinnedSession.schedule.start, pinnedSession.schedule.end)}
              {!pinnedSession.allowed && pinnedSession.reason && (
                <span className="et-drop-reason"> · {pinnedSession.reason}</span>
              )}
            </span>
          </div>
        )}

      {!drag && !pinnedSession && externalDrag && (
        <div
          className={["et-drop", !externalDrag.allowed && "et-drop--refused"].filter(Boolean).join(" ")}
          aria-hidden="true"
          style={{
            gridRow: `${bodyRow(externalDrag.rowStart)} / ${bodyRow(externalDrag.rowEnd) + 1}`,
            gridColumn: bodyColumn(externalDrag.columnIndex),
          }}
        >
          <span className="et-drop-label">
            {resolvedTimeAdapter.formatTimeRange(externalDrag.start, externalDrag.end)}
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
            {resolvedTimeAdapter.formatTimeRange(rangeSelect.session.start, rangeSelect.session.end)}
            {!rangeSelect.session.allowed && rangeSelect.session.reason && (
              <span className="et-drop-reason"> · {rangeSelect.session.reason}</span>
            )}
          </span>
        </div>
      )}

      {findEntries.map((entry) => (
        <div
          key={`f${entry.row.index}`}
          ref={armFind}
          className="et-find"
          data-row={entry.row.index}
          style={{ gridRow: entry.gridRow }}
        >
          {!entry.rendered && <div style={{ gridColumn: 1 }}>{formatTime(entry.row.start)}</div>}
          {entry.byColumn.map(([column, text]) => (
            <div key={column} style={{ gridColumn: column + 2 }}>
              {text}
            </div>
          ))}
        </div>
      ))}

      {hasFooter && (
        <div role="row" className="et-row et-row--footer" aria-rowindex={footerGridRow}>
          <div
            role="rowheader"
            className="et-footer-label"
            aria-colindex={virtual ? 1 : undefined}
            style={{ gridRow: footerGridRow, gridColumn: 1 }}
          >
            {columnFooterLabel ? (
              columnFooterLabel
            ) : (
              <span className="et-sr-only">{resolvedMessages.columnFooterLabel}</span>
            )}
          </div>
          {layout.columns.map((col) => {
            const meta = headerMeta.get(col.id) ?? EMPTY_HEADER_META;
            const pinClasses = pinnedColumnClassNames(
              col.pinned,
              col.index === pinnedEdges.startEdgeIndex,
              col.index === pinnedEdges.endEdgeIndex,
            );
            return (
              // biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-colindex is supported by both "cell" and "gridcell"; the rule cannot see the role through the expression.
              <div
                key={col.id}
                role={interactive ? "gridcell" : "cell"}
                className={["et-footer-cell", col.pinned && `et-footer-cell--pinned-${col.pinned}`, ...pinClasses]
                  .filter(Boolean)
                  .join(" ")}
                data-footer-column={col.id}
                data-pinned={col.pinned}
                aria-colindex={virtual ? bodyColumn(col.index) : undefined}
                style={{
                  gridRow: footerGridRow,
                  gridColumn: bodyColumn(col.index),
                  ...(col.pinned === "start"
                    ? { insetInlineStart: `var(--_et-pin-start-${col.index}, var(--_et-time-width))` }
                    : col.pinned === "end"
                      ? { insetInlineEnd: `var(--_et-pin-end-${col.index}, 0px)` }
                      : {}),
                }}
              >
                {renderColumnFooter(col, meta)}
              </div>
            );
          })}
        </div>
      )}

      {virtual && <div ref={probeRef} className="et-probe" aria-hidden="true" />}
    </div>
  );
  const liveTexts = {
    body: edit.liveText,
    pinned: pinnedEdit.liveText,
    col: columnEdit.liveText,
    range: rangeSelect.liveText,
  };
  const lastLiveRef = useRef({ source: "body" as keyof typeof liveTexts, texts: liveTexts });
  const changedSource = (["range", "col", "pinned", "body"] as const).find(
    (source) => liveTexts[source] !== lastLiveRef.current.texts[source],
  );
  if (changedSource) lastLiveRef.current = { source: changedSource, texts: liveTexts };
  const activeLiveText = liveTexts[lastLiveRef.current.source];
  if (!anyEditable && !onRangeSelect) return grid;
  return (
    <>
      {grid}
      <div className="et-sr-only">
        <div role="status" aria-live="polite" aria-atomic="true">
          {activeLiveText}
        </div>
        {(edit.editable || pinnedEdit.editable) && (
          <div id={describedById}>
            {edit.instructions ||
              effectiveGetDragMessage({
                type: "instructions",
                kind: "move",
                item: null,
                candidate: null,
                allowed: true,
                column: undefined,
                label: "",
              })}
          </div>
        )}
      </div>
    </>
  );
}

const preventDefault = (event: { preventDefault: () => void }) => event.preventDefault();

interface BodyRowProps<T extends TimetableItem> {
  readonly row: Row;
  readonly gridRow: number;
  readonly isNow: boolean;
  readonly showNowHighlight: boolean;
  readonly columns: TimetableLayout["columns"];
  readonly firstColumn: number;
  readonly lastColumn: number;
  readonly allCards: boolean;
  readonly withColumnIndex: boolean;
  readonly barLanes: TimetableLayout["barLanes"];
  readonly cardsByCell: ReadonlyMap<string, readonly CardPlacement[]>;
  readonly itemById: ReadonlyMap<string, T>;
  readonly renderItem: (ctx: RenderItemContext<T>) => ReactNode;
  readonly itemClassName: ((item: T) => string | undefined) | undefined;
  readonly cellClassName: ((cell: CellInfo, column: LeafColumn) => string | undefined) | undefined;
  readonly isCellDisabled: ((cell: CellInfo, column: LeafColumn) => boolean) | undefined;
  readonly renderTime: (row: Row) => ReactNode;
  readonly timeAdapter: ResolvedTimeAdapter;
  readonly onItemClick: ((item: T, placement: CardPlacement, info: ItemActionInfo) => void) | undefined;
  readonly onItemDoubleClick: ((item: T, placement: CardPlacement, info: ItemActionInfo) => void) | undefined;
  readonly onCardSelect:
    | ((
        action: "replace" | "toggle" | "range",
        targetId: string,
        item: T,
        placement: CardPlacement,
        via: "pointer" | "keyboard",
        additive?: boolean,
      ) => void)
    | undefined;
  readonly selectionEnabled: boolean;
  readonly rowSelectedIds: ReadonlySet<string> | undefined;
  readonly rowDraggingIds: ReadonlySet<string> | undefined;
  readonly cardsFocusable: boolean;
  readonly cellTargets: boolean;
  readonly movable: boolean;
  readonly resizable: boolean;
  readonly reorderable: boolean;
  readonly resizeEdges: ResizeEdges;
  readonly canDragItem: ((item: T, kind: EditKind) => boolean) | undefined;
  readonly rowActiveItemId: string | undefined;
  readonly rowLinkedItemId: string | undefined;
  readonly activeGroupId: string | undefined;
  readonly effectiveActiveItemId: string | undefined;
  readonly reorderPreview: ReorderPreview | null;
  readonly describedBy: string | undefined;
  readonly pinColumn: number;
  readonly pinnedEdges: { readonly startEdgeIndex: number; readonly endEdgeIndex: number; readonly hasPinned: boolean };
  readonly onCellClick: ((cell: CellInfo) => void) | undefined;
  readonly onCellDoubleClick: ((cell: CellInfo) => void) | undefined;
  readonly getCellLabel: (cell: CellInfo, column: LeafColumn) => string;
  readonly interactive: boolean;
  readonly activeColumn: number;
  readonly activeIndex: number;
}

const BodyRow = memo(function BodyRow<T extends TimetableItem>(props: BodyRowProps<T>) {
  const {
    row,
    gridRow,
    isNow,
    showNowHighlight,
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
    timeAdapter,
    onItemClick,
    onItemDoubleClick,
    onCardSelect,
    selectionEnabled,
    rowSelectedIds,
    rowDraggingIds,
    cardsFocusable,
    cellTargets,
    movable,
    resizable,
    reorderable,
    resizeEdges,
    canDragItem,
    rowActiveItemId,
    rowLinkedItemId,
    activeGroupId,
    effectiveActiveItemId,
    reorderPreview,
    describedBy,
    pinColumn,
    pinnedEdges,
    onCellClick,
    onCellDoubleClick,
    getCellLabel,
    interactive,
    activeColumn,
    activeIndex,
  } = props;
  const cells: ReactNode[] = [];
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
  const outsideColumn = (c: number) => c >= 0 && (c < firstColumn || c >= lastColumn);
  const everyColumn = allCards || pinnedEdges.hasPinned || outsideColumn(activeColumn) || outsideColumn(pinColumn);
  for (let c = everyColumn ? 0 : firstColumn; c < (everyColumn ? columns.length : lastColumn); c++) {
    const column = columns[c];
    if (!column) continue;
    const found = cardsByCell.get(`${row.index}:${column.index}`);
    if (
      column.pinned === undefined &&
      (c < firstColumn || c >= lastColumn) &&
      !found &&
      c !== activeColumn &&
      c !== pinColumn
    ) {
      continue;
    }
    const cellCards = found ?? [];
    const lanes = barLanes[column.id] ?? 0;
    const info: CellInfo = { column: column.id, row: row.index, start: row.start, end: row.end };
    const disabled = isCellDisabled?.(info, column) ?? false;
    const extraCellClass = cellClassName?.(info, column);
    const pinClasses = pinnedColumnClassNames(
      column.pinned,
      column.index === pinnedEdges.startEdgeIndex,
      column.index === pinnedEdges.endEdgeIndex,
    );
    const cellClasses = [
      "et-cell",
      column.pinned && `et-cell--pinned-${column.pinned}`,
      ...pinClasses,
      column.isCollapsedGroup && "et-cell--collapsed-group",
      isNow && showNowHighlight && "et-cell--now",
      disabled && "et-cell--disabled",
      extraCellClass,
    ]
      .filter(Boolean)
      .join(" ");
    const cellReorderPreview = reorderPreview && reorderPreview.columnIndex === column.index ? reorderPreview : null;
    gapBefore(column.index);
    nextColumn = column.index + 1;
    const isActiveCell = c === activeColumn;
    const tabIndexOf = (index: number) => (isActiveCell && index === activeIndex ? 0 : -1);
    const focusSelf = interactive && targetCount(cellCards.length, cellTargets, cardsFocusable) === 0;
    const cardOffset = cellTargets ? 1 : 0;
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
        data-pinned={column.pinned}
        data-row={row.index}
        data-disabled={disabled ? "" : undefined}
        aria-colindex={withColumnIndex ? column.index + 2 : undefined}
        style={
          {
            gridRow,
            gridColumn: column.index + 2,
            "--et-lines": row.lines,
            "--et-bar-lanes": lanes,
            ...(column.pinned === "start"
              ? { insetInlineStart: `var(--_et-pin-start-${column.index}, var(--_et-time-width))` }
              : column.pinned === "end"
                ? { insetInlineEnd: `var(--_et-pin-end-${column.index}, 0px)` }
                : {}),
          } as Record<string, string | number> as CSSProperties
        }
      >
        {cellTargets && (
          <button
            type="button"
            className="et-cell-hit"
            aria-label={getCellLabel(info, column)}
            aria-disabled={disabled ? "true" : undefined}
            tabIndex={tabIndexOf(0)}
            data-et-pos={positionKey(row.index, c, 0)}
            onClick={() => {
              if (!disabled) onCellClick?.(info);
            }}
            onDoubleClick={
              onCellDoubleClick
                ? () => {
                    if (!disabled) onCellDoubleClick(info);
                  }
                : undefined
            }
          />
        )}
        {cellCards.length > 0 && (
          <div role="list" className="et-card-list">
            {cellCards.map((placement, line) => {
              const item = itemById.get(placement.itemId);
              if (!item) return null;
              const isSelected = rowSelectedIds?.has(placement.itemId) ?? false;
              const classes = ["et-card"];
              if (!placement.isFirst) classes.push("et-card--continued");
              if (!placement.isLast) classes.push("et-card--continues");
              if (rowLinkedItemId === placement.itemId) classes.push("et-card--linked");
              if (rowActiveItemId === placement.itemId) classes.push("et-card--active");
              if (isSelected) classes.push("et-card--selected");
              const isActiveItem = placement.itemId === effectiveActiveItemId;
              const groupLinked = activeGroupId !== undefined && !isActiveItem && getGroupId(item) === activeGroupId;
              if (groupLinked) {
                classes.push("et-card--group-linked");
                classes.push("et-card--linked");
              }
              if (isActiveItem && activeGroupId !== undefined && getGroupId(item) === activeGroupId) {
                classes.push("et-card--linked");
              }
              const extra = itemClassName?.(item);
              if (extra) classes.push(extra);
              const content = (
                <>
                  {placement.bufferBefore !== undefined && (
                    <span className="et-card-buffer et-card-buffer--before" aria-hidden="true">
                      -{placement.bufferBefore}m
                    </span>
                  )}
                  <span className="et-sr-only">
                    {timeRange(item, timeAdapter.formatTimeRange, timeAdapter.parseTime)}{" "}
                    {placement.bufferBefore !== undefined && `${placement.bufferBefore} minutes of buffer before. `}
                    {placement.bufferAfter !== undefined && `${placement.bufferAfter} minutes of buffer after. `}
                  </span>
                  {renderItem({ item, placement })}
                  {placement.bufferAfter !== undefined && (
                    <span className="et-card-buffer et-card-buffer--after" aria-hidden="true">
                      +{placement.bufferAfter}m
                    </span>
                  )}
                </>
              );
              const { canMove, canReorder, canResizeStart, canResizeEnd } = computeCardCapabilities(
                placement,
                item,
                movable,
                resizable,
                resizeEdges,
                canDragItem,
                reorderable,
                cellCards.length,
              );
              if (canResizeStart && canResizeEnd) classes.push("et-card--resize-both");
              if (rowDraggingIds?.has(placement.itemId)) classes.push("et-card--dragging");
              const shared = {
                className: classes.join(" "),
                "data-item": placement.itemId,
                "data-line": placement.line,
                "data-selected": isSelected ? "" : undefined,
                "data-group-linked": groupLinked ? "true" : undefined,
                "data-buffer-before": placement.bufferBefore,
                "data-buffer-after": placement.bufferAfter,
              };
              return (
                <div
                  key={`${placement.itemId}:${placement.row}`}
                  role="listitem"
                  className="et-card-item"
                  aria-posinset={line + 1}
                  aria-setsize={cellCards.length}
                >
                  {cardsFocusable ? (
                    <button
                      type="button"
                      {...shared}
                      aria-pressed={selectionEnabled ? isSelected : undefined}
                      data-et-draggable={canMove || canReorder ? "" : undefined}
                      aria-describedby={
                        canMove || canReorder || canResizeStart || canResizeEnd ? describedBy : undefined
                      }
                      tabIndex={tabIndexOf(cardOffset + line)}
                      data-et-pos={positionKey(row.index, c, cardOffset + line)}
                      onClick={(event) => {
                        const via = event.detail === 0 ? "keyboard" : "pointer";
                        if (onCardSelect) {
                          if (event.shiftKey) {
                            onCardSelect(
                              "range",
                              placement.itemId,
                              item,
                              placement,
                              via,
                              event.ctrlKey || event.metaKey,
                            );
                            return;
                          }
                          if (event.ctrlKey || event.metaKey) {
                            onCardSelect("toggle", placement.itemId, item, placement, via);
                            return;
                          }
                          onCardSelect("replace", placement.itemId, item, placement, via);
                        }
                        onItemClick?.(item, placement, {
                          anchor: event.currentTarget,
                          point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
                          via,
                        });
                      }}
                      onDoubleClick={
                        onItemDoubleClick
                          ? (event) => {
                              if (event.target instanceof Element && event.target.closest("[data-et-resize]")) return;
                              onItemDoubleClick(item, placement, {
                                anchor: event.currentTarget,
                                point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
                                via: event.detail === 0 ? "keyboard" : "pointer",
                              });
                            }
                          : undefined
                      }
                    >
                      {canResizeStart && (
                        <span
                          className="et-resize-handle et-resize-handle--start"
                          data-et-resize="start"
                          aria-hidden="true"
                        />
                      )}
                      {content}
                      {canResizeEnd && (
                        <span
                          className="et-resize-handle et-resize-handle--end"
                          data-et-resize="end"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  ) : (
                    <div {...shared}>{content}</div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {cellReorderPreview && (
          <div
            className={["et-drop-line", !cellReorderPreview.allowed && "et-drop-line--refused"]
              .filter(Boolean)
              .join(" ")}
            aria-hidden="true"
            data-gap={cellReorderPreview.gap}
            style={
              {
                "--et-drop-line-index": cellReorderPreview.gap,
                ...(cellReorderPreview.top === undefined
                  ? {}
                  : { "--et-drop-line-top": `${cellReorderPreview.top}px` }),
              } as CSSProperties
            }
          >
            {!cellReorderPreview.allowed && cellReorderPreview.reason && (
              <span className="et-drop-line-label">
                <span className="et-drop-reason">{cellReorderPreview.reason}</span>
              </span>
            )}
          </div>
        )}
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

const armFind = (el: HTMLDivElement | null) => {
  if (el && !("armed" in el.dataset)) {
    el.setAttribute("hidden", "until-found");
    el.dataset.armed = "";
  }
};

import {
  type BackgroundRange,
  type BatchItemMoveEvent,
  type CardPlacement,
  type CellInfo,
  type CollapsedRangeSummary,
  type ColumnDef,
  type ColumnHeaderMeta,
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
  type Row,
  resolveBackgroundRanges,
  resolveMessages,
  resolveTimeAdapter,
  type ScheduleFromPinnedTopEvent,
  type ScrollToOptions,
  type SelectionChangeEvent,
  type SpanMode,
  type TimeAdapter,
  type TimeInput,
  type TimetableItem,
  type TimetableMessages,
  type VirtualizeOption,
} from "@blueheart0/elastic-timetable";
import {
  bodyRowTracks,
  buildFindRowEntries,
  buildGridColumnStyles,
  type ColumnEditSnapshot,
  clampPosition,
  computeCardCapabilities,
  computeColumnHeaderMeta,
  computeDragPreview,
  computeGuardedCanDrop,
  computeGuardedCanDropBatch,
  computeNextSelection,
  computePinnedColumnEdges,
  computeRowsToRender,
  createColumnEditController,
  createItemEditController,
  createPinnedEditController,
  createRangeSelectController,
  createVirtualWindowController,
  defaultGetCellLabel,
  defaultGetItemText,
  defaultHiddenBarsLabel,
  type EditSession,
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
  type PinnedEditSession,
  parsePosition,
  pinnedColumnClassNames,
  positionKey,
  type RangeSelectSession,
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
  computed,
  type DefineSetupFnComponent,
  defineComponent,
  type HTMLAttributes,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  type PropType,
  type PublicProps,
  type SlotsType,
  shallowRef,
  useId,
  type VNode,
  type VNodeChild,
  watch,
} from "vue";

export interface ElasticTimetableProps<T extends TimetableItem = TimetableItem, P extends PinnedTopItem = PinnedTopItem>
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
  /** Custom label content for a collapsed range toggle button. */
  readonly renderCollapsedRange?: (range: CollapsedRangeSummary) => VNodeChild;
  /** Fired when the user toggles a collapsed range open. */
  readonly onCollapsedRangeToggle?: (range: CollapsedRangeSummary, expanded: boolean) => void;
  readonly pinnedTopItems?: readonly P[];
  readonly pinnedTopLabel?: string;
  readonly pinnedTopDropDuration?: number | ((item: P) => number);
  readonly pinnedTopItemClassName?: (item: P) => string | undefined;
  readonly getPinnedTopItemText?: (item: P) => string;
  readonly renderPinnedTopItem?: (ctx: RenderPinnedTopItemContext<P>) => VNodeChild;
  readonly onPinnedTopItemClick?: (item: P, info: ItemActionInfo) => void;
  readonly onPinnedTopItemDoubleClick?: (item: P, info: ItemActionInfo) => void;
  readonly onPinnedTopCellClick?: (column: LeafColumn) => void;
  readonly onItemMoveToPinnedTop?: (event: MoveToPinnedTopEvent<T>) => void;
  readonly canMoveToPinnedTop?: (event: MoveToPinnedTopEvent<T>) => DropResult;
  readonly onPinnedTopItemSchedule?: (event: ScheduleFromPinnedTopEvent<P>) => void;
  readonly canScheduleFromPinnedTop?: (event: ScheduleFromPinnedTopEvent<P>) => DropResult;
  readonly onPinnedTopItemMove?: (event: PinnedTopMoveEvent<P>) => void;
  readonly canMovePinnedTopItem?: (event: PinnedTopMoveEvent<P>) => DropResult;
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
  readonly renderItem?: (ctx: RenderItemContext<T>) => VNodeChild;
  readonly itemClassName?: (item: T) => string | undefined;
  readonly cellClassName?: (cell: CellInfo, column: LeafColumn) => string | undefined;
  readonly isCellDisabled?: (cell: CellInfo, column: LeafColumn) => boolean;
  readonly renderTime?: (row: Row) => VNodeChild;
  readonly renderColumnHeader?: (cell: HeaderCell, meta: ColumnHeaderMeta) => VNodeChild;
  /** Renders a sticky summary footer cell for each leaf column. */
  readonly renderColumnFooter?: (column: LeafColumn, meta: ColumnHeaderMeta) => VNodeChild;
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
  /** Controlled list of collapsed group ids. */
  readonly collapsedGroupIds?: readonly string[];
  /** Default collapsed group ids (uncontrolled). */
  readonly defaultCollapsedGroupIds?: readonly string[];
  /** Fired when collapsed group ids change. */
  readonly onCollapsedGroupIdsChange?: (ids: string[]) => void;
  /** Mobile display preset for column snapping or compact spacing. */
  readonly responsive?: "none" | "snap" | "compact";
}

export interface ElasticTimetableSlots<
  T extends TimetableItem = TimetableItem,
  P extends PinnedTopItem = PinnedTopItem,
> {
  item?: (ctx: RenderItemContext<T>) => VNode[];
  "pinned-top-item"?: (ctx: RenderPinnedTopItemContext<P>) => VNode[];
  pinnedTopItem?: (ctx: RenderPinnedTopItemContext<P>) => VNode[];
  time?: (ctx: { readonly row: Row }) => VNode[];
  "column-header"?: (ctx: { readonly cell: HeaderCell; readonly meta: ColumnHeaderMeta }) => VNode[];
  columnHeader?: (ctx: { readonly cell: HeaderCell; readonly meta: ColumnHeaderMeta }) => VNode[];
  "column-footer"?: (ctx: { readonly column: LeafColumn; readonly meta: ColumnHeaderMeta }) => VNode[];
  columnFooter?: (ctx: { readonly column: LeafColumn; readonly meta: ColumnHeaderMeta }) => VNode[];
  "collapsed-range"?: (ctx: { readonly range: CollapsedRangeSummary }) => VNode[];
  collapsedRange?: (ctx: { readonly range: CollapsedRangeSummary }) => VNode[];
}

const defaultRenderItem = <T extends TimetableItem>({ item }: RenderItemContext<T>): VNodeChild =>
  defaultGetItemText(item);
const defaultRenderPinnedTopItem = <P extends PinnedTopItem>({ item }: RenderPinnedTopItemContext<P>): VNodeChild =>
  defaultGetItemText(item);
const defaultRenderColumnHeader = (
  cell: HeaderCell,
  meta: ColumnHeaderMeta,
  formatHiddenBars: (count: number) => string = defaultHiddenBarsLabel,
): VNodeChild => {
  if (!cell.isLeaf || meta.hiddenBars <= 0) return cell.label;
  const label = formatHiddenBars(meta.hiddenBars);
  return [
    cell.label,
    h("span", { class: "et-header-badge", "data-hidden-bars": meta.hiddenBars, title: label }, [
      h("span", { "aria-hidden": "true" }, `+${meta.hiddenBars}`),
      h("span", { class: "et-sr-only" }, ` (${label})`),
    ]),
  ];
};
const EMPTY_HEADER_META: ColumnHeaderMeta = {
  barLanes: 0,
  hiddenBars: 0,
  itemCount: 0,
  totalMinutes: 0,
  occupancy: 0,
};
const EMPTY_EXPANDED_KEYS = new Set<string>();

const armFind = (el: unknown) => {
  if (el instanceof HTMLDivElement && !("armed" in el.dataset)) {
    el.setAttribute("hidden", "until-found");
    el.dataset.armed = "";
  }
};

const ElasticTimetableImpl = defineComponent({
  name: "ElasticTimetable",
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly TimetableItem[]>, required: true },
    columns: { type: Array as PropType<readonly ColumnDef[]>, required: true },
    selectedIds: { type: [Array, Set] as PropType<readonly string[] | ReadonlySet<string>>, default: undefined },
    onSelectionChange: {
      type: Function as PropType<(selectedIds: readonly string[], event: SelectionChangeEvent<TimetableItem>) => void>,
      default: undefined,
    },
    onItemsMove: {
      type: Function as PropType<(event: BatchItemMoveEvent<TimetableItem>) => void>,
      default: undefined,
    },
    canDropItems: {
      type: Function as PropType<(event: BatchItemMoveEvent<TimetableItem>) => DropResult>,
      default: undefined,
    },
    backgroundRanges: { type: Array as PropType<readonly BackgroundRange[]>, default: undefined },
    collapseEmptyRanges: { type: [Boolean, Number] as PropType<boolean | number>, default: undefined },
    renderCollapsedRange: {
      type: Function as PropType<(range: CollapsedRangeSummary) => VNodeChild>,
      default: undefined,
    },
    onCollapsedRangeToggle: {
      type: Function as PropType<(range: CollapsedRangeSummary, expanded: boolean) => void>,
      default: undefined,
    },
    start: { type: [String, Number, Date] as PropType<TimeInput>, required: true },
    end: { type: [String, Number, Date] as PropType<TimeInput>, required: true },
    step: { type: Number, required: true },
    mode: { type: String as PropType<SpanMode>, default: "start" },
    minLines: { type: Number, default: 1 },
    maxBarLanes: { type: Number, default: undefined },
    nextDayColumn: {
      type: Function as PropType<LayoutOptions["nextDayColumn"]>,
      default: undefined,
    },
    parseTime: { type: Function as PropType<NonNullable<LayoutOptions["parseTime"]>>, default: undefined },
    timeAdapter: { type: Object as PropType<TimeAdapter>, default: undefined },
    now: { type: [String, Number, Date, Object] as PropType<TimeInput | null>, default: undefined },
    nowIndicator: { type: String as PropType<NowIndicatorMode>, default: "row" },
    activeItemId: { type: String as PropType<string | null>, default: undefined },
    virtualize: { type: [Boolean, String] as PropType<VirtualizeOption>, default: "auto" },
    virtualizeThreshold: { type: Number, default: DEFAULT_VIRTUALIZE_THRESHOLD },
    findInPage: { type: Boolean, default: true },
    getItemText: { type: Function as PropType<(item: TimetableItem) => string>, default: defaultGetItemText },
    renderItem: {
      type: Function as PropType<(ctx: RenderItemContext<TimetableItem>) => VNodeChild>,
      default: defaultRenderItem,
    },
    itemClassName: { type: Function as PropType<(item: TimetableItem) => string | undefined>, default: undefined },
    cellClassName: {
      type: Function as PropType<(cell: CellInfo, column: LeafColumn) => string | undefined>,
      default: undefined,
    },
    isCellDisabled: {
      type: Function as PropType<(cell: CellInfo, column: LeafColumn) => boolean>,
      default: undefined,
    },
    renderTime: { type: Function as PropType<(row: Row) => VNodeChild>, default: undefined },
    renderColumnHeader: {
      type: Function as PropType<(cell: HeaderCell, meta: ColumnHeaderMeta) => VNodeChild>,
      default: undefined,
    },
    renderColumnFooter: {
      type: Function as PropType<(column: LeafColumn, meta: ColumnHeaderMeta) => VNodeChild>,
      default: undefined,
    },
    columnFooterLabel: { type: String, default: undefined },
    onItemClick: {
      type: Function as PropType<(item: TimetableItem, placement: CardPlacement, info: ItemActionInfo) => void>,
      default: undefined,
    },
    onItemDoubleClick: {
      type: Function as PropType<(item: TimetableItem, placement: CardPlacement, info: ItemActionInfo) => void>,
      default: undefined,
    },
    onItemContextMenu: {
      type: Function as PropType<(item: TimetableItem, placement: CardPlacement, info: ItemActionInfo) => void>,
      default: undefined,
    },
    onItemHover: {
      type: Function as PropType<(item: TimetableItem | null, placement: CardPlacement | null) => void>,
      default: undefined,
    },
    onItemMove: { type: Function as PropType<(event: ItemChangeEvent<TimetableItem>) => void>, default: undefined },
    onItemResize: { type: Function as PropType<(event: ItemChangeEvent<TimetableItem>) => void>, default: undefined },
    onItemReorder: { type: Function as PropType<(event: ItemReorderEvent<TimetableItem>) => void>, default: undefined },
    canReorderItem: {
      type: Function as PropType<(event: ItemReorderEvent<TimetableItem>) => DropResult>,
      default: undefined,
    },
    resizeEdges: { type: String as PropType<ResizeEdges>, default: "end" },
    canDropItem: {
      type: Function as PropType<(event: ItemChangeEvent<TimetableItem>) => DropResult>,
      default: undefined,
    },
    canDragItem: { type: Function as PropType<(item: TimetableItem, kind: EditKind) => boolean>, default: undefined },
    getDragMessage: {
      type: Function as PropType<(message: DragMessage<TimetableItem>) => string>,
      default: undefined,
    },
    onCellClick: { type: Function as PropType<(cell: CellInfo) => void>, default: undefined },
    onCellDoubleClick: { type: Function as PropType<(cell: CellInfo) => void>, default: undefined },
    onHeaderClick: {
      type: Function as PropType<(cell: HeaderCell, info: HeaderActionInfo) => void>,
      default: undefined,
    },
    resizableColumns: { type: Boolean as PropType<boolean | undefined>, default: undefined },
    onColumnResize: { type: Function as PropType<(event: ColumnResizeEvent) => void>, default: undefined },
    onColumnReorder: { type: Function as PropType<(event: ColumnReorderEvent) => void>, default: undefined },
    canReorderColumn: { type: Function as PropType<(event: ColumnReorderEvent) => DropResult>, default: undefined },
    onRangeSelect: { type: Function as PropType<(event: RangeSelectEvent) => void>, default: undefined },
    canSelectRange: { type: Function as PropType<(event: RangeSelectEvent) => DropResult>, default: undefined },
    onExternalDrop: { type: Function as PropType<(event: ExternalDropEvent) => void>, default: undefined },
    canDropExternal: { type: Function as PropType<(event: ExternalDropEvent) => DropResult>, default: undefined },
    externalDropDuration: {
      type: [Number, Function] as PropType<number | ((dataTransfer: DataTransfer) => number)>,
      default: undefined,
    },
    getCellLabel: {
      type: Function as PropType<(cell: CellInfo, column: LeafColumn) => string>,
      default: undefined,
    },
    timeColumnLabel: { type: String, default: undefined },
    messages: { type: Object as PropType<Partial<TimetableMessages>>, default: undefined },
    collapsedGroupIds: { type: Array as PropType<readonly string[]>, default: undefined },
    defaultCollapsedGroupIds: { type: Array as PropType<readonly string[]>, default: undefined },
    onCollapsedGroupIdsChange: {
      type: Function as PropType<(ids: string[]) => void>,
      default: undefined,
    },
    responsive: { type: String as PropType<"none" | "snap" | "compact">, default: undefined },
    pinnedTopItems: { type: Array as PropType<readonly PinnedTopItem[]>, default: undefined },
    pinnedTopLabel: { type: String, default: undefined },
    pinnedTopDropDuration: {
      type: [Number, Function] as PropType<number | ((item: PinnedTopItem) => number)>,
      default: undefined,
    },
    pinnedTopItemClassName: {
      type: Function as PropType<(item: PinnedTopItem) => string | undefined>,
      default: undefined,
    },
    getPinnedTopItemText: {
      type: Function as PropType<(item: PinnedTopItem) => string>,
      default: defaultGetItemText,
    },
    renderPinnedTopItem: {
      type: Function as PropType<(ctx: RenderPinnedTopItemContext<PinnedTopItem>) => VNodeChild>,
      default: defaultRenderPinnedTopItem,
    },
    onPinnedTopItemClick: {
      type: Function as PropType<(item: PinnedTopItem, info: ItemActionInfo) => void>,
      default: undefined,
    },
    onPinnedTopItemDoubleClick: {
      type: Function as PropType<(item: PinnedTopItem, info: ItemActionInfo) => void>,
      default: undefined,
    },
    onPinnedTopCellClick: {
      type: Function as PropType<(column: LeafColumn) => void>,
      default: undefined,
    },
    onItemMoveToPinnedTop: {
      type: Function as PropType<(event: MoveToPinnedTopEvent<TimetableItem>) => void>,
      default: undefined,
    },
    canMoveToPinnedTop: {
      type: Function as PropType<(event: MoveToPinnedTopEvent<TimetableItem>) => DropResult>,
      default: undefined,
    },
    onPinnedTopItemSchedule: {
      type: Function as PropType<(event: ScheduleFromPinnedTopEvent<PinnedTopItem>) => void>,
      default: undefined,
    },
    canScheduleFromPinnedTop: {
      type: Function as PropType<(event: ScheduleFromPinnedTopEvent<PinnedTopItem>) => DropResult>,
      default: undefined,
    },
    onPinnedTopItemMove: {
      type: Function as PropType<(event: PinnedTopMoveEvent<PinnedTopItem>) => void>,
      default: undefined,
    },
    canMovePinnedTopItem: {
      type: Function as PropType<(event: PinnedTopMoveEvent<PinnedTopItem>) => DropResult>,
      default: undefined,
    },
  },
  slots: Object as SlotsType<ElasticTimetableSlots<TimetableItem, PinnedTopItem>>,
  setup(props, { attrs, slots, expose }) {
    const describedById = useId();
    const rootRef = shallowRef<HTMLDivElement | null>(null);
    const probeRef = shallowRef<HTMLDivElement | null>(null);
    const cornerRef = shallowRef<HTMLDivElement | null>(null);
    const dropAnchorRef = shallowRef<HTMLSpanElement | null>(null);
    const resolvedTimeAdapter = computed(() => {
      const adapter = resolveTimeAdapter(props.timeAdapter);
      return !props.timeAdapter?.parseTime && props.parseTime ? { ...adapter, parseTime: props.parseTime } : adapter;
    });
    const resolvedMessages = computed(() => resolveMessages(props.messages));

    const uncontrolledCollapsedGroupIds = shallowRef<readonly string[]>(props.defaultCollapsedGroupIds ?? []);
    const effectiveCollapsedGroupIds = computed(() => props.collapsedGroupIds ?? uncontrolledCollapsedGroupIds.value);
    const toggleCollapsedGroup = (groupId: string) => {
      const current = effectiveCollapsedGroupIds.value;
      const next = current.includes(groupId) ? current.filter((id) => id !== groupId) : [...current, groupId];
      if (props.collapsedGroupIds === undefined) uncontrolledCollapsedGroupIds.value = next;
      props.onCollapsedGroupIdsChange?.(next);
    };

    const layout = computed(() =>
      computeLayout(props.items, props.columns, {
        start: props.start,
        end: props.end,
        step: props.step,
        mode: props.mode,
        minLines: props.minLines,
        parseTime: resolvedTimeAdapter.value.parseTime,
        ...(props.maxBarLanes === undefined ? {} : { maxBarLanes: props.maxBarLanes }),
        ...(props.nextDayColumn === undefined ? {} : { nextDayColumn: props.nextDayColumn }),
        collapsedGroupIds: effectiveCollapsedGroupIds.value,
      }),
    );

    const hasPinnedTop = computed(() => props.pinnedTopItems !== undefined);
    const pinnedTopGroup = computed(() =>
      props.pinnedTopItems ? groupPinnedTopItems(props.pinnedTopItems, layout.value.columns) : null,
    );
    const pinnedItemById = computed(() => new Map((props.pinnedTopItems ?? []).map((item) => [item.id, item])));
    const itemById = computed(() => new Map(props.items.map((item) => [item.id, item])));
    const nowInfo = computed(() =>
      computeNowIndicator(layout.value.rows, props.now, resolvedTimeAdapter.value.parseTime),
    );
    const nowRow = computed(() => nowInfo.value?.row ?? -1);
    const resolvedRanges = computed(() =>
      resolveBackgroundRanges(props.backgroundRanges, layout.value, resolvedTimeAdapter.value.parseTime),
    );
    const disabledComposition = computed(() =>
      composeCellDisabled(props.isCellDisabled, resolvedRanges.value.disabledCellReasons),
    );
    const expandedKeys = shallowRef<ReadonlySet<string>>(EMPTY_EXPANDED_KEYS);
    watch(
      () => Boolean(props.collapseEmptyRanges),
      (enabled, prev) => {
        if (!prev && enabled && expandedKeys.value.size > 0) {
          expandedKeys.value = EMPTY_EXPANDED_KEYS;
        }
      },
    );

    const collapsed = computed(() =>
      computeCollapsedRanges(layout.value, {
        collapseEmptyRanges: props.collapseEmptyRanges,
        backgroundRanges: resolvedRanges.value.bands,
        nowRow: nowRow.value,
        expandedKeys: expandedKeys.value,
      }),
    );

    const selectedIdList = computed(() => normalizeSelectedIds(props.selectedIds));
    const selectedIdSet = computed(() => new Set(selectedIdList.value));
    const selectionEnabled = computed(() => props.selectedIds !== undefined || props.onSelectionChange !== undefined);
    const visualOrderIds = computed(() => orderedItemIds(layout.value));
    let selectionAnchorId: string | null = null;
    const applySelection = (
      action: "replace" | "toggle" | "range" | "clear" | "all",
      targetId: string | undefined,
      item: TimetableItem | null,
      placement: CardPlacement | null,
      via: "pointer" | "keyboard",
      additive = false,
    ) => {
      if (!props.onSelectionChange) return;
      const result = computeNextSelection<TimetableItem>({
        currentIds: selectedIdList.value,
        orderedIds: visualOrderIds.value,
        action,
        targetId,
        anchorId: selectionAnchorId,
        additive,
        item,
        placement,
        via,
      });
      selectionAnchorId = result.nextAnchorId;
      if (result.changed) props.onSelectionChange(result.selectedIds, result.event);
    };

    const layoutOptions = computed(() => ({
      columns: props.columns,
      start: props.start,
      end: props.end,
      step: props.step,
      mode: props.mode,
      minLines: props.minLines,
      parseTime: resolvedTimeAdapter.value.parseTime,
      ...(props.maxBarLanes === undefined ? {} : { maxBarLanes: props.maxBarLanes }),
      ...(props.nextDayColumn === undefined ? {} : { nextDayColumn: props.nextDayColumn }),
      collapsedGroupIds: effectiveCollapsedGroupIds.value,
      isCellDisabled: disabledComposition.value.isCellDisabled,
      getCellDisabledReason: disabledComposition.value.getCellDisabledReason,
      canDropItem: props.canDropItem,
      canDropItems: props.canDropItems,
    }));

    const placements = computed(() => indexPlacements(layout.value));
    const headerMeta = computed(() => computeColumnHeaderMeta(layout.value));
    const hasCustomColumnWidths = computed(() =>
      layout.value.columns.some((c) => c.width !== undefined || c.minWidth !== undefined),
    );
    const virtual = computed(() =>
      shouldVirtualize(
        props.virtualize,
        layout.value.rows.length,
        layout.value.columns.length,
        props.virtualizeThreshold,
      ),
    );

    const virtualTick = shallowRef(0);
    const virtualController = createVirtualWindowController(layout.value.rows, layout.value.columns.length, () => {
      virtualTick.value += 1;
    });

    const editSession = shallowRef<EditSession<TimetableItem> | null>(null);
    const pinnedSession = shallowRef<PinnedEditSession<PinnedTopItem> | null>(null);
    const liveText = shallowRef("");
    const rangeSession = shallowRef<RangeSelectSession | null>(null);
    const externalDrag = shallowRef<ExternalDragState | null>(null);
    const focusPos = shallowRef<GridPosition | null>(null);
    const hoveredItemId = shallowRef<string | null>(null);
    const focusedItemId = shallowRef<string | null>(null);
    const linkedItemId = computed(() => hoveredItemId.value ?? focusedItemId.value);
    const effectiveActiveItemId = computed(() => props.activeItemId ?? linkedItemId.value);
    const activeGroupId = computed(() => {
      const id = effectiveActiveItemId.value;
      const item = id === null ? undefined : (itemById.value.get(id) ?? pinnedItemById.value.get(id));
      return item ? getGroupId(item) : undefined;
    });
    const isGroupLinked = (item: TimetableItem | PinnedTopItem) =>
      activeGroupId.value !== undefined &&
      item.id !== effectiveActiveItemId.value &&
      getGroupId(item) === activeGroupId.value;
    const findReady = shallowRef(false);
    let lastHover: HoveredItemTarget<TimetableItem> | null = null;
    let moveFocus = false;
    let findTimer: number | null = null;
    let detachVirtual: (() => void) | null = null;
    let detachHeaders: (() => void) | null = null;

    const setHoverTarget = (next: HoveredItemTarget<TimetableItem> | null, pinnedId?: string) => {
      hoveredItemId.value = next?.item.id ?? pinnedId ?? null;
      if (sameHoveredTarget(lastHover, next)) return;
      lastHover = next;
      props.onItemHover?.(next ? next.item : null, next ? next.placement : null);
    };

    watch([itemById, pinnedItemById], ([items, pinned]) => {
      const hovered = hoveredItemId.value;
      const focused = focusedItemId.value;
      if (hovered !== null && !items.has(hovered) && !pinned.has(hovered)) setHoverTarget(null);
      if (focused !== null && !items.has(focused) && !pinned.has(focused)) focusedItemId.value = null;
    });

    const getRefs = () => ({
      root: rootRef.value,
      probe: probeRef.value,
      corner: cornerRef.value,
    });

    const isRtl = () => isElementRtl(rootRef.value);

    const guardedCanDrop = (event: ItemChangeEvent<TimetableItem>): DropResult =>
      computeGuardedCanDrop(event, layout.value, layoutOptions.value);
    const guardedCanDropItems = (event: BatchItemMoveEvent<TimetableItem>, outOfBounds: boolean): DropResult =>
      computeGuardedCanDropBatch(event, outOfBounds, layout.value, layoutOptions.value);

    const buildEditOptions = () => ({
      layout: layout.value,
      itemById: itemById.value,
      cardsByCell: placements.value.cardsByCell,
      getRoot: () => rootRef.value,
      getCorner: () => cornerRef.value,
      selectedIds: selectedIdSet.value,
      onItemMove: props.onItemMove,
      onItemsMove: props.onItemsMove,
      onItemResize: props.onItemResize,
      onItemReorder: props.onItemReorder,
      canReorderItem: props.canReorderItem,
      hasPinnedTop: hasPinnedTop.value,
      onItemMoveToPinnedTop: props.onItemMoveToPinnedTop,
      canMoveToPinnedTop: props.canMoveToPinnedTop,
      resizeEdges: props.resizeEdges,
      canDragItem: props.canDragItem,
      canDropItem: guardedCanDrop,
      canDropItems: guardedCanDropItems,
      getDragMessage: props.getDragMessage ?? resolvedMessages.value.dragMessage,
      formatTimeRange: resolvedTimeAdapter.value.formatTimeRange,
      parseTime: resolvedTimeAdapter.value.parseTime,
      getItemText: props.getItemText,
      hasItemClick: props.onItemClick !== undefined || props.onSelectionChange !== undefined,
      onItemContextMenu: props.onItemContextMenu,
      isRtl,
    });

    const editController = createItemEditController(buildEditOptions(), (snapshot) => {
      editSession.value = snapshot.session;
      liveText.value = snapshot.liveText;
    });

    const emptyPinnedMap = new Map<string, readonly PinnedTopItem[]>();
    const buildPinnedOptions = () => ({
      layout: layout.value,
      itemsByColumn: pinnedTopGroup.value?.itemsByColumn ?? emptyPinnedMap,
      itemById: pinnedItemById.value,
      getRoot: () => rootRef.value,
      getCorner: () => cornerRef.value,
      isCellDisabled: disabledComposition.value.isCellDisabled,
      getCellDisabledReason: disabledComposition.value.getCellDisabledReason,
      pinnedTopDropDuration: props.pinnedTopDropDuration,
      onPinnedTopItemSchedule: props.onPinnedTopItemSchedule,
      canScheduleFromPinnedTop: props.canScheduleFromPinnedTop,
      onPinnedTopItemMove: props.onPinnedTopItemMove,
      canMovePinnedTopItem: props.canMovePinnedTopItem,
      getPinnedTopItemText: props.getPinnedTopItemText,
      hasPinnedTopItemClick: props.onPinnedTopItemClick !== undefined,
      isRtl,
      formatAnnouncement: resolvedMessages.value.pinnedMoveMessage,
    });

    const pinnedController = createPinnedEditController(buildPinnedOptions(), (snapshot) => {
      pinnedSession.value = snapshot.session;
      liveText.value = snapshot.liveText;
    });

    const buildRangeOptions = () => ({
      layout: layout.value,
      getRoot: () => rootRef.value,
      getCorner: () => cornerRef.value,
      isCellDisabled: disabledComposition.value.isCellDisabled,
      getCellDisabledReason: disabledComposition.value.getCellDisabledReason,
      onRangeSelect: props.onRangeSelect
        ? (event: RangeSelectEvent) => {
            liveText.value = `Range selected for ${resolvedTimeAdapter.value.formatTimeRange(event.start, event.end)}.`;
            props.onRangeSelect?.(event);
          }
        : undefined,
      canSelectRange: props.canSelectRange,
    });

    const rangeController = createRangeSelectController(buildRangeOptions(), (next) => {
      const prev = rangeSession.value;
      rangeSession.value = next;
      if (next) {
        if (next.outside) liveText.value = "Range selection is outside the timetable.";
        else if (!next.allowed)
          liveText.value = next.reason ? `Range selection unavailable. ${next.reason}` : "Range selection unavailable.";
        else {
          const range = resolvedTimeAdapter.value.formatTimeRange(next.start, next.end);
          liveText.value = prev ? `Range updated to ${range}.` : `Range selection started for ${range}.`;
        }
      } else if (prev?.allowed && !prev.outside) liveText.value = "Range selection cancelled.";
    });
    const canResizeColumns = computed(
      () => (props.resizableColumns ?? props.onColumnResize !== undefined) && props.onColumnResize !== undefined,
    );
    const columnEditSnap = shallowRef<ColumnEditSnapshot>({ resizing: null, reordering: null, liveText: "" });
    const buildColumnEditOptions = () => ({
      layout: layout.value,
      getRoot: () => rootRef.value,
      isRtl: () => isElementRtl(rootRef.value),
      resizableColumns: canResizeColumns.value,
      onColumnResize: props.onColumnResize,
      onColumnReorder: props.onColumnReorder,
      canReorderColumn: props.canReorderColumn,
      messages: resolvedMessages.value,
    });
    const columnEditController = createColumnEditController(buildColumnEditOptions(), (next) => {
      if (next.liveText !== columnEditSnap.value.liveText) liveText.value = next.liveText;
      columnEditSnap.value = next;
    });

    const itemTargets = computed(
      () =>
        props.onItemClick !== undefined ||
        props.onItemDoubleClick !== undefined ||
        props.onItemContextMenu !== undefined ||
        props.onSelectionChange !== undefined ||
        props.onItemMove !== undefined ||
        props.onItemsMove !== undefined ||
        props.onItemResize !== undefined ||
        props.onItemReorder !== undefined ||
        (hasPinnedTop.value && props.onItemMoveToPinnedTop !== undefined),
    );
    const cellTargets = computed(() => props.onCellClick !== undefined || props.onCellDoubleClick !== undefined);
    const interactive = computed(() => cellTargets.value || props.onRangeSelect !== undefined || itemTargets.value);
    const shape = computed<GridShape>(() => ({
      rowCount: layout.value.rows.length,
      columnCount: layout.value.columns.length,
      pageSize: PAGE_ROWS,
      isHiddenRow: collapsed.value.hiddenRows.size > 0 ? (row) => collapsed.value.hiddenRows.has(row) : undefined,
      targets: (row, column) =>
        collapsed.value.byStartRow.has(row)
          ? 1
          : targetCount(
              placements.value.cardsByCell.get(`${row}:${column}`)?.length ?? 0,
              cellTargets.value,
              itemTargets.value,
            ),
    }));
    const active = computed(() =>
      interactive.value
        ? clampPosition(focusPos.value ?? { row: Math.max(0, nowRow.value), column: 0, index: 0 }, shape.value)
        : null,
    );

    const focusActiveTarget = () => {
      if (!moveFocus || !active.value) return;
      moveFocus = false;
      const targetKey = collapsed.value.byStartRow.has(active.value.row)
        ? positionKey(active.value.row, 0, 0)
        : positionKey(active.value.row, active.value.column, active.value.index);
      rootRef.value?.querySelector<HTMLElement>(`[data-et-pos="${targetKey}"]`)?.focus();
    };

    const scheduleFindReady = () => {
      if (findTimer !== null) {
        window.clearTimeout(findTimer);
        findTimer = null;
      }
      if (!(virtual.value && props.findInPage)) {
        findReady.value = false;
        return;
      }
      if (typeof window === "undefined") return;
      findTimer = window.setTimeout(() => {
        findReady.value = true;
      }, 0);
    };

    const syncVirtualAttachment = () => {
      detachVirtual?.();
      detachVirtual = null;
      if (virtual.value && rootRef.value) {
        detachVirtual = virtualController.attach(getRefs);
      }
    };

    const syncHeaderObserver = () => {
      detachHeaders?.();
      const cleanupHeaders = observeStickyHeaders(rootRef.value, layout.value.headerRowCount, hasPinnedTop.value);
      const cleanupCols = observeStickyColumns(rootRef.value, layout.value.columns);
      detachHeaders = () => {
        cleanupHeaders();
        cleanupCols();
      };
    };

    const focusPendingPinned = () => {
      const pendingId = pinnedController.pendingFocus.current;
      if (!pendingId) return;
      const escaped = typeof CSS !== "undefined" ? CSS.escape(pendingId) : pendingId;
      const el = rootRef.value?.querySelector<HTMLElement>(`.et-pinned-card[data-pinned-item="${escaped}"]`);
      if (el) {
        pinnedController.pendingFocus.current = null;
        el.focus();
      }
    };

    onMounted(() => {
      syncVirtualAttachment();
      syncHeaderObserver();
      scheduleFindReady();
      if (virtual.value) virtualController.afterCommit(getRefs());
    });

    onUpdated(() => {
      editController.updateOptions(buildEditOptions());
      pinnedController.updateOptions(buildPinnedOptions());
      rangeController.updateOptions(buildRangeOptions());
      columnEditController.updateOptions(buildColumnEditOptions());
      editController.reconcile();
      pinnedController.reconcile();
      if (virtual.value) virtualController.afterCommit(getRefs());
      focusActiveTarget();
      focusPendingPinned();
    });

    watch(
      pinnedTopGroup,
      () => {
        void nextTick(focusPendingPinned);
      },
      { flush: "post" },
    );

    watch(
      layout,
      (currentLayout) => {
        const pending = editController.pendingFocus.current;
        if (pending === null) return;
        const card =
          currentLayout.placements.find(
            (p): p is CardPlacement =>
              p.kind === "card" && p.itemId === pending.id && p.carriedOver === pending.carriedOver,
          ) ?? currentLayout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === pending.id);
        const prev = itemById.value.has(pending.id) ? card : undefined;
        if (!prev) return;
        const line = placements.value.cardsByCell.get(`${prev.row}:${prev.columnIndex}`)?.indexOf(prev) ?? 0;
        editController.pendingFocus.current = null;
        moveFocus = true;
        focusPos.value = { row: prev.row, column: prev.columnIndex, index: (cellTargets.value ? 1 : 0) + line };
        void nextTick(focusActiveTarget);
      },
      { flush: "post" },
    );

    onBeforeUnmount(() => {
      detachVirtual?.();
      detachHeaders?.();
      if (findTimer !== null) window.clearTimeout(findTimer);
      editController.destroy();
      pinnedController.destroy();
      rangeController.destroy();
      columnEditController.destroy();
    });

    watch(virtual, () => {
      if (rootRef.value) {
        syncVirtualAttachment();
        scheduleFindReady();
      }
    });

    watch(
      () => props.findInPage,
      () => {
        if (rootRef.value) scheduleFindReady();
      },
    );

    watch(
      () => [layout.value.headerRowCount, layout.value.header, layout.value.columns, hasPinnedTop.value],
      () => {
        void nextTick(syncHeaderObserver);
      },
    );

    watch(
      () =>
        [
          virtual.value,
          layout.value.rows,
          layout.value.columns.length,
          hasCustomColumnWidths.value,
          hasPinnedTop.value ? (pinnedTopGroup.value?.maxLines ?? 1) : 0,
          collapsed.value.hiddenRows,
        ] as const,
      ([isVirtual, rows, colCount, customWidths, , hiddenRows]) => {
        virtualController.syncData(rows, colCount, customWidths, hiddenRows);
        if (isVirtual && rootRef.value) {
          void nextTick(() => virtualController.recomputeWindow(getRefs()));
        }
      },
    );

    watch(
      () =>
        editSession.value?.via === "keyboard"
          ? `b:${editSession.value.pinnedTopColumn ?? editSession.value.target.row}:${editSession.value.target.column}`
          : pinnedSession.value?.via === "keyboard" && pinnedSession.value.schedule
            ? `p:${pinnedSession.value.schedule.row}:${pinnedSession.value.schedule.columnIndex}`
            : "",
      (scrollKey) => {
        if (!scrollKey) return;
        void nextTick(() => scrollKeyboardDragPreviewIntoView(rootRef.value, cornerRef.value, dropAnchorRef.value));
      },
    );

    const scrollToRow = (rowIndex: number, options?: Pick<ScrollToOptions, "block" | "behavior">) =>
      scrollToRowDom(
        rootRef.value,
        cornerRef.value,
        rowIndex,
        layout.value.rows.length,
        virtualController.rowBox,
        options,
      );

    const handle: ElasticTimetableHandle = {
      focusItem: (id) => {
        const card = itemTargets.value
          ? (layout.value.placements.find(
              (p): p is CardPlacement => p.kind === "card" && p.itemId === id && !p.carriedOver,
            ) ?? layout.value.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === id))
          : undefined;
        if (!card) return false;
        const line = placements.value.cardsByCell.get(`${card.row}:${card.columnIndex}`)?.indexOf(card) ?? 0;
        moveFocus = true;
        focusPos.value = { row: card.row, column: card.columnIndex, index: (cellTargets.value ? 1 : 0) + line };
        void nextTick(() => {
          if (!moveFocus || !active.value) return;
          moveFocus = false;
          rootRef.value
            ?.querySelector<HTMLElement>(
              `[data-et-pos="${positionKey(active.value.row, active.value.column, active.value.index)}"]`,
            )
            ?.focus();
        });
        return true;
      },
      scrollToTime: (time, options) => {
        const rawRow = findRowForTime(layout.value.rows, time, resolvedTimeAdapter.value.parseTime);
        return rawRow >= 0 ? scrollToRow(collapsed.value.ownerByRow.get(rawRow) ?? rawRow, options) : false;
      },
      scrollToNow: (options) => (nowRow.value >= 0 ? scrollToRow(nowRow.value, options) : false),
      scrollToColumn: (columnId, options) => scrollToColumnDom(rootRef.value, cornerRef.value, columnId, options),
    };

    expose(handle);

    const onKeydown = (event: KeyboardEvent) => {
      if (columnEditController.onKeyDown(event)) return;
      if (pinnedController.onKeyDown(event)) return;
      if (editController.onKeyDown(event)) return;
      if (rangeController.onKeyDown(event)) return;
      editController.pendingFocus.current = null;
      pinnedController.pendingFocus.current = null;
      if (props.onSelectionChange && !editSession.value && !pinnedSession.value && !rangeSession.value) {
        if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "a") {
          event.preventDefault();
          applySelection("all", undefined, null, null, "keyboard");
          return;
        }
        if (
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          event.key === "Escape" &&
          selectedIdList.value.length > 0
        ) {
          event.preventDefault();
          applySelection("clear", undefined, null, null, "keyboard");
          return;
        }
        const focusedCard =
          event.target instanceof Element ? event.target.closest<HTMLElement>(".et-card[data-item]") : null;
        if (focusedCard) {
          const foundCard = editController.cardPlacement(focusedCard);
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
      if (props.onItemContextMenu && (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey))) {
        const card = event.target instanceof Element ? event.target.closest<HTMLElement>(".et-card[data-item]") : null;
        const found = card && editController.cardPlacement(card);
        if (card && found) {
          event.preventDefault();
          editController.markContextKey();
          props.onItemContextMenu(found.item, found.placement, { anchor: card, point: null, via: "keyboard" });
          return;
        }
      }
      const posEl = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-et-pos]") : null;
      const from = parsePosition(posEl?.dataset.etPos);
      if (
        from &&
        collapsed.value.byStartRow.has(from.row) &&
        (event.key === "ArrowLeft" || event.key === "ArrowRight")
      ) {
        return;
      }
      const to =
        from &&
        nextPosition(
          from,
          { key: event.key, ctrlKey: event.ctrlKey, metaKey: event.metaKey, rtl: isRtl() },
          shape.value,
        );
      if (!to) return;
      event.preventDefault();
      moveFocus = true;
      focusPos.value = to;
      void nextTick(focusActiveTarget);
    };

    const onRootClick = (event: MouseEvent) => {
      if (!props.onSelectionChange || selectedIdList.value.length === 0) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(".et-cell") && !target.closest(".et-card")) {
        applySelection("clear", undefined, null, null, event.detail === 0 ? "keyboard" : "pointer");
      }
    };

    const onContextmenu = (event: MouseEvent) => {
      const card = event.target instanceof Element ? event.target.closest<HTMLElement>(".et-card[data-item]") : null;
      if (!card) return;
      if (editController.touchPress.current) return event.preventDefault();
      if (!props.onItemContextMenu) return;
      event.preventDefault();
      if (editController.contextFromKey()) return;
      const found = editController.cardPlacement(card);
      if (found) {
        props.onItemContextMenu(found.item, found.placement, {
          anchor: card,
          point: { x: event.clientX, y: event.clientY },
          via: "pointer",
        });
      }
    };

    const onClickCapture = (event: MouseEvent) => {
      if (columnEditController.onClickCapture(event)) return;
      if (
        editController.shouldSuppressClick() ||
        pinnedController.shouldSuppressClick() ||
        rangeController.shouldSuppressClick()
      ) {
        event.stopPropagation();
        event.preventDefault();
      }
    };

    const onFocusin = (event: FocusEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const card = target?.closest<HTMLElement>(".et-card[data-item]");
      const pinned = target?.closest<HTMLElement>(".et-pinned-card[data-pinned-item]");
      focusedItemId.value = card?.dataset.item ?? pinned?.dataset.pinnedItem ?? null;
      const posEl = target?.closest<HTMLElement>("[data-et-pos]") ?? null;
      const pos = parsePosition(posEl?.dataset.etPos);
      if (pos) {
        const prev = focusPos.value;
        if (!prev || positionKey(prev.row, prev.column, prev.index) !== positionKey(pos.row, pos.column, pos.index)) {
          focusPos.value = pos;
        }
      }
    };

    const onFocusout = (event: FocusEvent) => {
      const root = rootRef.value;
      if (root && (editController.isEditable() || pinnedController.isEditable() || props.onRangeSelect)) {
        editController.onBlur(event.target, event.relatedTarget, root);
        pinnedController.onBlur(event.target, event.relatedTarget, root);
        rangeController.onBlur(event.target, event.relatedTarget);
      }
      const related = event.relatedTarget;
      if (!(root && related instanceof Node && root.contains(related))) focusedItemId.value = null;
    };

    const onPointerover = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const pinned =
        event.target instanceof Element ? event.target.closest<HTMLElement>(".et-pinned-card[data-pinned-item]") : null;
      setHoverTarget(
        resolveItemTarget(rootRef.value, event.target, layout.value, itemById.value, placements.value.cardsByCell),
        pinned?.dataset.pinnedItem,
      );
    };

    const onPointerout = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const root = rootRef.value;
      const related = event.relatedTarget;
      if (root && related instanceof Node && root.contains(related)) {
        if (
          (related instanceof Element && related.closest(".et-pinned-card[data-pinned-item]")) ||
          resolveItemTarget(root, related, layout.value, itemById.value, placements.value.cardsByCell)
        )
          return;
      }
      setHoverTarget(null);
    };

    const onPointerleave = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      setHoverTarget(null);
    };

    const onDragover = (event: DragEvent) => {
      if (!props.onExternalDrop || editSession.value) return;
      const computedDrag = resolveExternalDrag(rootRef.value, event.target, event.dataTransfer, {
        layout: layout.value,
        externalDropDuration: props.externalDropDuration,
        isCellDisabled: disabledComposition.value.isCellDisabled,
        getCellDisabledReason: disabledComposition.value.getCellDisabledReason,
        canDropExternal: props.canDropExternal,
      });
      if (!computedDrag) {
        if (externalDrag.value) externalDrag.value = null;
        return;
      }
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = computedDrag.state.allowed ? "copy" : "none";
      if (!sameExternalDragState(externalDrag.value, computedDrag.state)) {
        externalDrag.value = computedDrag.state;
      }
    };

    const onDragleave = (event: DragEvent) => {
      const next = event.relatedTarget;
      if (!(next instanceof Node && rootRef.value?.contains(next))) externalDrag.value = null;
    };

    const onDrop = (event: DragEvent) => {
      if (!props.onExternalDrop || editSession.value) return;
      const computedDrag = resolveExternalDrag(rootRef.value, event.target, event.dataTransfer, {
        layout: layout.value,
        externalDropDuration: props.externalDropDuration,
        isCellDisabled: disabledComposition.value.isCellDisabled,
        getCellDisabledReason: disabledComposition.value.getCellDisabledReason,
        canDropExternal: props.canDropExternal,
      });
      externalDrag.value = null;
      if (!computedDrag) return;
      event.preventDefault();
      if (computedDrag.state.allowed) props.onExternalDrop(computedDrag.payload);
    };

    const preventDefault = (event: Event) => event.preventDefault();

    return () => {
      editController.updateOptions(buildEditOptions());
      pinnedController.updateOptions(buildPinnedOptions());
      rangeController.updateOptions(buildRangeOptions());
      columnEditController.updateOptions(buildColumnEditOptions());

      const currentLayout = layout.value;
      const currentCollapsed = collapsed.value;
      const currentDisabled = disabledComposition.value.isCellDisabled;
      const currentNowInfo = nowInfo.value;
      const showNowHighlight = props.nowIndicator === "row";
      const rowCount = currentLayout.rows.length;
      const columnCount = currentLayout.columns.length;
      const isVirtual = virtual.value;
      virtualController.syncData(
        currentLayout.rows,
        columnCount,
        hasCustomColumnWidths.value,
        currentCollapsed.hiddenRows,
      );
      void virtualTick.value;
      const snap = virtualController.getSnapshot();
      const [first, last, firstColumn, lastColumn] = isVirtual ? snap.range : [0, rowCount, 0, columnCount];
      const allCards = isVirtual && snap.contentVaries;

      const editable = editController.isEditable();
      const pinnedEditable = pinnedController.isEditable();
      const colEditable = canResizeColumns.value || props.onColumnReorder !== undefined;
      const anyEditable = editable || pinnedEditable || colEditable;
      const colEdit = columnEditSnap.value;
      const session = editSession.value;
      const curPinnedSession = pinnedSession.value;
      const curMessages = resolvedMessages.value;
      const effectiveTimeColumnLabel = props.timeColumnLabel ?? curMessages.timeColumnLabel;
      const effectivePinnedTopLabel = props.pinnedTopLabel ?? curMessages.pinnedTopLabel;
      const { formatTime, formatTimeRange, parseTime } = resolvedTimeAdapter.value;
      const drag = computeDragPreview(session, layoutOptions.value, curMessages.batchItemsCount, formatTimeRange);
      const pinned = session ? session.placement : null;
      const curRange = rangeSession.value;
      const curExternal = externalDrag.value;
      const headerRows = currentLayout.headerRowCount;
      const topBandRows = hasPinnedTop.value ? 1 : 0;
      const topRows = headerRows + topBandRows;
      const footerSlot = slots["column-footer"] ?? slots.columnFooter;
      const hasFooter = Boolean(props.renderColumnFooter || footerSlot);
      const pinnedEdges = computePinnedColumnEdges(currentLayout.columns);
      const bodyRow = (rowIndex: number) => topRows + rowIndex + 1;
      const bodyColumn = (columnIndex: number) => columnIndex + 2;
      const footerGridRow = topRows + rowCount + 1;

      const headerByRow = Array.from({ length: headerRows }, (_, level) =>
        currentLayout.header.filter((cell) => cell.headerRow === level),
      );
      const currentHeaderMeta = headerMeta.value;
      const colHeaderSlot = slots["column-header"] ?? slots.columnHeader;
      const renderColHeader = (cell: HeaderCell, meta: ColumnHeaderMeta) =>
        colHeaderSlot
          ? colHeaderSlot({ cell, meta })
          : props.renderColumnHeader
            ? props.renderColumnHeader(cell, meta)
            : defaultRenderColumnHeader(cell, meta, curMessages.hiddenBarsLabel);
      const pinnedSlot = slots["pinned-top-item"] ?? slots.pinnedTopItem;
      const renderPinnedCard = (ctx: RenderPinnedTopItemContext<PinnedTopItem>) =>
        pinnedSlot ? pinnedSlot(ctx) : props.renderPinnedTopItem(ctx);
      const collapsedSlot = slots["collapsed-range"] ?? slots.collapsedRange;
      const renderCollapsed = (summary: CollapsedRangeSummary) =>
        collapsedSlot
          ? collapsedSlot({ range: summary })
          : props.renderCollapsedRange
            ? props.renderCollapsedRange(summary)
            : curMessages.collapsedRangeLabel(summary, formatTimeRange);
      const renderRowTime = (row: Row) =>
        slots.time ? slots.time({ row }) : props.renderTime ? props.renderTime(row) : formatTime(row.start);
      const getCellLabel =
        props.getCellLabel ?? ((cell: CellInfo, column: LeafColumn) => defaultGetCellLabel(cell, column, formatTime));
      const renderCardItem = (ctx: RenderItemContext<TimetableItem>) =>
        slots.item ? slots.item(ctx) : props.renderItem(ctx);

      const currentActive = active.value;
      const rowsToRender = computeRowsToRender(first, last, currentActive?.row, pinned?.row);
      const { cardsByCell, cardsByRow, bars } = placements.value;
      const itemsMap = itemById.value;
      const movable =
        props.onItemMove !== undefined ||
        props.onItemsMove !== undefined ||
        (hasPinnedTop.value && props.onItemMoveToPinnedTop !== undefined);
      const resizable = props.onItemResize !== undefined;
      const reorderable = props.onItemReorder !== undefined;
      const cardsFocusable = itemTargets.value;
      const isInteractive = interactive.value;
      const currentSelectedSet = selectedIdSet.value;
      const isSelectionEnabled = selectionEnabled.value;
      const draggingIds = session
        ? session.batchMembers && session.batchMembers.length > 1
          ? new Set(session.batchMembers.map((m) => m.item.id))
          : new Set([session.item.id])
        : new Set<string>();
      const pinnedCardsFocusable =
        props.onPinnedTopItemClick !== undefined ||
        props.onPinnedTopItemDoubleClick !== undefined ||
        props.onPinnedTopItemSchedule !== undefined ||
        props.onPinnedTopItemMove !== undefined;

      const bodyRows = rowsToRender.map((r) => {
        if (currentCollapsed.hiddenRows.has(r)) return null;
        const row = currentLayout.rows[r];
        if (!row) return null;
        const summary = currentCollapsed.byStartRow.get(row.index);
        const gridRow = bodyRow(row.index);
        const isActiveRow = currentActive?.row === row.index;
        if (summary) {
          const rangeKey = collapsedRangeKey(summary.rowStart, summary.rowEnd);
          return h(
            "div",
            { role: "row", class: "et-row et-row--collapsed", key: `c${row.index}`, "aria-rowindex": gridRow },
            [
              h(
                "div",
                {
                  role: "rowheader",
                  class: "et-time et-time--collapsed",
                  "data-row": row.index,
                  "aria-colindex": isVirtual ? 1 : undefined,
                  style: { gridRow, gridColumn: 1 },
                },
                formatTimeRange(summary.start, summary.end),
              ),
              h(
                "div",
                {
                  role: isInteractive ? "gridcell" : "cell",
                  class: "et-collapsed-cell",
                  "data-collapsed-range": rangeKey,
                  "aria-colindex": isVirtual ? 2 : undefined,
                  "aria-colspan": columnCount,
                  style: { gridRow, gridColumn: "2 / -1" },
                },
                [
                  h(
                    "button",
                    {
                      type: "button",
                      class: "et-collapsed-toggle",
                      "aria-expanded": "false",
                      tabindex: isInteractive ? (isActiveRow ? 0 : -1) : undefined,
                      "data-et-pos": isInteractive ? positionKey(row.index, 0, 0) : undefined,
                      onClick: () => {
                        const next = new Set(expandedKeys.value);
                        next.add(rangeKey);
                        expandedKeys.value = next;
                        if (isInteractive) focusPos.value = { row: row.index, column: 0, index: 0 };
                        props.onCollapsedRangeToggle?.(summary, true);
                        void nextTick().then(() => {
                          const cellTarget = rootRef.value?.querySelector<HTMLElement>(
                            `[data-et-pos="${positionKey(row.index, 0, 0)}"]`,
                          );
                          const timeHeader = rootRef.value?.querySelector<HTMLElement>(
                            `.et-time[data-row="${row.index}"]:not(.et-time--collapsed)`,
                          );
                          if (!cellTarget && timeHeader) timeHeader.tabIndex = -1;
                          (cellTarget ?? timeHeader)?.focus();
                        });
                      },
                    },
                    [renderCollapsed(summary)],
                  ),
                ],
              ),
            ],
          );
        }
        const isNow = row.index === nowRow.value;
        const activeColumn = isActiveRow && currentActive ? currentActive.column : -1;
        const activeIndex = isActiveRow && currentActive ? currentActive.index : -1;
        const pinColumn = pinned?.row === row.index ? pinned.columnIndex : -1;
        const outsideColumn = (c: number) => c >= 0 && (c < firstColumn || c >= lastColumn);
        const everyColumn =
          allCards || pinnedEdges.hasPinned || outsideColumn(activeColumn) || outsideColumn(pinColumn);
        const cells: VNode[] = [];
        let nextColumn = 0;

        for (let c = everyColumn ? 0 : firstColumn; c < (everyColumn ? columnCount : lastColumn); c++) {
          const column = currentLayout.columns[c];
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
          const lanes = currentLayout.barLanes[column.id] ?? 0;
          const info: CellInfo = { column: column.id, row: row.index, start: row.start, end: row.end };
          const disabled = currentDisabled?.(info, column) ?? false;
          const extraCellClass = props.cellClassName?.(info, column);
          const pinClasses = pinnedColumnClassNames(
            column.pinned,
            column.index === pinnedEdges.startEdgeIndex,
            column.index === pinnedEdges.endEdgeIndex,
          );
          const cellClasses = [
            "et-cell",
            column.pinned && `et-cell--pinned-${column.pinned}`,
            ...pinClasses,
            isNow && showNowHighlight && "et-cell--now",
            disabled && "et-cell--disabled",
            column.isCollapsedGroup && "et-cell--collapsed-group",
            extraCellClass,
          ]
            .filter(Boolean)
            .join(" ");
          const cellReorderPreview =
            session &&
            !session.outside &&
            session.reorderPreview?.row === row.index &&
            session.reorderPreview.columnIndex === column.index
              ? session.reorderPreview
              : null;

          if (isVirtual && column.index > nextColumn) {
            cells.push(
              h("div", {
                key: `gap${nextColumn}`,
                role: isInteractive ? "gridcell" : "cell",
                class: "et-gap",
                "aria-colindex": bodyColumn(nextColumn),
                "aria-colspan": column.index - nextColumn,
                style: {
                  gridRow,
                  gridColumn: `${bodyColumn(nextColumn)} / span ${column.index - nextColumn}`,
                },
              }),
            );
          }
          nextColumn = column.index + 1;

          const hasCellTargets = cellTargets.value;
          const isActiveCell = c === activeColumn;
          const tabIndexOf = (index: number) => (isActiveCell && index === activeIndex ? 0 : -1);
          const focusSelf = isInteractive && targetCount(cellCards.length, hasCellTargets, cardsFocusable) === 0;
          const cardOffset = hasCellTargets ? 1 : 0;

          const cellChildren: VNodeChild[] = [];
          if (hasCellTargets) {
            cellChildren.push(
              h("button", {
                type: "button",
                class: "et-cell-hit",
                "aria-label": getCellLabel(info, column),
                "aria-disabled": disabled ? "true" : undefined,
                tabindex: tabIndexOf(0),
                "data-et-pos": positionKey(row.index, c, 0),
                onClick: () => {
                  if (!disabled) props.onCellClick?.(info);
                },
                onDblclick: props.onCellDoubleClick
                  ? () => {
                      if (!disabled) props.onCellDoubleClick?.(info);
                    }
                  : undefined,
              }),
            );
          }

          const currentLinked = linkedItemId.value;
          const currentActiveId = props.activeItemId;
          const cardListItems: VNode[] = [];
          for (let line = 0; line < cellCards.length; line++) {
            const placement = cellCards[line];
            if (!placement) continue;
            const item = itemsMap.get(placement.itemId);
            if (!item) continue;
            const isSelected = currentSelectedSet.has(placement.itemId);
            const classes = ["et-card"];
            if (!placement.isFirst) classes.push("et-card--continued");
            if (!placement.isLast) classes.push("et-card--continues");
            if (currentLinked === placement.itemId) classes.push("et-card--linked");
            if (currentActiveId === placement.itemId) classes.push("et-card--active");
            const isActiveItem = currentActiveId === placement.itemId;
            const groupLinked = isGroupLinked(item);
            if (groupLinked) {
              classes.push("et-card--group-linked");
              classes.push("et-card--linked");
            }
            if (isActiveItem && activeGroupId.value !== undefined) {
              classes.push("et-card--linked");
            }
            if (isSelected) classes.push("et-card--selected");
            const extra = props.itemClassName?.(item);
            if (extra) classes.push(extra);
            const { canMove, canReorder, canResizeStart, canResizeEnd } = computeCardCapabilities(
              placement,
              item,
              movable,
              resizable,
              props.resizeEdges,
              props.canDragItem,
              reorderable,
              cellCards.length,
            );
            if (canResizeStart && canResizeEnd) classes.push("et-card--resize-both");
            if (draggingIds.has(placement.itemId)) classes.push("et-card--dragging");

            const { bufferBefore, bufferAfter } = placement;
            const cardAttrs = {
              class: classes.join(" "),
              "data-item": placement.itemId,
              "data-line": placement.line,
              "data-selected": isSelected ? "" : undefined,
              "data-group-linked": groupLinked ? "true" : undefined,
              "data-buffer-before": bufferBefore,
              "data-buffer-after": bufferAfter,
            };
            const content: VNodeChild[] = [
              bufferBefore === undefined
                ? null
                : h(
                    "span",
                    { "aria-hidden": "true", class: "et-card-buffer et-card-buffer--before" },
                    `-${bufferBefore}m`,
                  ),
              h("span", { class: "et-sr-only" }, [
                `${timeRange(item, formatTimeRange, parseTime)} `,
                bufferBefore === undefined ? null : `${bufferBefore} minutes of buffer before. `,
                bufferAfter === undefined ? null : `${bufferAfter} minutes of buffer after. `,
              ]),
              renderCardItem({ item, placement }),
              bufferAfter === undefined
                ? null
                : h(
                    "span",
                    { "aria-hidden": "true", class: "et-card-buffer et-card-buffer--after" },
                    `+${bufferAfter}m`,
                  ),
            ];

            let cardVNode: VNode;
            if (cardsFocusable) {
              const cardChildren: VNodeChild[] = [];
              if (canResizeStart) {
                cardChildren.push(
                  h("span", {
                    class: "et-resize-handle et-resize-handle--start",
                    "data-et-resize": "start",
                    "aria-hidden": "true",
                  }),
                );
              }
              cardChildren.push(...content);
              if (canResizeEnd) {
                cardChildren.push(
                  h("span", {
                    class: "et-resize-handle et-resize-handle--end",
                    "data-et-resize": "end",
                    "aria-hidden": "true",
                  }),
                );
              }
              cardVNode = h(
                "button",
                {
                  type: "button",
                  ...cardAttrs,
                  "aria-pressed": isSelectionEnabled ? (isSelected ? "true" : "false") : undefined,
                  "data-et-draggable": canMove || canReorder ? "" : undefined,
                  "aria-describedby":
                    canMove || canReorder || canResizeStart || canResizeEnd ? describedById : undefined,
                  tabindex: tabIndexOf(cardOffset + line),
                  "data-et-pos": positionKey(row.index, c, cardOffset + line),
                  onClick: (event: MouseEvent) => {
                    const via = event.detail === 0 ? "keyboard" : "pointer";
                    if (props.onSelectionChange) {
                      if (event.shiftKey) {
                        applySelection("range", placement.itemId, item, placement, via, event.ctrlKey || event.metaKey);
                        return;
                      }
                      if (event.ctrlKey || event.metaKey) {
                        applySelection("toggle", placement.itemId, item, placement, via);
                        return;
                      }
                      applySelection("replace", placement.itemId, item, placement, via);
                    }
                    const target = event.currentTarget as HTMLElement;
                    props.onItemClick?.(item, placement, {
                      anchor: target,
                      point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
                      via,
                    });
                  },
                  onDblclick: props.onItemDoubleClick
                    ? (event: MouseEvent) => {
                        if (event.target instanceof Element && event.target.closest("[data-et-resize]")) return;
                        const target = event.currentTarget as HTMLElement;
                        props.onItemDoubleClick?.(item, placement, {
                          anchor: target,
                          point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
                          via: event.detail === 0 ? "keyboard" : "pointer",
                        });
                      }
                    : undefined,
                },
                cardChildren,
              );
            } else {
              cardVNode = h("div", cardAttrs, content);
            }
            cardListItems.push(
              h(
                "div",
                {
                  key: `${placement.itemId}:${placement.row}`,
                  role: "listitem",
                  class: "et-card-item",
                  "aria-posinset": line + 1,
                  "aria-setsize": cellCards.length,
                },
                [cardVNode],
              ),
            );
          }
          if (cardListItems.length > 0) {
            cellChildren.push(h("div", { role: "list", class: "et-card-list" }, cardListItems));
          }

          if (cellReorderPreview) {
            cellChildren.push(
              h(
                "div",
                {
                  class: ["et-drop-line", !cellReorderPreview.allowed && "et-drop-line--refused"]
                    .filter(Boolean)
                    .join(" "),
                  "aria-hidden": "true",
                  "data-gap": cellReorderPreview.gap,
                  style: {
                    "--et-drop-line-index": String(cellReorderPreview.gap),
                    ...(cellReorderPreview.top === undefined
                      ? {}
                      : { "--et-drop-line-top": `${cellReorderPreview.top}px` }),
                  },
                },
                !cellReorderPreview.allowed && cellReorderPreview.reason
                  ? [
                      h("span", { class: "et-drop-line-label" }, [
                        h("span", { class: "et-drop-reason" }, cellReorderPreview.reason),
                      ]),
                    ]
                  : [],
              ),
            );
          }

          cells.push(
            h(
              "div",
              {
                key: column.id,
                role: isInteractive ? "gridcell" : "cell",
                class: cellClasses,
                "aria-current": isNow ? "time" : undefined,
                "aria-disabled": disabled ? "true" : undefined,
                tabindex: focusSelf ? tabIndexOf(0) : undefined,
                "data-et-pos": focusSelf ? positionKey(row.index, c, 0) : undefined,
                "data-column": column.id,
                "data-pinned": column.pinned,
                "data-row": row.index,
                "data-disabled": disabled ? "" : undefined,
                "aria-colindex": isVirtual ? column.index + 2 : undefined,
                style: {
                  gridRow,
                  gridColumn: column.index + 2,
                  "--et-lines": row.lines,
                  "--et-bar-lanes": lanes,
                  ...(column.pinned === "start"
                    ? { insetInlineStart: `var(--_et-pin-start-${column.index}, var(--_et-time-width))` }
                    : column.pinned === "end"
                      ? { insetInlineEnd: `var(--_et-pin-end-${column.index}, 0px)` }
                      : {}),
                },
              },
              cellChildren,
            ),
          );
        }

        return h("div", { role: "row", class: "et-row", key: `r${row.index}`, "aria-rowindex": gridRow }, [
          h(
            "div",
            {
              role: "rowheader",
              class: isNow ? "et-time et-time--now" : "et-time",
              "aria-current": isNow ? "time" : undefined,
              "data-row": row.index,
              "aria-colindex": isVirtual ? 1 : undefined,
              style: { gridRow, gridColumn: 1 },
            },
            [renderRowTime(row)],
          ),
          ...cells,
        ]);
      });

      const barLinked = linkedItemId.value;
      const barActive = props.activeItemId;
      const barNodes = bars
        .filter((p) => {
          const isPinned = currentLayout.columns[p.columnIndex]?.pinned !== undefined;
          return (
            p.rowEnd >= first &&
            p.rowStart < last &&
            (isPinned || (p.columnIndex >= firstColumn && p.columnIndex < lastColumn))
          );
        })
        .map((p) => {
          const col = currentLayout.columns[p.columnIndex];
          const item = itemsMap.get(p.itemId);
          const extra = item ? props.itemClassName?.(item) : undefined;
          const groupLinked = item !== undefined && isGroupLinked(item);
          const barClasses = [
            "et-bar",
            col?.pinned && `et-bar--pinned-${col.pinned}`,
            barLinked === p.itemId && "et-bar--linked",
            barActive === p.itemId && "et-bar--active",
            groupLinked && "et-bar--group-linked",
            currentSelectedSet.has(p.itemId) && "et-bar--selected",
            extra,
          ]
            .filter(Boolean)
            .join(" ");
          return h("div", {
            key: `bar:${p.itemId}:${p.column}:${p.carriedOver ? "next" : "same"}`,
            class: barClasses,
            "aria-hidden": "true",
            "data-item": p.itemId,
            "data-carried-over": p.carriedOver ? "" : undefined,
            "data-group-linked": groupLinked ? "true" : undefined,
            style: {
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
            },
          });
        });

      const dragNodes = drag
        ? drag.segments.map((seg, i) =>
            h(
              "div",
              {
                key: `${seg.columnIndex}:${seg.rowStart}:${seg.rowEnd}:${seg.carriedOver}:${i}`,
                class: ["et-drop", !drag.allowed && "et-drop--refused", seg.carriedOver && "et-drop--continued"]
                  .filter(Boolean)
                  .join(" "),
                "aria-hidden": "true",
                style: {
                  gridRow: `${bodyRow(seg.rowStart)} / ${bodyRow(seg.rowEnd) + 1}`,
                  gridColumn: bodyColumn(seg.columnIndex),
                },
              },
              i === drag.labelIndex
                ? [
                    h(
                      "span",
                      {
                        ref: dropAnchorRef,
                        class: "et-drop-label",
                      },
                      [
                        drag.label,
                        !drag.allowed && drag.reason
                          ? h("span", { class: "et-drop-reason" }, ` · ${drag.reason}`)
                          : null,
                      ],
                    ),
                  ]
                : [],
            ),
          )
        : [];

      const pinnedScheduleNode =
        !drag &&
        curPinnedSession &&
        !curPinnedSession.outside &&
        curPinnedSession.schedule &&
        curPinnedSession.scheduleRowEnd !== null
          ? [
              h(
                "div",
                {
                  class: ["et-drop", !curPinnedSession.allowed && "et-drop--refused"].filter(Boolean).join(" "),
                  "aria-hidden": "true",
                  style: {
                    gridRow: `${bodyRow(curPinnedSession.schedule.row)} / ${bodyRow(curPinnedSession.scheduleRowEnd) + 1}`,
                    gridColumn: bodyColumn(curPinnedSession.schedule.columnIndex),
                  },
                },
                [
                  h("span", { ref: dropAnchorRef, class: "et-drop-label" }, [
                    formatTimeRange(curPinnedSession.schedule.start, curPinnedSession.schedule.end),
                    !curPinnedSession.allowed && curPinnedSession.reason
                      ? h("span", { class: "et-drop-reason" }, ` · ${curPinnedSession.reason}`)
                      : null,
                  ]),
                ],
              ),
            ]
          : [];

      const externalNode =
        !drag && !curPinnedSession && curExternal
          ? [
              h(
                "div",
                {
                  class: ["et-drop", !curExternal.allowed && "et-drop--refused"].filter(Boolean).join(" "),
                  "aria-hidden": "true",
                  style: {
                    gridRow: `${bodyRow(curExternal.rowStart)} / ${bodyRow(curExternal.rowEnd) + 1}`,
                    gridColumn: bodyColumn(curExternal.columnIndex),
                  },
                },
                [
                  h("span", { class: "et-drop-label" }, [
                    formatTimeRange(curExternal.start, curExternal.end),
                    !curExternal.allowed && curExternal.reason
                      ? h("span", { class: "et-drop-reason" }, ` · ${curExternal.reason}`)
                      : null,
                  ]),
                ],
              ),
            ]
          : [];

      const selectNode =
        curRange && !curRange.outside
          ? [
              h(
                "div",
                {
                  class: ["et-select", !curRange.allowed && "et-select--refused"].filter(Boolean).join(" "),
                  "aria-hidden": "true",
                  style: {
                    gridRow: `${bodyRow(curRange.startRow)} / ${bodyRow(curRange.endRow) + 1}`,
                    gridColumn: bodyColumn(curRange.columnIndex),
                  },
                },
                [
                  h("span", { class: "et-select-label" }, [
                    formatTimeRange(curRange.start, curRange.end),
                    !curRange.allowed && curRange.reason
                      ? h("span", { class: "et-drop-reason" }, ` · ${curRange.reason}`)
                      : null,
                  ]),
                ],
              ),
            ]
          : [];

      const findNodes =
        isVirtual && props.findInPage && findReady.value
          ? buildFindRowEntries(
              currentLayout,
              first,
              last,
              firstColumn,
              lastColumn,
              allCards,
              cardsByRow,
              itemsMap,
              props.getItemText,
              topBandRows,
            ).map((entry) =>
              h(
                "div",
                {
                  key: `f${entry.row.index}`,
                  ref: armFind,
                  class: "et-find",
                  "data-row": entry.row.index,
                  style: { gridRow: entry.gridRow },
                },
                [
                  !entry.rendered ? h("div", { style: { gridColumn: 1 } }, formatTime(entry.row.start)) : null,
                  ...entry.byColumn.map(([column, text]) =>
                    h("div", { key: column, style: { gridColumn: column + 2 } }, text),
                  ),
                ],
              ),
            )
          : [];

      const pinnedTopRowNode = hasPinnedTop.value
        ? [
            h(
              "div",
              { role: "row", class: "et-row et-row--pinned-top", key: "pinned-top", "aria-rowindex": headerRows + 1 },
              [
                h(
                  "div",
                  {
                    role: "rowheader",
                    class: "et-pinned-label",
                    "aria-colindex": isVirtual ? 1 : undefined,
                    style: { gridRow: headerRows + 1, gridColumn: 1 },
                  },
                  effectivePinnedTopLabel,
                ),
                ...currentLayout.columns.map((col) => {
                  const colItems = pinnedTopGroup.value?.itemsByColumn.get(col.id) ?? [];
                  const bodyDrop = Boolean(session && !session.outside && session.pinnedTopColumn === col.index);
                  const pinnedDrop = Boolean(
                    curPinnedSession && !curPinnedSession.outside && curPinnedSession.targetPinnedColumn === col.index,
                  );
                  const isDropTarget = bodyDrop || pinnedDrop;
                  const dropAllowed = bodyDrop
                    ? Boolean(session?.allowed)
                    : pinnedDrop
                      ? Boolean(curPinnedSession?.allowed)
                      : true;
                  const dropReason = bodyDrop ? session?.reason : pinnedDrop ? curPinnedSession?.reason : undefined;
                  const reorderPreview =
                    curPinnedSession &&
                    !curPinnedSession.outside &&
                    curPinnedSession.pinnedReorderPreview?.columnIndex === col.index
                      ? curPinnedSession.pinnedReorderPreview
                      : null;
                  const pinClasses = pinnedColumnClassNames(
                    col.pinned,
                    col.index === pinnedEdges.startEdgeIndex,
                    col.index === pinnedEdges.endEdgeIndex,
                  );
                  return h(
                    "div",
                    {
                      key: col.id,
                      role: isInteractive ? "gridcell" : "cell",
                      class: [
                        "et-pinned-cell",
                        col.pinned && `et-pinned-cell--pinned-${col.pinned}`,
                        ...pinClasses,
                        isDropTarget && (dropAllowed ? "et-pinned-cell--drop" : "et-pinned-cell--drop-refused"),
                      ]
                        .filter(Boolean)
                        .join(" "),
                      "data-pinned-column": col.id,
                      "data-pinned": col.pinned,
                      "aria-colindex": isVirtual ? bodyColumn(col.index) : undefined,
                      style: {
                        gridRow: headerRows + 1,
                        gridColumn: bodyColumn(col.index),
                        ...(col.pinned === "start"
                          ? { insetInlineStart: `var(--_et-pin-start-${col.index}, var(--_et-time-width))` }
                          : col.pinned === "end"
                            ? { insetInlineEnd: `var(--_et-pin-end-${col.index}, 0px)` }
                            : {}),
                      },
                    },
                    [
                      props.onPinnedTopCellClick
                        ? h("button", {
                            type: "button",
                            class: "et-cell-hit",
                            "aria-label": `${effectivePinnedTopLabel}, ${col.label}`,
                            onClick: () => props.onPinnedTopCellClick?.(col),
                          })
                        : null,
                      colItems.length > 0
                        ? h(
                            "div",
                            { role: "list", class: "et-card-list" },
                            colItems.map((pItem, idx) => {
                              const extra = props.pinnedTopItemClassName?.(pItem);
                              const groupLinked = isGroupLinked(pItem);
                              const cardClasses = [
                                "et-card",
                                "et-pinned-card",
                                props.activeItemId === pItem.id && "et-card--active",
                                curPinnedSession?.item.id === pItem.id && "et-card--dragging",
                                groupLinked && "et-card--group-linked",
                                extra,
                              ]
                                .filter(Boolean)
                                .join(" ");
                              const content = renderPinnedCard({ item: pItem, column: col, index: idx });
                              const pinnedCardAttrs = {
                                class: cardClasses,
                                "data-pinned-item": pItem.id,
                                "data-group-linked": groupLinked ? "true" : undefined,
                              };
                              const inner = pinnedCardsFocusable
                                ? h(
                                    "button",
                                    {
                                      type: "button",
                                      ...pinnedCardAttrs,
                                      "data-et-pinned-draggable": pinnedEditable ? "" : undefined,
                                      "aria-describedby": pinnedEditable ? describedById : undefined,
                                      onClick: props.onPinnedTopItemClick
                                        ? (event: MouseEvent) =>
                                            props.onPinnedTopItemClick?.(pItem, {
                                              anchor: event.currentTarget as HTMLElement,
                                              point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
                                              via: event.detail === 0 ? "keyboard" : "pointer",
                                            })
                                        : undefined,
                                      onDblclick: props.onPinnedTopItemDoubleClick
                                        ? (event: MouseEvent) =>
                                            props.onPinnedTopItemDoubleClick?.(pItem, {
                                              anchor: event.currentTarget as HTMLElement,
                                              point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
                                              via: event.detail === 0 ? "keyboard" : "pointer",
                                            })
                                        : undefined,
                                    },
                                    [content],
                                  )
                                : h("div", pinnedCardAttrs, [content]);
                              return h(
                                "div",
                                {
                                  key: pItem.id,
                                  role: "listitem",
                                  class: "et-card-item",
                                  "aria-posinset": idx + 1,
                                  "aria-setsize": colItems.length,
                                },
                                [inner],
                              );
                            }),
                          )
                        : null,
                      isDropTarget && !dropAllowed && dropReason
                        ? h("span", { class: "et-pinned-drop-label" }, [
                            h("span", { class: "et-drop-reason" }, dropReason),
                          ])
                        : null,
                      reorderPreview
                        ? h(
                            "div",
                            {
                              class: ["et-drop-line", !reorderPreview.allowed && "et-drop-line--refused"]
                                .filter(Boolean)
                                .join(" "),
                              "aria-hidden": "true",
                              "data-gap": reorderPreview.gap,
                              style: {
                                "--et-drop-line-index": reorderPreview.gap,
                                ...(reorderPreview.top === undefined
                                  ? {}
                                  : { "--et-drop-line-top": `${reorderPreview.top}px` }),
                              },
                            },
                            !reorderPreview.allowed && reorderPreview.reason
                              ? [
                                  h("span", { class: "et-drop-line-label" }, [
                                    h("span", { class: "et-drop-reason" }, reorderPreview.reason),
                                  ]),
                                ]
                              : [],
                          )
                        : null,
                    ],
                  );
                }),
              ],
            ),
          ]
        : [];

      const bgRangeNodes = resolvedRanges.value.bands
        .filter((band) => {
          if (
            !(
              band.rowEnd >= first &&
              band.rowStart < last &&
              band.columnIndex >= firstColumn &&
              band.columnIndex < lastColumn
            )
          ) {
            return false;
          }
          const owner = currentCollapsed.ownerByRow.get(band.rowStart);
          return !(owner !== undefined && currentCollapsed.ownerByRow.get(band.rowEnd) === owner);
        })
        .map((band) =>
          h(
            "div",
            {
              key: `bg:${band.key}`,
              class: ["et-bg-range", `et-bg-range--${band.kind}`, band.className].filter(Boolean).join(" "),
              "aria-hidden": "true",
              "data-range-kind": band.kind,
              "data-range-id": band.id,
              style: {
                gridRow: `${bodyRow(band.rowStart)} / ${bodyRow(band.rowEnd) + 1}`,
                gridColumn: bodyColumn(band.columnIndex),
              },
            },
            band.label ? [h("span", { class: "et-bg-range-label" }, band.label)] : [],
          ),
        );

      const nowLineNode =
        props.nowIndicator === "line" && currentNowInfo !== null && rowsToRender.includes(currentNowInfo.row)
          ? [
              h("div", {
                key: "now-line",
                class: "et-now-line",
                "aria-hidden": "true",
                "data-now-row": currentNowInfo.row,
                style: {
                  gridRow: bodyRow(currentNowInfo.row),
                  "--et-now-offset": `${(currentNowInfo.offset * 100).toFixed(4)}%`,
                },
              }),
            ]
          : [];

      const widthOverrides = colEdit.resizing
        ? new Map([[colEdit.resizing.columnId, colEdit.resizing.width]])
        : undefined;
      const colStyles = buildGridColumnStyles(currentLayout.columns, hasCustomColumnWidths.value, widthOverrides);
      const nonVirtualTracks =
        currentCollapsed.hiddenRows.size > 0
          ? bodyRowTracks(currentLayout.rows, 0, rowCount, undefined, currentCollapsed.hiddenRows)
          : `repeat(${rowCount}, auto)`;
      const gridStyle = {
        ...colStyles,
        "grid-template-rows": `repeat(${topRows}, auto) ${isVirtual ? snap.tracks : nonVirtualTracks}${hasFooter ? " auto" : ""}`,
      };

      const { class: attrClass, style: attrStyle, "aria-label": ariaLabel, ...restAttrs } = attrs;

      const rootClasses = [
        "et",
        `et--${props.mode}`,
        isVirtual && "et--virtual",
        anyEditable && "et--editable",
        colEdit.resizing && "et--col-resizing",
        colEdit.reordering && "et--col-reordering",
        (session || curPinnedSession) && "et--dragging",
        session && `et--${session.kind}`,
        curPinnedSession && "et--move",
        session?.kind === "resize" && (session.edge === "start" ? "et--resize-start" : "et--resize-end"),
        curRange && "et--selecting",
        curExternal && "et--external-dragging",
        ((session && (!session.allowed || session.outside)) ||
          (curPinnedSession && (!curPinnedSession.allowed || curPinnedSession.outside)) ||
          (curRange && (!curRange.allowed || curRange.outside)) ||
          (curExternal && !curExternal.allowed)) &&
          "et--drop-refused",
        (props.responsive === "snap" || props.responsive === "compact") && "et--snap-columns",
        props.responsive === "compact" && "et--compact-mobile",
        attrClass,
      ];

      const grid = h(
        "div",
        {
          ...restAttrs,
          ref: rootRef,
          class: rootClasses,
          style: [attrStyle, gridStyle],
          role: isInteractive ? "grid" : "table",
          "aria-multiselectable": isInteractive && props.onSelectionChange !== undefined ? "true" : undefined,
          "aria-label": typeof ariaLabel === "string" ? ariaLabel : curMessages.tableLabel,
          "aria-rowcount": topRows + rowCount + (hasFooter ? 1 : 0),
          "aria-colcount": columnCount + 1,
          onClick: props.onSelectionChange ? onRootClick : undefined,
          onKeydown: isInteractive || pinnedEditable || colEditable ? onKeydown : undefined,
          onKeyup:
            anyEditable || props.onRangeSelect
              ? (event: KeyboardEvent) => {
                  editController.onKeyUp(event);
                  pinnedController.onKeyUp(event);
                  rangeController.onKeyUp(event);
                }
              : undefined,
          onFocusin: isInteractive || hasPinnedTop.value ? onFocusin : undefined,
          onFocusout: isInteractive || anyEditable || hasPinnedTop.value ? onFocusout : undefined,
          onPointerover,
          onPointerout,
          onPointerleave,
          onPointerdown:
            anyEditable || props.onItemContextMenu || props.onRangeSelect
              ? (event: PointerEvent) => {
                  columnEditController.onPointerDown(event);
                  pinnedController.onPointerDown(event);
                  editController.onPointerDown(event);
                  rangeController.onPointerDown(event);
                }
              : undefined,
          onClickCapture: anyEditable || props.onItemContextMenu || props.onRangeSelect ? onClickCapture : undefined,
          onContextmenu: props.onItemContextMenu || editable ? onContextmenu : undefined,
          onDragstart: anyEditable ? preventDefault : undefined,
          onDragover: props.onExternalDrop ? onDragover : undefined,
          onDragleave: props.onExternalDrop ? onDragleave : undefined,
          onDrop: props.onExternalDrop ? onDrop : undefined,
        },
        [
          ...headerByRow.map((cells, level) =>
            h("div", { role: "row", class: "et-row", key: `h${level}`, "aria-rowindex": level + 1 }, [
              level === 0
                ? h(
                    "div",
                    {
                      ref: cornerRef,
                      class: "et-corner",
                      role: "columnheader",
                      "aria-rowspan": headerRows > 1 ? headerRows : undefined,
                      "aria-colindex": isVirtual ? 1 : undefined,
                      style: { gridRow: `1 / span ${headerRows}`, gridColumn: 1 },
                    },
                    [h("span", { class: "et-sr-only" }, effectiveTimeColumnLabel)],
                  )
                : null,
              ...cells.map((cell) => {
                const meta = currentHeaderMeta.get(cell.id) ?? EMPTY_HEADER_META;
                const endColIndex = cell.columnStart + cell.columnSpan - 1;
                const pinClasses = pinnedColumnClassNames(
                  cell.pinned,
                  cell.pinned === "start" && endColIndex === pinnedEdges.startEdgeIndex,
                  cell.pinned === "end" && cell.columnStart === pinnedEdges.endEdgeIndex,
                );
                const leafCol = cell.isLeaf ? currentLayout.columns[cell.columnStart] : undefined;
                const canReorderCol =
                  cell.isLeaf &&
                  props.onColumnReorder !== undefined &&
                  (findReorderableSiblings(currentLayout.columns, cell.id)?.siblings.length ?? 0) > 1;
                const canResizeCol = cell.isLeaf && canResizeColumns.value;
                const isDraggingCol = colEdit.reordering?.columnId === cell.id;
                const dropLine =
                  colEdit.reordering?.preview?.targetColumnIndex === cell.columnStart
                    ? colEdit.reordering.preview
                    : null;
                const currentResizingWidth =
                  colEdit.resizing?.columnId === cell.id ? colEdit.resizing.width : undefined;
                const currentWidth = Math.round(
                  currentResizingWidth ?? (typeof leafCol?.width === "number" ? leafCol.width : 144),
                );
                const headerClasses = [
                  "et-header",
                  cell.isLeaf ? "et-header--leaf" : "et-header--group",
                  cell.pinned && `et-header--pinned-${cell.pinned}`,
                  ...pinClasses,
                  cell.collapsible && "et-header--collapsible",
                  cell.collapsed && "et-header--collapsed-group",
                  props.onHeaderClick && "et-header--clickable",
                  canReorderCol && "et-header--reorderable",
                  isDraggingCol && "et-header--dragging",
                ]
                  .filter(Boolean)
                  .join(" ");
                const headerContent = renderColHeader(cell, meta);
                const headerBody = props.onHeaderClick
                  ? h(
                      "button",
                      {
                        type: "button",
                        class: "et-header-button",
                        onClick: (event: MouseEvent) => {
                          props.onHeaderClick?.(cell, {
                            anchor: event.currentTarget as HTMLElement,
                            point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
                            via: event.detail === 0 ? "keyboard" : "pointer",
                            meta,
                          });
                        },
                      },
                      [headerContent],
                    )
                  : headerContent;
                return h(
                  "div",
                  {
                    key: cell.id,
                    role: "columnheader",
                    class: headerClasses,
                    "data-column": cell.id,
                    "data-pinned": cell.pinned,
                    "data-collapsed-group": cell.collapsed ? "true" : undefined,
                    "data-et-col-index": cell.isLeaf ? cell.columnStart : undefined,
                    "data-et-col-reorder": canReorderCol ? cell.id : undefined,
                    "data-et-header-row": headerRows > 1 && cell.rowSpan === 1 ? cell.headerRow : undefined,
                    tabindex: canReorderCol && !props.onHeaderClick ? 0 : undefined,
                    "aria-colindex": isVirtual ? bodyColumn(cell.columnStart) : undefined,
                    "aria-colspan": cell.columnSpan > 1 ? cell.columnSpan : undefined,
                    "aria-rowspan": cell.rowSpan > 1 ? cell.rowSpan : undefined,
                    style: {
                      gridRow: `${cell.headerRow + 1} / span ${cell.rowSpan}`,
                      gridColumn: `${bodyColumn(cell.columnStart)} / span ${cell.columnSpan}`,
                      ...(cell.headerRow > 0 ? { top: `var(--_et-header-top-${cell.headerRow}, 0px)` } : {}),
                      ...(cell.pinned === "start"
                        ? { insetInlineStart: `var(--_et-pin-start-${cell.columnStart}, var(--_et-time-width))` }
                        : cell.pinned === "end"
                          ? { insetInlineEnd: `var(--_et-pin-end-${endColIndex}, 0px)` }
                          : {}),
                    },
                  },
                  [
                    cell.collapsible
                      ? h("span", { class: "et-header-collapse" }, [
                          headerBody,
                          h("button", {
                            type: "button",
                            class: "et-header-collapse-btn",
                            "aria-expanded": !cell.collapsed,
                            "aria-label": cell.collapsed
                              ? curMessages.expandGroupLabel(cell.label, cell.collapsedChildCount ?? 0)
                              : curMessages.collapseGroupLabel(cell.label),
                            onClick: () => toggleCollapsedGroup(cell.id),
                          }),
                          cell.collapsed
                            ? h(
                                "span",
                                { class: "et-header-collapse-count", "aria-hidden": "true" },
                                cell.collapsedChildCount,
                              )
                            : null,
                        ])
                      : headerBody,
                    canResizeCol
                      ? h("span", {
                          class: "et-col-resize-handle",
                          "data-et-col-resize": cell.id,
                          role: "separator",
                          "aria-orientation": "vertical",
                          "aria-label": curMessages.resizeColumnLabel(cell.label),
                          "aria-valuemin":
                            typeof leafCol?.minWidth === "number"
                              ? Math.max(1, Math.round(leafCol.minWidth))
                              : DEFAULT_COLUMN_RESIZE_MIN,
                          "aria-valuenow": currentWidth,
                          "aria-valuemax": Math.max(1200, currentWidth),
                          tabindex: 0,
                        })
                      : null,
                    dropLine
                      ? h("span", {
                          class: [
                            "et-col-drop-line",
                            `et-col-drop-line--${dropLine.edge}`,
                            !dropLine.allowed && "et-col-drop-line--refused",
                          ]
                            .filter(Boolean)
                            .join(" "),
                          "aria-hidden": "true",
                        })
                      : null,
                  ],
                );
              }),
            ]),
          ),
          ...pinnedTopRowNode,
          ...bgRangeNodes,
          ...bodyRows,
          ...barNodes,
          ...nowLineNode,
          ...dragNodes,
          ...pinnedScheduleNode,
          ...externalNode,
          ...selectNode,
          ...findNodes,
          ...(hasFooter
            ? [
                h("div", { role: "row", class: "et-row et-row--footer", "aria-rowindex": footerGridRow }, [
                  h(
                    "div",
                    {
                      role: "rowheader",
                      class: "et-footer-label",
                      "aria-colindex": isVirtual ? 1 : undefined,
                      style: { gridRow: footerGridRow, gridColumn: 1 },
                    },
                    props.columnFooterLabel
                      ? [props.columnFooterLabel]
                      : [h("span", { class: "et-sr-only" }, curMessages.columnFooterLabel)],
                  ),
                  ...currentLayout.columns.map((col) => {
                    const meta = currentHeaderMeta.get(col.id) ?? EMPTY_HEADER_META;
                    const pinClasses = pinnedColumnClassNames(
                      col.pinned,
                      col.index === pinnedEdges.startEdgeIndex,
                      col.index === pinnedEdges.endEdgeIndex,
                    );
                    const footerContent = footerSlot
                      ? footerSlot({ column: col, meta })
                      : props.renderColumnFooter?.(col, meta);
                    return h(
                      "div",
                      {
                        key: col.id,
                        role: isInteractive ? "gridcell" : "cell",
                        class: ["et-footer-cell", col.pinned && `et-footer-cell--pinned-${col.pinned}`, ...pinClasses]
                          .filter(Boolean)
                          .join(" "),
                        "data-footer-column": col.id,
                        "data-pinned": col.pinned,
                        "aria-colindex": isVirtual ? bodyColumn(col.index) : undefined,
                        style: {
                          gridRow: footerGridRow,
                          gridColumn: bodyColumn(col.index),
                          ...(col.pinned === "start"
                            ? { insetInlineStart: `var(--_et-pin-start-${col.index}, var(--_et-time-width))` }
                            : col.pinned === "end"
                              ? { insetInlineEnd: `var(--_et-pin-end-${col.index}, 0px)` }
                              : {}),
                        },
                      },
                      [footerContent],
                    );
                  }),
                ]),
              ]
            : []),
          isVirtual
            ? h("div", {
                ref: probeRef,
                class: "et-probe",
                "aria-hidden": "true",
              })
            : null,
        ],
      );

      if (!anyEditable && !props.onRangeSelect) return grid;
      return [
        grid,
        h("div", { class: "et-sr-only" }, [
          h("div", { role: "status", "aria-live": "polite", "aria-atomic": "true" }, liveText.value),
          editable || pinnedEditable
            ? h("div", { id: describedById }, [
                editController.getInstructions() ||
                  (props.getDragMessage ?? curMessages.dragMessage)({
                    type: "instructions",
                    kind: "move",
                    item: null,
                    candidate: null,
                    allowed: true,
                    column: undefined,
                    label: "",
                  }),
              ])
            : null,
        ]),
      ];
    };
  },
});

export type ElasticTimetableComponent = DefineSetupFnComponent<
  ElasticTimetableProps<TimetableItem, PinnedTopItem>,
  Record<never, never>,
  SlotsType<ElasticTimetableSlots<TimetableItem, PinnedTopItem>>,
  ElasticTimetableProps<TimetableItem, PinnedTopItem> & PublicProps & HTMLAttributes,
  PublicProps
>;

export const ElasticTimetable = ElasticTimetableImpl as unknown as ElasticTimetableComponent;

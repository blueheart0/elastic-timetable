import {
  type CardPlacement,
  type CellInfo,
  type ColumnDef,
  type ColumnHeaderMeta,
  computeLayout,
  DEFAULT_VIRTUALIZE_THRESHOLD,
  type DragMessage,
  type DropResult,
  type EditKind,
  type ElasticTimetableHandle,
  type ExternalDropEvent,
  formatMinutes,
  type HeaderActionInfo,
  type HeaderCell,
  type ItemActionInfo,
  type ItemChangeEvent,
  type ItemReorderEvent,
  type LayoutOptions,
  type LeafColumn,
  type RangeSelectEvent,
  type RenderItemContext,
  type ResizeEdges,
  type Row,
  type ScrollToOptions,
  type SpanMode,
  type TimeInput,
  type TimetableItem,
  type VirtualizeOption,
} from "@blueheart0/elastic-timetable";
import {
  buildFindRowEntries,
  buildGridColumnStyles,
  clampPosition,
  computeCardCapabilities,
  computeColumnHeaderMeta,
  computeDragPreview,
  computeGuardedCanDrop,
  computeRowsToRender,
  createItemEditController,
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
  observeStickyHeaders,
  PAGE_ROWS,
  parsePosition,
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

export interface ElasticTimetableProps<T extends TimetableItem = TimetableItem> extends LayoutOptions {
  readonly items: readonly T[];
  readonly columns: readonly ColumnDef[];
  /** Highlights the row containing this time. Pass `null` to disable. */
  readonly now?: TimeInput | null;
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
  readonly onRangeSelect?: (event: RangeSelectEvent) => void;
  readonly canSelectRange?: (event: RangeSelectEvent) => DropResult;
  readonly onExternalDrop?: (event: ExternalDropEvent) => void;
  readonly canDropExternal?: (event: ExternalDropEvent) => DropResult;
  readonly externalDropDuration?: number | ((dataTransfer: DataTransfer) => number);
  readonly getCellLabel?: (cell: CellInfo, column: LeafColumn) => string;
  readonly timeColumnLabel?: string;
}

export interface ElasticTimetableSlots<T extends TimetableItem = TimetableItem> {
  item?: (ctx: RenderItemContext<T>) => VNode[];
  time?: (ctx: { readonly row: Row }) => VNode[];
  "column-header"?: (ctx: { readonly cell: HeaderCell; readonly meta: ColumnHeaderMeta }) => VNode[];
  columnHeader?: (ctx: { readonly cell: HeaderCell; readonly meta: ColumnHeaderMeta }) => VNode[];
}

const defaultRenderItem = <T extends TimetableItem>({ item }: RenderItemContext<T>): VNodeChild =>
  defaultGetItemText(item);
const defaultRenderTime = (row: Row): VNodeChild => formatMinutes(row.start);
const defaultRenderColumnHeader = (cell: HeaderCell, meta: ColumnHeaderMeta): VNodeChild => {
  if (!cell.isLeaf || meta.hiddenBars <= 0) return cell.label;
  const label = defaultHiddenBarsLabel(meta.hiddenBars);
  return [
    cell.label,
    h("span", { class: "et-header-badge", "data-hidden-bars": meta.hiddenBars, title: label }, [
      h("span", { "aria-hidden": "true" }, `+${meta.hiddenBars}`),
      h("span", { class: "et-sr-only" }, ` (${label})`),
    ]),
  ];
};
const EMPTY_HEADER_META: ColumnHeaderMeta = { barLanes: 0, hiddenBars: 0, itemCount: 0 };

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
    now: { type: [String, Number, Date, Object] as PropType<TimeInput | null>, default: undefined },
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
    renderTime: { type: Function as PropType<(row: Row) => VNodeChild>, default: defaultRenderTime },
    renderColumnHeader: {
      type: Function as PropType<(cell: HeaderCell, meta: ColumnHeaderMeta) => VNodeChild>,
      default: defaultRenderColumnHeader,
    },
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
      default: defaultGetCellLabel,
    },
    timeColumnLabel: { type: String, default: "Time" },
  },
  slots: Object as SlotsType<ElasticTimetableSlots<TimetableItem>>,
  setup(props, { attrs, slots, expose }) {
    const describedById = useId();
    const rootRef = shallowRef<HTMLDivElement | null>(null);
    const probeRef = shallowRef<HTMLDivElement | null>(null);
    const cornerRef = shallowRef<HTMLDivElement | null>(null);
    const dropAnchorRef = shallowRef<HTMLSpanElement | null>(null);

    const layoutOptions = computed(() => ({
      columns: props.columns,
      start: props.start,
      end: props.end,
      step: props.step,
      mode: props.mode,
      minLines: props.minLines,
      ...(props.maxBarLanes === undefined ? {} : { maxBarLanes: props.maxBarLanes }),
      ...(props.nextDayColumn === undefined ? {} : { nextDayColumn: props.nextDayColumn }),
      isCellDisabled: props.isCellDisabled,
      canDropItem: props.canDropItem,
    }));

    const layout = computed(() =>
      computeLayout(props.items, props.columns, {
        start: props.start,
        end: props.end,
        step: props.step,
        mode: props.mode,
        minLines: props.minLines,
        ...(props.maxBarLanes === undefined ? {} : { maxBarLanes: props.maxBarLanes }),
        ...(props.nextDayColumn === undefined ? {} : { nextDayColumn: props.nextDayColumn }),
      }),
    );

    const itemById = computed(() => new Map(props.items.map((item) => [item.id, item])));
    const nowRow = computed(() =>
      props.now === null || props.now === undefined ? -1 : findRowForTime(layout.value.rows, props.now),
    );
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
    const liveText = shallowRef("");
    const rangeSession = shallowRef<RangeSelectSession | null>(null);
    const externalDrag = shallowRef<ExternalDragState | null>(null);
    const focusPos = shallowRef<GridPosition | null>(null);
    const hoveredItemId = shallowRef<string | null>(null);
    const focusedItemId = shallowRef<string | null>(null);
    const linkedItemId = computed(() => hoveredItemId.value ?? focusedItemId.value);
    const findReady = shallowRef(false);
    let lastHover: HoveredItemTarget<TimetableItem> | null = null;
    let moveFocus = false;
    let findTimer: number | null = null;
    let detachVirtual: (() => void) | null = null;
    let detachHeaders: (() => void) | null = null;

    const setHoverTarget = (next: HoveredItemTarget<TimetableItem> | null) => {
      if (sameHoveredTarget(lastHover, next)) return;
      lastHover = next;
      hoveredItemId.value = next ? next.item.id : null;
      props.onItemHover?.(next ? next.item : null, next ? next.placement : null);
    };

    watch(itemById, (map) => {
      if (hoveredItemId.value !== null && !map.has(hoveredItemId.value)) setHoverTarget(null);
      if (focusedItemId.value !== null && !map.has(focusedItemId.value)) focusedItemId.value = null;
    });

    const getRefs = () => ({
      root: rootRef.value,
      probe: probeRef.value,
      corner: cornerRef.value,
    });

    const isRtl = () => isElementRtl(rootRef.value);

    const guardedCanDrop = (event: ItemChangeEvent<TimetableItem>): DropResult =>
      computeGuardedCanDrop(event, layout.value, layoutOptions.value);

    const buildEditOptions = () => ({
      layout: layout.value,
      itemById: itemById.value,
      cardsByCell: placements.value.cardsByCell,
      getRoot: () => rootRef.value,
      getCorner: () => cornerRef.value,
      onItemMove: props.onItemMove,
      onItemResize: props.onItemResize,
      onItemReorder: props.onItemReorder,
      canReorderItem: props.canReorderItem,
      resizeEdges: props.resizeEdges,
      canDragItem: props.canDragItem,
      canDropItem: guardedCanDrop,
      getDragMessage: props.getDragMessage,
      getItemText: props.getItemText,
      hasItemClick: props.onItemClick !== undefined,
      onItemContextMenu: props.onItemContextMenu,
      isRtl,
    });

    const editController = createItemEditController(buildEditOptions(), (snapshot) => {
      editSession.value = snapshot.session;
      liveText.value = snapshot.liveText;
    });

    const buildRangeOptions = () => ({
      layout: layout.value,
      getRoot: () => rootRef.value,
      getCorner: () => cornerRef.value,
      isCellDisabled: props.isCellDisabled,
      onRangeSelect: props.onRangeSelect,
      canSelectRange: props.canSelectRange,
    });

    const rangeController = createRangeSelectController(buildRangeOptions(), (next) => {
      rangeSession.value = next;
    });

    const itemTargets = computed(
      () =>
        props.onItemClick !== undefined ||
        props.onItemDoubleClick !== undefined ||
        props.onItemContextMenu !== undefined ||
        props.onItemMove !== undefined ||
        props.onItemResize !== undefined ||
        props.onItemReorder !== undefined,
    );
    const cellTargets = computed(() => props.onCellClick !== undefined || props.onCellDoubleClick !== undefined);
    const interactive = computed(() => cellTargets.value || props.onRangeSelect !== undefined || itemTargets.value);
    const shape = computed<GridShape>(() => ({
      rowCount: layout.value.rows.length,
      columnCount: layout.value.columns.length,
      pageSize: PAGE_ROWS,
      targets: (row, column) =>
        targetCount(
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
      rootRef.value
        ?.querySelector<HTMLElement>(
          `[data-et-pos="${positionKey(active.value.row, active.value.column, active.value.index)}"]`,
        )
        ?.focus();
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
      detachHeaders = observeStickyHeaders(rootRef.value, layout.value.headerRowCount);
    };

    onMounted(() => {
      syncVirtualAttachment();
      syncHeaderObserver();
      scheduleFindReady();
      if (virtual.value) virtualController.afterCommit(getRefs());
    });

    onUpdated(() => {
      editController.updateOptions(buildEditOptions());
      rangeController.updateOptions(buildRangeOptions());
      editController.reconcile();
      if (virtual.value) virtualController.afterCommit(getRefs());
      focusActiveTarget();
    });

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
      rangeController.destroy();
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
      () => [layout.value.headerRowCount, layout.value.header],
      () => {
        void nextTick(syncHeaderObserver);
      },
    );

    watch(
      () => [virtual.value, layout.value.rows, layout.value.columns.length, hasCustomColumnWidths.value] as const,
      ([isVirtual, rows, colCount, customWidths]) => {
        virtualController.syncData(rows, colCount, customWidths);
        if (isVirtual && rootRef.value) {
          void nextTick(() => virtualController.recomputeWindow(getRefs()));
        }
      },
    );

    watch(
      () =>
        editSession.value?.via === "keyboard"
          ? `${editSession.value.target.row}:${editSession.value.target.column}`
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
      scrollToTime: (time, options) => scrollToRow(findRowForTime(layout.value.rows, time), options),
      scrollToNow: (options) => (nowRow.value >= 0 ? scrollToRow(nowRow.value, options) : false),
      scrollToColumn: (columnId, options) => scrollToColumnDom(rootRef.value, cornerRef.value, columnId, options),
    };

    expose(handle);

    const onKeydown = (event: KeyboardEvent) => {
      if (editController.onKeyDown(event)) return;
      if (rangeController.onKeyDown(event)) return;
      editController.pendingFocus.current = null;
      if (props.onItemContextMenu && (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey))) {
        const card = event.target instanceof Element ? event.target.closest<HTMLElement>(".et-card") : null;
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

    const onContextmenu = (event: MouseEvent) => {
      const card = event.target instanceof Element ? event.target.closest<HTMLElement>(".et-card") : null;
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
      if (editController.shouldSuppressClick() || rangeController.shouldSuppressClick()) {
        event.stopPropagation();
        event.preventDefault();
      }
    };

    const onFocusin = (event: FocusEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const card = target?.closest<HTMLElement>(".et-card[data-item]");
      focusedItemId.value = card?.dataset.item ?? null;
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
      if (root && (editController.isEditable() || props.onRangeSelect)) {
        editController.onBlur(event.target, event.relatedTarget, root);
        rangeController.onBlur(event.target, event.relatedTarget);
      }
      const related = event.relatedTarget;
      if (!(root && related instanceof Node && root.contains(related))) focusedItemId.value = null;
    };

    const onPointerover = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      setHoverTarget(
        resolveItemTarget(rootRef.value, event.target, layout.value, itemById.value, placements.value.cardsByCell),
      );
    };

    const onPointerout = (event: PointerEvent) => {
      if (event.pointerType === "touch" || lastHover === null) return;
      const root = rootRef.value;
      const related = event.relatedTarget;
      if (root && related instanceof Node && root.contains(related)) {
        if (resolveItemTarget(root, related, layout.value, itemById.value, placements.value.cardsByCell)) return;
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
        isCellDisabled: props.isCellDisabled,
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
        isCellDisabled: props.isCellDisabled,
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
      rangeController.updateOptions(buildRangeOptions());

      const currentLayout = layout.value;
      const rowCount = currentLayout.rows.length;
      const columnCount = currentLayout.columns.length;
      const isVirtual = virtual.value;
      virtualController.syncData(currentLayout.rows, columnCount, hasCustomColumnWidths.value);
      void virtualTick.value;
      const snap = virtualController.getSnapshot();
      const [first, last, firstColumn, lastColumn] = isVirtual ? snap.range : [0, rowCount, 0, columnCount];
      const allCards = isVirtual && snap.contentVaries;

      const editable = editController.isEditable();
      const session = editSession.value;
      const drag = computeDragPreview(session, layoutOptions.value);
      const pinned = session ? session.placement : null;
      const curRange = rangeSession.value;
      const curExternal = externalDrag.value;
      const headerRows = currentLayout.headerRowCount;
      const bodyRow = (rowIndex: number) => headerRows + rowIndex + 1;
      const bodyColumn = (columnIndex: number) => columnIndex + 2;

      const headerByRow = Array.from({ length: headerRows }, (_, level) =>
        currentLayout.header.filter((cell) => cell.headerRow === level),
      );
      const currentHeaderMeta = headerMeta.value;
      const colHeaderSlot = slots["column-header"] ?? slots.columnHeader;
      const renderColHeader = (cell: HeaderCell, meta: ColumnHeaderMeta) =>
        colHeaderSlot ? colHeaderSlot({ cell, meta }) : props.renderColumnHeader(cell, meta);
      const renderRowTime = (row: Row) => (slots.time ? slots.time({ row }) : props.renderTime(row));
      const renderCardItem = (ctx: RenderItemContext<TimetableItem>) =>
        slots.item ? slots.item(ctx) : props.renderItem(ctx);

      const currentActive = active.value;
      const rowsToRender = computeRowsToRender(first, last, currentActive?.row, pinned?.row);
      const { cardsByCell, cardsByRow, bars } = placements.value;
      const itemsMap = itemById.value;
      const movable = props.onItemMove !== undefined;
      const resizable = props.onItemResize !== undefined;
      const reorderable = props.onItemReorder !== undefined;
      const cardsFocusable = itemTargets.value;
      const isInteractive = interactive.value;

      const bodyRows = rowsToRender.map((r) => {
        const row = currentLayout.rows[r];
        if (!row) return null;
        const gridRow = bodyRow(row.index);
        const isNow = row.index === nowRow.value;
        const isActiveRow = currentActive?.row === row.index;
        const activeColumn = isActiveRow && currentActive ? currentActive.column : -1;
        const activeIndex = isActiveRow && currentActive ? currentActive.index : -1;
        const pinColumn = pinned?.row === row.index ? pinned.columnIndex : -1;
        const outsideColumn = (c: number) => c >= 0 && (c < firstColumn || c >= lastColumn);
        const everyColumn = allCards || outsideColumn(activeColumn) || outsideColumn(pinColumn);
        const cells: VNode[] = [];
        let nextColumn = 0;

        for (let c = everyColumn ? 0 : firstColumn; c < (everyColumn ? columnCount : lastColumn); c++) {
          const column = currentLayout.columns[c];
          if (!column) continue;
          const found = cardsByCell.get(`${row.index}:${column.index}`);
          if ((c < firstColumn || c >= lastColumn) && !found && c !== activeColumn && c !== pinColumn) continue;
          const cellCards = found ?? [];
          const lanes = currentLayout.barLanes[column.id] ?? 0;
          const info: CellInfo = { column: column.id, row: row.index, start: row.start, end: row.end };
          const disabled = props.isCellDisabled?.(info, column) ?? false;
          const extraCellClass = props.cellClassName?.(info, column);
          const cellClasses = ["et-cell", isNow && "et-cell--now", disabled && "et-cell--disabled", extraCellClass]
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
                "aria-label": props.getCellLabel(info, column),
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
          for (let line = 0; line < cellCards.length; line++) {
            const placement = cellCards[line];
            if (!placement) continue;
            const item = itemsMap.get(placement.itemId);
            if (!item) continue;
            const classes = ["et-card"];
            if (!placement.isFirst) classes.push("et-card--continued");
            if (!placement.isLast) classes.push("et-card--continues");
            if (currentLinked === placement.itemId) classes.push("et-card--linked");
            if (currentActiveId === placement.itemId) classes.push("et-card--active");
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
            if (session?.item.id === placement.itemId) classes.push("et-card--dragging");

            const content: VNodeChild[] = [
              h("span", { class: "et-sr-only" }, `${timeRange(item)} `),
              renderCardItem({ item, placement }),
            ];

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
              cellChildren.push(
                h(
                  "button",
                  {
                    key: `${placement.itemId}:${placement.row}`,
                    type: "button",
                    class: classes.join(" "),
                    "data-item": placement.itemId,
                    "data-line": placement.line,
                    "data-et-draggable": canMove || canReorder ? "" : undefined,
                    "aria-describedby":
                      canMove || canReorder || canResizeStart || canResizeEnd ? describedById : undefined,
                    tabindex: tabIndexOf(cardOffset + line),
                    "data-et-pos": positionKey(row.index, c, cardOffset + line),
                    onClick: (event: MouseEvent) => {
                      const target = event.currentTarget as HTMLElement;
                      props.onItemClick?.(item, placement, {
                        anchor: target,
                        point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
                        via: event.detail === 0 ? "keyboard" : "pointer",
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
                ),
              );
            } else {
              cellChildren.push(
                h(
                  "div",
                  {
                    key: `${placement.itemId}:${placement.row}`,
                    class: classes.join(" "),
                    "data-item": placement.itemId,
                    "data-line": placement.line,
                  },
                  content,
                ),
              );
            }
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
                "data-row": row.index,
                "data-disabled": disabled ? "" : undefined,
                "aria-colindex": isVirtual ? column.index + 2 : undefined,
                style: {
                  gridRow,
                  gridColumn: column.index + 2,
                  "--et-lines": row.lines,
                  "--et-bar-lanes": lanes,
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
        .filter(
          (p) => p.rowEnd >= first && p.rowStart < last && p.columnIndex >= firstColumn && p.columnIndex < lastColumn,
        )
        .map((p) => {
          const item = props.itemClassName && itemsMap.get(p.itemId);
          const extra = item ? props.itemClassName(item) : undefined;
          const barClasses = [
            "et-bar",
            barLinked === p.itemId && "et-bar--linked",
            barActive === p.itemId && "et-bar--active",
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
            style: {
              gridRow: `${bodyRow(p.rowStart)} / ${bodyRow(p.rowEnd) + 1}`,
              gridColumn: bodyColumn(p.columnIndex),
              "--et-bar-lane": p.lane,
            },
          });
        });

      const dragNodes = drag
        ? drag.segments.map((seg, i) =>
            h(
              "div",
              {
                key: `${seg.columnIndex}:${seg.carriedOver}`,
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

      const externalNode =
        !drag && curExternal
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
                    `${formatMinutes(curExternal.start)}–${formatMinutes(curExternal.end)}`,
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
                    `${formatMinutes(curRange.start)}–${formatMinutes(curRange.end)}`,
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
                  !entry.rendered ? h("div", { style: { gridColumn: 1 } }, formatMinutes(entry.row.start)) : null,
                  ...entry.byColumn.map(([column, text]) =>
                    h("div", { key: column, style: { gridColumn: column + 2 } }, text),
                  ),
                ],
              ),
            )
          : [];

      const colStyles = buildGridColumnStyles(currentLayout.columns, hasCustomColumnWidths.value);
      const gridStyle = {
        ...colStyles,
        "grid-template-rows": `repeat(${headerRows}, auto) ${isVirtual ? snap.tracks : `repeat(${rowCount}, auto)`}`,
      };

      const { class: attrClass, style: attrStyle, "aria-label": ariaLabel, ...restAttrs } = attrs;

      const rootClasses = [
        "et",
        `et--${props.mode}`,
        isVirtual && "et--virtual",
        editable && "et--editable",
        session && "et--dragging",
        session && `et--${session.kind}`,
        session?.kind === "resize" && (session.edge === "start" ? "et--resize-start" : "et--resize-end"),
        curRange && "et--selecting",
        curExternal && "et--external-dragging",
        ((session && (!session.allowed || session.outside)) ||
          (curRange && (!curRange.allowed || curRange.outside)) ||
          (curExternal && !curExternal.allowed)) &&
          "et--drop-refused",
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
          "aria-label": typeof ariaLabel === "string" ? ariaLabel : "Timetable",
          "aria-rowcount": headerRows + rowCount,
          "aria-colcount": columnCount + 1,
          onKeydown: isInteractive ? onKeydown : undefined,
          onKeyup:
            editable || props.onRangeSelect
              ? (event: KeyboardEvent) => {
                  editController.onKeyUp(event);
                  rangeController.onKeyUp(event);
                }
              : undefined,
          onFocusin: isInteractive ? onFocusin : undefined,
          onFocusout: isInteractive || editable || props.onRangeSelect ? onFocusout : undefined,
          onPointerover,
          onPointerout,
          onPointerleave,
          onPointerdown:
            editable || props.onItemContextMenu || props.onRangeSelect
              ? (event: PointerEvent) => {
                  editController.onPointerDown(event);
                  rangeController.onPointerDown(event);
                }
              : undefined,
          onClickCapture: editable || props.onItemContextMenu || props.onRangeSelect ? onClickCapture : undefined,
          onContextmenu: props.onItemContextMenu || editable ? onContextmenu : undefined,
          onDragstart: editable ? preventDefault : undefined,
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
                    [h("span", { class: "et-sr-only" }, props.timeColumnLabel)],
                  )
                : null,
              ...cells.map((cell) => {
                const meta = currentHeaderMeta.get(cell.id) ?? EMPTY_HEADER_META;
                const headerClasses = [
                  "et-header",
                  cell.isLeaf ? "et-header--leaf" : "et-header--group",
                  props.onHeaderClick && "et-header--clickable",
                ]
                  .filter(Boolean)
                  .join(" ");
                const headerContent = renderColHeader(cell, meta);
                return h(
                  "div",
                  {
                    key: cell.id,
                    role: "columnheader",
                    class: headerClasses,
                    "data-column": cell.id,
                    "data-et-col-index": cell.isLeaf ? cell.columnStart : undefined,
                    "data-et-header-row": headerRows > 1 && cell.rowSpan === 1 ? cell.headerRow : undefined,
                    "aria-colindex": isVirtual ? bodyColumn(cell.columnStart) : undefined,
                    "aria-colspan": cell.columnSpan > 1 ? cell.columnSpan : undefined,
                    "aria-rowspan": cell.rowSpan > 1 ? cell.rowSpan : undefined,
                    style: {
                      gridRow: `${cell.headerRow + 1} / span ${cell.rowSpan}`,
                      gridColumn: `${bodyColumn(cell.columnStart)} / span ${cell.columnSpan}`,
                      ...(cell.headerRow > 0 ? { top: `var(--_et-header-top-${cell.headerRow}, 0px)` } : {}),
                    },
                  },
                  props.onHeaderClick
                    ? [
                        h(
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
                        ),
                      ]
                    : [headerContent],
                );
              }),
            ]),
          ),
          ...bodyRows,
          ...barNodes,
          ...dragNodes,
          ...externalNode,
          ...selectNode,
          ...findNodes,
          isVirtual
            ? h("div", {
                ref: probeRef,
                class: "et-probe",
                "aria-hidden": "true",
              })
            : null,
        ],
      );

      if (!editable) return grid;
      return [
        grid,
        h("div", { class: "et-sr-only" }, [
          h("div", { role: "status", "aria-live": "polite", "aria-atomic": "true" }, liveText.value),
          h("div", { id: describedById }, editController.getInstructions()),
        ]),
      ];
    };
  },
});

export type ElasticTimetableComponent = DefineSetupFnComponent<
  ElasticTimetableProps<TimetableItem>,
  Record<never, never>,
  SlotsType<ElasticTimetableSlots<TimetableItem>>,
  ElasticTimetableProps<TimetableItem> & PublicProps & HTMLAttributes,
  PublicProps
>;

export const ElasticTimetable = ElasticTimetableImpl as unknown as ElasticTimetableComponent;

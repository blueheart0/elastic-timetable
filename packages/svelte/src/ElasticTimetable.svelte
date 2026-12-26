<script lang="ts">
  import {
    type BatchItemMoveEvent,
    type CardPlacement,
    type CellInfo,
    type ColumnHeaderMeta,
    collapsedRangeKey,
    composeCellDisabled,
    computeCollapsedRanges,
    computeLayout,
    computeNowIndicator,
    DEFAULT_COLUMN_RESIZE_MIN,
    DEFAULT_VIRTUALIZE_THRESHOLD,
    type DropResult,
    findReorderableSiblings,
    getGroupId,
    groupPinnedTopItems,
    type HeaderCell,
    type ItemChangeEvent,
    type PinnedTopItem,
    type RangeSelectEvent,
    resolveBackgroundRanges,
    resolveMessages,
    resolveTimeAdapter,
    type TimetableItem,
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
    type ColumnEditSnapshot,
    createColumnEditController,
    createItemEditController,
    createPinnedEditController,
    createRangeSelectController,
    createVirtualWindowController,
    defaultGetCellLabel,
    defaultGetItemText,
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
    parsePosition,
    type PinnedEditSession,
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
    serializeStyleObject,
    shouldVirtualize,
    targetCount,
    timeRange,
  } from "@blueheart0/elastic-timetable/dom";
  import { flushSync, tick, untrack } from "svelte";
  import type { ElasticTimetableProps } from "./types.js";

  const describedById = $props.id();
  const EMPTY_HEADER_META: ColumnHeaderMeta = {
    barLanes: 0,
    hiddenBars: 0,
    itemCount: 0,
    totalMinutes: 0,
    occupancy: 0,
  };
  const EMPTY_PINNED_MAP = new Map<string, readonly PinnedTopItem[]>();
  const EMPTY_EXPANDED_KEYS = new Set<string>();

  let {
    items,
    columns,
    selectedIds,
    onSelectionChange,
    onItemsMove,
    canDropItems,
    backgroundRanges,
    collapseEmptyRanges,
    collapsedRange: collapsedRangeSnippet,
    onCollapsedRangeToggle,
    collapsedGroupIds,
    defaultCollapsedGroupIds,
    onCollapsedGroupIdsChange,
    pinnedTopItems,
    pinnedTopLabel,
    pinnedTopDropDuration,
    pinnedTopItemClassName,
    getPinnedTopItemText = defaultGetItemText,
    pinnedTopItem: pinnedTopItemSnippet,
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
    parseTime,
    nowIndicator = "row",
    activeItemId,
    virtualize = "auto",
    virtualizeThreshold = DEFAULT_VIRTUALIZE_THRESHOLD,
    findInPage = true,
    getItemText = defaultGetItemText,
    item: itemSnippet,
    time: timeSnippet,
    columnHeader: columnHeaderSnippet,
    columnFooter: columnFooterSnippet,
    columnFooterLabel,
    itemClassName,
    cellClassName,
    isCellDisabled,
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
    getCellLabel,
    messages,
    timeColumnLabel,
    "aria-label": ariaLabelProp,
    ariaLabel,
    dir,
    class: className,
    style: styleProp,
    responsive,
  }: ElasticTimetableProps<TimetableItem, PinnedTopItem> = $props();

  let rootEl = $state.raw<HTMLDivElement | null>(null);
  let probeEl = $state.raw<HTMLDivElement | null>(null);
  let cornerEl = $state.raw<HTMLDivElement | null>(null);
  let dropAnchorEl = $state.raw<HTMLSpanElement | null>(null);

  let virtualTick = $state.raw(0);
  let editSession = $state.raw<EditSession<TimetableItem> | null>(null);
  let pinnedSession = $state.raw<PinnedEditSession<PinnedTopItem> | null>(null);
  let liveText = $state.raw("");
  let rangeSession = $state.raw<RangeSelectSession | null>(null);
  let externalDrag = $state.raw<ExternalDragState | null>(null);
  let focusPos = $state.raw<GridPosition | null>(null);
  let hoveredItemId = $state.raw<string | null>(null);
  let focusedItemId = $state.raw<string | null>(null);
  let findReady = $state.raw(false);
  let expandedKeys = $state.raw<ReadonlySet<string>>(EMPTY_EXPANDED_KEYS);
  let uncontrolledCollapsedGroupIds = $state.raw<readonly string[]>(untrack(() => defaultCollapsedGroupIds ?? []));
  const effectiveCollapsedGroupIds = $derived(collapsedGroupIds ?? uncontrolledCollapsedGroupIds);

  function toggleCollapsedGroup(groupId: string) {
    const next = effectiveCollapsedGroupIds.includes(groupId)
      ? effectiveCollapsedGroupIds.filter((id) => id !== groupId)
      : [...effectiveCollapsedGroupIds, groupId];
    if (collapsedGroupIds === undefined) uncontrolledCollapsedGroupIds = next;
    onCollapsedGroupIdsChange?.(next);
  }

  let lastHover: HoveredItemTarget<TimetableItem> | null = null;
  let selectionAnchorId: string | null = null;
  let moveFocus = false;
  let prevCollapseEnabled = false;

  const resolvedTimeAdapter = $derived.by(() => {
    const adapter = resolveTimeAdapter(timeAdapter);
    return !timeAdapter?.parseTime && parseTime ? { ...adapter, parseTime } : adapter;
  });
  const resolvedMessages = $derived(resolveMessages(messages));
  const effectiveTimeColumnLabel = $derived(timeColumnLabel ?? resolvedMessages.timeColumnLabel);
  const effectivePinnedTopLabel = $derived(pinnedTopLabel ?? resolvedMessages.pinnedTopLabel);

  const layout = $derived(
    computeLayout(items, columns, {
      start,
      end,
      step,
      mode,
      minLines,
      parseTime: resolvedTimeAdapter.parseTime,
      ...(maxBarLanes === undefined ? {} : { maxBarLanes }),
      ...(nextDayColumn === undefined ? {} : { nextDayColumn }),
      collapsedGroupIds: effectiveCollapsedGroupIds,
    }),
  );

  const selectedIdList = $derived(normalizeSelectedIds(selectedIds));
  const selectedIdSet = $derived(new Set(selectedIdList));
  const selectionEnabled = $derived(selectedIds !== undefined || onSelectionChange !== undefined);
  const visualOrderIds = $derived(orderedItemIds(layout));
  const draggingIdSet = $derived(
    editSession
      ? editSession.batchMembers && editSession.batchMembers.length > 1
        ? new Set(editSession.batchMembers.map((m) => m.item.id))
        : new Set([editSession.item.id])
      : new Set<string>(),
  );
  const hasPinnedTop = $derived(pinnedTopItems !== undefined);
  const pinnedTopGroup = $derived(pinnedTopItems ? groupPinnedTopItems(pinnedTopItems, layout.columns) : null);
  const pinnedItemById = $derived(new Map((pinnedTopItems ?? []).map((entry) => [entry.id, entry])));
  const itemById = $derived(new Map(items.map((entry) => [entry.id, entry])));
  const nowInfo = $derived(computeNowIndicator(layout.rows, now, resolvedTimeAdapter.parseTime));
  const nowRow = $derived(nowInfo?.row ?? -1);
  const resolvedRanges = $derived(resolveBackgroundRanges(backgroundRanges, layout, resolvedTimeAdapter.parseTime));
  const disabledComposition = $derived(composeCellDisabled(isCellDisabled, resolvedRanges.disabledCellReasons));
  const effectiveIsCellDisabled = $derived(disabledComposition.isCellDisabled);
  const getCellDisabledReason = $derived(disabledComposition.getCellDisabledReason);
  const collapseEnabled = $derived(Boolean(collapseEmptyRanges));
  const collapsed = $derived(
    computeCollapsedRanges(layout, {
      collapseEmptyRanges,
      backgroundRanges: resolvedRanges.bands,
      nowRow,
      expandedKeys,
    }),
  );

  $effect(() => {
    const enabled = collapseEnabled;
    if (!prevCollapseEnabled && enabled && expandedKeys.size > 0) {
      expandedKeys = EMPTY_EXPANDED_KEYS;
    }
    prevCollapseEnabled = enabled;
  });

  const layoutOptions = $derived({
    columns,
    start,
    end,
    step,
    mode,
    minLines,
    parseTime: resolvedTimeAdapter.parseTime,
    ...(maxBarLanes === undefined ? {} : { maxBarLanes }),
    ...(nextDayColumn === undefined ? {} : { nextDayColumn }),
    collapsedGroupIds: effectiveCollapsedGroupIds,
    isCellDisabled: effectiveIsCellDisabled,
    getCellDisabledReason,
    canDropItem,
    canDropItems,
  });

  const indexed = $derived(indexPlacements(layout));
  const headerMeta = $derived(computeColumnHeaderMeta(layout));
  const linkedItemId = $derived(hoveredItemId ?? focusedItemId);
  const effectiveActiveItemId = $derived(activeItemId ?? linkedItemId);
  const activeGroupItem = $derived(
    effectiveActiveItemId === null
      ? undefined
      : (itemById.get(effectiveActiveItemId) ?? pinnedItemById.get(effectiveActiveItemId)),
  );
  const activeGroupId = $derived(activeGroupItem ? getGroupId(activeGroupItem) : undefined);

  function isGroupLinked(item: TimetableItem | PinnedTopItem | undefined): boolean {
    return activeGroupId !== undefined && item !== undefined && item.id !== effectiveActiveItemId && getGroupId(item) === activeGroupId;
  }

  const safeColumnWidth = (value: number | string | undefined) =>
    typeof value === "string" && /[;{}]/.test(value) ? undefined : value;
  const styleColumns = $derived(
    layout.columns.map(({ width, minWidth, ...column }) => {
      const safeWidth = safeColumnWidth(width);
      const safeMinWidth = safeColumnWidth(minWidth);
      return {
        ...column,
        ...(safeWidth === undefined ? {} : { width: safeWidth }),
        ...(safeMinWidth === undefined ? {} : { minWidth: safeMinWidth }),
      };
    }),
  );
  const hasCustomColumnWidths = $derived(
    styleColumns.some((column) => column.width !== undefined || column.minWidth !== undefined),
  );
  const isVirtual = $derived(shouldVirtualize(virtualize, layout.rows.length, layout.columns.length, virtualizeThreshold));

  const getRefs = () => ({ root: rootEl, probe: probeEl, corner: cornerEl });
  const isRtl = () => isElementRtl(rootEl);

  function applySelection(
    action: "replace" | "toggle" | "range" | "clear" | "all",
    targetId: string | undefined,
    item: TimetableItem | null,
    placement: CardPlacement | null,
    via: "pointer" | "keyboard",
    additive = false,
  ) {
    if (!onSelectionChange) return;
    const result = computeNextSelection<TimetableItem>({
      currentIds: selectedIdList,
      orderedIds: visualOrderIds,
      action,
      targetId,
      anchorId: selectionAnchorId,
      additive,
      item,
      placement,
      via,
    });
    selectionAnchorId = result.nextAnchorId;
    if (result.changed) onSelectionChange(result.selectedIds, result.event);
  }

  function setHoverTarget(next: HoveredItemTarget<TimetableItem> | null, pinnedId?: string) {
    hoveredItemId = next?.item.id ?? pinnedId ?? null;
    if (sameHoveredTarget(lastHover, next)) return;
    lastHover = next;
    onItemHover?.(next ? next.item : null, next ? next.placement : null);
  }

  $effect(() => {
    if (hoveredItemId !== null && !itemById.has(hoveredItemId) && !pinnedItemById.has(hoveredItemId)) {
      setHoverTarget(null);
    }
    if (focusedItemId !== null && !itemById.has(focusedItemId) && !pinnedItemById.has(focusedItemId)) {
      focusedItemId = null;
    }
  });

  const guardedCanDrop = (event: ItemChangeEvent<TimetableItem>): DropResult =>
    computeGuardedCanDrop(event, layout, layoutOptions);
  const guardedCanDropItems = (event: BatchItemMoveEvent<TimetableItem>, outOfBounds: boolean): DropResult =>
    computeGuardedCanDropBatch(event, outOfBounds, layout, layoutOptions);

  const buildEditOptions = () => ({
    layout,
    itemById,
    cardsByCell: indexed.cardsByCell,
    getRoot: () => rootEl,
    getCorner: () => cornerEl,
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
    canDragItem,
    canDropItem: guardedCanDrop,
    canDropItems: guardedCanDropItems,
    getDragMessage: getDragMessage ?? resolvedMessages.dragMessage,
    formatTimeRange: resolvedTimeAdapter.formatTimeRange,
    parseTime: resolvedTimeAdapter.parseTime,
    getItemText,
    hasItemClick: onItemClick !== undefined || onSelectionChange !== undefined,
    onItemContextMenu,
    isRtl,
  });

  const editController = createItemEditController(buildEditOptions(), (snapshot) => {
    editSession = snapshot.session;
    liveText = snapshot.liveText;
  });

  const buildPinnedOptions = () => ({
    layout,
    itemsByColumn: pinnedTopGroup?.itemsByColumn ?? EMPTY_PINNED_MAP,
    itemById: pinnedItemById,
    getRoot: () => rootEl,
    getCorner: () => cornerEl,
    isCellDisabled: effectiveIsCellDisabled,
    getCellDisabledReason,
    pinnedTopDropDuration,
    onPinnedTopItemSchedule,
    canScheduleFromPinnedTop,
    onPinnedTopItemMove,
    canMovePinnedTopItem,
    getPinnedTopItemText,
    formatAnnouncement: resolvedMessages.pinnedMoveMessage,
    hasPinnedTopItemClick: onPinnedTopItemClick !== undefined,
    isRtl,
  });

  const pinnedController = createPinnedEditController(buildPinnedOptions(), (snapshot) => {
    pinnedSession = snapshot.session;
    liveText = snapshot.liveText;
  });

  const buildRangeOptions = () => ({
    layout,
    getRoot: () => rootEl,
    getCorner: () => cornerEl,
    isCellDisabled: effectiveIsCellDisabled,
    getCellDisabledReason,
    onRangeSelect: onRangeSelect
      ? (event: RangeSelectEvent) => {
          liveText = `Range selected for ${resolvedTimeAdapter.formatTimeRange(event.start, event.end)}.`;
          onRangeSelect?.(event);
        }
      : undefined,
    canSelectRange,
  });

  const rangeController = createRangeSelectController(buildRangeOptions(), (next) => {
    const prev = rangeSession;
    rangeSession = next;
    if (next) {
      if (next.outside) liveText = "Range selection is outside the timetable.";
      else if (!next.allowed) liveText = next.reason ? `Range selection unavailable. ${next.reason}` : "Range selection unavailable.";
      else {
        const range = resolvedTimeAdapter.formatTimeRange(next.start, next.end);
        liveText = prev ? `Range updated to ${range}.` : `Range selection started for ${range}.`;
      }
    } else if (prev?.allowed && !prev.outside) liveText = "Range selection cancelled.";
  });

  let columnEditSnap = $state.raw<ColumnEditSnapshot>({ resizing: null, reordering: null, liveText: "" });
  const canResizeColumns = $derived((resizableColumns ?? onColumnResize !== undefined) && onColumnResize !== undefined);
  const buildColumnEditOptions = () => ({
    layout,
    getRoot: () => rootEl,
    isRtl: () => isElementRtl(rootEl),
    resizableColumns: canResizeColumns,
    onColumnResize,
    onColumnReorder,
    canReorderColumn,
    messages: resolvedMessages,
  });
  const columnEditController = createColumnEditController(buildColumnEditOptions(), (next) => {
    if (next.liveText !== columnEditSnap.liveText) liveText = next.liveText;
    columnEditSnap = next;
  });

  const virtualController = createVirtualWindowController([], 0, (sync) => {
    if (sync) {
      flushSync(() => {
        virtualTick += 1;
      });
    } else {
      virtualTick += 1;
    }
  });

  const itemTargets = $derived(
    onItemClick !== undefined ||
      onItemDoubleClick !== undefined ||
      onItemContextMenu !== undefined ||
      onSelectionChange !== undefined ||
      onItemMove !== undefined ||
      onItemsMove !== undefined ||
      onItemResize !== undefined ||
      onItemReorder !== undefined ||
      (hasPinnedTop && onItemMoveToPinnedTop !== undefined),
  );
  const cellTargets = $derived(onCellClick !== undefined || onCellDoubleClick !== undefined);
  const interactive = $derived(cellTargets || onRangeSelect !== undefined || itemTargets);
  const editable = $derived(
    onItemMove !== undefined ||
      onItemsMove !== undefined ||
      onItemResize !== undefined ||
      onItemReorder !== undefined ||
      (hasPinnedTop && onItemMoveToPinnedTop !== undefined),
  );
  const pinnedEditable = $derived(onPinnedTopItemSchedule !== undefined || onPinnedTopItemMove !== undefined);
  const columnEditable = $derived(canResizeColumns || onColumnReorder !== undefined);
  const anyEditable = $derived(editable || pinnedEditable || columnEditable);
  const pinnedCardsFocusable = $derived(
    onPinnedTopItemClick !== undefined ||
      onPinnedTopItemDoubleClick !== undefined ||
      onPinnedTopItemSchedule !== undefined ||
      onPinnedTopItemMove !== undefined,
  );
  const instructions = $derived.by(() => {
    editController.updateOptions(buildEditOptions());
    return (
      editController.getInstructions() ||
      (getDragMessage ?? resolvedMessages.dragMessage)({
        type: "instructions",
        kind: "move",
        item: null,
        candidate: null,
        allowed: true,
        column: undefined,
        label: "",
      })
    );
  });

  const shape = $derived<GridShape>({
    rowCount: layout.rows.length,
    columnCount: layout.columns.length,
    pageSize: PAGE_ROWS,
    isHiddenRow: collapsed.hiddenRows.size > 0 ? (row) => collapsed.hiddenRows.has(row) : undefined,
    targets: (row, column) =>
      collapsed.byStartRow.has(row)
        ? 1
        : targetCount(indexed.cardsByCell.get(`${row}:${column}`)?.length ?? 0, cellTargets, itemTargets),
  });

  const active = $derived(
    interactive ? clampPosition(focusPos ?? { row: Math.max(0, nowRow), column: 0, index: 0 }, shape) : null,
  );

  const virtualSnap = $derived.by(() => {
    void virtualTick;
    virtualController.syncData(layout.rows, layout.columns.length, hasCustomColumnWidths, collapsed.hiddenRows);
    return virtualController.getSnapshot();
  });

  const range = $derived(
    isVirtual ? virtualSnap.range : ([0, layout.rows.length, 0, layout.columns.length] as const),
  );
  const first = $derived(range[0]);
  const last = $derived(range[1]);
  const firstColumn = $derived(range[2]);
  const lastColumn = $derived(range[3]);
  const allCards = $derived(isVirtual && virtualSnap.contentVaries);
  const drag = $derived(computeDragPreview(editSession, layoutOptions, resolvedMessages.batchItemsCount, resolvedTimeAdapter.formatTimeRange));
  const pinned = $derived(editSession ? editSession.placement : null);
  const rowsToRender = $derived(computeRowsToRender(first, last, active?.row, pinned?.row));
  const headerRows = $derived(layout.headerRowCount);
  const topBandRows = $derived(hasPinnedTop ? 1 : 0);
  const topRows = $derived(headerRows + topBandRows);
  const hasFooter = $derived(columnFooterSnippet !== undefined);
  const footerGridRow = $derived(topRows + layout.rows.length + 1);
  const pinnedEdges = $derived(computePinnedColumnEdges(layout.columns));
  const headerByRow = $derived(
    Array.from({ length: headerRows }, (_, level) => layout.header.filter((h) => h.headerRow === level)),
  );
  const visibleBars = $derived(
    indexed.bars.filter((p) => {
      const isPinned = layout.columns[p.columnIndex]?.pinned !== undefined;
      return (
        p.rowEnd >= first &&
        p.rowStart < last &&
        (isPinned || (p.columnIndex >= firstColumn && p.columnIndex < lastColumn))
      );
    }),
  );
  const visibleBgBands = $derived(
    resolvedRanges.bands.filter((band) => {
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
      const owner = collapsed.ownerByRow.get(band.rowStart);
      return !(owner !== undefined && collapsed.ownerByRow.get(band.rowEnd) === owner);
    }),
  );
  const showNowHighlight = $derived(nowIndicator === "row");
  const findEntries = $derived(
    isVirtual && findInPage && findReady
      ? buildFindRowEntries(
          layout,
          first,
          last,
          firstColumn,
          lastColumn,
          allCards,
          indexed.cardsByRow,
          itemById,
          getItemText,
          topBandRows,
        )
      : [],
  );

  const rootClasses = $derived(
    [
      "et",
      `et--${mode}`,
      isVirtual && "et--virtual",
      anyEditable && "et--editable",
      columnEditSnap.resizing && "et--col-resizing",
      columnEditSnap.reordering && "et--col-reordering",
      (editSession || pinnedSession) && "et--dragging",
      editSession && `et--${editSession.kind}`,
      pinnedSession && "et--move",
      editSession?.kind === "resize" && (editSession.edge === "start" ? "et--resize-start" : "et--resize-end"),
      rangeSession && "et--selecting",
      externalDrag && "et--external-dragging",
      ((editSession && (!editSession.allowed || editSession.outside)) ||
        (pinnedSession && (!pinnedSession.allowed || pinnedSession.outside)) ||
        (rangeSession && (!rangeSession.allowed || rangeSession.outside)) ||
        (externalDrag && !externalDrag.allowed)) &&
        "et--drop-refused",
      (responsive === "snap" || responsive === "compact") && "et--snap-columns",
      responsive === "compact" && "et--compact-mobile",
      className,
    ]
      .filter(Boolean)
      .join(" "),
  );

  const rootStyle = $derived.by(() => {
    const widthOverrides = columnEditSnap.resizing
      ? new Map([[columnEditSnap.resizing.columnId, columnEditSnap.resizing.width]])
      : undefined;
    const colStyles = buildGridColumnStyles(styleColumns, hasCustomColumnWidths, widthOverrides);
    const nonVirtualTracks =
      collapsed.hiddenRows.size > 0
        ? bodyRowTracks(layout.rows, 0, layout.rows.length, undefined, collapsed.hiddenRows)
        : `repeat(${layout.rows.length}, auto)`;
    const gridCss = serializeStyleObject({
      ...colStyles,
      "grid-template-rows": `repeat(${topRows}, auto) ${isVirtual ? virtualSnap.tracks : nonVirtualTracks}${hasFooter ? " auto" : ""}`,
    });
    const userCss = typeof styleProp === "string" ? styleProp : styleProp ? serializeStyleObject(styleProp) : "";
    return userCss ? `${userCss}; ${gridCss}` : gridCss;
  });

  function bodyRow(rowIndex: number): number {
    return topRows + rowIndex + 1;
  }

  function bodyColumn(columnIndex: number): number {
    return columnIndex + 2;
  }

  function focusActiveTarget() {
    if (!moveFocus || !active) return;
    moveFocus = false;
    const targetKey = collapsed.byStartRow.has(active.row)
      ? positionKey(active.row, 0, 0)
      : positionKey(active.row, active.column, active.index);
    rootEl?.querySelector<HTMLElement>(`[data-et-pos="${targetKey}"]`)?.focus();
  }

  function scrollToRow(rowIndex: number, options?: { readonly block?: "start" | "center" | "nearest"; readonly behavior?: ScrollBehavior }): boolean {
    return scrollToRowDom(rootEl, cornerEl, rowIndex, layout.rows.length, virtualController.rowBox, options);
  }

  export function focusItem(id: string): boolean {
    const card = itemTargets
      ? (layout.placements.find(
          (p): p is CardPlacement => p.kind === "card" && p.itemId === id && !p.carriedOver,
        ) ?? layout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === id))
      : undefined;
    if (!card) return false;
    const line = indexed.cardsByCell.get(`${card.row}:${card.columnIndex}`)?.indexOf(card) ?? 0;
    moveFocus = true;
    focusPos = { row: card.row, column: card.columnIndex, index: (cellTargets ? 1 : 0) + line };
    void tick().then(focusActiveTarget);
    return true;
  }

  export function scrollToTime(time: TimetableItem["start"], options?: { readonly block?: "start" | "center" | "nearest"; readonly behavior?: ScrollBehavior }): boolean {
    const rawRow = findRowForTime(layout.rows, time, resolvedTimeAdapter.parseTime);
    return rawRow >= 0 ? scrollToRow(collapsed.ownerByRow.get(rawRow) ?? rawRow, options) : false;
  }

  export function scrollToNow(options?: { readonly block?: "start" | "center" | "nearest"; readonly behavior?: ScrollBehavior }): boolean {
    return nowRow >= 0 ? scrollToRow(nowRow, options) : false;
  }

  export function scrollToColumn(columnId: string, options?: { readonly inline?: "start" | "center" | "nearest"; readonly behavior?: ScrollBehavior }): boolean {
    return scrollToColumnDom(rootEl, cornerEl, columnId, options);
  }

  function expandRange(summary: { readonly rowStart: number; readonly rowEnd: number; readonly start: number; readonly end: number; readonly rowCount: number; readonly label?: string }) {
    const rangeKey = collapsedRangeKey(summary.rowStart, summary.rowEnd);
    const next = new Set(expandedKeys);
    next.add(rangeKey);
    expandedKeys = next;
    if (interactive) focusPos = { row: summary.rowStart, column: 0, index: 0 };
    onCollapsedRangeToggle?.(summary, true);
    void tick().then(() => {
      const cellTarget = rootEl?.querySelector<HTMLElement>(`[data-et-pos="${positionKey(summary.rowStart, 0, 0)}"]`);
      const timeHeader = rootEl?.querySelector<HTMLElement>(`.et-time[data-row="${summary.rowStart}"]:not(.et-time--collapsed)`);
      if (!cellTarget && timeHeader) timeHeader.tabIndex = -1;
      (cellTarget ?? timeHeader)?.focus();
    });
  }

  function buildRowCells(rowIndex: number, row: (typeof layout.rows)[number], isNow: boolean) {
    const isActiveRow = active?.row === rowIndex;
    const activeColumn = isActiveRow && active ? active.column : -1;
    const activeIndex = isActiveRow && active ? active.index : -1;
    const pinColumn = pinned?.row === rowIndex ? pinned.columnIndex : -1;
    const outsideColumn = (c: number) => c >= 0 && (c < firstColumn || c >= lastColumn);
    const everyColumn = allCards || pinnedEdges.hasPinned || outsideColumn(activeColumn) || outsideColumn(pinColumn);
    const limit = everyColumn ? layout.columns.length : lastColumn;
    const entries: Array<
      | { kind: "gap"; key: string; colIndex: number; colSpan: number }
      | {
          kind: "cell";
          column: (typeof layout.columns)[number];
          info: CellInfo;
          disabled: boolean;
          cellClass: string;
          lanes: number;
          focusSelf: boolean;
          cellTabIndex: number | undefined;
          cellPos: string | undefined;
          hitTabIndex: number;
          hitPos: string;
          reorderPreview:
            | {
                readonly gap: number;
                readonly top?: number;
                readonly allowed: boolean;
                readonly reason?: string;
              }
            | null;
          cards: Array<{
            placement: CardPlacement;
            item: TimetableItem;
            classes: string;
            isSelected: boolean;
            groupLinked: boolean;
            canMove: boolean;
            canReorder: boolean;
            canResizeStart: boolean;
            canResizeEnd: boolean;
            tabIndex: number;
            pos: string;
          }>;
        }
    > = [];

    let nextColumn = 0;
    for (let c = everyColumn ? 0 : firstColumn; c < limit; c++) {
      const column = layout.columns[c];
      if (!column) continue;
      const found = indexed.cardsByCell.get(`${rowIndex}:${column.index}`);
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
      const info: CellInfo = { column: column.id, row: rowIndex, start: row.start, end: row.end };
      const disabled = effectiveIsCellDisabled?.(info, column) ?? false;
      const extraCellClass = cellClassName?.(info, column);
      const pinClasses = pinnedColumnClassNames(
        column.pinned,
        column.index === pinnedEdges.startEdgeIndex,
        column.index === pinnedEdges.endEdgeIndex,
      );
      const cellClass = [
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
      const cellReorderPreview =
        editSession &&
        !editSession.outside &&
        editSession.reorderPreview?.row === rowIndex &&
        editSession.reorderPreview.columnIndex === column.index
          ? editSession.reorderPreview
          : null;
      if (isVirtual && column.index > nextColumn) {
        entries.push({
          kind: "gap",
          key: `gap${nextColumn}`,
          colIndex: nextColumn,
          colSpan: column.index - nextColumn,
        });
      }
      nextColumn = column.index + 1;
      const isActiveCell = c === activeColumn;
      const tabIndexOf = (index: number) => (isActiveCell && index === activeIndex ? 0 : -1);
      const focusSelf = interactive && targetCount(cellCards.length, cellTargets, itemTargets) === 0;
      const cardOffset = cellTargets ? 1 : 0;

      const cards: Array<{
        placement: CardPlacement;
        item: TimetableItem;
        classes: string;
        isSelected: boolean;
        groupLinked: boolean;
        canMove: boolean;
        canReorder: boolean;
        canResizeStart: boolean;
        canResizeEnd: boolean;
        tabIndex: number;
        pos: string;
      }> = [];
      for (let line = 0; line < cellCards.length; line++) {
        const placement = cellCards[line];
        if (!placement) continue;
        const item = itemById.get(placement.itemId);
        if (!item) continue;
        const isSelected = selectedIdSet.has(placement.itemId);
        const cls = ["et-card"];
        if (!placement.isFirst) cls.push("et-card--continued");
        if (!placement.isLast) cls.push("et-card--continues");
        if (linkedItemId === placement.itemId) cls.push("et-card--linked");
        if (activeItemId === placement.itemId) cls.push("et-card--active");
        if (isSelected) cls.push("et-card--selected");
        const isActiveItem = activeItemId === placement.itemId;
        const groupLinked = isGroupLinked(item);
        if (groupLinked) {
          cls.push("et-card--group-linked");
          cls.push("et-card--linked");
        }
        if (isActiveItem && activeGroupId !== undefined) {
          cls.push("et-card--linked");
        }
        const extra = itemClassName?.(item);
        if (extra) cls.push(extra);
        const caps = computeCardCapabilities(
          placement,
          item,
          onItemMove !== undefined || onItemsMove !== undefined || (hasPinnedTop && onItemMoveToPinnedTop !== undefined),
          onItemResize !== undefined,
          resizeEdges,
          canDragItem,
          onItemReorder !== undefined,
          cellCards.length,
        );
        if (caps.canResizeStart && caps.canResizeEnd) cls.push("et-card--resize-both");
        if (draggingIdSet.has(placement.itemId)) cls.push("et-card--dragging");
        cards.push({
          placement,
          item,
          classes: cls.join(" "),
          isSelected,
          groupLinked,
          canMove: caps.canMove,
          canReorder: caps.canReorder,
          canResizeStart: caps.canResizeStart,
          canResizeEnd: caps.canResizeEnd,
          tabIndex: tabIndexOf(cardOffset + line),
          pos: positionKey(rowIndex, c, cardOffset + line),
        });
      }

      entries.push({
        kind: "cell",
        column,
        info,
        disabled,
        cellClass,
        lanes: layout.barLanes[column.id] ?? 0,
        focusSelf,
        cellTabIndex: focusSelf ? tabIndexOf(0) : undefined,
        cellPos: focusSelf ? positionKey(rowIndex, c, 0) : undefined,
        hitTabIndex: tabIndexOf(0),
        hitPos: positionKey(rowIndex, c, 0),
        reorderPreview: cellReorderPreview,
        cards,
      });
    }
    return entries;
  }

  function barClass(itemId: string, pinned: "start" | "end" | undefined, groupLinked: boolean): string {
    const item = itemClassName && itemById.get(itemId);
    const extra = item ? itemClassName(item) : undefined;
    return [
      "et-bar",
      pinned && `et-bar--pinned-${pinned}`,
      linkedItemId === itemId && "et-bar--linked",
      activeItemId === itemId && "et-bar--active",
      selectedIdSet.has(itemId) && "et-bar--selected",
      groupLinked && "et-bar--group-linked",
      extra,
    ]
      .filter(Boolean)
      .join(" ");
  }

  function armFind(el: HTMLDivElement) {
    if (!("armed" in el.dataset)) {
      el.setAttribute("hidden", "until-found");
      el.dataset.armed = "";
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (columnEditController.onKeyDown(event)) return;
    if (pinnedController.onKeyDown(event)) return;
    if (editController.onKeyDown(event)) return;
    if (rangeController.onKeyDown(event)) return;
    editController.pendingFocus.current = null;
    pinnedController.pendingFocus.current = null;
    if (onSelectionChange && !editSession && !pinnedSession && !rangeSession) {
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
    if (onItemContextMenu && (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey))) {
      const card = event.target instanceof Element ? event.target.closest<HTMLElement>(".et-card[data-item]") : null;
      const found = card && editController.cardPlacement(card);
      if (card && found) {
        event.preventDefault();
        editController.markContextKey();
        onItemContextMenu(found.item, found.placement, { anchor: card, point: null, via: "keyboard" });
        return;
      }
    }
    const posEl = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-et-pos]") : null;
    const from = parsePosition(posEl?.dataset.etPos);
    if (from && collapsed.byStartRow.has(from.row) && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      return;
    }
    const to =
      from &&
      nextPosition(from, { key: event.key, ctrlKey: event.ctrlKey, metaKey: event.metaKey, rtl: isRtl() }, shape);
    if (!to) return;
    event.preventDefault();
    moveFocus = true;
    focusPos = to;
    void tick().then(focusActiveTarget);
  }

  function handleRootClick(event: MouseEvent) {
    if (!onSelectionChange || selectedIdList.length === 0) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(".et-cell") && !target.closest(".et-card")) {
      applySelection("clear", undefined, null, null, event.detail === 0 ? "keyboard" : "pointer");
    }
  }

  function handleKeyup(event: KeyboardEvent) {
    editController.onKeyUp(event);
    pinnedController.onKeyUp(event);
    rangeController.onKeyUp(event);
  }

  function handleFocusin(event: FocusEvent) {
    const target = event.target instanceof Element ? event.target : null;
    const card = target?.closest<HTMLElement>(".et-card[data-item]");
    const pinned = target?.closest<HTMLElement>(".et-pinned-card[data-pinned-item]");
    focusedItemId = card?.dataset.item ?? pinned?.dataset.pinnedItem ?? null;
    const posEl = target?.closest<HTMLElement>("[data-et-pos]") ?? null;
    const pos = parsePosition(posEl?.dataset.etPos);
    if (!pos) return;
    if (!focusPos || positionKey(focusPos.row, focusPos.column, focusPos.index) !== positionKey(pos.row, pos.column, pos.index)) {
      focusPos = pos;
    }
  }

  function handleFocusout(event: FocusEvent) {
    if (rootEl && (anyEditable || onRangeSelect)) {
      editController.onBlur(event.target, event.relatedTarget, rootEl);
      pinnedController.onBlur(event.target, event.relatedTarget, rootEl);
      rangeController.onBlur(event.target, event.relatedTarget);
    }
    const related = event.relatedTarget;
    if (!(rootEl && related instanceof Node && rootEl.contains(related))) focusedItemId = null;
  }

  function handlePointerover(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    const pinned =
      event.target instanceof Element ? event.target.closest<HTMLElement>(".et-pinned-card[data-pinned-item]") : null;
    setHoverTarget(resolveItemTarget(rootEl, event.target, layout, itemById, indexed.cardsByCell), pinned?.dataset.pinnedItem);
  }

  function handlePointerout(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    const related = event.relatedTarget;
    if (rootEl && related instanceof Node && rootEl.contains(related)) {
      if (
        (related instanceof Element && related.closest(".et-pinned-card[data-pinned-item]")) ||
        resolveItemTarget(rootEl, related, layout, itemById, indexed.cardsByCell)
      ) return;
    }
    setHoverTarget(null);
  }

  function handlePointerleave(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    setHoverTarget(null);
  }

  function handlePointerdown(event: PointerEvent) {
    columnEditController.onPointerDown(event);
    pinnedController.onPointerDown(event);
    editController.onPointerDown(event);
    rangeController.onPointerDown(event);
  }

  function handleClickCapture(event: MouseEvent) {
    if (columnEditController.onClickCapture(event)) return;
    if (
      editController.shouldSuppressClick() ||
      pinnedController.shouldSuppressClick() ||
      rangeController.shouldSuppressClick()
    ) {
      event.stopPropagation();
      event.preventDefault();
    }
  }

  function handleContextmenu(event: MouseEvent) {
    const card = event.target instanceof Element ? event.target.closest<HTMLElement>(".et-card[data-item]") : null;
    if (!card) return;
    if (editController.touchPress.current) {
      event.preventDefault();
      return;
    }
    if (!onItemContextMenu) return;
    event.preventDefault();
    if (editController.contextFromKey()) return;
    const found = editController.cardPlacement(card);
    if (found) {
      onItemContextMenu(found.item, found.placement, {
        anchor: card,
        point: { x: event.clientX, y: event.clientY },
        via: "pointer",
      });
    }
  }

  function handleDragstart(event: Event) {
    event.preventDefault();
  }

  function handleDragover(event: DragEvent) {
    if (!onExternalDrop || editSession) return;
    const computedDrag = resolveExternalDrag(rootEl, event.target, event.dataTransfer, {
      layout,
      externalDropDuration,
      isCellDisabled: effectiveIsCellDisabled,
      getCellDisabledReason,
      canDropExternal,
    });
    if (!computedDrag) {
      if (externalDrag) externalDrag = null;
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = computedDrag.state.allowed ? "copy" : "none";
    if (!sameExternalDragState(externalDrag, computedDrag.state)) {
      externalDrag = computedDrag.state;
    }
  }

  function handleDragleave(event: DragEvent) {
    const next = event.relatedTarget;
    if (!(next instanceof Node && rootEl?.contains(next))) externalDrag = null;
  }

  function handleDrop(event: DragEvent) {
    if (!onExternalDrop || editSession) return;
    const computedDrag = resolveExternalDrag(rootEl, event.target, event.dataTransfer, {
      layout,
      externalDropDuration,
      isCellDisabled: effectiveIsCellDisabled,
      getCellDisabledReason,
      canDropExternal,
    });
    externalDrag = null;
    if (!computedDrag) return;
    event.preventDefault();
    if (computedDrag.state.allowed) onExternalDrop(computedDrag.payload);
  }

  function handleItemClick(event: MouseEvent, item: TimetableItem, placement: CardPlacement) {
    const via = event.detail === 0 ? "keyboard" : "pointer";
    if (onSelectionChange) {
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
    onItemClick?.(item, placement, {
      anchor: target,
      point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
      via,
    });
  }

  function handleItemDoubleClick(event: MouseEvent, item: TimetableItem, placement: CardPlacement) {
    if (!onItemDoubleClick) return;
    if (event.target instanceof Element && event.target.closest("[data-et-resize]")) return;
    const target = event.currentTarget as HTMLElement;
    onItemDoubleClick(item, placement, {
      anchor: target,
      point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
      via: event.detail === 0 ? "keyboard" : "pointer",
    });
  }

  function handleHeaderClick(event: MouseEvent, cell: HeaderCell, meta: ColumnHeaderMeta) {
    onHeaderClick?.(cell, {
      anchor: event.currentTarget as HTMLElement,
      point: event.detail === 0 ? null : { x: event.clientX, y: event.clientY },
      via: event.detail === 0 ? "keyboard" : "pointer",
      meta,
    });
  }

  $effect(() => {
    editController.updateOptions(buildEditOptions());
    pinnedController.updateOptions(buildPinnedOptions());
    rangeController.updateOptions(buildRangeOptions());
    columnEditController.updateOptions(buildColumnEditOptions());
    editController.reconcile();
    pinnedController.reconcile();
  });

  $effect(() => {
    return () => {
      editController.destroy();
      pinnedController.destroy();
      rangeController.destroy();
      columnEditController.destroy();
    };
  });

  $effect(() => {
    const root = rootEl;
    if (!isVirtual || !root) return;
    return virtualController.attach(getRefs);
  });

  $effect(() => {
    void virtualSnap;
    void rowsToRender;
    if (!isVirtual || !rootEl) return;
    virtualController.afterCommit(getRefs());
  });

  $effect(() => {
    void layout.rows;
    void layout.columns.length;
    void hasCustomColumnWidths;
    void (hasPinnedTop ? (pinnedTopGroup?.maxLines ?? 1) : 0);
    void collapsed.hiddenRows;
    if (!isVirtual || !rootEl) return;
    virtualController.recomputeWindow(getRefs());
  });

  $effect(() => {
    const root = rootEl;
    const count = headerRows;
    const pinnedTop = hasPinnedTop;
    void layout.header;
    if (!root) return;
    return observeStickyHeaders(root, count, pinnedTop);
  });

  $effect(() => {
    const root = rootEl;
    const cols = layout.columns;
    if (!root) return;
    return observeStickyColumns(root, cols);
  });

  $effect(() => {
    if (!(isVirtual && findInPage)) {
      findReady = false;
      return;
    }
    const timer = window.setTimeout(() => {
      findReady = true;
    }, 0);
    return () => window.clearTimeout(timer);
  });

  $effect(() => {
    const scrollKey =
      editSession?.via === "keyboard"
        ? `b:${editSession.pinnedTopColumn ?? editSession.target.row}:${editSession.target.column}`
        : pinnedSession?.via === "keyboard" && pinnedSession.schedule
          ? `p:${pinnedSession.schedule.row}:${pinnedSession.schedule.columnIndex}`
          : "";
    if (!scrollKey) return;
    scrollKeyboardDragPreviewIntoView(rootEl, cornerEl, dropAnchorEl);
  });

  $effect(() => {
    const currentLayout = layout;
    const currentItems = itemById;
    const currentCells = indexed.cardsByCell;
    const pending = editController.pendingFocus.current;
    if (pending === null) return;
    const card =
      currentLayout.placements.find(
        (p): p is CardPlacement => p.kind === "card" && p.itemId === pending.id && p.carriedOver === pending.carriedOver,
      ) ?? currentLayout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === pending.id);
    const prev = currentItems.has(pending.id) ? card : undefined;
    if (!prev) return;
    const line = currentCells.get(`${prev.row}:${prev.columnIndex}`)?.indexOf(prev) ?? 0;
    editController.pendingFocus.current = null;
    moveFocus = true;
    focusPos = { row: prev.row, column: prev.columnIndex, index: (cellTargets ? 1 : 0) + line };
    void tick().then(focusActiveTarget);
  });

  $effect(() => {
    void pinnedTopGroup;
    const pendingId = pinnedController.pendingFocus.current;
    if (!pendingId) return;
    const escaped = typeof CSS !== "undefined" ? CSS.escape(pendingId) : pendingId;
    const el = rootEl?.querySelector<HTMLElement>(`.et-pinned-card[data-pinned-item="${escaped}"]`);
    if (el) {
      pinnedController.pendingFocus.current = null;
      el.focus();
    }
  });
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  bind:this={rootEl}
  class={rootClasses}
  style={rootStyle}
  {dir}
  role={interactive ? "grid" : "table"}
  aria-multiselectable={interactive && onSelectionChange !== undefined ? "true" : undefined}
  aria-label={ariaLabelProp ?? ariaLabel ?? resolvedMessages.tableLabel}
  aria-rowcount={topRows + layout.rows.length + (hasFooter ? 1 : 0)}
  aria-colcount={layout.columns.length + 1}
  onclick={onSelectionChange ? handleRootClick : undefined}
  onkeydown={interactive || pinnedEditable || columnEditable ? handleKeydown : undefined}
  onkeyup={anyEditable || onRangeSelect ? handleKeyup : undefined}
  onfocusin={interactive || hasPinnedTop ? handleFocusin : undefined}
  onfocusout={interactive || anyEditable || hasPinnedTop ? handleFocusout : undefined}
  onpointerover={handlePointerover}
  onpointerout={handlePointerout}
  onpointerleave={handlePointerleave}
  onpointerdown={anyEditable || onItemContextMenu || onRangeSelect ? handlePointerdown : undefined}
  onclickcapture={anyEditable || onItemContextMenu || onRangeSelect ? handleClickCapture : undefined}
  oncontextmenu={onItemContextMenu || editable ? handleContextmenu : undefined}
  ondragstart={anyEditable ? handleDragstart : undefined}
  ondragover={onExternalDrop ? handleDragover : undefined}
  ondragleave={onExternalDrop ? handleDragleave : undefined}
  ondrop={onExternalDrop ? handleDrop : undefined}
>
  {#each headerByRow as cells, level (`h${level}`)}
    <div role="row" class="et-row" aria-rowindex={level + 1}>
      {#if level === 0}
        <div
          bind:this={cornerEl}
          class="et-corner"
          role="columnheader"
          aria-rowspan={headerRows > 1 ? headerRows : undefined}
          aria-colindex={isVirtual ? 1 : undefined}
          style="grid-row: 1 / span {headerRows}; grid-column: 1"
        >
          <span class="et-sr-only">{effectiveTimeColumnLabel}</span>
        </div>
      {/if}
      {#each cells as cell (cell.id)}
        {@const meta = headerMeta.get(cell.id) ?? EMPTY_HEADER_META}
        {@const endColIndex = cell.columnStart + cell.columnSpan - 1}
        {@const pinClasses = pinnedColumnClassNames(
          cell.pinned,
          cell.pinned === "start" && endColIndex === pinnedEdges.startEdgeIndex,
          cell.pinned === "end" && cell.columnStart === pinnedEdges.endEdgeIndex,
        )}
        {@const pinCss =
          cell.pinned === "start"
            ? `; inset-inline-start: var(--_et-pin-start-${cell.columnStart}, var(--_et-time-width))`
            : cell.pinned === "end"
              ? `; inset-inline-end: var(--_et-pin-end-${endColIndex}, 0px)`
              : ""}
        {@const leafCol = cell.isLeaf ? layout.columns[cell.columnStart] : undefined}
        {@const canReorderCol =
          cell.isLeaf &&
          onColumnReorder !== undefined &&
          (findReorderableSiblings(layout.columns, cell.id)?.siblings.length ?? 0) > 1}
        {@const canResizeCol = cell.isLeaf && canResizeColumns}
        {@const isDraggingCol = columnEditSnap.reordering?.columnId === cell.id}
        {@const dropLine =
          columnEditSnap.reordering?.preview?.targetColumnIndex === cell.columnStart
            ? columnEditSnap.reordering.preview
            : null}
        {@const currentResizingWidth =
          columnEditSnap.reordering === null && columnEditSnap.resizing?.columnId === cell.id
            ? columnEditSnap.resizing.width
            : undefined}
        {@const currentWidth = Math.round(
          currentResizingWidth ?? (typeof leafCol?.width === "number" ? leafCol.width : 144),
        )}
        {@const cellCollapsible = cell.collapsible}
        {@const cellCollapsed = cell.collapsed}
        {@const collapsedChildCount = cell.collapsedChildCount ?? 0}
        {@const headerClasses = [
          "et-header",
          cell.isLeaf ? "et-header--leaf" : "et-header--group",
          cell.pinned && `et-header--pinned-${cell.pinned}`,
          ...pinClasses,
          onHeaderClick && "et-header--clickable",
          canReorderCol && "et-header--reorderable",
          isDraggingCol && "et-header--dragging",
          cellCollapsible && "et-header--collapsible",
          cellCollapsed && "et-header--collapsed-group",
        ]
          .filter(Boolean)
          .join(" ")}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div
          role="columnheader"
          class={headerClasses}
          data-column={cell.id}
          data-pinned={cell.pinned}
          data-et-col-index={cell.isLeaf ? cell.columnStart : undefined}
          data-et-col-reorder={canReorderCol ? cell.id : undefined}
          data-et-header-row={headerRows > 1 && cell.rowSpan === 1 ? cell.headerRow : undefined}
          data-collapsed-group={cellCollapsed ? "true" : undefined}
          tabindex={canReorderCol && !onHeaderClick ? 0 : undefined}
          aria-colindex={isVirtual ? bodyColumn(cell.columnStart) : undefined}
          aria-colspan={cell.columnSpan > 1 ? cell.columnSpan : undefined}
          aria-rowspan={cell.rowSpan > 1 ? cell.rowSpan : undefined}
          style="grid-row: {cell.headerRow + 1} / span {cell.rowSpan}; grid-column: {bodyColumn(cell.columnStart)} / span {cell.columnSpan}{cell.headerRow > 0 ? `; top: var(--_et-header-top-${cell.headerRow}, 0px)` : ''}{pinCss}"
        >
          {#snippet headerContent()}
            {#if columnHeaderSnippet}
              {@render columnHeaderSnippet(cell, meta)}
            {:else if cell.isLeaf && meta.hiddenBars > 0}
              {@const badgeLabel = resolvedMessages.hiddenBarsLabel(meta.hiddenBars)}
              {cell.label}<span class="et-header-badge" data-hidden-bars={meta.hiddenBars} title={badgeLabel}><span aria-hidden="true">+{meta.hiddenBars}</span><span class="et-sr-only"> ({badgeLabel})</span></span>
            {:else}
              {cell.label}
            {/if}
          {/snippet}
          {#snippet headerBody()}
            {#if onHeaderClick}
              <button type="button" class="et-header-button" onclick={(e) => handleHeaderClick(e, cell, meta)}>
                {@render headerContent()}
              </button>
            {:else}
              {@render headerContent()}
            {/if}
          {/snippet}
          {#if cellCollapsible}
            <span class="et-header-collapse">
              {@render headerBody()}
              <button
                type="button"
                class="et-header-collapse-btn"
                aria-expanded={!cellCollapsed}
                aria-label={cellCollapsed
                  ? resolvedMessages.expandGroupLabel(cell.label, collapsedChildCount)
                  : resolvedMessages.collapseGroupLabel(cell.label)}
                onclick={() => toggleCollapsedGroup(cell.id)}
              ></button>
              {#if cellCollapsed}<span class="et-header-collapse-count" aria-hidden="true">{collapsedChildCount}</span>{/if}
            </span>
          {:else}
            {@render headerBody()}
          {/if}
          {#if canResizeCol}
            <span
              class="et-col-resize-handle"
              data-et-col-resize={cell.id}
              role="separator"
              aria-orientation="vertical"
              aria-label={resolvedMessages.resizeColumnLabel(cell.label)}
              aria-valuemin={typeof leafCol?.minWidth === "number"
                ? Math.max(1, Math.round(leafCol.minWidth))
                : DEFAULT_COLUMN_RESIZE_MIN}
              aria-valuenow={currentWidth}
              aria-valuemax={Math.max(1200, currentWidth)}
              tabindex="0"
            ></span>
          {/if}
          {#if dropLine}
            <span
              class={[
                "et-col-drop-line",
                `et-col-drop-line--${dropLine.edge}`,
                !dropLine.allowed && "et-col-drop-line--refused",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-hidden="true"
            ></span>
          {/if}
        </div>
      {/each}
    </div>
  {/each}

  {#if hasPinnedTop}
    <div role="row" class="et-row et-row--pinned-top" aria-rowindex={headerRows + 1}>
      <div
        role="rowheader"
        class="et-pinned-label"
        aria-colindex={isVirtual ? 1 : undefined}
        style="grid-row: {headerRows + 1}; grid-column: 1"
      >
        {effectivePinnedTopLabel}
      </div>
      {#each layout.columns as col (col.id)}
        {@const colItems = pinnedTopGroup?.itemsByColumn.get(col.id) ?? []}
        {@const bodyDrop = Boolean(editSession && !editSession.outside && editSession.pinnedTopColumn === col.index)}
        {@const pinnedDrop = Boolean(pinnedSession && !pinnedSession.outside && pinnedSession.targetPinnedColumn === col.index)}
        {@const isDropTarget = bodyDrop || pinnedDrop}
        {@const dropAllowed = bodyDrop ? Boolean(editSession?.allowed) : pinnedDrop ? Boolean(pinnedSession?.allowed) : true}
        {@const dropReason = bodyDrop ? editSession?.reason : pinnedDrop ? pinnedSession?.reason : undefined}
        {@const pReorder =
          pinnedSession && !pinnedSession.outside && pinnedSession.pinnedReorderPreview?.columnIndex === col.index
            ? pinnedSession.pinnedReorderPreview
            : null}
        {@const pinClasses = pinnedColumnClassNames(
          col.pinned,
          col.index === pinnedEdges.startEdgeIndex,
          col.index === pinnedEdges.endEdgeIndex,
        )}
        {@const pinCss =
          col.pinned === "start"
            ? `; inset-inline-start: var(--_et-pin-start-${col.index}, var(--_et-time-width))`
            : col.pinned === "end"
              ? `; inset-inline-end: var(--_et-pin-end-${col.index}, 0px)`
              : ""}
        <div
          role={interactive ? "gridcell" : "cell"}
          class={[
            "et-pinned-cell",
            col.pinned && `et-pinned-cell--pinned-${col.pinned}`,
            ...pinClasses,
            isDropTarget && (dropAllowed ? "et-pinned-cell--drop" : "et-pinned-cell--drop-refused"),
          ]
            .filter(Boolean)
            .join(" ")}
          data-pinned-column={col.id}
          data-pinned={col.pinned}
          aria-colindex={isVirtual ? bodyColumn(col.index) : undefined}
          style="grid-row: {headerRows + 1}; grid-column: {bodyColumn(col.index)}{pinCss}"
        >
          {#if onPinnedTopCellClick}
            <button
              type="button"
              class="et-cell-hit"
              aria-label="{effectivePinnedTopLabel}, {col.label}"
              onclick={() => onPinnedTopCellClick(col)}
            ></button>
          {/if}
          {#if colItems.length > 0}
            <div role="list" class="et-card-list">
              {#each colItems as pItem, idx (pItem.id)}
                {@const extra = pinnedTopItemClassName?.(pItem)}
                {@const groupLinked = isGroupLinked(pItem)}
                {@const pClasses = [
                  "et-card",
                  "et-pinned-card",
                  activeItemId === pItem.id && "et-card--active",
                  pinnedSession?.item.id === pItem.id && "et-card--dragging",
                  groupLinked && "et-card--group-linked",
                  extra,
                ]
                  .filter(Boolean)
                  .join(" ")}
                <div role="listitem" class="et-card-item" aria-posinset={idx + 1} aria-setsize={colItems.length}>
                  {#if pinnedCardsFocusable}
                    <button
                      type="button"
                      class={pClasses}
                      data-pinned-item={pItem.id}
                      data-group-linked={groupLinked ? "true" : undefined}
                      data-et-pinned-draggable={pinnedEditable ? "" : undefined}
                      aria-describedby={pinnedEditable ? describedById : undefined}
                      onclick={onPinnedTopItemClick
                        ? (e) =>
                            onPinnedTopItemClick(pItem, {
                              anchor: e.currentTarget,
                              point: e.detail === 0 ? null : { x: e.clientX, y: e.clientY },
                              via: e.detail === 0 ? "keyboard" : "pointer",
                            })
                        : undefined}
                      ondblclick={onPinnedTopItemDoubleClick
                        ? (e) =>
                            onPinnedTopItemDoubleClick(pItem, {
                              anchor: e.currentTarget,
                              point: e.detail === 0 ? null : { x: e.clientX, y: e.clientY },
                              via: e.detail === 0 ? "keyboard" : "pointer",
                            })
                        : undefined}
                    >
                      {#if pinnedTopItemSnippet}
                        {@render pinnedTopItemSnippet({ item: pItem, column: col, index: idx })}
                      {:else}
                        {defaultGetItemText(pItem)}
                      {/if}
                    </button>
                  {:else}
                    <div class={pClasses} data-pinned-item={pItem.id} data-group-linked={groupLinked ? "true" : undefined}>
                      {#if pinnedTopItemSnippet}
                        {@render pinnedTopItemSnippet({ item: pItem, column: col, index: idx })}
                      {:else}
                        {defaultGetItemText(pItem)}
                      {/if}
                    </div>
                  {/if}
                </div>
              {/each}
            </div>
          {/if}
          {#if isDropTarget && !dropAllowed && dropReason}
            <span class="et-pinned-drop-label"><span class="et-drop-reason">{dropReason}</span></span>
          {/if}
          {#if pReorder}
            <div
              class={["et-drop-line", !pReorder.allowed && "et-drop-line--refused"].filter(Boolean).join(" ")}
              aria-hidden="true"
              data-gap={pReorder.gap}
              style="--et-drop-line-index: {pReorder.gap}{pReorder.top === undefined ? '' : `; --et-drop-line-top: ${pReorder.top}px`}"
            >
              {#if !pReorder.allowed && pReorder.reason}
                <span class="et-drop-line-label">
                  <span class="et-drop-reason">{pReorder.reason}</span>
                </span>
              {/if}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}

  {#each visibleBgBands as band (`bg:${band.key}`)}
    <div
      class={["et-bg-range", `et-bg-range--${band.kind}`, band.className].filter(Boolean).join(" ")}
      aria-hidden="true"
      data-range-kind={band.kind}
      data-range-id={band.id}
      style="grid-row: {bodyRow(band.rowStart)} / {bodyRow(band.rowEnd) + 1}; grid-column: {bodyColumn(band.columnIndex)}"
    >
      {#if band.label}
        <span class="et-bg-range-label">{band.label}</span>
      {/if}
    </div>
  {/each}

  {#each rowsToRender as r (`r${r}`)}
    {#if !collapsed.hiddenRows.has(r)}
      {@const row = layout.rows[r]}
      {#if row}
        {@const summary = collapsed.byStartRow.get(row.index)}
        {@const gRow = bodyRow(row.index)}
        {#if summary}
          {@const rangeKey = collapsedRangeKey(summary.rowStart, summary.rowEnd)}
          {@const isActiveRow = active?.row === row.index}
          <div role="row" class="et-row et-row--collapsed" aria-rowindex={gRow}>
            <div
              role="rowheader"
              class="et-time et-time--collapsed"
              data-row={row.index}
              aria-colindex={isVirtual ? 1 : undefined}
              style="grid-row: {gRow}; grid-column: 1"
            >
              {resolvedTimeAdapter.formatTimeRange(summary.start, summary.end)}
            </div>
            <div
              role={interactive ? "gridcell" : "cell"}
              class="et-collapsed-cell"
              data-collapsed-range={rangeKey}
              aria-colindex={isVirtual ? 2 : undefined}
              aria-colspan={layout.columns.length}
              style="grid-row: {gRow}; grid-column: 2 / -1"
            >
              <button
                type="button"
                class="et-collapsed-toggle"
                aria-expanded="false"
                tabindex={interactive ? (isActiveRow ? 0 : -1) : undefined}
                data-et-pos={interactive ? positionKey(row.index, 0, 0) : undefined}
                onclick={() => expandRange(summary)}
              >
                {#if collapsedRangeSnippet}
                  {@render collapsedRangeSnippet(summary)}
                {:else}
                  {resolvedMessages.collapsedRangeLabel(summary, resolvedTimeAdapter.formatTimeRange)}
                {/if}
              </button>
            </div>
          </div>
        {:else}
          {@const isNow = row.index === nowRow}
          <div role="row" class="et-row" aria-rowindex={gRow}>
            <div
              role="rowheader"
              class={isNow ? "et-time et-time--now" : "et-time"}
              aria-current={isNow ? "time" : undefined}
              data-row={row.index}
              aria-colindex={isVirtual ? 1 : undefined}
              style="grid-row: {gRow}; grid-column: 1"
            >
              {#if timeSnippet}
                {@render timeSnippet(row)}
              {:else}
                {resolvedTimeAdapter.formatTime(row.start)}
              {/if}
            </div>

            {#each buildRowCells(row.index, row, isNow) as entry (entry.kind === "gap" ? entry.key : entry.column.id)}
              {#if entry.kind === "gap"}
                <div
                  role={interactive ? "gridcell" : "cell"}
                  class="et-gap"
                  aria-colindex={bodyColumn(entry.colIndex)}
                  aria-colspan={entry.colSpan}
                  style="grid-row: {gRow}; grid-column: {bodyColumn(entry.colIndex)} / span {entry.colSpan}"
                ></div>
              {:else}
                <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                <div
                  role={interactive ? "gridcell" : "cell"}
                  class={entry.cellClass}
                  aria-current={isNow ? "time" : undefined}
                  aria-disabled={entry.disabled ? "true" : undefined}
                  tabindex={entry.cellTabIndex}
                  data-et-pos={entry.cellPos}
                  data-column={entry.column.id}
                  data-pinned={entry.column.pinned}
                  data-row={row.index}
                  data-disabled={entry.disabled ? "" : undefined}
                  aria-colindex={isVirtual ? entry.column.index + 2 : undefined}
                  style="grid-row: {gRow}; grid-column: {entry.column.index + 2}; --et-lines: {row.lines}; --et-bar-lanes: {entry.lanes}{entry.column.pinned === 'start' ? `; inset-inline-start: var(--_et-pin-start-${entry.column.index}, var(--_et-time-width))` : entry.column.pinned === 'end' ? `; inset-inline-end: var(--_et-pin-end-${entry.column.index}, 0px)` : ''}"
                >
                  {#if cellTargets}
                    <button
                      type="button"
                      class="et-cell-hit"
                      aria-label={getCellLabel
                        ? getCellLabel(entry.info, entry.column)
                        : defaultGetCellLabel(entry.info, entry.column, resolvedTimeAdapter.formatTime)}
                      aria-disabled={entry.disabled ? "true" : undefined}
                      tabindex={entry.hitTabIndex}
                      data-et-pos={entry.hitPos}
                      onclick={() => {
                        if (!entry.disabled) onCellClick?.(entry.info);
                      }}
                      ondblclick={onCellDoubleClick
                        ? () => {
                            if (!entry.disabled) onCellDoubleClick(entry.info);
                          }
                        : undefined}
                    ></button>
                  {/if}

                  {#if entry.cards.length > 0}
                    <div role="list" class="et-card-list">
                      {#each entry.cards as card, cardIndex (`${card.placement.itemId}:${card.placement.row}`)}
                        <div
                          role="listitem"
                          class="et-card-item"
                          aria-posinset={cardIndex + 1}
                          aria-setsize={entry.cards.length}
                        >
                          {#snippet cardContent()}
                            {#if card.placement.bufferBefore !== undefined}
                              <span class="et-card-buffer et-card-buffer--before" aria-hidden="true">-{card.placement.bufferBefore}m</span>
                            {/if}
                            <span class="et-sr-only">
                              {timeRange(card.item, resolvedTimeAdapter.formatTimeRange, resolvedTimeAdapter.parseTime)}
                              {card.placement.bufferBefore !== undefined ? ` ${card.placement.bufferBefore} minutes of buffer before.` : ""}
                              {card.placement.bufferAfter !== undefined ? ` ${card.placement.bufferAfter} minutes of buffer after.` : ""}
                            </span>
                            {#if itemSnippet}
                              {@render itemSnippet({ item: card.item, placement: card.placement })}
                            {:else}
                              {defaultGetItemText(card.item)}
                            {/if}
                            {#if card.placement.bufferAfter !== undefined}
                              <span class="et-card-buffer et-card-buffer--after" aria-hidden="true">+{card.placement.bufferAfter}m</span>
                            {/if}
                          {/snippet}
                          {#if itemTargets}
                            <button
                              type="button"
                              class={card.classes}
                              data-item={card.placement.itemId}
                              data-line={card.placement.line}
                              data-selected={card.isSelected ? "" : undefined}
                              aria-pressed={selectionEnabled ? (card.isSelected ? "true" : "false") : undefined}
                              data-et-draggable={card.canMove || card.canReorder ? "" : undefined}
                              aria-describedby={card.canMove || card.canReorder || card.canResizeStart || card.canResizeEnd ? describedById : undefined}
                              data-group-linked={card.groupLinked ? "true" : undefined}
                              data-buffer-before={card.placement.bufferBefore}
                              data-buffer-after={card.placement.bufferAfter}
                              tabindex={card.tabIndex}
                              data-et-pos={card.pos}
                              onclick={(e) => handleItemClick(e, card.item, card.placement)}
                              ondblclick={onItemDoubleClick ? (e) => handleItemDoubleClick(e, card.item, card.placement) : undefined}
                            >
                              {#if card.canResizeStart}
                                <span class="et-resize-handle et-resize-handle--start" data-et-resize="start" aria-hidden="true"></span>
                              {/if}
                              {@render cardContent()}
                              {#if card.canResizeEnd}
                                <span class="et-resize-handle et-resize-handle--end" data-et-resize="end" aria-hidden="true"></span>
                              {/if}
                            </button>
                          {:else}
                            <div
                              class={card.classes}
                              data-item={card.placement.itemId}
                              data-line={card.placement.line}
                              data-selected={card.isSelected ? "" : undefined}
                              data-group-linked={card.groupLinked ? "true" : undefined}
                              data-buffer-before={card.placement.bufferBefore}
                              data-buffer-after={card.placement.bufferAfter}
                            >
                              {@render cardContent()}
                            </div>
                          {/if}
                        </div>
                      {/each}
                    </div>
                  {/if}

                  {#if entry.reorderPreview}
                    <div
                      class={["et-drop-line", !entry.reorderPreview.allowed && "et-drop-line--refused"].filter(Boolean).join(" ")}
                      aria-hidden="true"
                      data-gap={entry.reorderPreview.gap}
                      style="--et-drop-line-index: {entry.reorderPreview.gap}{entry.reorderPreview.top === undefined ? '' : `; --et-drop-line-top: ${entry.reorderPreview.top}px`}"
                    >
                      {#if !entry.reorderPreview.allowed && entry.reorderPreview.reason}
                        <span class="et-drop-line-label">
                          <span class="et-drop-reason">{entry.reorderPreview.reason}</span>
                        </span>
                      {/if}
                    </div>
                  {/if}
                </div>
              {/if}
            {/each}
          </div>
        {/if}
      {/if}
    {/if}
  {/each}

  {#each visibleBars as bar (`bar:${bar.itemId}:${bar.column}:${bar.carriedOver ? "next" : "same"}`)}
    {@const barCol = layout.columns[bar.columnIndex]}
    {@const barPinCss =
      barCol?.pinned === "start"
        ? `; --et-pin-offset: var(--_et-pin-start-${bar.columnIndex}, var(--_et-time-width))`
        : barCol?.pinned === "end"
          ? `; --et-pin-offset: var(--_et-pin-end-${bar.columnIndex}, 0px); --et-pin-width: var(--_et-col-width-${bar.columnIndex}, var(--_et-column-min-width))`
          : ""}
    {@const groupLinked = isGroupLinked(itemById.get(bar.itemId))}
    <div
      class={barClass(bar.itemId, barCol?.pinned, groupLinked)}
      aria-hidden="true"
      data-item={bar.itemId}
      data-carried-over={bar.carriedOver ? "" : undefined}
      data-group-linked={groupLinked ? "true" : undefined}
      style="grid-row: {bodyRow(bar.rowStart)} / {bodyRow(bar.rowEnd) + 1}; grid-column: {bodyColumn(bar.columnIndex)}; --et-bar-lane: {bar.lane}{barPinCss}"
    ></div>
  {/each}

  {#if nowIndicator === "line" && nowInfo !== null && rowsToRender.includes(nowInfo.row)}
    <div
      class="et-now-line"
      aria-hidden="true"
      data-now-row={nowInfo.row}
      style="grid-row: {bodyRow(nowInfo.row)}; --et-now-offset: {(nowInfo.offset * 100).toFixed(4)}%"
    ></div>
  {/if}

  {#if drag}
    {#each drag.segments as seg, i (`${seg.columnIndex}:${seg.rowStart}:${seg.rowEnd}:${seg.carriedOver}:${i}`)}
      <div
        class={["et-drop", !drag.allowed && "et-drop--refused", seg.carriedOver && "et-drop--continued"].filter(Boolean).join(" ")}
        aria-hidden="true"
        style="grid-row: {bodyRow(seg.rowStart)} / {bodyRow(seg.rowEnd) + 1}; grid-column: {bodyColumn(seg.columnIndex)}"
      >
        {#if i === drag.labelIndex}
          <span bind:this={dropAnchorEl} class="et-drop-label">
            {drag.label}
            {#if !drag.allowed && drag.reason}
              <span class="et-drop-reason"> · {drag.reason}</span>
            {/if}
          </span>
        {/if}
      </div>
    {/each}
  {:else if pinnedSession && !pinnedSession.outside && pinnedSession.schedule && pinnedSession.scheduleRowEnd !== null}
    <div
      class={["et-drop", !pinnedSession.allowed && "et-drop--refused"].filter(Boolean).join(" ")}
      aria-hidden="true"
      style="grid-row: {bodyRow(pinnedSession.schedule.row)} / {bodyRow(pinnedSession.scheduleRowEnd) + 1}; grid-column: {bodyColumn(pinnedSession.schedule.columnIndex)}"
    >
      <span bind:this={dropAnchorEl} class="et-drop-label">
        {resolvedTimeAdapter.formatTimeRange(pinnedSession.schedule.start, pinnedSession.schedule.end)}
        {#if !pinnedSession.allowed && pinnedSession.reason}
          <span class="et-drop-reason"> · {pinnedSession.reason}</span>
        {/if}
      </span>
    </div>
  {:else if externalDrag}
    <div
      class={["et-drop", !externalDrag.allowed && "et-drop--refused"].filter(Boolean).join(" ")}
      aria-hidden="true"
      style="grid-row: {bodyRow(externalDrag.rowStart)} / {bodyRow(externalDrag.rowEnd) + 1}; grid-column: {bodyColumn(externalDrag.columnIndex)}"
    >
      <span class="et-drop-label">
        {resolvedTimeAdapter.formatTimeRange(externalDrag.start, externalDrag.end)}
        {#if !externalDrag.allowed && externalDrag.reason}
          <span class="et-drop-reason"> · {externalDrag.reason}</span>
        {/if}
      </span>
    </div>
  {/if}

  {#if rangeSession && !rangeSession.outside}
    <div
      class={["et-select", !rangeSession.allowed && "et-select--refused"].filter(Boolean).join(" ")}
      aria-hidden="true"
      style="grid-row: {bodyRow(rangeSession.startRow)} / {bodyRow(rangeSession.endRow) + 1}; grid-column: {bodyColumn(rangeSession.columnIndex)}"
    >
      <span class="et-select-label">
        {resolvedTimeAdapter.formatTimeRange(rangeSession.start, rangeSession.end)}
        {#if !rangeSession.allowed && rangeSession.reason}
          <span class="et-drop-reason"> · {rangeSession.reason}</span>
        {/if}
      </span>
    </div>
  {/if}

  {#each findEntries as entry (`f${entry.row.index}`)}
    <div use:armFind class="et-find" data-row={entry.row.index} style="grid-row: {entry.gridRow}">
      {#if !entry.rendered}
        <div style="grid-column: 1">{resolvedTimeAdapter.formatTime(entry.row.start)}</div>
      {/if}
      {#each entry.byColumn as [col, text] (col)}
        <div style="grid-column: {col + 2}">{text}</div>
      {/each}
    </div>
  {/each}

  {#if hasFooter}
    <div role="row" class="et-row et-row--footer" aria-rowindex={footerGridRow}>
      <div
        role="rowheader"
        class="et-footer-label"
        aria-colindex={isVirtual ? 1 : undefined}
        style="grid-row: {footerGridRow}; grid-column: 1"
      >
        {#if columnFooterLabel}
          {columnFooterLabel}
        {:else}
          <span class="et-sr-only">{resolvedMessages.columnFooterLabel}</span>
        {/if}
      </div>
      {#each layout.columns as col (col.id)}
        {@const meta = headerMeta.get(col.id) ?? EMPTY_HEADER_META}
        {@const pinClasses = pinnedColumnClassNames(
          col.pinned,
          col.index === pinnedEdges.startEdgeIndex,
          col.index === pinnedEdges.endEdgeIndex,
        )}
        {@const pinCss =
          col.pinned === "start"
            ? `; inset-inline-start: var(--_et-pin-start-${col.index}, var(--_et-time-width))`
            : col.pinned === "end"
              ? `; inset-inline-end: var(--_et-pin-end-${col.index}, 0px)`
              : ""}
        <div
          role={interactive ? "gridcell" : "cell"}
          class={["et-footer-cell", col.pinned && `et-footer-cell--pinned-${col.pinned}`, ...pinClasses]
            .filter(Boolean)
            .join(" ")}
          data-footer-column={col.id}
          data-pinned={col.pinned}
          aria-colindex={isVirtual ? bodyColumn(col.index) : undefined}
          style="grid-row: {footerGridRow}; grid-column: {bodyColumn(col.index)}{pinCss}"
        >
          {@render columnFooterSnippet?.(col, meta)}
        </div>
      {/each}
    </div>
  {/if}

  {#if isVirtual}
    <div bind:this={probeEl} class="et-probe" aria-hidden="true"></div>
  {/if}
</div>

{#if anyEditable || onRangeSelect}
  <div class="et-sr-only">
    <div role="status" aria-live="polite" aria-atomic="true">{liveText}</div>
    {#if editable || pinnedEditable}
      <div id={describedById}>{instructions}</div>
    {/if}
  </div>
{/if}

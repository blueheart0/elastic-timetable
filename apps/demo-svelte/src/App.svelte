<script lang="ts">
  import {
    applyColumnReorder,
    applyColumnResize,
    applyItemReorder,
    applyItemsMove,
    applyPinnedTopMove,
    type BackgroundRange,
    type BatchItemMoveEvent,
    type CollapsedRangeSummary,
    type ColumnDef,
    type ColumnReorderEvent,
    type ColumnResizeEvent,
    ElasticTimetable,
    type ElasticTimetableHandle,
    type ExternalDropEvent,
    findOverlappingItems,
    formatMinutes,
    type ItemChangeEvent,
    type ItemReorderEvent,
    type MoveToPinnedTopEvent,
    type NowIndicatorMode,
    type PinnedTopItem,
    type PinnedTopMoveEvent,
    type RangeSelectEvent,
    type ScheduleFromPinnedTopEvent,
    type SelectionChangeEvent,
    type SpanMode,
    type TimetableItem,
    toMinutes,
  } from "@blueheart0/elastic-timetable-svelte";
  import { type Booking, dayRoomColumns, leafIds, makeBookings, roomColumns } from "./data";

  type ColumnLayout = "rooms" | "days";
  type ThemeName = "default" | "neutral" | "matcha" | "y2k";
  interface QueueItem extends PinnedTopItem {
    readonly title: string;
  }

  const params = new URLSearchParams(window.location.search);
  let mode = $state<SpanMode>(params.get("mode") === "repeat" ? "repeat" : "start");
  let columnLayout = $state<ColumnLayout>(params.get("columns") === "days" ? "days" : "rooms");
  let step = $state(10);
  let density = $state(14);
  let showNow = $state(true);
  let nowIndicator = $state<NowIndicatorMode>("line");
  let collapseEmpty = $state(false);
  let preventOverlap = $state(false);
  let pinFirstColumn = $state(false);
  let theme = $state<ThemeName>("default");
  const now = "11:23";

  let columnDefs = $state.raw<ColumnDef[]>(columnLayout === "rooms" ? roomColumns() : dayRoomColumns());
  const columns = $derived(
    pinFirstColumn && columnDefs[0]
      ? [{ ...columnDefs[0], pinned: "start" as const }, ...columnDefs.slice(1)]
      : columnDefs,
  );
  const colIds = $derived(leafIds(columns));
  const backgroundRanges: BackgroundRange[] = [
    { id: "open", start: "09:30", end: "17:30", kind: "business", label: "Business hours" },
    {
      id: "lunch",
      start: "12:00",
      end: "12:30",
      kind: "blocked",
      label: "Lunch break",
      reason: "Lunch break",
      collapsible: true,
    },
  ];
  let items = $state.raw<Booking[]>(makeBookings(leafIds(roomColumns()), 14, toMinutes(now)));
  let pinnedItems = $state.raw<QueueItem[]>([
    { id: "queue-1", column: leafIds(roomColumns())[0] ?? "room-a", order: 0, duration: 20, title: "All-day VIP hold" },
    { id: "queue-2", column: leafIds(roomColumns())[0] ?? "room-a", order: 1, duration: 30, title: "Walk-in consult" },
    { id: "queue-3", column: leafIds(roomColumns())[1] ?? "room-b", order: 0, duration: 20, title: "Equipment check" },
  ]);
  const visiblePinned = $derived(
    pinnedItems.map((p, idx) => (colIds.includes(p.column) ? p : { ...p, column: colIds[idx % colIds.length] ?? p.column })),
  );
  let selectedId = $state<string | null>(null);
  let selectedIds = $state.raw<readonly string[]>([]);
  let statusText = $state(
    "Ctrl/Cmd+Click or Shift+Click to multi-select, drag selected cards together, reorder inside a cell (Alt+ArrowUp/Down), or drop a chip.",
  );
  let tableRef = $state.raw<ElasticTimetableHandle | undefined>(undefined);
  let seq = 1;

  $effect(() => {
    const layout = columnLayout;
    columnDefs = layout === "rooms" ? roomColumns() : dayRoomColumns();
  });

  $effect(() => {
    const ids = colIds;
    const count = density;
    items = makeBookings(ids, count, toMinutes(now));
    selectedId = null;
    selectedIds = [];
  });

  const themeClass = $derived(theme === "default" ? "" : `et-theme-astryx-${theme}`);

  function hasOverlap(changes: readonly ItemChangeEvent<TimetableItem>[]) {
    if (!preventOverlap) return false;
    const excluded = new Set(changes.map((c) => c.item.id));
    return changes.some(
      (change) =>
        findOverlappingItems(
          items,
          { id: change.item.id, column: change.column, start: change.start, end: change.end },
          { excludeIds: excluded },
        ).length > 0,
    );
  }

  function onSelectionChange(ids: readonly string[], ev: SelectionChangeEvent<TimetableItem>) {
    selectedIds = ids;
    if (ev.action !== "replace") statusText = `Selected ${ids.length} item(s) (${ev.action}, ${ev.via})`;
  }

  function clearSelection() {
    selectedIds = [];
    statusText = "Selection cleared";
  }

  function onCollapsedRangeToggle(range: CollapsedRangeSummary, expanded: boolean) {
    statusText = `Collapsed range ${formatMinutes(range.start)}–${formatMinutes(range.end)} expanded=${expanded}`;
  }

  function onItemClick(item: TimetableItem) {
    const b = item as Booking;
    selectedId = b.id;
    statusText = `Clicked: ${b.title} — ${formatMinutes(toMinutes(b.start))}–${formatMinutes(toMinutes(b.end))} (${b.status})`;
  }

  function onItemDoubleClick(item: TimetableItem) {
    const b = item as Booking;
    selectedId = b.id;
    statusText = `Double-clicked: ${b.title} (${formatMinutes(toMinutes(b.start))}–${formatMinutes(toMinutes(b.end))})`;
  }

  function onColumnResize(event: ColumnResizeEvent) {
    columnDefs = applyColumnResize(columnDefs, event);
    statusText = `Resized ${event.column.label} to ${event.width}px (${event.via})`;
  }

  function onColumnReorder(event: ColumnReorderEvent) {
    columnDefs = applyColumnReorder(columnDefs, event);
    statusText = `Moved column ${event.column.label} to #${event.toIndex + 1} (${event.via})`;
  }

  function onHeaderClick(
    cell: { readonly label: string },
    info: {
      readonly meta: {
        readonly itemCount: number;
        readonly totalMinutes: number;
        readonly occupancy: number;
        readonly hiddenBars: number;
      };
    },
  ) {
    statusText = `${cell.label}: ${info.meta.itemCount} bookings, ${info.meta.totalMinutes}m, ${Math.round(info.meta.occupancy * 100)}%, ${info.meta.hiddenBars} hidden bars`;
  }

  function onItemMove(event: ItemChangeEvent<TimetableItem>) {
    items = items.map((it) =>
      it.id === event.item.id ? { ...it, column: event.column, start: event.start, end: event.end } : it,
    );
    statusText = `Moved ${(event.item as Booking).title} to ${event.column} ${formatMinutes(event.start)}–${formatMinutes(event.end)}`;
  }

  function onItemsMove(event: BatchItemMoveEvent<TimetableItem>) {
    items = applyItemsMove(items, event) as Booking[];
    statusText = `Moved ${event.changes.length} items (primary → ${event.primary.column} ${formatMinutes(event.primary.start)}–${formatMinutes(event.primary.end)}, ${event.via})`;
  }

  function onItemResize(event: ItemChangeEvent<TimetableItem>) {
    items = items.map((it) =>
      it.id === event.item.id ? { ...it, start: event.start, end: event.end } : it,
    );
    statusText = `Resized (${event.edge}) ${(event.item as Booking).title} to ${formatMinutes(event.start)}–${formatMinutes(event.end)}`;
  }

  function onItemReorder(event: ItemReorderEvent<TimetableItem>) {
    items = applyItemReorder(items, event) as Booking[];
    statusText = `Reordered ${(event.item as Booking).title} to #${event.toIndex + 1} (${event.via})`;
  }

  function onItemMoveToPinnedTop(event: MoveToPinnedTopEvent<TimetableItem>) {
    const moved = event.item as Booking;
    items = items.filter((it) => it.id !== moved.id);
    pinnedItems = [
      ...pinnedItems.filter((p) => p.id !== moved.id),
      { id: moved.id, column: event.column, duration: Math.max(step, event.previous.end - event.previous.start), title: moved.title },
    ];
    statusText = `Moved ${moved.title} to Queue (${event.column}, ${event.via})`;
  }

  function onPinnedTopItemSchedule(event: ScheduleFromPinnedTopEvent<PinnedTopItem>) {
    const scheduled = event.item as QueueItem;
    pinnedItems = pinnedItems.filter((p) => p.id !== scheduled.id);
    items = [
      ...items,
      { id: scheduled.id, column: event.column, start: event.start, end: event.end, order: items.length + 1, title: scheduled.title, status: "booked" },
    ];
    statusText = `Scheduled ${scheduled.title} at ${event.column} ${formatMinutes(event.start)}–${formatMinutes(event.end)}`;
  }

  function onPinnedTopItemMove(event: PinnedTopMoveEvent<PinnedTopItem>) {
    pinnedItems = applyPinnedTopMove(pinnedItems, event) as QueueItem[];
    statusText = `Queue: moved ${(event.item as QueueItem).title} to ${event.column} #${event.toIndex + 1}`;
  }

  function onRangeSelect(event: RangeSelectEvent) {
    const id = `new-${seq++}`;
    const booking: Booking = {
      id,
      column: event.column,
      start: event.start,
      end: event.end,
      order: items.length + 1,
      title: `New Booking #${seq - 1}`,
      status: "booked",
    };
    items = [...items, booking];
    statusText = `Created ${booking.title} at ${event.column} ${formatMinutes(event.start)}–${formatMinutes(event.end)}`;
  }

  function onChipDragStart(event: DragEvent, label: string, duration: number) {
    if (!event.dataTransfer) return;
    event.dataTransfer.setData("application/x-et-label", label);
    event.dataTransfer.setData("application/x-et-duration", String(duration));
    event.dataTransfer.effectAllowed = "copy";
  }

  function externalDropDuration(dt: DataTransfer) {
    return Number(dt.getData("application/x-et-duration")) || step;
  }

  function onExternalDrop(event: ExternalDropEvent) {
    const label = event.dataTransfer.getData("application/x-et-label") || "Walk-in";
    const booking: Booking = {
      id: `ext-${seq++}`,
      column: event.column,
      start: event.start,
      end: event.end,
      order: items.length + 1,
      title: label,
      status: "booked",
    };
    items = [...items, booking];
    statusText = `Dropped "${label}" at ${event.column} ${formatMinutes(event.start)}–${formatMinutes(event.end)}`;
  }

  function scrollToNow() {
    tableRef?.scrollToNow({ block: "center", behavior: "smooth" });
  }
</script>

<div class="demo {themeClass}">
  <header class="demo-header">
    <div>
      <h1>
        elastic-timetable
        <span class="demo-badge">Svelte 5</span>
      </h1>
      <p>
        Full interactive Svelte 5 Runes demo: rows grow across every column when bookings overlap. Try drag-to-move,
        both-edge resize, lunch break blocking (12:00–12:30), range selection, and external chip drops.
      </p>
    </div>
    <nav class="demo-header-links" aria-label="Links">
      <a href="../../ko/docs/frameworks">Docs</a>
      <a href="../vue/">Vue 3 Demo</a>
    </nav>
  </header>

  <div class="demo-controls" role="toolbar" aria-label="Demo options">
    <fieldset>
      <legend>Long items</legend>
      <label>
        <input type="radio" bind:group={mode} name="mode" value="start" />
        Card + duration bar
      </label>
      <label>
        <input type="radio" bind:group={mode} name="mode" value="repeat" />
        Repeat in every row
      </label>
    </fieldset>
    <fieldset>
      <legend>Columns</legend>
      <label>
        <input type="radio" bind:group={columnLayout} name="columns" value="rooms" />
        Rooms
      </label>
      <label>
        <input type="radio" bind:group={columnLayout} name="columns" value="days" />
        Days × rooms
      </label>
    </fieldset>
    <label>
      Step
      <select bind:value={step}>
        <option value={10}>10 min</option>
        <option value={15}>15 min</option>
        <option value={30}>30 min</option>
      </select>
    </label>
    <label>
      Theme
      <select bind:value={theme}>
        <option value="default">Default</option>
        <option value="neutral">Astryx Neutral</option>
        <option value="matcha">Astryx Matcha</option>
        <option value="y2k">Astryx Y2K</option>
      </select>
    </label>
    <label>
      Bookings / col: {density}
      <input type="range" bind:value={density} min={2} max={30} />
    </label>
    <label>
      <input type="checkbox" bind:checked={collapseEmpty} />
      Collapse empty
    </label>
    <label>
      <input type="checkbox" bind:checked={preventOverlap} />
      Prevent overlap
    </label>
    <label>
      <input type="checkbox" bind:checked={pinFirstColumn} />
      Pin first column
    </label>
    <label>
      <input type="checkbox" bind:checked={showNow} />
      Now ({now})
    </label>
    <label>
      Now style
      <select bind:value={nowIndicator} disabled={!showNow}>
        <option value="row">Row</option>
        <option value="line">Line</option>
      </select>
    </label>
    {#if selectedIds.length > 0}
      <button type="button" class="demo-btn" onclick={clearSelection}>
        Clear selection ({selectedIds.length})
      </button>
    {/if}
    <button type="button" class="demo-btn" disabled={!showNow} onclick={scrollToNow}>Scroll to now</button>
  </div>

  <div class="demo-chips" aria-label="External draggable templates">
    <span>External drop:</span>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <span class="demo-chip" draggable="true" ondragstart={(e) => onChipDragStart(e, "Walk-in", 20)}>
      + Walk-in (20m)
    </span>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <span class="demo-chip" draggable="true" ondragstart={(e) => onChipDragStart(e, "Consult", 30)}>
      + Consult (30m)
    </span>
  </div>

  <p class="demo-status" aria-live="polite">{statusText}</p>

  <div class="demo-scroll">
    <ElasticTimetable
      bind:this={tableRef}
      {items}
      {columns}
      {backgroundRanges}
      collapseEmptyRanges={collapseEmpty}
      {onCollapsedRangeToggle}
      pinnedTopItems={visiblePinned}
      pinnedTopLabel="Queue"
      start="09:00"
      end="18:00"
      {step}
      {mode}
      now={showNow ? now : null}
      {nowIndicator}
      {selectedIds}
      {onSelectionChange}
      activeItemId={selectedId}
      canDropItem={(e) => (hasOverlap([e]) ? "Overlap blocked" : true)}
      canDropItems={(e) => (hasOverlap(e.changes) ? "Overlap blocked" : true)}
      columnFooterLabel="Summary"
      resizableColumns={true}
      {onColumnResize}
      {onColumnReorder}
      resizeEdges="both"
      aria-label="Svelte studio bookings"
      {externalDropDuration}
      {onItemClick}
      {onItemDoubleClick}
      {onHeaderClick}
      {onItemMove}
      {onItemsMove}
      {onItemResize}
      {onItemReorder}
      {onItemMoveToPinnedTop}
      {onPinnedTopItemSchedule}
      {onPinnedTopItemMove}
      {onRangeSelect}
      {onExternalDrop}
    >
      {#snippet item({ item: it })}
        {@const b = it as Booking}
        <span class="booking booking--{b.status}">
          <span class="booking-dot" aria-hidden="true"></span>
          <span class="booking-time">{formatMinutes(toMinutes(b.start))}</span>
          <span class="booking-title">{b.title}</span>
        </span>
      {/snippet}
      {#snippet columnFooter(_col, meta)}
        <span>{meta.itemCount} · {meta.totalMinutes}m · {Math.round(meta.occupancy * 100)}%</span>
      {/snippet}
    </ElasticTimetable>
  </div>
</div>

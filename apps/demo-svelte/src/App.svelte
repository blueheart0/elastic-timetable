<script lang="ts">
  import {
    applyItemReorder,
    type CellInfo,
    ElasticTimetable,
    type ElasticTimetableHandle,
    type ExternalDropEvent,
    formatMinutes,
    type ItemChangeEvent,
    type ItemReorderEvent,
    type RangeSelectEvent,
    type SpanMode,
    type TimetableItem,
    toMinutes,
  } from "@blueheart0/elastic-timetable-svelte";
  import { type Booking, dayRoomColumns, leafIds, makeBookings, roomColumns } from "./data";

  type ColumnLayout = "rooms" | "days";
  type ThemeName = "default" | "neutral" | "matcha" | "y2k";

  const params = new URLSearchParams(window.location.search);
  let mode = $state<SpanMode>(params.get("mode") === "repeat" ? "repeat" : "start");
  let columnLayout = $state<ColumnLayout>(params.get("columns") === "days" ? "days" : "rooms");
  let step = $state(10);
  let density = $state(14);
  let showNow = $state(true);
  let theme = $state<ThemeName>("default");
  const now = "11:23";

  const columns = $derived(columnLayout === "rooms" ? roomColumns() : dayRoomColumns());
  let items = $state.raw<Booking[]>(makeBookings(leafIds(roomColumns()), 14, toMinutes(now)));
  let selectedId = $state<string | null>(null);
  let statusText = $state(
    "Drag cards to move or reorder inside a cell (Alt+ArrowUp/Down), drag edges to resize, select ranges, click headers, or drop a chip.",
  );
  let tableRef = $state.raw<ElasticTimetableHandle | undefined>(undefined);
  let seq = 1;

  $effect(() => {
    const colIds = leafIds(columns);
    const count = density;
    items = makeBookings(colIds, count, toMinutes(now));
    selectedId = null;
  });

  const themeClass = $derived(theme === "default" ? "" : `et-theme-astryx-${theme}`);
  const isLunch = (s: number, e: number) => s < 12 * 60 + 30 && e > 12 * 60;
  const isCellDisabled = (cell: CellInfo) => isLunch(cell.start, cell.end);

  function canDropItem(event: ItemChangeEvent<TimetableItem>) {
    return isLunch(event.start, event.end) ? "Lunch break" : true;
  }

  function canSelectRange(event: RangeSelectEvent) {
    return isLunch(event.start, event.end) ? "Lunch break" : true;
  }

  function canDropExternal(event: ExternalDropEvent) {
    return isLunch(event.start, event.end) ? "Lunch break" : true;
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

  function onHeaderClick(cell: { readonly label: string }, info: { readonly meta: { readonly itemCount: number; readonly hiddenBars: number } }) {
    statusText = `${cell.label}: ${info.meta.itemCount} bookings, ${info.meta.hiddenBars} hidden bars`;
  }

  function onItemMove(event: ItemChangeEvent<TimetableItem>) {
    items = items.map((it) =>
      it.id === event.item.id ? { ...it, column: event.column, start: event.start, end: event.end } : it,
    );
    statusText = `Moved ${(event.item as Booking).title} to ${event.column} ${formatMinutes(event.start)}–${formatMinutes(event.end)}`;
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
      <input type="checkbox" bind:checked={showNow} />
      Now ({now})
    </label>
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
      start="09:00"
      end="18:00"
      {step}
      {mode}
      now={showNow ? now : null}
      activeItemId={selectedId}
      resizeEdges="both"
      aria-label="Svelte studio bookings"
      {isCellDisabled}
      {canDropItem}
      {canSelectRange}
      {canDropExternal}
      {externalDropDuration}
      {onItemClick}
      {onItemDoubleClick}
      {onHeaderClick}
      {onItemMove}
      {onItemResize}
      {onItemReorder}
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
    </ElasticTimetable>
  </div>
</div>

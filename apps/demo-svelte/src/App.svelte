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
    type ColumnHeaderMeta,
    type ColumnReorderEvent,
    type ColumnResizeEvent,
    ElasticTimetable,
    type ElasticTimetableHandle,
    type ExternalDropEvent,
    findOverlappingItems,
    type HeaderCell,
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
  import { untrack } from "svelte";
  import {
    type Booking,
    columnLabel,
    leafIds,
    localizeColumns,
    makeBookings,
    makeColumns,
    makeQueueItems,
    type QueueItem,
  } from "./data";
  import { type Chip, inBothLanguages, initialLang, type Lang, locales, persistLang, syncDocument } from "./i18n";

  type ColumnLayout = "rooms" | "days";
  type ThemeName = "default" | "neutral" | "matcha" | "y2k";

  const params = new URLSearchParams(window.location.search);
  const framework = "Svelte 5";
  const otherFramework = "Vue 3.5+";
  let lang = $state<Lang>(initialLang(params));
  const t = $derived(locales[lang]);
  $effect(() => syncDocument(lang, t.title(framework)));

  function setLang(next: Lang) {
    lang = next;
    persistLang(next);
  }

  let mode = $state<SpanMode>(params.get("mode") === "repeat" ? "repeat" : "start");
  const initialLayout: ColumnLayout = params.get("columns") === "days" ? "days" : "rooms";
  let columnLayout = $state(initialLayout);
  let step = $state(10);
  const initialDensity = 14;
  let density = $state(initialDensity);
  let showNow = $state(true);
  let nowIndicator = $state<NowIndicatorMode>("line");
  let collapseEmpty = $state(false);
  let preventOverlap = $state(false);
  let pinFirstColumn = $state(false);
  let theme = $state<ThemeName>("default");
  const now = "11:23";
  const lunchStart = "12:00";
  const lunchEnd = "12:30";
  const chipTemplates = [
    { key: "walkIn", duration: 20 },
    { key: "consult", duration: 30 },
  ] as const;

  const initialColumns = makeColumns(initialLayout);
  const initialColIds = leafIds(initialColumns);
  let columnDefs = $state.raw<ColumnDef[]>(initialColumns);
  const columns = $derived(
    pinFirstColumn && columnDefs[0]
      ? [{ ...columnDefs[0], pinned: "start" as const }, ...columnDefs.slice(1)]
      : columnDefs,
  );
  const colIds = $derived(leafIds(columnDefs));
  const localizedColumns = $derived(localizeColumns(columns, lang));
  const backgroundRanges = $derived<BackgroundRange[]>([
    { id: "open", start: "09:30", end: "17:30", kind: "business", label: t.business },
    {
      id: "lunch",
      start: lunchStart,
      end: lunchEnd,
      kind: "blocked",
      label: t.lunch,
      reason: t.lunch,
      collapsible: true,
    },
  ]);
  let items = $state.raw<Booking[]>(makeBookings(initialColIds, initialDensity, toMinutes(now)));
  let pinnedItems = $state.raw<QueueItem[]>(makeQueueItems(initialColIds));
  const visiblePinned = $derived(
    pinnedItems.map((p, idx) =>
      colIds.includes(p.column) ? p : { ...p, column: colIds[idx % colIds.length] ?? p.column },
    ),
  );
  let selectedId = $state<string | null>(null);
  let selectedIds = $state.raw<readonly string[]>([]);
  let statusText = $state.raw(inBothLanguages((lang) => locales[lang].instructions));
  let tableRef = $state.raw<ElasticTimetableHandle | undefined>(undefined);
  let seq = 1;

  let previousLayout = initialLayout;
  $effect(() => {
    const layout = columnLayout;
    if (layout !== previousLayout) {
      columnDefs = makeColumns(layout);
      previousLayout = layout;
    }
    // Only the layout and density controls rebuild bookings. Column edits preserve them.
    items = makeBookings(
      untrack(() => colIds),
      density,
      toMinutes(now),
    );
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
    if (ev.action !== "replace")
      statusText = inBothLanguages((lang) => {
        const l = locales[lang];
        return l.selected(ids.length, l.action[ev.action], l.via[ev.via]);
      });
  }

  function clearSelection() {
    selectedIds = [];
    statusText = inBothLanguages((lang) => locales[lang].selectionCleared);
  }

  function onCollapsedRangeToggle(range: CollapsedRangeSummary, expanded: boolean) {
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.collapsedRange(l.time.formatTimeRange(range.start, range.end), expanded);
    });
  }

  function onItemClick(item: TimetableItem) {
    const b = item as Booking;
    selectedId = b.id;
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.clicked(
        b.title[lang],
        l.time.formatTimeRange(toMinutes(b.start), toMinutes(b.end)),
        l.bookingStatus[b.status],
      );
    });
  }

  function onItemDoubleClick(item: TimetableItem) {
    const b = item as Booking;
    selectedId = b.id;
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.doubleClicked(b.title[lang], l.time.formatTimeRange(toMinutes(b.start), toMinutes(b.end)));
    });
  }

  function onColumnResize(event: ColumnResizeEvent) {
    columnDefs = applyColumnResize(columnDefs, event);
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.columnResized(columnLabel(event.column.id, lang), event.width, l.via[event.via]);
    });
  }

  function onColumnReorder(event: ColumnReorderEvent) {
    columnDefs = applyColumnReorder(columnDefs, event);
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.columnMoved(columnLabel(event.column.id, lang), event.toIndex + 1, l.via[event.via]);
    });
  }

  function onHeaderClick(cell: HeaderCell, { meta }: { readonly meta: ColumnHeaderMeta }) {
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.header(columnLabel(cell.id, lang), meta);
    });
  }

  function onItemMove(event: ItemChangeEvent<TimetableItem>) {
    items = items.map((it) =>
      it.id === event.item.id ? { ...it, column: event.column, start: event.start, end: event.end } : it,
    );
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.itemMoved(
        (event.item as Booking).title[lang],
        columnLabel(event.column, lang),
        l.time.formatTimeRange(event.start, event.end),
      );
    });
  }

  function onItemsMove(event: BatchItemMoveEvent<TimetableItem>) {
    items = applyItemsMove(items, event) as Booking[];
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.itemsMoved(
        event.changes.length,
        columnLabel(event.primary.column, lang),
        l.time.formatTimeRange(event.primary.start, event.primary.end),
        l.via[event.via],
      );
    });
  }

  function onItemResize(event: ItemChangeEvent<TimetableItem>) {
    items = items.map((it) => (it.id === event.item.id ? { ...it, start: event.start, end: event.end } : it));
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.itemResized(
        (event.item as Booking).title[lang],
        l.time.formatTimeRange(event.start, event.end),
        l.edge[event.edge ?? "end"],
      );
    });
  }

  function onItemReorder(event: ItemReorderEvent<TimetableItem>) {
    items = applyItemReorder(items, event) as Booking[];
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.itemReordered((event.item as Booking).title[lang], event.toIndex + 1, l.via[event.via]);
    });
  }

  function onItemMoveToPinnedTop(event: MoveToPinnedTopEvent<TimetableItem>) {
    const moved = event.item as Booking;
    items = items.filter((it) => it.id !== moved.id);
    pinnedItems = [
      ...pinnedItems.filter((p) => p.id !== moved.id),
      {
        id: moved.id,
        column: event.column,
        duration: Math.max(step, event.previous.end - event.previous.start),
        title: moved.title,
      },
    ];
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.movedToQueue(moved.title[lang], columnLabel(event.column, lang), l.via[event.via]);
    });
  }

  function onPinnedTopItemSchedule(event: ScheduleFromPinnedTopEvent<PinnedTopItem>) {
    const scheduled = event.item as QueueItem;
    pinnedItems = pinnedItems.filter((p) => p.id !== scheduled.id);
    items = [
      ...items,
      {
        id: scheduled.id,
        column: event.column,
        start: event.start,
        end: event.end,
        order: items.length + 1,
        title: scheduled.title,
        status: "booked",
      },
    ];
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.scheduled(
        scheduled.title[lang],
        columnLabel(event.column, lang),
        l.time.formatTimeRange(event.start, event.end),
      );
    });
  }

  function onPinnedTopItemMove(event: PinnedTopMoveEvent<PinnedTopItem>) {
    pinnedItems = applyPinnedTopMove(pinnedItems, event) as QueueItem[];
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.queueMoved((event.item as QueueItem).title[lang], columnLabel(event.column, lang), event.toIndex + 1);
    });
  }

  function onRangeSelect(event: RangeSelectEvent) {
    const bookingNumber = seq++;
    const id = `new-${bookingNumber}`;
    const booking: Booking = {
      id,
      column: event.column,
      start: event.start,
      end: event.end,
      order: items.length + 1,
      title: inBothLanguages((lang) => locales[lang].newBooking(bookingNumber)),
      status: "booked",
    };
    items = [...items, booking];
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.created(
        booking.title[lang],
        columnLabel(event.column, lang),
        l.time.formatTimeRange(event.start, event.end),
      );
    });
  }

  function onChipDragStart(event: DragEvent, chip: Chip, duration: number) {
    if (!event.dataTransfer) return;
    event.dataTransfer.setData("application/x-et-template", chip);
    event.dataTransfer.setData("application/x-et-duration", String(duration));
    event.dataTransfer.effectAllowed = "copy";
  }

  function externalDropDuration(dt: DataTransfer) {
    return Number(dt.getData("application/x-et-duration")) || step;
  }

  function onExternalDrop(event: ExternalDropEvent) {
    const template = event.dataTransfer.getData("application/x-et-template");
    const label = event.dataTransfer.getData("application/x-et-label");
    const title = inBothLanguages((lang) =>
      template === "walkIn" || template === "consult"
        ? locales[lang].chips[template]
        : label || locales[lang].chips.walkIn,
    );
    const booking: Booking = {
      id: `ext-${seq++}`,
      column: event.column,
      start: event.start,
      end: event.end,
      order: items.length + 1,
      title,
      status: "booked",
    };
    items = [...items, booking];
    statusText = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.dropped(title[lang], columnLabel(event.column, lang), l.time.formatTimeRange(event.start, event.end));
    });
  }

  function scrollToNow() {
    tableRef?.scrollToNow({ block: "center", behavior: "smooth" });
  }
</script>

<div class="demo {themeClass}">
  <header class="demo-header">
    <div>
      <h1>
        {t.heading}
        <span class="demo-badge">{framework}</span>
      </h1>
      <p>{t.subtitle(t.time.formatTimeRange(toMinutes(lunchStart), toMinutes(lunchEnd)))}</p>
    </div>
    <nav class="demo-header-links" aria-label={t.links}>
      <a href={`../../${lang === "ko" ? "ko/" : ""}docs/frameworks`}>{t.docs}</a>
      <a href={`../vue/?lang=${lang}`}>{t.otherDemo(otherFramework)}</a>
    </nav>
  </header>

  <div class="demo-controls" role="toolbar" aria-label={t.options}>
    <div class="demo-language" role="group" aria-label={t.language}>
      <button type="button" class="demo-btn" lang="ko" aria-pressed={lang === "ko"} onclick={() => setLang("ko")}>한국어</button>
      <button type="button" class="demo-btn" lang="en" aria-pressed={lang === "en"} onclick={() => setLang("en")}>English</button>
    </div>
    <fieldset>
      <legend>{t.longItems}</legend>
      <label>
        <input type="radio" bind:group={mode} name="mode" value="start" />
        {t.durationBar}
      </label>
      <label>
        <input type="radio" bind:group={mode} name="mode" value="repeat" />
        {t.repeat}
      </label>
    </fieldset>
    <fieldset>
      <legend>{t.columns}</legend>
      <label>
        <input type="radio" bind:group={columnLayout} name="columns" value="rooms" />
        {t.rooms}
      </label>
      <label>
        <input type="radio" bind:group={columnLayout} name="columns" value="days" />
        {t.daysAndRooms}
      </label>
    </fieldset>
    <label>
      {t.step}
      <select bind:value={step}>
        <option value={10}>{t.minutes(10)}</option>
        <option value={15}>{t.minutes(15)}</option>
        <option value={30}>{t.minutes(30)}</option>
      </select>
    </label>
    <label>
      {t.theme}
      <select bind:value={theme}>
        <option value="default">{t.themes.default}</option>
        <option value="neutral">{t.themes.neutral}</option>
        <option value="matcha">{t.themes.matcha}</option>
        <option value="y2k">{t.themes.y2k}</option>
      </select>
    </label>
    <label>
      {t.density(density)}
      <input type="range" bind:value={density} min={2} max={30} />
    </label>
    <label>
      <input type="checkbox" bind:checked={collapseEmpty} />
      {t.collapseEmpty}
    </label>
    <label>
      <input type="checkbox" bind:checked={preventOverlap} />
      {t.preventOverlap}
    </label>
    <label>
      <input type="checkbox" bind:checked={pinFirstColumn} />
      {t.pinFirst}
    </label>
    <label>
      <input type="checkbox" bind:checked={showNow} />
      {t.now(t.time.formatTime(toMinutes(now)))}
    </label>
    <label>
      {t.nowStyle}
      <select bind:value={nowIndicator} disabled={!showNow}>
        <option value="row">{t.row}</option>
        <option value="line">{t.line}</option>
      </select>
    </label>
    {#if selectedIds.length > 0}
      <button type="button" class="demo-btn" onclick={clearSelection}>
        {t.clearSelection(selectedIds.length)}
      </button>
    {/if}
    <button type="button" class="demo-btn" disabled={!showNow} onclick={scrollToNow}>{t.scrollToNow}</button>
  </div>

  <div class="demo-chips" aria-label={t.templates}>
    <span>{t.drop}</span>
    {#each chipTemplates as { key, duration } (key)}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <span class="demo-chip" draggable="true" ondragstart={(e) => onChipDragStart(e, key, duration)}>
        + {t.chips[key]} ({t.minutes(duration)})
      </span>
    {/each}
  </div>

  <p class="demo-status" aria-live="polite">{statusText[lang]}</p>

  <div class="demo-scroll">
    <ElasticTimetable
      bind:this={tableRef}
      {items}
      columns={localizedColumns}
      {backgroundRanges}
      collapseEmptyRanges={collapseEmpty}
      {onCollapsedRangeToggle}
      pinnedTopItems={visiblePinned}
      pinnedTopLabel={t.queue}
      getPinnedTopItemText={(item) => (item as QueueItem).title[lang]}
      start="09:00"
      end="18:00"
      {step}
      {mode}
      now={showNow ? now : null}
      {nowIndicator}
      {selectedIds}
      {onSelectionChange}
      activeItemId={selectedId}
      canDropItem={(e) => (hasOverlap([e]) ? t.overlap : true)}
      canDropItems={(e) => (hasOverlap(e.changes) ? t.overlap : true)}
      columnFooterLabel={t.summary}
      resizableColumns={true}
      {onColumnResize}
      {onColumnReorder}
      resizeEdges="both"
      aria-label={t.table}
      messages={t.messages}
      timeAdapter={t.time}
      getItemText={(item) => (item as Booking).title[lang]}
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
          <span class="booking-time">{t.time.formatTime(toMinutes(b.start))}</span>
          <span class="booking-title">{b.title[lang]}</span>
        </span>
      {/snippet}
      {#snippet pinnedTopItem({ item })}
        {(item as QueueItem).title[lang]}
      {/snippet}
      {#snippet columnFooter(_col, meta)}
        <span>{t.footer(meta)}</span>
      {/snippet}
    </ElasticTimetable>
  </div>
</div>

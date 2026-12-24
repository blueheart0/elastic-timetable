<script setup lang="ts">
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
} from "@blueheart0/elastic-timetable-vue";
import { computed, ref, useTemplateRef, watch } from "vue";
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
const framework = "Vue 3.5+";
const otherFramework = "Svelte 5";
const lang = ref<Lang>(initialLang(params));
const t = computed(() => locales[lang.value]);
watch(lang, (next) => syncDocument(next, locales[next].title(framework)), { immediate: true });

function setLang(next: Lang) {
  lang.value = next;
  persistLang(next);
}

const mode = ref<SpanMode>(params.get("mode") === "repeat" ? "repeat" : "start");
const columnLayout = ref<ColumnLayout>(params.get("columns") === "days" ? "days" : "rooms");
const step = ref(10);
const density = ref(14);
const showNow = ref(true);
const nowIndicator = ref<NowIndicatorMode>("line");
const collapseEmpty = ref(false);
const preventOverlap = ref(false);
const pinFirstColumn = ref(false);
const theme = ref<ThemeName>("default");
const now = "11:23";
const lunchStart = "12:00";
const lunchEnd = "12:30";
const chipTemplates = [
  { key: "walkIn", duration: 20 },
  { key: "consult", duration: 30 },
] as const;

const columnDefs = ref<ColumnDef[]>(makeColumns(columnLayout.value));
const columns = computed(() =>
  pinFirstColumn.value && columnDefs.value[0]
    ? [{ ...columnDefs.value[0], pinned: "start" as const }, ...columnDefs.value.slice(1)]
    : columnDefs.value,
);
const colIds = computed(() => leafIds(columnDefs.value));
const localizedColumns = computed(() => localizeColumns(columns.value, lang.value));
const backgroundRanges = computed<BackgroundRange[]>(() => [
  { id: "open", start: "09:30", end: "17:30", kind: "business", label: t.value.business },
  {
    id: "lunch",
    start: lunchStart,
    end: lunchEnd,
    kind: "blocked",
    label: t.value.lunch,
    reason: t.value.lunch,
    collapsible: true,
  },
]);
const items = ref<Booking[]>(makeBookings(colIds.value, density.value, toMinutes(now)));
const pinnedItems = ref<QueueItem[]>(makeQueueItems(colIds.value));
const visiblePinned = computed(() =>
  pinnedItems.value.map((p, idx) =>
    colIds.value.includes(p.column) ? p : { ...p, column: colIds.value[idx % colIds.value.length] ?? p.column },
  ),
);
const selectedId = ref<string | null>(null);
const selectedIds = ref<readonly string[]>([]);
const statusText = ref(inBothLanguages((lang) => locales[lang].instructions));
const tableRef = useTemplateRef<ElasticTimetableHandle>("table");
let seq = 1;

watch(columnLayout, (next) => {
  columnDefs.value = makeColumns(next);
});

watch([columnLayout, density], () => {
  items.value = makeBookings(colIds.value, density.value, toMinutes(now));
  selectedId.value = null;
  selectedIds.value = [];
});

const themeClass = computed(() => (theme.value === "default" ? "" : `et-theme-astryx-${theme.value}`));

function hasOverlap(changes: readonly ItemChangeEvent<TimetableItem>[]) {
  if (!preventOverlap.value) return false;
  const excluded = new Set(changes.map((c) => c.item.id));
  return changes.some(
    (change) =>
      findOverlappingItems(
        items.value,
        { id: change.item.id, column: change.column, start: change.start, end: change.end },
        { excludeIds: excluded },
      ).length > 0,
  );
}

function onSelectionChange(ids: readonly string[], ev: SelectionChangeEvent<TimetableItem>) {
  selectedIds.value = ids;
  if (ev.action !== "replace")
    statusText.value = inBothLanguages((lang) => {
      const l = locales[lang];
      return l.selected(ids.length, l.action[ev.action], l.via[ev.via]);
    });
}

function clearSelection() {
  selectedIds.value = [];
  statusText.value = inBothLanguages((lang) => locales[lang].selectionCleared);
}

function onCollapsedRangeToggle(range: CollapsedRangeSummary, expanded: boolean) {
  statusText.value = inBothLanguages((lang) => {
    const l = locales[lang];
    return l.collapsedRange(l.time.formatTimeRange(range.start, range.end), expanded);
  });
}

function onItemClick(item: TimetableItem) {
  const b = item as Booking;
  selectedId.value = b.id;
  statusText.value = inBothLanguages((lang) => {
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
  selectedId.value = b.id;
  statusText.value = inBothLanguages((lang) => {
    const l = locales[lang];
    return l.doubleClicked(b.title[lang], l.time.formatTimeRange(toMinutes(b.start), toMinutes(b.end)));
  });
}

function onColumnResize(event: ColumnResizeEvent) {
  columnDefs.value = applyColumnResize(columnDefs.value, event);
  statusText.value = inBothLanguages((lang) => {
    const l = locales[lang];
    return l.columnResized(columnLabel(event.column.id, lang), event.width, l.via[event.via]);
  });
}

function onColumnReorder(event: ColumnReorderEvent) {
  columnDefs.value = applyColumnReorder(columnDefs.value, event);
  statusText.value = inBothLanguages((lang) => {
    const l = locales[lang];
    return l.columnMoved(columnLabel(event.column.id, lang), event.toIndex + 1, l.via[event.via]);
  });
}

function onHeaderClick(cell: HeaderCell, { meta }: { readonly meta: ColumnHeaderMeta }) {
  statusText.value = inBothLanguages((lang) => {
    const l = locales[lang];
    return l.header(columnLabel(cell.id, lang), meta);
  });
}

function onItemMove(event: ItemChangeEvent<TimetableItem>) {
  items.value = items.value.map((it) =>
    it.id === event.item.id ? { ...it, column: event.column, start: event.start, end: event.end } : it,
  );
  statusText.value = inBothLanguages((lang) => {
    const l = locales[lang];
    return l.itemMoved(
      (event.item as Booking).title[lang],
      columnLabel(event.column, lang),
      l.time.formatTimeRange(event.start, event.end),
    );
  });
}

function onItemsMove(event: BatchItemMoveEvent<TimetableItem>) {
  items.value = applyItemsMove(items.value, event) as Booking[];
  statusText.value = inBothLanguages((lang) => {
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
  items.value = items.value.map((it) => (it.id === event.item.id ? { ...it, start: event.start, end: event.end } : it));
  statusText.value = inBothLanguages((lang) => {
    const l = locales[lang];
    return l.itemResized(
      (event.item as Booking).title[lang],
      l.time.formatTimeRange(event.start, event.end),
      l.edge[event.edge ?? "end"],
    );
  });
}

function onItemReorder(event: ItemReorderEvent<TimetableItem>) {
  items.value = applyItemReorder(items.value, event) as Booking[];
  statusText.value = inBothLanguages((lang) => {
    const l = locales[lang];
    return l.itemReordered((event.item as Booking).title[lang], event.toIndex + 1, l.via[event.via]);
  });
}

function onItemMoveToPinnedTop(event: MoveToPinnedTopEvent<TimetableItem>) {
  const moved = event.item as Booking;
  items.value = items.value.filter((it) => it.id !== moved.id);
  pinnedItems.value = [
    ...pinnedItems.value.filter((p) => p.id !== moved.id),
    {
      id: moved.id,
      column: event.column,
      duration: Math.max(step.value, event.previous.end - event.previous.start),
      title: moved.title,
    },
  ];
  statusText.value = inBothLanguages((lang) => {
    const l = locales[lang];
    return l.movedToQueue(moved.title[lang], columnLabel(event.column, lang), l.via[event.via]);
  });
}

function onPinnedTopItemSchedule(event: ScheduleFromPinnedTopEvent<PinnedTopItem>) {
  const scheduled = event.item as QueueItem;
  pinnedItems.value = pinnedItems.value.filter((p) => p.id !== scheduled.id);
  items.value = [
    ...items.value,
    {
      id: scheduled.id,
      column: event.column,
      start: event.start,
      end: event.end,
      order: items.value.length + 1,
      title: scheduled.title,
      status: "booked",
    },
  ];
  statusText.value = inBothLanguages((lang) => {
    const l = locales[lang];
    return l.scheduled(
      scheduled.title[lang],
      columnLabel(event.column, lang),
      l.time.formatTimeRange(event.start, event.end),
    );
  });
}

function onPinnedTopItemMove(event: PinnedTopMoveEvent<PinnedTopItem>) {
  pinnedItems.value = applyPinnedTopMove(pinnedItems.value, event) as QueueItem[];
  statusText.value = inBothLanguages((lang) => {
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
    order: items.value.length + 1,
    title: inBothLanguages((lang) => locales[lang].newBooking(bookingNumber)),
    status: "booked",
  };
  items.value = [...items.value, booking];
  statusText.value = inBothLanguages((lang) => {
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
  return Number(dt.getData("application/x-et-duration")) || step.value;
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
    order: items.value.length + 1,
    title,
    status: "booked",
  };
  items.value = [...items.value, booking];
  statusText.value = inBothLanguages((lang) => {
    const l = locales[lang];
    return l.dropped(title[lang], columnLabel(event.column, lang), l.time.formatTimeRange(event.start, event.end));
  });
}

function scrollToNow() {
  tableRef.value?.scrollToNow({ block: "center", behavior: "smooth" });
}
</script>

<template>
  <div class="demo" :class="themeClass">
    <header class="demo-header">
      <div>
        <h1>
          {{ t.heading }}
          <span class="demo-badge">{{ framework }}</span>
        </h1>
        <p>{{ t.subtitle(t.time.formatTimeRange(toMinutes(lunchStart), toMinutes(lunchEnd))) }}</p>
      </div>
      <nav class="demo-header-links" :aria-label="t.links">
        <a :href="lang === 'ko' ? '../../ko/docs/frameworks' : '../../docs/frameworks'">{{ t.docs }}</a>
        <a :href="`../svelte/?lang=${lang}`">{{ t.otherDemo(otherFramework) }}</a>
      </nav>
    </header>

    <div class="demo-controls" role="toolbar" :aria-label="t.options">
      <div class="demo-language" role="group" :aria-label="t.language">
        <button type="button" class="demo-btn" lang="ko" :aria-pressed="lang === 'ko'" @click="setLang('ko')">한국어</button>
        <button type="button" class="demo-btn" lang="en" :aria-pressed="lang === 'en'" @click="setLang('en')">English</button>
      </div>
      <fieldset>
        <legend>{{ t.longItems }}</legend>
        <label>
          <input v-model="mode" type="radio" name="mode" value="start" />
          {{ t.durationBar }}
        </label>
        <label>
          <input v-model="mode" type="radio" name="mode" value="repeat" />
          {{ t.repeat }}
        </label>
      </fieldset>
      <fieldset>
        <legend>{{ t.columns }}</legend>
        <label>
          <input v-model="columnLayout" type="radio" name="columns" value="rooms" />
          {{ t.rooms }}
        </label>
        <label>
          <input v-model="columnLayout" type="radio" name="columns" value="days" />
          {{ t.daysAndRooms }}
        </label>
      </fieldset>
      <label>
        {{ t.step }}
        <select v-model.number="step">
          <option :value="10">{{ t.minutes(10) }}</option>
          <option :value="15">{{ t.minutes(15) }}</option>
          <option :value="30">{{ t.minutes(30) }}</option>
        </select>
      </label>
      <label>
        {{ t.theme }}
        <select v-model="theme">
          <option value="default">{{ t.themes.default }}</option>
          <option value="neutral">{{ t.themes.neutral }}</option>
          <option value="matcha">{{ t.themes.matcha }}</option>
          <option value="y2k">{{ t.themes.y2k }}</option>
        </select>
      </label>
      <label>
        {{ t.density(density) }}
        <input v-model.number="density" type="range" min="2" max="30" />
      </label>
      <label>
        <input v-model="collapseEmpty" type="checkbox" />
        {{ t.collapseEmpty }}
      </label>
      <label>
        <input v-model="preventOverlap" type="checkbox" />
        {{ t.preventOverlap }}
      </label>
      <label>
        <input v-model="pinFirstColumn" type="checkbox" />
        {{ t.pinFirst }}
      </label>
      <label>
        <input v-model="showNow" type="checkbox" />
        {{ t.now(t.time.formatTime(toMinutes(now))) }}
      </label>
      <label>
        {{ t.nowStyle }}
        <select v-model="nowIndicator" :disabled="!showNow">
          <option value="row">{{ t.row }}</option>
          <option value="line">{{ t.line }}</option>
        </select>
      </label>
      <button v-if="selectedIds.length > 0" type="button" class="demo-btn" @click="clearSelection">
        {{ t.clearSelection(selectedIds.length) }}
      </button>
      <button type="button" class="demo-btn" :disabled="!showNow" @click="scrollToNow">{{ t.scrollToNow }}</button>
    </div>

    <div class="demo-chips" :aria-label="t.templates">
      <span>{{ t.drop }}</span>
      <span
        v-for="{ key, duration } in chipTemplates"
        :key="key"
        class="demo-chip"
        draggable="true"
        @dragstart="onChipDragStart($event, key, duration)"
      >
        + {{ t.chips[key] }} ({{ t.minutes(duration) }})
      </span>
    </div>

    <p class="demo-status" aria-live="polite">{{ statusText[lang] }}</p>

    <div class="demo-scroll">
      <ElasticTimetable
        ref="table"
        :items="items"
        :columns="localizedColumns"
        :background-ranges="backgroundRanges"
        :collapse-empty-ranges="collapseEmpty"
        :pinned-top-items="visiblePinned"
        :pinned-top-label="t.queue"
        :get-pinned-top-item-text="(item) => (item as QueueItem).title[lang]"
        start="09:00"
        end="18:00"
        :step="step"
        :mode="mode"
        :now="showNow ? now : null"
        :now-indicator="nowIndicator"
        :selected-ids="selectedIds"
        :active-item-id="selectedId"
        :can-drop-item="(e) => (hasOverlap([e]) ? t.overlap : true)"
        :can-drop-items="(e) => (hasOverlap(e.changes) ? t.overlap : true)"
        :column-footer-label="t.summary"
        :resizable-columns="true"
        resize-edges="both"
        :aria-label="t.table"
        :messages="t.messages"
        :time-adapter="t.time"
        :get-item-text="(item) => (item as Booking).title[lang]"
        :external-drop-duration="externalDropDuration"
        @selection-change="onSelectionChange"
        @collapsed-range-toggle="onCollapsedRangeToggle"
        @item-click="onItemClick"
        @item-double-click="onItemDoubleClick"
        @header-click="onHeaderClick"
        @column-resize="onColumnResize"
        @column-reorder="onColumnReorder"
        @item-move="onItemMove"
        @items-move="onItemsMove"
        @item-resize="onItemResize"
        @item-reorder="onItemReorder"
        @item-move-to-pinned-top="onItemMoveToPinnedTop"
        @pinned-top-item-schedule="onPinnedTopItemSchedule"
        @pinned-top-item-move="onPinnedTopItemMove"
        @range-select="onRangeSelect"
        @external-drop="onExternalDrop"
      >
        <template #item="{ item }">
          <span :class="`booking booking--${(item as Booking).status}`">
            <span class="booking-dot" aria-hidden="true" />
            <span class="booking-time">{{ t.time.formatTime(toMinutes(item.start)) }}</span>
            <span class="booking-title">{{ (item as Booking).title[lang] }}</span>
          </span>
        </template>
        <template #pinned-top-item="{ item }">
          {{ (item as QueueItem).title[lang] }}
        </template>
        <template #column-footer="{ meta }">
          <span>{{ t.footer(meta) }}</span>
        </template>
      </ElasticTimetable>
    </div>
  </div>
</template>

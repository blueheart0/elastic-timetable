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
} from "@blueheart0/elastic-timetable-vue";
import { computed, ref, useTemplateRef, watch } from "vue";
import { type Booking, dayRoomColumns, leafIds, makeBookings, roomColumns } from "./data";

type ColumnLayout = "rooms" | "days";
type ThemeName = "default" | "neutral" | "matcha" | "y2k";
interface QueueItem extends PinnedTopItem {
  readonly title: string;
}

const params = new URLSearchParams(window.location.search);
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

const columnDefs = ref<ColumnDef[]>(columnLayout.value === "rooms" ? roomColumns() : dayRoomColumns());
const columns = computed(() =>
  pinFirstColumn.value && columnDefs.value[0]
    ? [{ ...columnDefs.value[0], pinned: "start" as const }, ...columnDefs.value.slice(1)]
    : columnDefs.value,
);
const colIds = computed(() => leafIds(columns.value));
const backgroundRanges = computed<BackgroundRange[]>(() => [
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
]);
const items = ref<Booking[]>(makeBookings(colIds.value, density.value, toMinutes(now)));
const pinnedItems = ref<QueueItem[]>([
  { id: "queue-1", column: colIds.value[0] ?? "room-a", order: 0, duration: 20, title: "All-day VIP hold" },
  { id: "queue-2", column: colIds.value[0] ?? "room-a", order: 1, duration: 30, title: "Walk-in consult" },
  { id: "queue-3", column: colIds.value[1] ?? colIds.value[0] ?? "room-a", order: 0, duration: 20, title: "Equipment check" },
]);
const visiblePinned = computed(() =>
  pinnedItems.value.map((p, idx) =>
    colIds.value.includes(p.column) ? p : { ...p, column: colIds.value[idx % colIds.value.length] ?? p.column },
  ),
);
const selectedId = ref<string | null>(null);
const selectedIds = ref<readonly string[]>([]);
const statusText = ref(
  "Ctrl/Cmd+Click or Shift+Click to multi-select, drag selected cards together, reorder inside a cell (Alt+ArrowUp/Down), or drop a chip.",
);
const tableRef = useTemplateRef<ElasticTimetableHandle>("table");
let seq = 1;

watch(columnLayout, (next) => {
  columnDefs.value = next === "rooms" ? roomColumns() : dayRoomColumns();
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
  if (ev.action !== "replace") statusText.value = `Selected ${ids.length} item(s) (${ev.action}, ${ev.via})`;
}

function clearSelection() {
  selectedIds.value = [];
  statusText.value = "Selection cleared";
}

function onCollapsedRangeToggle(range: CollapsedRangeSummary, expanded: boolean) {
  statusText.value = `Collapsed range ${formatMinutes(range.start)}–${formatMinutes(range.end)} expanded=${expanded}`;
}

function onItemClick(item: TimetableItem) {
  const b = item as Booking;
  selectedId.value = b.id;
  statusText.value = `Clicked: ${b.title} — ${formatMinutes(toMinutes(b.start))}–${formatMinutes(toMinutes(b.end))} (${b.status})`;
}

function onItemDoubleClick(item: TimetableItem) {
  const b = item as Booking;
  selectedId.value = b.id;
  statusText.value = `Double-clicked: ${b.title} (${formatMinutes(toMinutes(b.start))}–${formatMinutes(toMinutes(b.end))})`;
}

function onColumnResize(event: ColumnResizeEvent) {
  columnDefs.value = applyColumnResize(columnDefs.value, event);
  statusText.value = `Resized ${event.column.label} to ${event.width}px (${event.via})`;
}

function onColumnReorder(event: ColumnReorderEvent) {
  columnDefs.value = applyColumnReorder(columnDefs.value, event);
  statusText.value = `Moved column ${event.column.label} to #${event.toIndex + 1} (${event.via})`;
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
  statusText.value = `${cell.label}: ${info.meta.itemCount} bookings, ${info.meta.totalMinutes}m, ${Math.round(info.meta.occupancy * 100)}%, ${info.meta.hiddenBars} hidden bars`;
}

function onItemMove(event: ItemChangeEvent<TimetableItem>) {
  items.value = items.value.map((it) =>
    it.id === event.item.id ? { ...it, column: event.column, start: event.start, end: event.end } : it,
  );
  statusText.value = `Moved ${(event.item as Booking).title} to ${event.column} ${formatMinutes(event.start)}–${formatMinutes(event.end)}`;
}

function onItemsMove(event: BatchItemMoveEvent<TimetableItem>) {
  items.value = applyItemsMove(items.value, event) as Booking[];
  statusText.value = `Moved ${event.changes.length} items (primary → ${event.primary.column} ${formatMinutes(event.primary.start)}–${formatMinutes(event.primary.end)}, ${event.via})`;
}

function onItemResize(event: ItemChangeEvent<TimetableItem>) {
  items.value = items.value.map((it) =>
    it.id === event.item.id ? { ...it, start: event.start, end: event.end } : it,
  );
  statusText.value = `Resized (${event.edge}) ${(event.item as Booking).title} to ${formatMinutes(event.start)}–${formatMinutes(event.end)}`;
}

function onItemReorder(event: ItemReorderEvent<TimetableItem>) {
  items.value = applyItemReorder(items.value, event) as Booking[];
  statusText.value = `Reordered ${(event.item as Booking).title} to #${event.toIndex + 1} (${event.via})`;
}

function onItemMoveToPinnedTop(event: MoveToPinnedTopEvent<TimetableItem>) {
  const moved = event.item as Booking;
  items.value = items.value.filter((it) => it.id !== moved.id);
  pinnedItems.value = [
    ...pinnedItems.value.filter((p) => p.id !== moved.id),
    { id: moved.id, column: event.column, duration: Math.max(step.value, event.previous.end - event.previous.start), title: moved.title },
  ];
  statusText.value = `Moved ${moved.title} to Queue (${event.column}, ${event.via})`;
}

function onPinnedTopItemSchedule(event: ScheduleFromPinnedTopEvent<PinnedTopItem>) {
  const scheduled = event.item as QueueItem;
  pinnedItems.value = pinnedItems.value.filter((p) => p.id !== scheduled.id);
  items.value = [
    ...items.value,
    { id: scheduled.id, column: event.column, start: event.start, end: event.end, order: items.value.length + 1, title: scheduled.title, status: "booked" },
  ];
  statusText.value = `Scheduled ${scheduled.title} at ${event.column} ${formatMinutes(event.start)}–${formatMinutes(event.end)}`;
}

function onPinnedTopItemMove(event: PinnedTopMoveEvent<PinnedTopItem>) {
  pinnedItems.value = applyPinnedTopMove(pinnedItems.value, event) as QueueItem[];
  statusText.value = `Queue: moved ${(event.item as QueueItem).title} to ${event.column} #${event.toIndex + 1}`;
}

function onRangeSelect(event: RangeSelectEvent) {
  const id = `new-${seq++}`;
  const booking: Booking = {
    id,
    column: event.column,
    start: event.start,
    end: event.end,
    order: items.value.length + 1,
    title: `New Booking #${seq - 1}`,
    status: "booked",
  };
  items.value = [...items.value, booking];
  statusText.value = `Created ${booking.title} at ${event.column} ${formatMinutes(event.start)}–${formatMinutes(event.end)}`;
}

function onChipDragStart(event: DragEvent, label: string, duration: number) {
  if (!event.dataTransfer) return;
  event.dataTransfer.setData("application/x-et-label", label);
  event.dataTransfer.setData("application/x-et-duration", String(duration));
  event.dataTransfer.effectAllowed = "copy";
}

function externalDropDuration(dt: DataTransfer) {
  return Number(dt.getData("application/x-et-duration")) || step.value;
}

function onExternalDrop(event: ExternalDropEvent) {
  const label = event.dataTransfer.getData("application/x-et-label") || "Walk-in";
  const booking: Booking = {
    id: `ext-${seq++}`,
    column: event.column,
    start: event.start,
    end: event.end,
    order: items.value.length + 1,
    title: label,
    status: "booked",
  };
  items.value = [...items.value, booking];
  statusText.value = `Dropped "${label}" at ${event.column} ${formatMinutes(event.start)}–${formatMinutes(event.end)}`;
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
          elastic-timetable
          <span class="demo-badge">Vue 3.5+</span>
        </h1>
        <p>
          Full interactive Vue demo: rows grow across every column when bookings overlap. Try drag-to-move, both-edge
          resize, lunch break blocking (12:00–12:30), range selection, and external chip drops.
        </p>
      </div>
      <nav class="demo-header-links" aria-label="Links">
        <a href="../../ko/docs/frameworks">Docs</a>
        <a href="../svelte/">Svelte 5 Demo</a>
      </nav>
    </header>

    <div class="demo-controls" role="toolbar" aria-label="Demo options">
      <fieldset>
        <legend>Long items</legend>
        <label>
          <input v-model="mode" type="radio" name="mode" value="start" />
          Card + duration bar
        </label>
        <label>
          <input v-model="mode" type="radio" name="mode" value="repeat" />
          Repeat in every row
        </label>
      </fieldset>
      <fieldset>
        <legend>Columns</legend>
        <label>
          <input v-model="columnLayout" type="radio" name="columns" value="rooms" />
          Rooms
        </label>
        <label>
          <input v-model="columnLayout" type="radio" name="columns" value="days" />
          Days × rooms
        </label>
      </fieldset>
      <label>
        Step
        <select v-model.number="step">
          <option :value="10">10 min</option>
          <option :value="15">15 min</option>
          <option :value="30">30 min</option>
        </select>
      </label>
      <label>
        Theme
        <select v-model="theme">
          <option value="default">Default</option>
          <option value="neutral">Astryx Neutral</option>
          <option value="matcha">Astryx Matcha</option>
          <option value="y2k">Astryx Y2K</option>
        </select>
      </label>
      <label>
        Bookings / col: {{ density }}
        <input v-model.number="density" type="range" min="2" max="30" />
      </label>
      <label>
        <input v-model="collapseEmpty" type="checkbox" />
        Collapse empty
      </label>
      <label>
        <input v-model="preventOverlap" type="checkbox" />
        Prevent overlap
      </label>
      <label>
        <input v-model="pinFirstColumn" type="checkbox" />
        Pin first column
      </label>
      <label>
        <input v-model="showNow" type="checkbox" />
        Now ({{ now }})
      </label>
      <label>
        Now style
        <select v-model="nowIndicator" :disabled="!showNow">
          <option value="row">Row</option>
          <option value="line">Line</option>
        </select>
      </label>
      <button v-if="selectedIds.length > 0" type="button" class="demo-btn" @click="clearSelection">
        Clear selection ({{ selectedIds.length }})
      </button>
      <button type="button" class="demo-btn" :disabled="!showNow" @click="scrollToNow">Scroll to now</button>
    </div>

    <div class="demo-chips" aria-label="External draggable templates">
      <span>External drop:</span>
      <span class="demo-chip" draggable="true" @dragstart="onChipDragStart($event, 'Walk-in', 20)">
        + Walk-in (20m)
      </span>
      <span class="demo-chip" draggable="true" @dragstart="onChipDragStart($event, 'Consult', 30)">
        + Consult (30m)
      </span>
    </div>

    <p class="demo-status" aria-live="polite">{{ statusText }}</p>

    <div class="demo-scroll">
      <ElasticTimetable
        ref="table"
        :items="items"
        :columns="columns"
        :background-ranges="backgroundRanges"
        :collapse-empty-ranges="collapseEmpty"
        :pinned-top-items="visiblePinned"
        pinned-top-label="Queue"
        start="09:00"
        end="18:00"
        :step="step"
        :mode="mode"
        :now="showNow ? now : null"
        :now-indicator="nowIndicator"
        :selected-ids="selectedIds"
        :active-item-id="selectedId"
        :can-drop-item="(e) => (hasOverlap([e]) ? 'Overlap blocked' : true)"
        :can-drop-items="(e) => (hasOverlap(e.changes) ? 'Overlap blocked' : true)"
        column-footer-label="Summary"
        :resizable-columns="true"
        resize-edges="both"
        aria-label="Vue studio bookings"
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
            <span class="booking-time">{{ formatMinutes(toMinutes(item.start)) }}</span>
            <span class="booking-title">{{ (item as Booking).title }}</span>
          </span>
        </template>
        <template #column-footer="{ meta }">
          <span>{{ meta.itemCount }} · {{ meta.totalMinutes }}m · {{ Math.round(meta.occupancy * 100) }}%</span>
        </template>
      </ElasticTimetable>
    </div>
  </div>
</template>

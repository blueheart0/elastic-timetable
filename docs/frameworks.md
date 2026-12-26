# Vue, Svelte & Web Component guides

[한국어](./frameworks.ko.md)

`@blueheart0/elastic-timetable-vue` (Vue `^3.5.0`) and `@blueheart0/elastic-timetable-svelte` (Svelte `^5.20.0`, Runes & Snippets) provide the **exact same feature set** as `@blueheart0/elastic-timetable-react` — all three packages share `@blueheart0/elastic-timetable/dom` controllers and `@blueheart0/elastic-timetable/styles.css`.

- Live Vue 3 demo: [elastic-timetable Vue 3 Demo](https://blueheart0.github.io/elastic-timetable/demos/vue/)
- Live Svelte 5 demo: [elastic-timetable Svelte 5 Demo](https://blueheart0.github.io/elastic-timetable/demos/svelte/)

## Package matrix

| Framework     | Package                                | Minimum version      | Custom rendering                                                                                                                                                           | Event handling                                                                                                                                                                                                                                                                                                                    | Imperative handle |
| ------------- | -------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| React         | `@blueheart0/elastic-timetable-react`  | React `^19.0.0`      | `renderItem`, `renderPinnedTopItem`, `renderCollapsedRange`, `renderTime`, `renderColumnHeader(cell, meta)`, `renderColumnFooter(col, meta)`                               | `onItemMove`, `onItemResize`, `onItemReorder`, `onItemMoveToPinnedTop`, `onPinnedTopItemSchedule`, `onPinnedTopItemMove`, `onCollapsedRangeToggle`, `onItemDoubleClick`, `onCellDoubleClick`, `onHeaderClick`, `onItemHover`, `onRangeSelect`, `onExternalDrop`, `onColumnResize`, `onColumnReorder`                              | `ref`             |
| Vue           | `@blueheart0/elastic-timetable-vue`    | Vue `^3.5.0`         | `#item`, `#pinned-top-item`, `#collapsed-range`, `#time`, `#column-header="{ cell, meta }"`, `#column-footer="{ column, meta }"` (plus `render*` props)                    | `@item-move`, `@item-resize`, `@item-reorder`, `@item-move-to-pinned-top`, `@pinned-top-item-schedule`, `@pinned-top-item-move`, `@collapsed-range-toggle`, `@item-double-click`, `@cell-double-click`, `@header-click`, `@item-hover`, `@range-select`, `@external-drop`, `@column-resize`, `@column-reorder` (or `:on-*` props) | `useTemplateRef`  |
| Svelte        | `@blueheart0/elastic-timetable-svelte` | Svelte `^5.20.0`     | `{#snippet item}`, `{#snippet pinnedTopItem}`, `{#snippet collapsedRange}`, `{#snippet time}`, `{#snippet columnHeader(cell, meta)}`, `{#snippet columnFooter(col, meta)}` | `onItemMove`, `onItemResize`, `onItemReorder`, `onItemMoveToPinnedTop`, `onPinnedTopItemSchedule`, `onPinnedTopItemMove`, `onCollapsedRangeToggle`, `onItemDoubleClick`, `onCellDoubleClick`, `onHeaderClick`, `onItemHover`, `onRangeSelect`, `onExternalDrop`, `onColumnResize`, `onColumnReorder`                              | `bind:this`       |
| Web Component | `@blueheart0/elastic-timetable-wc`     | ESM, Custom Elements | `render*` properties (`string \| Node \| null`)                                                                                                                            | `on*` properties or `et-*` `CustomEvent`s                                                                                                                                                                                                                                                                                         | Element methods   |
| Any / DOM     | `@blueheart0/elastic-timetable`        | ESM / Node 22+       | Your renderer + `/dom` controllers                                                                                                                                         | Direct callbacks                                                                                                                                                                                                                                                                                                                  | Direct DOM        |

Every package re-exports core utilities (`computeLayout`, `flattenColumns`, `toMinutes`, `formatMinutes`, `moveSpan`, `resizeSpan`, `applyItemReorder`, `applyPinnedTopMove`, `applyColumnResize`, `applyColumnReorder`, `groupPinnedTopItems`, `resolveBackgroundRanges`, `computeCollapsedRanges`, `computeNowIndicator`, `defaultCollapsedRangeLabel`, `defaultDragMessage`, `enMessages`, `koMessages`, `jaMessages`, `arMessages`, `resolveMessages`, `createIntlTimeAdapter`, `resolveTimeAdapter`, `defaultTimeAdapter`) and ships its own standalone `./styles.css` and `./themes/astryx*.css` files. All three framework adapters share `activeItemId`, card/bar/overnight linked highlight sync, default `+N` `hiddenBars` header badges, sticky `pinnedTopItems` bands with bidirectional drag, `backgroundRanges`, `collapseEmptyRanges`, `nowIndicator` (`"row" | "line"`), pinned columns, sticky column summary footers, interactive column width resize (`resizableColumns`) and sibling reordering (`canReorderColumn`), `role="list"` / `role="listitem"` (`aria-posinset` / `aria-setsize`), and the `messages` i18n prop (including `arMessages`).

All three adapters also accept the same `timeAdapter` object: pass `timeAdapter={timeAdapter}` in React, bind `:time-adapter="timeAdapter"` in Vue 3.5+, and pass `{timeAdapter}` in Svelte 5. See [Time formatting and `TimeAdapter`](./api.md#time-formatting-and-timeadapter).

All four adapters support collapsible column groups, highlights for bookings that share a `groupId`, indicators for `bufferBefore` and `bufferAfter`, and the `responsive` preset. Each package also exports `findAvailableSlots`, `AvailableSlot`, and `FindAvailableSlotsOptions`.

## Pinned-top parity

Pinned-top card options and events are available in all four adapters. The item events of the Web Component carry `{ item, info }`; `et-pinned-top-cell-click` carries the `LeafColumn`.

| React                        | Vue 3.5+                        | Svelte 5                     | Web Component                                                    |
| ---------------------------- | ------------------------------- | ---------------------------- | ---------------------------------------------------------------- |
| `pinnedTopItemClassName`     | `pinnedTopItemClassName`        | `pinnedTopItemClassName`     | `pinnedTopItemClassName`                                         |
| `getPinnedTopItemText`       | `getPinnedTopItemText`          | `getPinnedTopItemText`       | `getPinnedTopItemText`                                           |
| `onPinnedTopItemClick`       | `@pinned-top-item-click`        | `onPinnedTopItemClick`       | `onPinnedTopItemClick` / `et-pinned-top-item-click`              |
| `onPinnedTopItemDoubleClick` | `@pinned-top-item-double-click` | `onPinnedTopItemDoubleClick` | `onPinnedTopItemDoubleClick` / `et-pinned-top-item-double-click` |
| `onPinnedTopCellClick`       | `@pinned-top-cell-click`        | `onPinnedTopCellClick`       | `onPinnedTopCellClick` / `et-pinned-top-cell-click`              |

## Undo / redo history

`createScheduleHistory` is the same store in every framework; only the subscription differs. All three packages also export `historyKeyAction` and `applyItemChange`.

| Framework     | Read the snapshot                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| React         | `useSyncExternalStore(history.subscribe, history.getSnapshot)`                                         |
| Vue 3.5+      | `shallowRef(history.getSnapshot())`, updated by `history.subscribe` and released with `onScopeDispose` |
| Svelte 5      | `$state.raw(history.getSnapshot())`, subscribed inside an `$effect` that returns the unsubscribe       |
| Web Component | Assign `element.items = snapshot.present` inside `history.subscribe`                                   |

See [Undo / redo history](./api.md#undo--redo-history-createschedulehistory) for the API and code.

## Vue 3.5+

### Install

```bash
npm install @blueheart0/elastic-timetable-vue
```

### Styles and themes

```ts
import "@blueheart0/elastic-timetable-vue/styles.css";
// Optional standalone Astryx presets (no Astryx dependency required):
import "@blueheart0/elastic-timetable-vue/themes/astryx-neutral.css";
import "@blueheart0/elastic-timetable-vue/themes/astryx-matcha.css";
import "@blueheart0/elastic-timetable-vue/themes/astryx-y2k.css";
```

### Interactive example

```vue
<script setup lang="ts">
import {
  type CellInfo,
  ElasticTimetable,
  type ElasticTimetableHandle,
  type ExternalDropEvent,
  formatMinutes,
  type ItemChangeEvent,
  type RangeSelectEvent,
  type TimetableItem,
  toMinutes,
} from "@blueheart0/elastic-timetable-vue";
import { ref, useTemplateRef } from "vue";

interface Booking extends TimetableItem {
  readonly title: string;
}

const columns = [
  { id: "a", label: "Studio A" },
  { id: "b", label: "Studio B" },
];
const items = ref<Booking[]>([
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2 },
]);
const tableRef = useTemplateRef<ElasticTimetableHandle>("table");

const isCellDisabled = (cell: CellInfo) => cell.start < 12 * 60 + 30 && cell.end > 12 * 60;
const canDropItem = (e: ItemChangeEvent<TimetableItem>) =>
  e.start < 12 * 60 + 30 && e.end > 12 * 60 ? "Lunch break" : true;

function onMove(event: ItemChangeEvent<TimetableItem>) {
  items.value = items.value.map((it) =>
    it.id === event.item.id ? { ...it, column: event.column, start: event.start, end: event.end } : it,
  );
}

function onResize(event: ItemChangeEvent<TimetableItem>) {
  items.value = items.value.map((it) =>
    it.id === event.item.id ? { ...it, start: event.start, end: event.end } : it,
  );
}

function onRangeSelect(event: RangeSelectEvent) {
  items.value = [
    ...items.value,
    { id: crypto.randomUUID(), column: event.column, start: event.start, end: event.end, title: "New booking" },
  ];
}

function onExternalDrop(event: ExternalDropEvent) {
  const title = event.dataTransfer.getData("text/plain") || "Walk-in";
  items.value = [
    ...items.value,
    { id: crypto.randomUUID(), column: event.column, start: event.start, end: event.end, title },
  ];
}
</script>

<template>
  <button type="button" @click="tableRef?.scrollToNow({ block: 'center', behavior: 'smooth' })">
    Scroll to now
  </button>

  <ElasticTimetable
    ref="table"
    :items="items"
    :columns="columns"
    start="09:00"
    end="18:00"
    :step="10"
    now="11:23"
    resize-edges="both"
    :is-cell-disabled="isCellDisabled"
    :can-drop-item="canDropItem"
    @item-move="onMove"
    @item-resize="onResize"
    @range-select="onRangeSelect"
    @external-drop="onExternalDrop"
  >
    <template #item="{ item }">
      <span>{{ formatMinutes(toMinutes(item.start)) }} {{ (item as Booking).title }}</span>
    </template>
    <template #time="{ row }">
      <strong>{{ formatMinutes(row.start) }}</strong>
    </template>
    <template #column-header="{ cell }">
      <span>{{ cell.label }}</span>
    </template>
  </ElasticTimetable>
</template>
```

> **Note:** Event listeners such as `@item-move` are automatically mapped to callback props (`onItemMove`) in Vue 3, so omitting `@item-move` keeps moving disabled and omitting all interactive listeners keeps `role="table"`.

## Svelte 5 (Runes & Snippets)

### Install

```bash
npm install @blueheart0/elastic-timetable-svelte
```

The distributed `dist/ElasticTimetable.svelte` file ships with pure JavaScript inside `<script>`, so consuming apps do **not** need a TypeScript preprocessor.

### Styles and themes

```ts
import "@blueheart0/elastic-timetable-svelte/styles.css";
// Optional standalone Astryx presets:
import "@blueheart0/elastic-timetable-svelte/themes/astryx-neutral.css";
import "@blueheart0/elastic-timetable-svelte/themes/astryx-matcha.css";
import "@blueheart0/elastic-timetable-svelte/themes/astryx-y2k.css";
```

### Interactive example

```svelte
<script lang="ts">
  import {
    type CellInfo,
    ElasticTimetable,
    type ElasticTimetableHandle,
    type ExternalDropEvent,
    formatMinutes,
    type ItemChangeEvent,
    type RangeSelectEvent,
    type TimetableItem,
    toMinutes,
  } from "@blueheart0/elastic-timetable-svelte";

  interface Booking extends TimetableItem {
    readonly title: string;
  }

  const columns = [
    { id: "a", label: "Studio A" },
    { id: "b", label: "Studio B" },
  ];
  let items = $state.raw<Booking[]>([
    { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1 },
    { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2 },
  ]);
  let tableRef = $state.raw<ElasticTimetableHandle | undefined>(undefined);

  const isCellDisabled = (cell: CellInfo) => cell.start < 12 * 60 + 30 && cell.end > 12 * 60;
  const canDropItem = (e: ItemChangeEvent<TimetableItem>) =>
    e.start < 12 * 60 + 30 && e.end > 12 * 60 ? "Lunch break" : true;

  function onItemMove(event: ItemChangeEvent<TimetableItem>) {
    items = items.map((it) =>
      it.id === event.item.id ? { ...it, column: event.column, start: event.start, end: event.end } : it,
    );
  }

  function onItemResize(event: ItemChangeEvent<TimetableItem>) {
    items = items.map((it) =>
      it.id === event.item.id ? { ...it, start: event.start, end: event.end } : it,
    );
  }

  function onRangeSelect(event: RangeSelectEvent) {
    items = [
      ...items,
      { id: crypto.randomUUID(), column: event.column, start: event.start, end: event.end, title: "New booking" },
    ];
  }

  function onExternalDrop(event: ExternalDropEvent) {
    const title = event.dataTransfer.getData("text/plain") || "Walk-in";
    items = [
      ...items,
      { id: crypto.randomUUID(), column: event.column, start: event.start, end: event.end, title },
    ];
  }
</script>

<button type="button" onclick={() => tableRef?.scrollToNow({ block: "center", behavior: "smooth" })}>
  Scroll to now
</button>

<ElasticTimetable
  bind:this={tableRef}
  {items}
  {columns}
  start="09:00"
  end="18:00"
  step={10}
  now="11:23"
  resizeEdges="both"
  {isCellDisabled}
  {canDropItem}
  {onItemMove}
  {onItemResize}
  {onRangeSelect}
  {onExternalDrop}
>
  {#snippet item({ item: it })}
    <span>{formatMinutes(toMinutes(it.start))} {(it as Booking).title}</span>
  {/snippet}
  {#snippet time(row)}
    <strong>{formatMinutes(row.start)}</strong>
  {/snippet}
  {#snippet columnHeader(cell)}
    <span>{cell.label}</span>
  {/snippet}
</ElasticTimetable>
```

> **Tip:** Prefer `$state.raw` for large `items` arrays in Svelte 5 to avoid deep proxy overhead during layout computation and virtualization.

## Web Component

`@blueheart0/elastic-timetable-wc` provides the `<elastic-timetable>` custom element. It has no third-party runtime dependencies and re-exports core types and utilities. It renders into the Light DOM, so `--et-*` CSS variables, Astryx themes, and `hidden="until-found"` find in page apply as usual, and it is compatible with `axe-core`.

### Install

```bash
npm install @blueheart0/elastic-timetable-wc
```

### Styles and themes

```ts
import "@blueheart0/elastic-timetable-wc/styles.css";
// Optional standalone Astryx presets:
import "@blueheart0/elastic-timetable-wc/themes/astryx-neutral.css";
import "@blueheart0/elastic-timetable-wc/themes/astryx-matcha.css";
import "@blueheart0/elastic-timetable-wc/themes/astryx-y2k.css";
```

### Register the element

Call `defineElasticTimetableElement(tagName = "elastic-timetable")` to register it. It is safe to call during SSR or in Node, and returns `false` when the element is already registered.

### Interactive example

```html
<button type="button" id="scroll-now">Scroll to now</button>
<elastic-timetable start="09:00" end="18:00" step="10" now="11:23" now-indicator="line" resizable-columns></elastic-timetable>
```

```ts
import {
  applyItemChange,
  defineElasticTimetableElement,
  type ElasticTimetableElement,
  type ItemChangeEvent,
  type TimetableItem,
} from "@blueheart0/elastic-timetable-wc";
import "@blueheart0/elastic-timetable-wc/styles.css";

defineElasticTimetableElement();

interface Booking extends TimetableItem {
  readonly title: string;
}

const table = document.querySelector<ElasticTimetableElement>("elastic-timetable")!;
let items: Booking[] = [
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2 },
];

// JS properties
table.columns = [
  { id: "a", label: "Studio A" },
  { id: "b", label: "Studio B" },
];
table.items = items;
table.resizeEdges = "both";
table.canDropItem = (e) => (e.start < 12 * 60 + 30 && e.end > 12 * 60 ? "Lunch break" : true);

// Renderers return string | Node | null
table.renderItem = ({ item }) => (item as Booking).title;

// CustomEvent: adding a listener enables that editing feature
const apply = (event: Event) => {
  const change = (event as CustomEvent<ItemChangeEvent<Booking>>).detail;
  items = applyItemChange(items, change);
  table.items = items;
};
table.addEventListener("et-item-move", apply);
table.addEventListener("et-item-resize", apply);

// Methods
document.querySelector("#scroll-now")!.addEventListener("click", () => {
  table.scrollToNow({ block: "center", behavior: "smooth" });
});
```

The table is controlled and never mutates `items`; assign a new array to `table.items`. You can use callback properties such as `table.onItemMove` instead of events. Strings returned by renderers are inserted as `textContent`, so they are never parsed as HTML.

See the [Web Component API](./api.md#web-component) for attributes, properties, and events.

## SSR integration guide

When server-rendering `@blueheart0/elastic-timetable` adapters, the stylesheet is safe to import on the first paint because it is plain CSS with no runtime. However, hydration directives are needed to avoid flash of unstyled content (FOUC) and to ensure client-side interactivity works immediately.

### Next.js App Router (`app/` directory)

Mark interactive timetable components with `"use client"` so pointer/keyboard handlers and React state run in the browser while Next.js still pre-renders the initial HTML on the server:

```tsx
"use client";

import { useState } from "react";
import "@blueheart0/elastic-timetable-react/styles.css";
import { ElasticTimetable } from "@blueheart0/elastic-timetable-react";

export default function Schedule() {
  const [collapsedGroupIds, setCollapsedGroupIds] = useState<string[]>([]);

  return (
    <ElasticTimetable
      items={items}
      columns={columns}
      start="09:00"
      end="18:00"
      step={10}
      collapsedGroupIds={collapsedGroupIds}
      onCollapsedGroupIdsChange={setCollapsedGroupIds}
    />
  );
}
```

Import the stylesheet in `app/layout.tsx` or the client component so CSS is bundled into the initial document. Because `--et-color-scheme` defaults to `light dark` (following OS preferences), set it explicitly on `:root` if your app manages light/dark themes manually.

### Nuxt 3

```vue
<script setup lang="ts">
import { ref } from "vue";
import "@blueheart0/elastic-timetable-vue/styles.css";
import { ElasticTimetable } from "@blueheart0/elastic-timetable-vue";

const collapsedGroupIds = ref<string[]>([]);
</script>

<template>
  <ElasticTimetable
    :items="items"
    :columns="columns"
    start="09:00"
    end="18:00"
    :step="10"
    :collapsed-group-ids="collapsedGroupIds"
    :on-collapsed-group-ids-change="(ids) => (collapsedGroupIds = ids)"
    responsive="snap"
  />
</template>
```

Nuxt renders the initial grid HTML on the server and automatically injects the imported stylesheet into `<head>`, preventing FOUC on first paint.

### SvelteKit

```svelte
<script lang="ts">
import "@blueheart0/elastic-timetable-svelte/styles.css";
import { ElasticTimetable } from "@blueheart0/elastic-timetable-svelte";

let collapsedGroupIds = $state<string[]>([]);
</script>

<ElasticTimetable
  {items}
  {columns}
  start="09:00"
  end="18:00"
  step={10}
  {collapsedGroupIds}
  onCollapsedGroupIdsChange={(ids) => {
    collapsedGroupIds = ids;
  }}
  responsive="snap"
/>
```

SvelteKit pre-renders the Svelte 5 component on the server and injects the stylesheet automatically. Pass `responsive="snap"` or `responsive="compact"` for mobile viewports.

### Astro

For an adapter component, add `client:load` in an `.astro` file so the timetable hydrates in the browser:

```astro
---
import "@blueheart0/elastic-timetable-react/styles.css";
import { ElasticTimetable } from "@blueheart0/elastic-timetable-react";
import { items, columns } from "../data/schedule";
---

<ElasticTimetable
  client:load
  {items}
  {columns}
  start="09:00"
  end="18:00"
  step={10}
/>
```

Or use the Web Component in `.astro`; load its stylesheet and register the element in a client script when interaction is needed:

```astro
---
import "@blueheart0/elastic-timetable-wc/styles.css";
---

<elastic-timetable start="09:00" end="18:00" step="10"></elastic-timetable>
<script>
  import { defineElasticTimetableElement } from "@blueheart0/elastic-timetable-wc";
  defineElasticTimetableElement();
</script>
```

### Web Component (`<elastic-timetable>`)

`defineElasticTimetableElement()` is SSR-safe (a no-op when `customElements` is unavailable) and renders into the Light DOM once upgraded in the browser, so `--et-*` CSS variables, `hidden="until-found"` find-in-page, and `axe-core` accessibility checks work without Shadow DOM barriers.

## Shared architecture (`@blueheart0/elastic-timetable/dom`)

If you are building a custom adapter instead of using the [Web Component](#web-component) (e.g., Solid, Preact, Angular, or vanilla TypeScript), import the framework-agnostic DOM controllers directly:

```ts
import {
  createItemEditController,
  createRangeSelectController,
  createVirtualWindowController,
  observeStickyHeaders,
  resolveExternalDrag,
  scrollToColumn,
  scrollToRow,
} from "@blueheart0/elastic-timetable/dom";
```

## Multi-selection & batch drag parity

All three official adapters support controlled multi-selection (`selectedIds`, `onSelectionChange`) and batch drag moves (`onItemsMove`, `canDropItems`) with identical keyboard shortcuts (`Ctrl/Cmd+A`, `Ctrl/Cmd+Space`, `Shift+Enter`, `Escape`), modifier clicks (`Ctrl/Cmd+Click`, `Shift+Click`, `Ctrl/Cmd+Shift+Click`), empty-cell clear, ARIA attributes (`aria-multiselectable="true"` on `role="grid"`, `aria-pressed` on interactive cards), and CSS classes (`.et-card--selected`, `.et-bar--selected`, `[data-selected]`). Pair `canDropItems` with `findOverlappingItems` and commit moves with `applyItemsMove`.

In Vue 3.5+, bind `:selected-ids="selectedIds"` with `@selection-change` and `@items-move`. In Svelte 5, pass `{selectedIds}`, `{onSelectionChange}`, and `{onItemsMove}`.

See [Component API](./api.md) for detailed behavior of every option, callback, keyboard shortcut, and handle method.

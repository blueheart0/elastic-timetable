# Vue · Svelte · Web Component 가이드

[English](./frameworks.md)

`@blueheart0/elastic-timetable-vue`(Vue `^3.5.0`)와 `@blueheart0/elastic-timetable-svelte`(Svelte `^5.20.0`, Runes & Snippets)는 `@blueheart0/elastic-timetable-react`와 **100% 동일한 기능 스펙**을 제공합니다. 세 패키지는 모두 `@blueheart0/elastic-timetable/dom` 컨트롤러와 `@blueheart0/elastic-timetable/styles.css` 단일 원본을 공유합니다.

- Vue 3 라이브 데모: [elastic-timetable Vue 3 데모](https://blueheart0.github.io/elastic-timetable/demos/vue/)
- Svelte 5 라이브 데모: [elastic-timetable Svelte 5 데모](https://blueheart0.github.io/elastic-timetable/demos/svelte/)

## 프레임워크별 API 대조표

| 프레임워크    | 패키지                                 | 지원 버전            | 커스텀 렌더링                                                                                                                                                              | 이벤트 처리                                                                                                                                                                                                                                                                                                                         | 명령형 핸들      |
| ------------- | -------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| React         | `@blueheart0/elastic-timetable-react`  | React `^19.0.0`      | `renderItem`, `renderPinnedTopItem`, `renderCollapsedRange`, `renderTime`, `renderColumnHeader(cell, meta)`, `renderColumnFooter(col, meta)`                               | `onItemMove`, `onItemResize`, `onItemReorder`, `onItemMoveToPinnedTop`, `onPinnedTopItemSchedule`, `onPinnedTopItemMove`, `onCollapsedRangeToggle`, `onItemDoubleClick`, `onCellDoubleClick`, `onHeaderClick`, `onItemHover`, `onRangeSelect`, `onExternalDrop`, `onColumnResize`, `onColumnReorder`                                | `ref`            |
| Vue           | `@blueheart0/elastic-timetable-vue`    | Vue `^3.5.0`         | `#item`, `#pinned-top-item`, `#collapsed-range`, `#time`, `#column-header="{ cell, meta }"`, `#column-footer="{ column, meta }"` (`render*` props 폴백)                    | `@item-move`, `@item-resize`, `@item-reorder`, `@item-move-to-pinned-top`, `@pinned-top-item-schedule`, `@pinned-top-item-move`, `@collapsed-range-toggle`, `@item-double-click`, `@cell-double-click`, `@header-click`, `@item-hover`, `@range-select`, `@external-drop`, `@column-resize`, `@column-reorder` (또는 `:on-*` props) | `useTemplateRef` |
| Svelte        | `@blueheart0/elastic-timetable-svelte` | Svelte `^5.20.0`     | `{#snippet item}`, `{#snippet pinnedTopItem}`, `{#snippet collapsedRange}`, `{#snippet time}`, `{#snippet columnHeader(cell, meta)}`, `{#snippet columnFooter(col, meta)}` | `onItemMove`, `onItemResize`, `onItemReorder`, `onItemMoveToPinnedTop`, `onPinnedTopItemSchedule`, `onPinnedTopItemMove`, `onCollapsedRangeToggle`, `onItemDoubleClick`, `onCellDoubleClick`, `onHeaderClick`, `onItemHover`, `onRangeSelect`, `onExternalDrop`, `onColumnResize`, `onColumnReorder`                                | `bind:this`      |
| Web Component | `@blueheart0/elastic-timetable-wc`     | ESM, Custom Elements | `render*` 프로퍼티 (`string \| Node \| null`)                                                                                                                              | `on*` 프로퍼티 또는 `et-*` `CustomEvent`                                                                                                                                                                                                                                                                                            | 엘리먼트 메서드  |
| 기타 / DOM    | `@blueheart0/elastic-timetable`        | ESM / Node 22+       | 직접 렌더링 + `/dom` 컨트롤러                                                                                                                                              | 직접 콜백 연결                                                                                                                                                                                                                                                                                                                      | 직접 DOM         |

모든 패키지는 코어 유틸(`computeLayout`, `flattenColumns`, `toMinutes`, `formatMinutes`, `moveSpan`, `resizeSpan`, `applyItemReorder`, `applyPinnedTopMove`, `applyColumnResize`, `applyColumnReorder`, `groupPinnedTopItems`, `resolveBackgroundRanges`, `computeCollapsedRanges`, `computeNowIndicator`, `defaultCollapsedRangeLabel`, `defaultDragMessage`, `enMessages`, `koMessages`, `jaMessages`, `arMessages`, `resolveMessages`, `createIntlTimeAdapter`, `resolveTimeAdapter`, `defaultTimeAdapter`)을 함께 export하며, 독립된 `./styles.css`와 `./themes/astryx*.css` 파일을 포함합니다. 세 프레임워크 어댑터 모두 `activeItemId`, 카드·기간 막대·야간 연장 연동 하이라이트, 기본 `+N` `hiddenBars` 헤더 배지, 상단 고정 `pinnedTopItems` 밴드와 양방향 드래그, `backgroundRanges`, `collapseEmptyRanges`, `nowIndicator`(`"row" | "line"`), 열 고정·요약 푸터, 대화형 열 너비 리사이즈(`resizableColumns`) 및 형제 열 순서 변경(`canReorderColumn`), `role="list"` / `role="listitem"`(`aria-posinset` / `aria-setsize`), 그리고 `messages` 다국어 프리셋 prop(`arMessages` 포함)을 동일하게 지원합니다.

세 어댑터는 같은 `timeAdapter` 객체도 받습니다. React는 `timeAdapter={timeAdapter}`, Vue 3.5+는 `:time-adapter="timeAdapter"`, Svelte 5는 `{timeAdapter}`로 전달합니다. [시간 표기와 `TimeAdapter`](./api.ko.md#시간-표기와-timeadapter)를 참고하세요.

네 어댑터 모두 열 그룹 접기, 같은 `groupId`를 가진 예약 강조, `bufferBefore`·`bufferAfter` 표시, `responsive` 프리셋을 지원합니다. 빈 시간 검색용 `findAvailableSlots`와 `AvailableSlot`, `FindAvailableSlotsOptions` 타입도 각 패키지에서 가져올 수 있습니다.

## 상단 고정 항목 대조표

상단 고정 카드 옵션과 이벤트는 네 어댑터에서 모두 쓸 수 있습니다. Web Component의 항목 이벤트 `detail`은 `{ item, info }`이며, `et-pinned-top-cell-click`은 `LeafColumn`을 전달합니다.

| React                        | Vue 3.5+                        | Svelte 5                     | Web Component                                                    |
| ---------------------------- | ------------------------------- | ---------------------------- | ---------------------------------------------------------------- |
| `pinnedTopItemClassName`     | `pinnedTopItemClassName`        | `pinnedTopItemClassName`     | `pinnedTopItemClassName`                                         |
| `getPinnedTopItemText`       | `getPinnedTopItemText`          | `getPinnedTopItemText`       | `getPinnedTopItemText`                                           |
| `onPinnedTopItemClick`       | `@pinned-top-item-click`        | `onPinnedTopItemClick`       | `onPinnedTopItemClick` / `et-pinned-top-item-click`              |
| `onPinnedTopItemDoubleClick` | `@pinned-top-item-double-click` | `onPinnedTopItemDoubleClick` | `onPinnedTopItemDoubleClick` / `et-pinned-top-item-double-click` |
| `onPinnedTopCellClick`       | `@pinned-top-cell-click`        | `onPinnedTopCellClick`       | `onPinnedTopCellClick` / `et-pinned-top-cell-click`              |

## 실행 취소·다시 실행

`createScheduleHistory`는 모든 프레임워크에서 같은 저장소이며 구독 방법만 다릅니다. 세 패키지 모두 `historyKeyAction`과 `applyItemChange`도 export합니다.

| 프레임워크    | 스냅샷 읽기                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------- |
| React         | `useSyncExternalStore(history.subscribe, history.getSnapshot)`                               |
| Vue 3.5+      | `shallowRef(history.getSnapshot())`를 `history.subscribe`로 갱신하고 `onScopeDispose`로 해제 |
| Svelte 5      | `$state.raw(history.getSnapshot())`를 `$effect` 안에서 구독하고 해제 함수를 반환             |
| Web Component | `history.subscribe` 안에서 `element.items = snapshot.present` 대입                           |

API와 코드 예시는 [실행 취소·다시 실행](./api.ko.md#실행-취소다시-실행-createschedulehistory)을 참고하세요.

## Vue 3.5+

### 설치

```bash
npm install @blueheart0/elastic-timetable-vue
```

### 스타일 및 테마 불러오기

```ts
import "@blueheart0/elastic-timetable-vue/styles.css";
// 선택 사항: Astryx 없이 쓰는 단독 프리셋
import "@blueheart0/elastic-timetable-vue/themes/astryx-neutral.css";
import "@blueheart0/elastic-timetable-vue/themes/astryx-matcha.css";
import "@blueheart0/elastic-timetable-vue/themes/astryx-y2k.css";
```

### 인터랙티브 예제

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
  { id: "a", label: "A 스튜디오" },
  { id: "b", label: "B 스튜디오" },
];
const items = ref<Booking[]>([
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "김 · 상담", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "박 · 접수", order: 2 },
]);
const tableRef = useTemplateRef<ElasticTimetableHandle>("table");

const isCellDisabled = (cell: CellInfo) => cell.start < 12 * 60 + 30 && cell.end > 12 * 60;
const canDropItem = (e: ItemChangeEvent<TimetableItem>) =>
  e.start < 12 * 60 + 30 && e.end > 12 * 60 ? "점심시간" : true;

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
    { id: crypto.randomUUID(), column: event.column, start: event.start, end: event.end, title: "새 예약" },
  ];
}

function onExternalDrop(event: ExternalDropEvent) {
  const title = event.dataTransfer.getData("text/plain") || "현장 접수";
  items.value = [
    ...items.value,
    { id: crypto.randomUUID(), column: event.column, start: event.start, end: event.end, title },
  ];
}
</script>

<template>
  <button type="button" @click="tableRef?.scrollToNow({ block: 'center', behavior: 'smooth' })">
    현재 시각으로 이동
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

> **참고:** Vue 3에서 `@item-move` 같은 이벤트 리스너는 `onItemMove` prop으로 전달됩니다. 따라서 `@item-move`를 넘기지 않으면 이동 모드가 꺼지고, 상호작용 리스너가 하나도 없으면 `role="table"` 읽기 전용 표로 유지됩니다.

## Svelte 5 (Runes & Snippets)

### 설치

```bash
npm install @blueheart0/elastic-timetable-svelte
```

배포본 `dist/ElasticTimetable.svelte`는 순수 JS `<script>`로 변환되어 있어 소비자 앱에 TypeScript 전처리기가 없어도 그대로 사용할 수 있습니다.

### 스타일 및 테마 불러오기

```ts
import "@blueheart0/elastic-timetable-svelte/styles.css";
// 선택 사항: Astryx 없이 쓰는 단독 프리셋
import "@blueheart0/elastic-timetable-svelte/themes/astryx-neutral.css";
import "@blueheart0/elastic-timetable-svelte/themes/astryx-matcha.css";
import "@blueheart0/elastic-timetable-svelte/themes/astryx-y2k.css";
```

### 인터랙티브 예제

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
    { id: "a", label: "A 스튜디오" },
    { id: "b", label: "B 스튜디오" },
  ];
  let items = $state.raw<Booking[]>([
    { id: "1", column: "a", start: "09:00", end: "09:30", title: "김 · 상담", order: 1 },
    { id: "2", column: "a", start: "09:00", end: "09:10", title: "박 · 접수", order: 2 },
  ]);
  let tableRef = $state.raw<ElasticTimetableHandle | undefined>(undefined);

  const isCellDisabled = (cell: CellInfo) => cell.start < 12 * 60 + 30 && cell.end > 12 * 60;
  const canDropItem = (e: ItemChangeEvent<TimetableItem>) =>
    e.start < 12 * 60 + 30 && e.end > 12 * 60 ? "점심시간" : true;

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
      { id: crypto.randomUUID(), column: event.column, start: event.start, end: event.end, title: "새 예약" },
    ];
  }

  function onExternalDrop(event: ExternalDropEvent) {
    const title = event.dataTransfer.getData("text/plain") || "현장 접수";
    items = [
      ...items,
      { id: crypto.randomUUID(), column: event.column, start: event.start, end: event.end, title },
    ];
  }
</script>

<button type="button" onclick={() => tableRef?.scrollToNow({ block: "center", behavior: "smooth" })}>
  현재 시각으로 이동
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

> **팁:** 대용량 `items` 배열을 다룰 때는 Svelte 5의 `$state.raw`를 사용하면 깊은 Proxy 비용 없이 레이아웃 계산과 가상화가 빠르게 동작합니다.

## Web Component

`@blueheart0/elastic-timetable-wc`는 `<elastic-timetable>` 커스텀 엘리먼트를 제공합니다. 외부 런타임 의존성이 없고 코어 타입·유틸을 재수출합니다. Light DOM에 렌더링하므로 `--et-*` CSS 변수, Astryx 테마, `hidden="until-found"` 찾기가 그대로 적용되며 `axe-core`와 호환됩니다.

### 설치

```bash
npm install @blueheart0/elastic-timetable-wc
```

### 스타일 및 테마 불러오기

```ts
import "@blueheart0/elastic-timetable-wc/styles.css";
// 선택 사항: Astryx 없이 쓰는 단독 프리셋
import "@blueheart0/elastic-timetable-wc/themes/astryx-neutral.css";
import "@blueheart0/elastic-timetable-wc/themes/astryx-matcha.css";
import "@blueheart0/elastic-timetable-wc/themes/astryx-y2k.css";
```

### 엘리먼트 등록

`defineElasticTimetableElement(tagName = "elastic-timetable")`를 호출해 등록합니다. SSR·Node 환경에서도 안전하게 호출할 수 있고, 이미 등록된 경우 `false`를 반환합니다.

### 인터랙티브 예제

```html
<button type="button" id="scroll-now">현재 시각으로 이동</button>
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
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "김 · 상담", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "박 · 접수", order: 2 },
];

// JS 프로퍼티
table.columns = [
  { id: "a", label: "A 스튜디오" },
  { id: "b", label: "B 스튜디오" },
];
table.items = items;
table.resizeEdges = "both";
table.canDropItem = (e) => (e.start < 12 * 60 + 30 && e.end > 12 * 60 ? "점심시간" : true);

// 렌더러: string | Node | null 반환
table.renderItem = ({ item }) => (item as Booking).title;

// CustomEvent: 리스너를 등록하면 해당 편집 기능이 켜집니다
const apply = (event: Event) => {
  const change = (event as CustomEvent<ItemChangeEvent<Booking>>).detail;
  items = applyItemChange(items, change);
  table.items = items;
};
table.addEventListener("et-item-move", apply);
table.addEventListener("et-item-resize", apply);

// 메서드
document.querySelector("#scroll-now")!.addEventListener("click", () => {
  table.scrollToNow({ block: "center", behavior: "smooth" });
});
```

표는 제어형이므로 `items`를 직접 바꾸지 않습니다. 새 배열을 `table.items`에 다시 대입하세요. 이벤트 대신 `table.onItemMove` 같은 콜백 프로퍼티를 쓸 수도 있습니다. 렌더러가 반환한 문자열은 `textContent`로 삽입되므로 HTML로 해석되지 않습니다.

속성·프로퍼티·이벤트 목록은 [Web Component API](./api.ko.md#web-component)를 참고하세요.

## SSR 가이드

`@blueheart0/elastic-timetable` 어댑터를 서버 렌더링할 때 스타일시트는 런타임이 없는 순수 CSS이므로 첫 페인트 전에 안전하게 import할 수 있습니다. 다만 스타일이 적용되지 않은 콘텐츠의 깜박임(FOUC)을 막고 클라이언트 상호작용이 즉시 동작하도록 하이드레이션 지시문이 필요합니다.

### Next.js App Router (`app/` 디렉터리)

상호작용이 있는 시간표 컴포넌트에는 `"use client"`를 선언해 브라우저에서 포인터·키보드 핸들러와 React 상태가 동작하도록 합니다. Next.js는 초기 HTML을 서버에서 사전 렌더링합니다.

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

스타일시트는 `app/layout.tsx` 또는 클라이언트 컴포넌트에서 import해 초기 문서에 함께 번들링합니다. `--et-color-scheme` 변수는 기본값이 `light dark`(OS 설정 따름)이므로 앱에서 라이트/다크 모드를 직접 관리한다면 `:root`에 값을 명시하세요.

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

Nuxt는 서버에서 초기 그리드 HTML을 렌더링하고 import한 스타일시트를 `<head>`에 자동 주입해 첫 페인트의 FOUC를 방지합니다.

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

SvelteKit은 Svelte 5 컴포넌트를 서버에서 사전 렌더링하고 스타일시트를 자동 주입합니다. 모바일 뷰포트에는 `responsive="snap"` 또는 `responsive="compact"`를 사용하세요.

### Astro

어댑터 컴포넌트를 사용할 때는 `.astro` 파일에 `client:load`를 지정해 브라우저에서 시간표를 하이드레이션합니다.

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

또는 `.astro`에서 웹 컴포넌트를 사용합니다. 스타일시트를 불러오고 상호작용이 필요하면 클라이언트 스크립트에서 엘리먼트를 등록하세요.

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

### 웹 컴포넌트 (`<elastic-timetable>`)

`defineElasticTimetableElement()`는 SSR 안전(`customElements`가 없으면 no-op)하며 브라우저에서 업그레이드되면 Light DOM에 렌더링합니다. 따라서 `--et-*` CSS 변수, `hidden="until-found"` 페이지 내 찾기, `axe-core` 접근성 검사가 Shadow DOM 제약 없이 그대로 동작합니다.

## 공용 아키텍처 (`@blueheart0/elastic-timetable/dom`)

[Web Component](#web-component) 대신 Solid, Preact, Angular 또는 순수 TypeScript 어댑터를 직접 만들고 싶다면 프레임워크 무관 DOM 컨트롤러를 그대로 가져다 쓸 수 있습니다.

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

## 다중 선택·일괄 드래그 동등성

React 19·Vue 3.5+·Svelte 5 공식 어댑터 모두 제어형 다중 선택(`selectedIds`, `onSelectionChange`)과 일괄 드래그 이동(`onItemsMove`, `canDropItems`)을 동일한 단축키(`Ctrl/Cmd+A`, `Ctrl/Cmd+Space`, `Shift+Enter`, `Escape`), 수정키 클릭(`Ctrl/Cmd+클릭`, `Shift+클릭`, `Ctrl/Cmd+Shift+클릭`), 빈 셀 클릭 해제, ARIA 속성(`role="grid"`의 `aria-multiselectable="true"`, 상호작용 카드의 `aria-pressed`), CSS 클래스(`.et-card--selected`, `.et-bar--selected`, `[data-selected]`)로 지원합니다. 겹침 방지는 `canDropItems` + `findOverlappingItems`, 상태 반영은 `applyItemsMove`를 조합하세요.

Vue 3.5+에서는 `:selected-ids="selectedIds"`와 `@selection-change`, `@items-move`를, Svelte 5에서는 `{selectedIds}`, `{onSelectionChange}`, `{onItemsMove}`를 전달합니다.

각 옵션·콜백·키보드 단축키·명령형 메서드의 상세 명세는 [컴포넌트 API](./api.ko.md)를 참고하세요.

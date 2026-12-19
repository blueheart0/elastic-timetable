# @blueheart0/elastic-timetable-vue

[English](./README.md)

**탄력적 시간표**용 Vue 3.5+ 컴포넌트입니다. 같은 시간대에 예약이 몰리면 해당 행이 모든 열에서 함께 늘어나며 카드가 순서대로 쌓입니다.

전체 문서: [프레임워크 가이드](https://blueheart0.github.io/elastic-timetable/ko/docs/frameworks) · [Vue 3 라이브 데모](https://blueheart0.github.io/elastic-timetable/demos/vue/)

## 설치

```bash
npm install @blueheart0/elastic-timetable-vue
```

Vue `^3.5.0`, ESM 전용이며 TypeScript 타입 선언을 포함합니다.

## 기본 사용법

```vue
<script setup lang="ts">
import "@blueheart0/elastic-timetable-vue/styles.css";
import {
  ElasticTimetable,
  type ElasticTimetableHandle,
  type ItemChangeEvent,
  type TimetableItem,
} from "@blueheart0/elastic-timetable-vue";
import { ref, useTemplateRef } from "vue";

interface Booking extends TimetableItem {
  readonly title: string;
}

const columns = [
  { id: "a", label: "A실" },
  { id: "b", label: "B실" },
];
const items = ref<Booking[]>([
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "김 · 상담", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "박 · 접수", order: 2 },
]);
const tableRef = useTemplateRef<ElasticTimetableHandle>("table");

function onMove(event: ItemChangeEvent<TimetableItem>) {
  items.value = items.value.map((it) =>
    it.id === event.item.id ? { ...it, column: event.column, start: event.start, end: event.end } : it,
  );
}
</script>

<template>
  <ElasticTimetable
    ref="table"
    :items="items"
    :columns="columns"
    start="09:00"
    end="18:00"
    :step="10"
    resize-edges="both"
    @item-move="onMove"
  >
    <template #item="{ item }">
      <span>{{ (item as Booking).title }}</span>
    </template>
  </ElasticTimetable>
</template>
```

## 지원 기능

`@blueheart0/elastic-timetable-react`와 동일한 풀 스펙을 지원합니다.

- `start`(카드 + `maxBarLanes` 제한 기간 막대) / `repeat` 모드
- 다단 중첩 열 sticky 헤더 및 열별 `width` / `minWidth`
- 마우스·터치 길게 누르기(400ms)·키보드 이동 및 양쪽 가장자리 리사이즈(`resizeEdges`)
- 셀 비활성화(`isCellDisabled`), 문자열 거부 사유(`DropResult`), 빈 영역 범위 선택(`@range-select`), 외부 HTML5 드롭(`@external-drop`)
- 스크롤 앵커링 및 `hidden="until-found"` Ctrl+F를 유지하는 2D CSS Grid 가상화
- Scoped Slots(`#item`, `#time`, `#column-header`) 및 함수형 prop 폴백
- 명령형 핸들(`useTemplateRef`): `focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn`
- 라이트/다크 모드, RTL 레이아웃, 인쇄 스타일, Astryx 테마 프리셋(`./themes/astryx-neutral.css`, `-matcha.css`, `-y2k.css`)

## 라이선스

MIT

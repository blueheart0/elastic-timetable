# @blueheart0/elastic-timetable-svelte

[English](./README.md)

**탄력적 시간표**용 Svelte 5(Runes & Snippets) 컴포넌트입니다. 같은 시간대에 예약이 몰리면 해당 행이 모든 열에서 함께 늘어나며 카드가 순서대로 쌓입니다.

전체 문서: [프레임워크 가이드](https://blueheart0.github.io/elastic-timetable/ko/docs/frameworks) · [Svelte 5 라이브 데모](https://blueheart0.github.io/elastic-timetable/demos/svelte/)

## 설치

```bash
npm install @blueheart0/elastic-timetable-svelte
```

Svelte `^5.20.0`, ESM 전용이며 TypeScript 타입 선언을 포함합니다. 배포되는 `.svelte` 파일은 순수 JS `<script>`로 변환되어 TS 전처리기가 없는 앱에서도 그대로 동작합니다.

## 기본 사용법

```svelte
<script lang="ts">
  import "@blueheart0/elastic-timetable-svelte/styles.css";
  import {
    ElasticTimetable,
    type ElasticTimetableHandle,
    type ItemChangeEvent,
    type TimetableItem,
  } from "@blueheart0/elastic-timetable-svelte";

  interface Booking extends TimetableItem {
    readonly title: string;
  }

  const columns = [
    { id: "a", label: "A실" },
    { id: "b", label: "B실" },
  ];
  let items = $state.raw<Booking[]>([
    { id: "1", column: "a", start: "09:00", end: "09:30", title: "김 · 상담", order: 1 },
    { id: "2", column: "a", start: "09:00", end: "09:10", title: "박 · 접수", order: 2 },
  ]);
  let tableRef = $state.raw<ElasticTimetableHandle | undefined>(undefined);

  function onItemMove(event: ItemChangeEvent<TimetableItem>) {
    items = items.map((it) =>
      it.id === event.item.id ? { ...it, column: event.column, start: event.start, end: event.end } : it,
    );
  }
</script>

<ElasticTimetable
  bind:this={tableRef}
  {items}
  {columns}
  start="09:00"
  end="18:00"
  step={10}
  resizeEdges="both"
  {onItemMove}
>
  {#snippet item({ item: it })}
    <span>{(it as Booking).title}</span>
  {/snippet}
</ElasticTimetable>
```

## 지원 기능

`@blueheart0/elastic-timetable-react`와 동일한 풀 스펙을 지원합니다.

- `start`(카드 + `maxBarLanes` 제한 기간 막대) / `repeat` 모드
- 다단 중첩 열 sticky 헤더 및 열별 `width` / `minWidth`
- 마우스·터치 길게 누르기(400ms)·키보드 이동 및 양쪽 가장자리 리사이즈(`resizeEdges`)
- 셀 비활성화(`isCellDisabled`), 문자열 거부 사유(`DropResult`), 빈 영역 범위 선택(`onRangeSelect`), 외부 HTML5 드롭(`onExternalDrop`)
- 스크롤 앵커링 및 `hidden="until-found"` Ctrl+F를 유지하는 2D CSS Grid 가상화
- Svelte 5 Snippets(`item`, `time`, `columnHeader`)
- 명령형 핸들(`bind:this`): `focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn`
- 라이트/다크 모드, RTL 레이아웃, 인쇄 스타일, Astryx 테마 프리셋(`./themes/astryx-neutral.css`, `-matcha.css`, `-y2k.css`)

## 라이선스

MIT

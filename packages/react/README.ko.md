# @blueheart0/elastic-timetable-react

[웹사이트와 라이브 데모](https://blueheart0.github.io/elastic-timetable/ko/) · [문서](https://blueheart0.github.io/elastic-timetable/ko/docs/api) · [Storybook](https://blueheart0.github.io/elastic-timetable/storybook/) · [English](https://github.com/blueheart0/elastic-timetable/blob/main/packages/react/README.md)

같은 방, 같은 시각에 짧은 예약이 몰리는 예약 화면용 React 19 시간표입니다. 시간 행 간격은 고정이고, 한 행에 일정이 여러 개 몰리면 모든 열이 함께 높아지며 카드는 순서대로 쌓입니다. 카드가 가로로 좁아지거나 서로 겹치지 않습니다.

![방 세 개의 시간표: A 스튜디오에 09:00 예약이 세 개라서 모든 방에서 09:00 행이 세 줄 높이입니다.](https://raw.githubusercontent.com/blueheart0/elastic-timetable/main/docs/images/timetable-ko-light.png)

[`@blueheart0/elastic-timetable`](https://www.npmjs.com/package/@blueheart0/elastic-timetable)을 기반으로 만들어졌으며 코어 API를 함께 재내보냅니다. 배치는 CSS Grid가 담당합니다. 같은 스펙의 [Vue 3.5+](https://www.npmjs.com/package/@blueheart0/elastic-timetable-vue) 및 [Svelte 5](https://www.npmjs.com/package/@blueheart0/elastic-timetable-svelte) 공식 패키지도 함께 제공합니다.

> **상태:** 초기 개발 단계(v0.x)로 API가 변경될 수 있습니다.

## 설치

```bash
npm install @blueheart0/elastic-timetable-react
```

React 19가 필요합니다(`react`, `react-dom` peer dependency). ESM 전용이며 TypeScript 타입이 포함되어 있습니다.

## 사용법

```tsx
import { ElasticTimetable } from "@blueheart0/elastic-timetable-react";
import "@blueheart0/elastic-timetable-react/styles.css";

const columns = [
  { id: "a", label: "A실" },
  { id: "b", label: "B실" },
];

const items = [
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "김 · 피팅", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "박 · 준비", order: 2 },
  { id: "3", column: "b", start: "09:10", end: "09:20", title: "이 · 검토" },
];

export function Schedule() {
  return (
    <ElasticTimetable
      items={items}
      columns={columns}
      start="09:00"
      end="18:00"
      step={10}
      mode="start"
      now={new Date()}
      onItemClick={(item) => console.log(item)}
      onCellClick={({ column, start }) => console.log(column, start)}
      renderItem={({ item }) => <strong>{item.title}</strong>}
    />
  );
}
```

중첩 열(예: 날짜 × 방)은 `children`을 사용하고 일정은 가장 아래 리프 열의 `id`를 가리킵니다.

```ts
const columns = [
  {
    id: "mon",
    label: "월",
    children: [
      { id: "mon/a", label: "A실" },
      { id: "mon/b", label: "B실" },
    ],
  },
  { id: "tue", label: "화", children: [{ id: "tue/a", label: "A실" }] },
];
// 일정: { column: "mon/a", ... }
```

### 주요 props

| Prop                | 타입                                    | 기본값                      | 설명                                                         |
| ------------------- | --------------------------------------- | --------------------------- | ------------------------------------------------------------ |
| `items`             | `TimetableItem[]`                       | —                           | `{ id, column, start, end, order? }` 및 추가 필드            |
| `columns`           | `ColumnDef[]`                           | —                           | `{ id, label?, width?, minWidth?, children? }`               |
| `start` / `end`     | `TimeInput`                             | —                           | 표시 시간 범위 (`end` 미포함)                                |
| `step`              | `number`                                | —                           | 한 행의 간격(분)                                             |
| `mode`              | `"start" \| "repeat"`                   | `"start"`                   | 여러 행에 걸친 일정 표시 방식                                |
| `maxBarLanes`       | `number`                                | `Infinity`                  | `"start"` 모드 열당 최대 막대 레인 수                        |
| `now`               | `TimeInput \| null`                     | —                           | 현재 시각 행 강조                                            |
| `renderItem`        | `({ item, placement }) => ReactNode`    | `item.title` 또는 `item.id` | 카드 내용 렌더러                                             |
| `itemClassName`     | `(item) => string \| undefined`         | —                           | 카드와 기간 막대에 추가할 클래스                             |
| `cellClassName`     | `(cell, col) => string \| undefined`    | —                           | 본문 셀에 추가할 클래스                                      |
| `onItemClick`       | `(item, placement, info) => void`       | —                           | 카드를 버튼으로 전환 (`info`: `anchor`, `point`, `via`)      |
| `onItemContextMenu` | `(item, placement, info) => void`       | —                           | 우클릭, `ContextMenu` 키, `Shift+F10`                        |
| `onItemMove`        | `(event) => void`                       | —                           | 포인터·터치·키보드 이동 (제어 컴포넌트)                      |
| `onItemResize`      | `(event) => void`                       | —                           | 핸들·키보드 리사이즈 (`ItemChangeEvent`)                     |
| `resizeEdges`       | `"end" \| "start" \| "both"`            | `"end"`                     | 리사이즈 핸들 위치                                           |
| `canDropItem`       | `(event) => DropResult`                 | —                           | `false` 또는 거부 사유 문자열 반환                           |
| `canDragItem`       | `(item, kind) => boolean`               | —                           | 일정 잠금 여부                                               |
| `isCellDisabled`    | `(cell, column) => boolean`             | —                           | 빈 셀 클릭 차단 및 드롭·범위 선택 거부                       |
| `onRangeSelect`     | `(event: RangeSelectEvent) => void`     | —                           | 빈 셀 드래그·`Shift+방향키` 범위 선택                        |
| `onExternalDrop`    | `(event: ExternalDropEvent) => void`    | —                           | 외부 HTML5 `DragEvent` 드롭                                  |
| `onCellClick`       | `({ column, row, start, end }) => void` | —                           | 빈 셀을 버튼으로 전환                                        |
| `ref`               | `Ref<ElasticTimetableHandle>`           | —                           | `focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn` |
| `virtualize`        | `"auto" \| boolean`                     | `"auto"`                    | 1,500셀 이상 2D 가상화 및 `Ctrl+F` 유지                      |

전체 props, 키보드 단축키, 접근성, RTL, 인쇄, 코어 API는 [React 컴포넌트 API](https://blueheart0.github.io/elastic-timetable/ko/docs/api)를 참고하세요.

### 테마

순수 CSS이며 `--et-*` 변수를 `.et` 또는 상위 요소에 설정합니다. 다크 모드는 기본적으로 OS 설정을 따르며 `et--light` / `et--dark` 클래스나 `--et-color-scheme: light | dark`로 제어합니다.

```css
.my-schedule {
  --et-line-height: 1.5rem;
  --et-column-min-width: 12rem;
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-bar: #f59f00;
}
```

전체 변수는 [테마와 다크 모드](https://blueheart0.github.io/elastic-timetable/ko/docs/theming)를 참고하세요. [Astryx](https://github.com/facebook/astryx) 앱용 브리지(`themes/astryx.css`, `.et-theme-astryx`)와 독립 프리셋(`themes/astryx-neutral.css`, `themes/astryx-matcha.css`, `themes/astryx-y2k.css`)을 포함합니다.

## 링크

- [프로젝트 README](https://github.com/blueheart0/elastic-timetable/blob/main/README.ko.md)
- [웹사이트와 문서](https://blueheart0.github.io/elastic-timetable/ko/) · [Storybook](https://blueheart0.github.io/elastic-timetable/storybook/)
- [레이아웃 동작 명세](https://blueheart0.github.io/elastic-timetable/ko/docs/behavior) · [렌더링 성능](https://blueheart0.github.io/elastic-timetable/ko/docs/performance)
- [변경 기록](https://github.com/blueheart0/elastic-timetable/blob/main/CHANGELOG.ko.md)
- [저장소와 이슈](https://github.com/blueheart0/elastic-timetable)

## 라이선스

MIT

# React 컴포넌트 API

[English](./api.md)

`<ElasticTimetable>`이 받는 모든 prop, 키보드와 스크린리더에서의 동작, 큰 표를 그리는 방식, 그리고 그 아래의 프레임워크 무관 레이아웃 엔진을 설명합니다. 여기 나오는 경우는 모두 [Storybook](https://blueheart0.github.io/elastic-timetable/storybook/)에서 직접 볼 수 있습니다.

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

중첩 열:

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
// 항목은 가장 아래 열의 id를 씁니다: { column: "mon/a", ... }
```

## Props

| Prop                  | 타입                                         | 기본값                      |                                                         |
| --------------------- | -------------------------------------------- | --------------------------- | ------------------------------------------------------- |
| `items`               | `TimetableItem[]`                            | —                           | `{ id, column, start, end, order? }`와 필요한 다른 필드 |
| `columns`             | `ColumnDef[]`                                | —                           | `{ id, label?, children? }`                             |
| `start` / `end`       | `TimeInput`                                  | —                           | 보이는 범위 (end는 포함하지 않음)                       |
| `step`                | `number`                                     | —                           | 한 줄의 크기(분)                                        |
| `mode`                | `"start" \| "repeat"`                        | `"start"`                   | 여러 줄에 걸친 항목을 보여 주는 방식                    |
| `minLines`            | `number`                                     | `1`                         | 줄마다 최소 칸 수                                       |
| `nextDayColumn`       | `(columnId) => string \| undefined \| false` | 다음 묶음의 같은 위치       | 자정을 넘는 항목의 뒷부분이 이어질 열                   |
| `now`                 | `TimeInput \| null`                          | —                           | 이 시각이 든 줄을 강조                                  |
| `renderItem`          | `({ item, placement }) => ReactNode`         | `item.title` 또는 `item.id` | 카드 내용                                               |
| `itemClassName`       | `(item) => string \| undefined`              | —                           | 항목의 카드와 기간 막대에 붙일 클래스                   |
| `renderTime`          | `(row) => ReactNode`                         | `"HH:mm"`                   | 시간 표시                                               |
| `renderColumnHeader`  | `(cell) => ReactNode`                        | `cell.label`                | 헤더 내용                                               |
| `onItemClick`         | `(item, placement) => void`                  | —                           | 카드를 버튼으로 만듦                                    |
| `onCellClick`         | `({ column, row, start, end }) => void`      | —                           | 칸의 빈 공간을 버튼으로 만듦                            |
| `getCellLabel`        | `(cell, column) => string`                   | 묶음, 열 이름, `HH:mm`      | 칸 버튼의 접근 가능한 이름                              |
| `timeColumnLabel`     | `string`                                     | `"Time"`                    | 왼쪽 위 헤더의 스크린리더 텍스트                        |
| `aria-label`          | `string`                                     | `"Timetable"`               | 표의 접근 가능한 이름                                   |
| `virtualize`          | `"auto" \| boolean`                          | `"auto"`                    | 화면 근처의 행/열만 그림 (아래 참고)                    |
| `virtualizeThreshold` | `number`                                     | `1500`                      | `"auto"`일 때 가상화를 켜는 본문 셀 수                  |
| `findInPage`          | `boolean`                                    | `true`                      | 그려지지 않은 행/열에서도 Ctrl+F가 동작하게 함          |
| `getItemText`         | `(item) => string`                           | `item.title` 또는 `item.id` | 그려지지 않은 동안 페이지 내 찾기가 검색할 항목 텍스트  |

## 키보드와 스크린리더

`onItemClick`이나 `onCellClick`이 있으면 표는 탭 한 번으로 들어가는 `role="grid"`가 됩니다. 방향키로 칸 안의 카드를
지나 다음 행이나 열로 이동하고, Home / End는 행의 처음과 끝, Ctrl+Home / Ctrl+End는 표의 모서리, Page Up / Page
Down은 10행씩 이동합니다. Enter나 Space로 실행합니다. 가상화된 표에서도 포커스가 있는 행은 항상 그려지고 화면에
스크롤됩니다. 칸 버튼의 이름은 열의 묶음, 열, 시각으로 붙고(`"Mon, Room A, 09:00"`, `getCellLabel`로 바꿀 수 있음),
각 카드는 스크린리더용 시간 범위로 시작합니다. 묶음 헤더는 아래 열들을 합쳐 덮으므로(`aria-colspan`) 가상화된
표에서도 칸이 올바른 날짜와 열 아래에서 읽히고, `now`가 든 행은 `aria-current="time"`으로 표시됩니다. 클릭 핸들러가
없으면 표는 일반 `role="table"`입니다.

## 큰 표

본문 셀(행 × 가장 아래 열)이 1,500개 이상이면 화면 근처의 행과 열만 그립니다. 배치는 그대로 CSS Grid가 합니다.
그려지지 않은 행은 줄 수로 크기를 정한 grid 트랙을 유지하고, 화면에 나왔던 행은 실제 높이를 유지하므로 내용이
튀지 않고 스크롤바가 실제 크기에 맞춰집니다. 페이지를 포함해 어떤 스크롤 조상과도 동작합니다. 가로로 스크롤해도
행은 전체 표 기준의 높이를 유지하고, 그려지지 않은 항목도 페이지 내 찾기로 찾을 수 있습니다(`hidden="until-found"`,
`getItemText` 참고). 항상 전부 그리려면 `virtualize={false}`, 항상 가상화하려면 `virtualize`를 넘깁니다. 측정 결과와
한계: [docs/performance.ko.md](./performance.ko.md).

## 테마와 다크 모드

`.et`이나 어느 부모에든 `--et-*` CSS 변수를 설정합니다. 다크 모드는 기본으로 OS를 따르고, 클래스 `et--light` /
`et--dark`로 고정하거나, 앱 자체의 테마 전환에 맞추려면 부모에 `--et-color-scheme: light | dark`를 설정합니다.

```css
.my-schedule {
  --et-line-height: 1.5rem;
  --et-column-min-width: 12rem;
  --et-card-bg: light-dark(#fff3bf, #3d2e00); /* 색 구성마다 다른 값 */
  --et-bar: #f59f00;
}
[data-theme="dark"] {
  --et-color-scheme: dark;
}
```

변수 전체 목록과 라이트/다크 기본값, 테마가 아닌 배치 변수: [docs/theming.ko.md](./theming.ko.md). [Astryx](https://github.com/facebook/astryx)
테마가 라이트/다크와 함께 들어 있습니다: `themes/astryx.css`(클래스 `et-theme-astryx`)는 Astryx 앱의 토큰을 그대로
따라가고, 프리셋 `themes/astryx-neutral.css`, `themes/astryx-y2k.css`, `themes/astryx-matcha.css`는 Astryx 없는
앱에 같은 모습을 줍니다. 요소별 스타일, 렌더 함수, cascade layer, Tailwind, CSS Modules:
[docs/customizing.ko.md](./customizing.ko.md).

## 코어 직접 쓰기

```ts
import { computeLayout } from "@blueheart0/elastic-timetable";

const layout = computeLayout(items, columns, { start: "09:00", end: "18:00", step: 10, mode: "start" });
layout.rows; // [{ index, start, end, lines }]  — `lines`는 항목 수로 센 줄 높이
layout.placements; // 카드 { row, line, columnIndex, ... }와 막대 { rowStart, rowEnd, lane, ... }
layout.skipped; // 범위 밖이거나 없는 열에 든 항목
```

DOM, canvas, 다른 프레임워크 등 무엇으로든 그릴 수 있습니다.

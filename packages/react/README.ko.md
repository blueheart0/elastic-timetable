# @blueheart0/elastic-timetable-react

[웹사이트와 라이브 데모](https://blueheart0.github.io/elastic-timetable/ko/) · [문서](https://blueheart0.github.io/elastic-timetable/ko/docs/api) · [Storybook](https://blueheart0.github.io/elastic-timetable/storybook/) · [English](https://github.com/blueheart0/elastic-timetable/blob/main/packages/react/README.md)

같은 방, 같은 시각에 짧은 예약이 몰리는 예약 화면용 React 시간표입니다. 시간 줄 간격은 고정입니다. 한 줄에 항목이
여러 개 들어오면 그 줄이 모든 열에서 함께 높아지고 항목은 순서대로 쌓입니다. 카드가 옆으로 좁아지거나 겹치지
않습니다.

![방 세 개의 시간표: A 스튜디오에 09:00 예약이 세 개라서 모든 방에서 09:00 줄이 세 칸 높이입니다.](https://raw.githubusercontent.com/blueheart0/elastic-timetable/main/docs/images/timetable-ko-light.png)

[`@blueheart0/elastic-timetable`](https://www.npmjs.com/package/@blueheart0/elastic-timetable) 위에 만들었고 그 내용을 이 패키지에서
다시 내보냅니다. 배치는 CSS Grid가 합니다.

> **상태:** 초기 개발 단계(v0.x)입니다. API가 바뀔 수 있습니다.

## 설치

```bash
npm install @blueheart0/elastic-timetable-react
```

React 19가 필요합니다(`react`와 `react-dom`은 peer dependency). ESM 전용이고 TypeScript 타입이 들어 있습니다.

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

중첩 열(예: 날짜 × 방)은 `children`을 쓰고 항목은 가장 아래 열의 id를 씁니다:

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
// 항목: { column: "mon/a", ... }
```

### 주요 props

| Prop                | 타입                                    | 기본값                      |                                                         |
| ------------------- | --------------------------------------- | --------------------------- | ------------------------------------------------------- |
| `items`             | `TimetableItem[]`                       | —                           | `{ id, column, start, end, order? }`와 필요한 다른 필드 |
| `columns`           | `ColumnDef[]`                           | —                           | `{ id, label?, children? }`                             |
| `start` / `end`     | `TimeInput`                             | —                           | 보이는 범위 (end는 포함하지 않음)                       |
| `step`              | `number`                                | —                           | 한 줄의 크기(분)                                        |
| `mode`              | `"start" \| "repeat"`                   | `"start"`                   | 여러 줄에 걸친 항목을 보여 주는 방식                    |
| `now`               | `TimeInput \| null`                     | —                           | 이 시각이 든 줄을 강조                                  |
| `renderItem`        | `({ item, placement }) => ReactNode`    | `item.title` 또는 `item.id` | 카드 내용                                               |
| `itemClassName`     | `(item) => string \| undefined`         | —                           | 항목의 카드와 기간 막대에 붙일 클래스                   |
| `onItemClick`       | `(item, placement, info) => void`       | —                           | 카드를 버튼으로 만듦. `info`: `anchor`, `point`, `via`  |
| `onItemContextMenu` | `(item, placement, info) => void`       | —                           | 오른쪽 클릭, 메뉴 키, Shift+F10                         |
| `onItemMove`        | `(event) => void`                       | —                           | 끌기/키보드로 옮기기. 값은 사용자가 반영                |
| `onItemResize`      | `(event) => void`                       | —                           | 길이 핸들/Shift+Space                                   |
| `canDropItem`       | `(event) => boolean`                    | —                           | 끄는 중 그 자리를 거절                                  |
| `canDragItem`       | `(item, kind) => boolean`               | —                           | 항목 잠금                                               |
| `onCellClick`       | `({ column, row, start, end }) => void` | —                           | 칸의 빈 공간을 버튼으로 만듦                            |
| `getCellLabel`      | `(cell, column) => string`              | 묶음, 열 이름, `HH:mm`      | 칸 버튼의 접근 가능한 이름                              |
| `timeColumnLabel`   | `string`                                | `"Time"`                    | 왼쪽 위 헤더의 스크린리더 텍스트                        |
| `aria-label`        | `string`                                | `"Timetable"`               | 표의 접근 가능한 이름                                   |
| `virtualize`        | `"auto" \| boolean`                     | `"auto"`                    | 화면 근처의 행/열만 그림                                |

모든 prop, 키보드 사용, 큰 표 동작(가상화, 페이지 내 찾기), core API: [React 컴포넌트 API](https://blueheart0.github.io/elastic-timetable/ko/docs/api).

### 테마

`--et-*` CSS 변수로 바꿀 수 있는 순수 CSS이며 `.et`나 어느 부모에든 설정할 수 있습니다. 라이트/다크: 기본으로 OS를
따르고 클래스 `et--light` / `et--dark`나 부모의 `--et-color-scheme: light | dark`로 고릅니다.

```css
.my-schedule {
  --et-line-height: 1.5rem;
  --et-column-min-width: 12rem;
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-bar: #f59f00;
}
```

변수 전체 목록: [테마](https://blueheart0.github.io/elastic-timetable/ko/docs/theming). [Astryx](https://github.com/facebook/astryx)
테마: `@blueheart0/elastic-timetable-react/themes/astryx.css`(클래스 `et-theme-astryx`, Astryx 앱의 토큰을 그대로 따라감)와
Astryx 없는 앱용 프리셋 `themes/astryx-neutral.css`, `themes/astryx-y2k.css`, `themes/astryx-matcha.css`(클래스
`et-theme-astryx-neutral`, `-y2k`, `-matcha`).

## 링크

- [프로젝트 README](https://github.com/blueheart0/elastic-timetable/blob/main/README.ko.md)
- [웹사이트와 문서](https://blueheart0.github.io/elastic-timetable/ko/) · [Storybook](https://blueheart0.github.io/elastic-timetable/storybook/)
- [레이아웃 규칙](https://blueheart0.github.io/elastic-timetable/ko/docs/behavior) · [성능](https://blueheart0.github.io/elastic-timetable/ko/docs/performance)
- [변경 기록](https://github.com/blueheart0/elastic-timetable/blob/main/CHANGELOG.ko.md)
- [저장소와 이슈](https://github.com/blueheart0/elastic-timetable)

## 라이선스

MIT

# elastic-timetable

[English](./README.md)

**여러 자원에 짧은 예약이 촘촘하게 몰리는 일정**을 위한 시간표 레이아웃입니다. 시간 줄은 고정 간격이고, 한 줄에 항목이 여러 개 들어오면 **그 줄의 높이가 늘어나** 항목을 순서대로 쌓습니다. 같은 줄은 모든 열에서 함께 늘어나서, 가로로 시간이 항상 맞습니다.

```
         │      A실         │      B실         │
  09:00  │ [1. 김 · 피팅  ] │ [1. 이 · 검토  ] │  ← 3개라서 이 줄은 3칸 높이
         │ [2. 박 · 준비  ] │                  │    (모든 열이 같이 높아짐)
         │ [3. 조 · 상담  ] │                  │
  09:10  │ [1. 한 · 촬영  ] │                  │  ← 1개, 기본 높이
  09:20  │                  │ [1. 오 · 정리  ] │
```

일반 캘린더는 시간축을 고정하고, 겹치는 일정을 점점 좁은 칸으로 나눕니다. 병원, 스튜디오, 미용실, 회의실처럼 같은 자원에 짧은 예약이 몰리면 카드가 너무 좁아져 읽을 수 없게 됩니다. elastic-timetable은 카드를 항상 전체 폭으로 유지하고, 대신 시간축을 늘립니다.

> **상태:** 초기 개발 단계(v0.x)입니다. API가 바뀔 수 있고, 아직 npm에 배포하지 않았습니다. 변경 사항은
> [CHANGELOG.ko.md](./CHANGELOG.ko.md)에 기록합니다.

## 특징

- **늘어나는 줄**: 줄 높이는 그 줄에서 가장 바쁜 칸에 맞춰지고, 같은 줄의 모든 열이 함께 늘어납니다.
- **안정적인 쌓기 순서**: 칸 안에서는 `order`(예: 등록 순서), 그다음 입력 순서로 위에서 아래로 쌓습니다.
- **긴 항목 보기 모드 2가지**
  - `"start"`: 시작 줄에 카드 하나 + 이어지는 줄에 진행 막대
  - `"repeat"`: 걸친 모든 줄에 카드 반복
- **중첩 열**: 날짜 × 방처럼 여러 단계 헤더를 지원합니다.
- **headless 코어**: `@blueheart0/elastic-timetable`는 프레임워크와 무관한, 의존성 없는 TypeScript입니다.
- **다양한 시간 입력**: 분, `"HH:mm"`, ISO 문자열, `Date`, `Temporal` 객체
- **기본 접근성**: 표 구조, 클릭 가능한 항목과 칸은 진짜 버튼, 탭 한 번으로 들어가 방향키로 이동, 스크린리더용 시간
  안내, 실제 브라우저에서 axe-core로 검사
- **테마**: `--et-*` CSS 변수로 바꿀 수 있는 순수 CSS, 라이트/다크 모드(OS 따르기 또는 직접 선택)

## 패키지

| 패키지                                                    | 설명                                            |
| --------------------------------------------------------- | ----------------------------------------------- |
| [`@blueheart0/elastic-timetable`](./packages/core)        | 레이아웃 엔진: 항목 + 열 → 행과 배치            |
| [`@blueheart0/elastic-timetable-react`](./packages/react) | React 컴포넌트와 기본 스타일 (core 다시 내보냄) |

## 사용법 (React)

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

### Props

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

### 키보드와 스크린리더

`onItemClick`이나 `onCellClick`이 있으면 표는 탭 한 번으로 들어가는 `role="grid"`가 됩니다. 방향키로 칸 안의 카드를
지나 다음 행이나 열로 이동하고, Home / End는 행의 처음과 끝, Ctrl+Home / Ctrl+End는 표의 모서리, Page Up / Page
Down은 10행씩 이동합니다. Enter나 Space로 실행합니다. 가상화된 표에서도 포커스가 있는 행은 항상 그려지고 화면에
스크롤됩니다. 칸 버튼의 이름은 열의 묶음, 열, 시각으로 붙고(`"Mon, Room A, 09:00"`, `getCellLabel`로 바꿀 수 있음),
각 카드는 스크린리더용 시간 범위로 시작합니다. 묶음 헤더는 아래 열들을 합쳐 덮으므로(`aria-colspan`) 가상화된
표에서도 칸이 올바른 날짜와 열 아래에서 읽히고, `now`가 든 행은 `aria-current="time"`으로 표시됩니다. 클릭 핸들러가
없으면 표는 일반 `role="table"`입니다.

### 큰 표

본문 셀(행 × 가장 아래 열)이 1,500개 이상이면 화면 근처의 행과 열만 그립니다. 배치는 그대로 CSS Grid가 합니다.
그려지지 않은 행은 줄 수로 크기를 정한 grid 트랙을 유지하고, 화면에 나왔던 행은 실제 높이를 유지하므로 내용이
튀지 않고 스크롤바가 실제 크기에 맞춰집니다. 페이지를 포함해 어떤 스크롤 조상과도 동작합니다. 가로로 스크롤해도
행은 전체 표 기준의 높이를 유지하고, 그려지지 않은 항목도 페이지 내 찾기로 찾을 수 있습니다(`hidden="until-found"`,
`getItemText` 참고). 항상 전부 그리려면 `virtualize={false}`, 항상 가상화하려면 `virtualize`를 넘깁니다. 측정 결과와
한계: [docs/performance.ko.md](./docs/performance.ko.md).

### 테마와 다크 모드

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

변수 전체 목록과 라이트/다크 기본값, 테마가 아닌 배치 변수: [docs/theming.ko.md](./docs/theming.ko.md). [Astryx](https://github.com/facebook/astryx)
테마가 라이트/다크와 함께 들어 있습니다: `themes/astryx.css`(클래스 `et-theme-astryx`)는 Astryx 앱의 토큰을 그대로
따라가고, 프리셋 `themes/astryx-neutral.css`, `themes/astryx-y2k.css`, `themes/astryx-matcha.css`는 Astryx 없는
앱에 같은 모습을 줍니다. 요소별 스타일, 렌더 함수, cascade layer, Tailwind, CSS Modules:
[docs/customizing.ko.md](./docs/customizing.ko.md).

## 코어 직접 쓰기

```ts
import { computeLayout } from "@blueheart0/elastic-timetable";

const layout = computeLayout(items, columns, { start: "09:00", end: "18:00", step: 10, mode: "start" });
layout.rows; // [{ index, start, end, lines }]  — `lines`는 항목 수로 센 줄 높이
layout.placements; // 카드 { row, line, columnIndex, ... }와 막대 { rowStart, rowEnd, lane, ... }
layout.skipped; // 범위 밖이거나 없는 열에 든 항목
```

DOM, canvas, 다른 프레임워크 등 무엇으로든 그릴 수 있습니다.

## 개발

Node 22 이상과 pnpm이 필요합니다.

```bash
pnpm install
pnpm dev             # 데모 앱 (라이브러리 소스 핫 리로드)
pnpm storybook       # 모든 레이아웃 규칙과 큰 표 사례 (docs/storybook.ko.md)
pnpm test            # 단위 테스트(Vitest)와 브라우저 테스트(*.browser.test.tsx, Playwright Chromium)
pnpm test:coverage   # 같은 테스트를 커버리지와 함께 (결과는 coverage/, 최소 기준은 vitest.config.ts)
pnpm typecheck
pnpm lint            # Biome
pnpm build           # 패키지 빌드
pnpm check:packages  # 빌드 후: 패키지를 묶어서 publint와 are-the-types-wrong으로 검사
pnpm check:release   # 두 패키지 버전이 같고 변경 기록에 그 버전 절이 있는지 확인
```

CI는 Storybook을 실제 브라우저에서도 실행합니다(모든 story 렌더링, 가상화, 페이지 내 찾기).
[docs/storybook.ko.md](./docs/storybook.ko.md#브라우저-검사)를 참고하세요.

쌓는 순서, 긴 일정 표시 방식, 범위 밖 처리 같은 정확한 레이아웃 규칙은 [docs/behavior.ko.md](./docs/behavior.ko.md)에
정리되어 있습니다. 규칙마다 id가 있고, 그 규칙을 지키는 테스트 이름에 같은 id가 붙어 있습니다.

npm에 버전을 배포하는 방법(직접 실행하는 워크플로, dry run 먼저)은 [docs/releasing.ko.md](./docs/releasing.ko.md)에
있습니다.

렌더링 배치를 잰 절대 좌표 대신 CSS Grid로 하는 이유와 큰 표를 빠르게 유지하는 방법은
[docs/performance.ko.md](./docs/performance.ko.md)에 측정 결과와 함께 정리되어 있습니다(벤치마크 앱: `apps/bench`).

## 로드맵

- [x] 늘어나는 줄, 쌓기 순서, 두 가지 걸침 모드를 갖춘 레이아웃 엔진
- [x] 중첩 열, 현재 시각 줄 강조, 접근 가능한 클릭을 갖춘 React 렌더러
- [ ] 드래그로 항목을 행과 열 사이로 옮기기, 행 단위로 길이 바꾸기
- [x] 키보드 이동 (방향키, `role="grid"`)
- [ ] 아주 바쁜 열에서 진행 막대 레인 수 제한
- [ ] 문서 사이트와 npm 배포

## 라이선스

[MIT](./LICENSE)

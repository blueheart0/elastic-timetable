# @blueheart0/elastic-timetable

[웹사이트와 문서](https://blueheart0.github.io/elastic-timetable/ko/) · [Core API](https://blueheart0.github.io/elastic-timetable/ko/docs/api) · [English](https://github.com/blueheart0/elastic-timetable/blob/main/packages/core/README.md)

**늘어나는 시간표**를 위한, 프레임워크와 무관하고 의존성 없는 레이아웃 엔진입니다. 시간 줄은 고정 간격이고, 한 줄에
항목이 여러 개 들어오면 옆으로 좁혀 넣는 대신 그 줄이 (모든 열에서 함께) 늘어나 항목을 순서대로 쌓습니다.

이 패키지는 레이아웃 계산만 합니다. 바로 쓸 수 있는 React 컴포넌트는
[`@blueheart0/elastic-timetable-react`](https://www.npmjs.com/package/@blueheart0/elastic-timetable-react)를 쓰세요. 이 패키지의 모든 것을
다시 내보냅니다.

> **상태:** 초기 개발 단계(v0.x)입니다. API가 바뀔 수 있습니다.

## 설치

```bash
npm install @blueheart0/elastic-timetable
```

ESM 전용입니다. TypeScript 타입이 들어 있습니다.

## 사용법

```ts
import { computeLayout } from "@blueheart0/elastic-timetable";

const columns = [
  { id: "a", label: "A실" },
  { id: "b", label: "B실" },
];

const items = [
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "김 · 피팅", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "박 · 준비", order: 2 },
  { id: "3", column: "b", start: "09:10", end: "09:20", title: "이 · 검토" },
];

const layout = computeLayout(items, columns, { start: "09:00", end: "18:00", step: 10, mode: "start" });

layout.rows; // [{ index, start, end, lines }]  (lines = 항목 수로 센 줄 높이)
layout.placements; // 카드 { row, line, columnIndex, ... }와 막대 { rowStart, rowEnd, lane, ... }
layout.skipped; // 범위 밖이거나 없는 열에 든 항목
```

결과는 DOM, canvas, 다른 프레임워크 등 무엇으로든 그릴 수 있습니다.

- **시간 입력**: 분, `"HH:mm"`, ISO 문자열, `Date`, `Temporal` 객체
- **쌓기 순서**: 칸 안의 항목은 `order`, 그다음 입력 순서로 정렬합니다.
- **`mode`**: `"start"`는 항목이 시작하는 줄에 카드 하나와 걸친 줄에 진행 막대를 두고, `"repeat"`은 걸친 모든 줄에
  카드를 반복합니다.
- **중첩 열**: 열에 `children`을 주면 됩니다(예: 날짜 × 방). 항목은 가장 아래 열의 id를 씁니다.

정확한 레이아웃 규칙은 [레이아웃 동작 명세](https://blueheart0.github.io/elastic-timetable/ko/docs/behavior)에
정리되어 있습니다.

## 링크

- [프로젝트 README](https://github.com/blueheart0/elastic-timetable/blob/main/README.ko.md)
- [변경 기록](https://github.com/blueheart0/elastic-timetable/blob/main/CHANGELOG.ko.md)
- [저장소와 이슈](https://github.com/blueheart0/elastic-timetable)

## 라이선스

MIT

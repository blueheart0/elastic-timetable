# React 컴포넌트 API

[English](./api.md)

`<ElasticTimetable>`이 받는 모든 prop, 키보드와 스크린리더 동작, 큰 표 가상화, 그리고 아래에 있는 프레임워크 무관 레이아웃 엔진을 설명합니다. 여기 나오는 모든 규칙과 사례는 [Storybook](https://blueheart0.github.io/elastic-timetable/storybook/)에서 직접 확인할 수 있습니다.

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

![A 스튜디오의 09:00 예약이 3개여서 모든 방의 09:00 행이 3줄 높이로 맞춰진 실행 결과 (다크 모드 자동 전환)](./images/timetable-ko-light.png)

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
// 일정은 가장 아래 리프 열의 id를 사용합니다: { column: "mon/a", ... }
```

## Props

목적에 따라 4개 표로 나눠 정리했습니다.

### 데이터와 시간 축

| Prop            | 타입                      | 기본값              | 설명                                                   |
| --------------- | ------------------------- | ------------------- | ------------------------------------------------------ |
| `items`         | `TimetableItem[]`         | —                   | `{ id, column, start, end, order? }` 및 추가 필드      |
| `columns`       | `ColumnDef[]`             | —                   | `{ id, label?, width?, minWidth?, children? }`         |
| `start` / `end` | `TimeInput`               | —                   | 표시 시간 범위 (`end`는 미포함)                        |
| `step`          | `number`                  | —                   | 한 행의 간격(분)                                       |
| `mode`          | `"start" \| "repeat"`     | `"start"`           | 여러 행에 걸친 일정 표시 방식                          |
| `minLines`      | `number`                  | `1`                 | 행별 최소 줄 수                                        |
| `maxBarLanes`   | `number`                  | `Infinity`          | `"start"` 모드 열당 최대 막대 레인 수 (`0`이면 숨김)   |
| `nextDayColumn` | `(id) => string \| false` | 다음 묶음 같은 위치 | 자정 넘김 뒷부분을 이어 그릴 열 (`undefined`는 기본값) |
| `now`           | `TimeInput \| null`       | —                   | 현재 시각이 포함된 행 강조                             |

### 렌더링과 셀 스타일

| Prop                 | 타입                                 | 기본값                      | 설명                                            |
| -------------------- | ------------------------------------ | --------------------------- | ----------------------------------------------- |
| `renderItem`         | `({ item, placement }) => Node`      | `item.title` 또는 `item.id` | 카드 내용 렌더러                                |
| `itemClassName`      | `(item) => string \| undefined`      | —                           | 일정의 카드와 기간 막대에 추가할 클래스         |
| `cellClassName`      | `(cell, col) => string \| undefined` | —                           | 본문 셀에 추가할 클래스 (`isCellDisabled` 참고) |
| `renderTime`         | `(row) => ReactNode`                 | `"HH:mm"`                   | 시간 축 라벨 렌더러                             |
| `renderColumnHeader` | `(cell) => ReactNode`                | `cell.label`                | 열 헤더 내용 렌더러                             |

> **`renderItem` 주의사항:** 상호작용 모드(`onItemClick`, `onItemMove` 등)에서는 카드 자체가 `<button>`으로 렌더링됩니다. `renderItem` 안에 `<button>`이나 `<a href>` 같은 대화형 요소를 중첩하지 말고, 보조 액션이나 메뉴는 `onItemClick`과 `onItemContextMenu`로 여세요.

### 상호작용과 편집

| Prop                   | 타입                                       | 기본값  | 설명                                                         |
| ---------------------- | ------------------------------------------ | ------- | ------------------------------------------------------------ |
| `onItemClick`          | `(item, placement, info) => void`          | —       | 카드를 버튼으로 전환 (`info`: `anchor`, `point`, `via`)      |
| `onItemContextMenu`    | `(item, placement, info) => void`          | —       | 우클릭, ContextMenu 키, Shift+F10 처리                       |
| `onItemMove`           | `(event) => void`                          | —       | 포인터·키보드 이동 콜백 (제어 컴포넌트)                      |
| `onItemResize`         | `(event) => void`                          | —       | 핸들·키보드 리사이즈 콜백 (`ItemChangeEvent`)                |
| `resizeEdges`          | `"end" \| "start" \| "both"`               | `"end"` | 리사이즈 핸들을 표시할 카드 가장자리                         |
| `canDropItem`          | `(event) => DropResult`                    | —       | `false` 또는 거부 사유 문자열 반환 시 이동 거부              |
| `canDragItem`          | `(item, kind) => boolean`                  | —       | `false` 반환 시 해당 일정 잠금                               |
| `isCellDisabled`       | `(cell, column) => boolean`                | —       | 빈 셀 클릭 차단 및 드롭·범위 선택 거부                       |
| `onRangeSelect`        | `(event: RangeSelectEvent) => void`        | —       | 빈 셀 드래그·`Shift+방향키` 범위 선택 콜백                   |
| `canSelectRange`       | `(event: RangeSelectEvent) => DropResult`  | —       | `false` 또는 거부 사유 문자열 반환 시 범위 선택 거부         |
| `onExternalDrop`       | `(event: ExternalDropEvent) => void`       | —       | 외부 HTML5 `DragEvent` 드롭 처리                             |
| `canDropExternal`      | `(event: ExternalDropEvent) => DropResult` | —       | 외부 드래그 호버 중 `false` 또는 거부 사유 반환              |
| `externalDropDuration` | `number \| ((dt) => number)`               | `step`  | 외부 드래그 미리보기·드롭 길이(분)                           |
| `onCellClick`          | `(cell) => void`                           | —       | 빈 셀을 버튼으로 전환 (`{ column, row, start, end }`)        |
| `ref`                  | `Ref<ElasticTimetableHandle>`              | —       | `focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn` |

### 가상화와 접근성

| Prop                  | 타입                       | 기본값                      | 설명                                       |
| --------------------- | -------------------------- | --------------------------- | ------------------------------------------ |
| `virtualize`          | `"auto" \| boolean`        | `"auto"`                    | 화면 근처 행·열만 렌더링 (아래 참고)       |
| `virtualizeThreshold` | `number`                   | `1500`                      | `"auto"`에서 가상화를 켜는 본문 셀 기준 수 |
| `findInPage`          | `boolean`                  | `true`                      | 미렌더링 행·열의 Ctrl+F 찾기 유지          |
| `getItemText`         | `(item) => string`         | `item.title` 또는 `item.id` | 미렌더링 일정의 페이지 내 찾기 대상 텍스트 |
| `getDragMessage`      | `(message) => string`      | 영어                        | 키보드 편집 시 스크린리더 안내 문구        |
| `getCellLabel`        | `(cell, column) => string` | 묶음, 열 이름, `HH:mm`      | 빈 셀 버튼의 접근 가능한 이름              |
| `timeColumnLabel`     | `string`                   | `"Time"`                    | 좌상단 코너 헤더의 스크린리더 텍스트       |
| `aria-label`          | `string`                   | `"Timetable"`               | 표 전체의 접근 가능한 이름                 |

## 키보드와 스크린리더

클릭·편집 핸들러가 없으면 일반 `role="table"`로 렌더링됩니다. `onItemClick`, `onItemMove`, `onCellClick` 등 상호작용 핸들러를 전달하면 탭 정지가 하나인 `role="grid"`(roving tabindex)가 됩니다.

### 단축키

| 키                                  | 탐색 모드                                   | 키보드 이동·리사이즈 모드               |
| ----------------------------------- | ------------------------------------------- | --------------------------------------- |
| `ArrowUp` / `ArrowDown`             | 셀 내 대상 및 위아래 행 이동                | 목표 행 위아래 이동                     |
| `ArrowLeft` / `ArrowRight`          | 좌우 열 이동 (RTL에서는 방향 반전)          | 목표 열 이동 (RTL에서는 방향 반전)      |
| `Page Up` / `Page Down`             | 10행 단위 이동                              | 목표 행 10행 단위 이동                  |
| `Home` / `End`                      | 현재 행의 첫/마지막 열 이동                 | —                                       |
| `Ctrl`(또는 `Cmd`) + `Home` / `End` | 표의 시작/끝 모서리 이동                    | —                                       |
| `Space`                             | 실행 또는 포커스 일정 집기                  | 목표 위치에 놓기                        |
| `Enter`                             | 일정 또는 셀 실행                           | 놓기 (`onItemClick`이 있으면 클릭 우선) |
| `Shift+Space`                       | 끝 가장자리 리사이즈 시작                   | —                                       |
| `Alt+Shift+Space`                   | 시작 가장자리 리사이즈 (`"start"`/`"both"`) | —                                       |
| `Shift+ArrowUp` / `ArrowDown`       | 빈 셀에서 범위 선택 확장                    | —                                       |
| `Escape`                            | —                                           | 이동·리사이즈·범위 선택 취소            |
| `ContextMenu` / `Shift+F10`         | `onItemContextMenu` 호출                    | —                                       |

### ARIA 및 RTL 동작

- 셀 버튼 이름은 그룹 라벨·열 라벨·시각으로 구성됩니다(예: `"Mon, Room A, 09:00"`, `getCellLabel`로 변경 가능).
- 각 카드는 스크린리더용 시간 범위 텍스트로 시작합니다.
- 묶음 열 헤더는 `aria-colspan` / `aria-rowspan`을 제공해 가상화 상태에서도 올바른 열 아래에서 읽힙니다.
- `now`가 포함된 행의 행 헤더와 셀은 `aria-current="time"`으로 표시됩니다.
- 가상화된 표에서도 포커스가 있는 행과 열은 항상 렌더링되며 자동으로 스크롤되어 보입니다.
- 키보드 편집의 모든 단계와 거부 사유는 live region으로 안내하며 `getDragMessage`로 문구를 바꿀 수 있습니다.
- `dir="rtl"` 환경에서는 좌우 방향키가 시각적 열 순서에 맞춰 반전됩니다.

## 항목 옮기기와 길이 바꾸기

`onItemMove`로 카드를 다른 행·열로 이동하고, `onItemResize`로 포인터나 키보드 리사이즈를 활성화할 수 있습니다(`resizeEdges` 기본값 `"end"`, `"start"`·`"both"`로 위쪽 가장자리 핸들 활성화 가능). 표는 제어 컴포넌트로서 `items`를 직접 수정하지 않고 새 값만 콜백으로 전달합니다.

![카드 이동, 거부 사유(.et-drop-reason), 끝 가장자리 리사이즈, 빈 셀 범위 선택 동작](./images/api-editing-ko.gif)

```tsx
const [items, setItems] = useState(initialItems);
const apply = (e: ItemChangeEvent<MyItem>) =>
  setItems((list) =>
    list.map((x) => (x.id === e.item.id ? { ...x, column: e.column, start: e.start, end: e.end } : x)),
  );

<ElasticTimetable
  items={items}
  columns={columns}
  start="09:00"
  end="18:00"
  step={30}
  onItemMove={apply}
  onItemResize={apply}
  resizeEdges="both"
  canDropItem={(e) => (e.column === "closed" ? "닫힌 방" : true)}
  canDragItem={(item) => !item.locked}
  onRangeSelect={(e) => openCreateModal(e)}
  onExternalDrop={(e) => addFromPalette(e)}
/>;
```

이벤트에는 `kind`(`"move"` 또는 `"resize"`), 선택적 `edge`(`"start"` 또는 `"end"`), `item`, `placement`, `column`, `start`, `end`, `previous`, `via`(`"pointer"` 또는 `"keyboard"`)가 포함됩니다. `start`와 `end`는 00:00 기준 분 단위입니다(`end < start`면 자정 넘김, `1440`은 24:00). 문자열은 `formatMinutes(e.start)`, `Date`는 열 날짜 00:00에 `e.startOnAxis` / `e.endOnAxis`분을 더해 변환하세요.

### 이동과 양쪽 리사이즈

- 이동 시 일정 길이와 행 내부 분 오프셋이 유지됩니다(step 30분에서 `09:05`를 한 행 아래로 옮기면 `09:35`).
- 시작 시각은 축 안에 머뭅니다. 끝이 축을 넘어 잘리는데 이어 그릴 다음 날 열이 없으면 이동이 거부됩니다(`allowed: false`).
- 리사이즈 시 움직인 가장자리(`"start"` 또는 `"end"`)가 24시간 미만 범위에서 행 경계에 맞춰집니다.
- `.et-resize-handle--start`는 잘리지 않은 첫 카드, `.et-resize-handle--end`는 마지막 카드에 붙습니다(`"repeat"` 모드는 각각 첫/마지막 카드; `.et-card--resize-both`는 터치 타깃을 각 28%로 조정).
- 다음 날 열로 이어진 밤샘 조각은 이동할 수 없고, 그 날의 끝 가장자리만 리사이즈할 수 있습니다.
- 표 본문 밖에서 놓으면 드래그가 취소되며 포인터가 밖에 있는 동안 미리보기가 숨겨집니다.

### 거부 사유와 비활성화 셀

- 놓을 자리 미리보기는 `.et-drop` grid 항목입니다. `canDropItem`이 `false`나 사유 문자열을 반환하면 `.et-drop--refused`가 적용됩니다.
- 거부 사유 문자열은 미리보기의 `.et-drop-reason`에 표시되고 `getDragMessage`의 `message.reason`으로 전달됩니다.
- `isCellDisabled`는 빈 셀 클릭을 막고, 해당 셀 위에 놓이거나 가로지르는 이동·리사이즈·범위 선택을 거부합니다.

### 범위 선택과 외부 드롭

- `onRangeSelect`를 전달하면 한 열의 빈 셀 드래그나 `Shift+ArrowUp`/`ArrowDown` 후 `Enter`/`Space`로 `onCellClick`을 발동하지 않고 `.et-select` 미리보기와 함께 `{ column, columnIndex, start, end, via }`를 선택합니다.
- `canSelectRange`(`boolean | string`)와 `isCellDisabled`로 잘못된 범위를 거부할 수 있습니다.
- `onExternalDrop`은 외부 HTML5 `DragEvent`를 `externalDropDuration`(기본 `step`) 크기로 미리 보고, `isCellDisabled`와 `canDropExternal`(`boolean | string`)을 거쳐 `{ column, columnIndex, row, start, end, dataTransfer }`를 전달합니다.

### 터치, 낙관적 업데이트, 명령형 스크롤

- `4px` 미만으로 움직인 누르기는 클릭으로 유지됩니다.
- 터치 화면에서는 카드를 `0.4s` 길게 누르면 집히고(`.et-card--armed`) 이어서 움직이면 드래그됩니다. 그 전에 움직이면 스크롤되며, 리사이즈 핸들은 즉시 끌립니다. 집은 뒤 움직이지 않고 놓으면 `onItemContextMenu`가 호출됩니다.
- 스크롤 영역 가장자리로 끌면 자동 스크롤되고, 가상화 표에서도 드래그 중인 카드는 계속 마운트됩니다.
- 깜빡임을 막으려면 `items`를 같은 핸들러에서 즉시 갱신하세요. 서버 저장 실패 시 `e.previous`로 되돌리는 낙관적 업데이트 예시입니다:

```tsx
const applyWithRollback = async (e: ItemChangeEvent<MyItem>) => {
  const patch = (next: Pick<ItemChangeEvent<MyItem>, "column" | "start" | "end">) =>
    setItems((list) => list.map((x) => (x.id === e.item.id ? { ...x, ...next } : x)));
  patch({ column: e.column, start: e.start, end: e.end });
  try {
    await saveBooking(e.item.id, { column: e.column, start: e.start, end: e.end });
  } catch {
    patch(e.previous);
  }
};
```

`ref`를 넘겨 `ElasticTimetableHandle`의 명령형 메서드를 호출할 수 있습니다(`focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn`; 대상이 있으면 `true` 반환):

```tsx
const table = useRef<ElasticTimetableHandle>(null);

<ElasticTimetable ref={table} onItemClick={(item) => openModal(item, () => table.current?.focusItem(item.id))} />;

table.current?.scrollToNow({ block: "center" });
table.current?.scrollToTime("14:00", { block: "start", behavior: "smooth" });
table.current?.scrollToColumn("room-b", { inline: "nearest" });
```

팝오버나 컨텍스트 메뉴를 열 때 `onItemClick`과 `onItemContextMenu`의 세 번째 인자 `{ anchor, point, via }`를 사용하세요(키보드 호출 시 `point`는 `null`):

```tsx
<ElasticTimetable
  onItemClick={(item, _p, info) => openModal(item, info.anchor)}
  onItemContextMenu={(item, _p, info) => openMenu(item, info.point ?? info.anchor.getBoundingClientRect())}
/>;
```

### RTL과 인쇄

- `dir="rtl"`에서는 논리적 CSS 속성으로 열, 고정 시간 라벨, 기간 막대, 가상화 오프셋, `scrollToColumn`이 함께 반전됩니다.
- `@media print`에서는 라이트 팔레트로 전환하고 고정 헤더를 해제하며 리사이즈 핸들과 미리보기를 숨깁니다.

## 날짜와 날짜 라이브러리

시간 값은 `Date`(로컬 벽시계 시각), dayjs·Moment(`hour()`·`minute()` 사용으로 `dayjs.utc()`·`dayjs.tz()` 시간대 유지), date-fns(`Date`), Temporal·Luxon 객체를 모두 허용합니다. 시각만 추출하며 일정의 날짜는 열이 결정합니다.

이동·리사이즈 이벤트는 분 단위 숫자를 반환하므로 필요에 따라 원래 타입으로 변환하세요:

```ts
import { minutesToDate, splitMinutes } from "@blueheart0/elastic-timetable-react";

const day = new Date(2026, 11, 1); // 일정이 속한 열의 날짜
const apply = (e: ItemChangeEvent<Booking>) => {
  // Date: startOnAxis / endOnAxis를 써야 자정 이후 끝이 다음 날로 반영됩니다.
  const start = minutesToDate(day, e.startOnAxis);
  const end = minutesToDate(day, e.endOnAxis);
  // dayjs: dayjs(start), dayjs(end) / date-fns: 이미 Date
  // 문자열: formatMinutes(e.start), formatMinutes(e.end)
  // Temporal: Temporal.PlainTime.from(splitMinutes(e.start))
};
```

`minutesToDate`는 자정부터 벽시계 기준으로 분을 계산하므로 서머타임 전환일에도 화면 시각이 그대로 유지됩니다. `addMinutes`나 `dayjs().add(n, "minute")`는 경과 시간을 더해 1시간 어긋날 수 있습니다. dayjs와 date-fns는 패키지 의존성이 아닙니다.

## 큰 표

본문 셀(행 × 리프 열)이 1,500개 이상이면 화면 근처 행·열만 렌더링합니다. 배치는 그대로 CSS Grid가 담당합니다:

- 미렌더링 행은 줄 수 기반 트랙을 유지하고, 한 번 표시된 행은 실제 측정 높이를 유지해 스크롤바 튐을 방지합니다.
- 윈도우를 포함한 모든 스크롤 조상 컨테이너에서 동작합니다.
- 가로 스크롤 중에도 행 높이는 전체 표 기준으로 유지됩니다.
- `hidden="until-found"`로 미렌더링 일정도 Ctrl+F로 찾을 수 있습니다(`getItemText` 참고).
- 항상 전부 그리려면 `virtualize={false}`, 항상 가상화하려면 `virtualize`를 전달하세요.

측정 결과와 한계: [docs/performance.ko.md](./performance.ko.md).

## 테마와 다크 모드

`.et` 또는 상위 요소에 `--et-*` CSS 변수를 지정합니다. 다크 모드는 기본적으로 OS 설정을 따르며, `.et--light` / `.et--dark` 클래스나 부모의 `--et-color-scheme: light | dark`로 앱 테마에 맞출 수 있습니다.

```css
.my-schedule {
  --et-line-height: 1.5rem;
  --et-column-min-width: 12rem;
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-bar: #f59f00;
}
[data-theme="dark"] {
  --et-color-scheme: dark;
}
```

- 전체 변수 목록과 기본값: [docs/theming.ko.md](./theming.ko.md).
- 내장 [Astryx](https://github.com/facebook/astryx) 라이트/다크 테마: `themes/astryx.css`(`.et-theme-astryx`, 실시간 토큰 연동) 및 독립 프리셋 `themes/astryx-neutral.css`, `themes/astryx-y2k.css`, `themes/astryx-matcha.css`.
- 개별 요소 커스터마이징, 렌더 함수, cascade layer, Tailwind, CSS Modules: [docs/customizing.ko.md](./customizing.ko.md).

## 코어 직접 쓰기

```ts
import { computeLayout } from "@blueheart0/elastic-timetable";

const layout = computeLayout(items, columns, {
  start: "09:00",
  end: "18:00",
  step: 10,
  mode: "start",
  maxBarLanes: 3,
});
layout.rows; // [{ index, start, end, lines }]
layout.placements; // 카드 { row, line, columnIndex, ... } 및 막대 { rowStart, rowEnd, lane, ... }
layout.hiddenBars; // maxBarLanes 제한으로 열별 생략된 막대 수
layout.skipped; // 범위 밖이거나 존재하지 않는 열의 일정
```

React 18, Vue, Svelte 또는 순수 DOM에서는 `@blueheart0/elastic-timetable-react` 없이 배치 결과를 CSS Grid에 직접 연결해 사용할 수 있습니다:

```ts
const grid = document.querySelector<HTMLElement>("#schedule")!;
grid.style.display = "grid";
grid.style.gridTemplateColumns = `4.5rem repeat(${layout.columns.length}, minmax(9rem, 1fr))`;

for (const p of layout.placements) {
  if (p.kind !== "card") continue;
  const card = document.createElement("div");
  card.style.gridRow = String(layout.headerRowCount + p.row + 1);
  card.style.gridColumn = String(p.columnIndex + 2);
  card.textContent = p.itemId;
  grid.append(card);
}
```

### 내보내는 TypeScript 타입

- **코어 (`@blueheart0/elastic-timetable`)**: `ColumnDef` (`width`, `minWidth`), `LeafColumn`, `ResizeEdge` (`"start" | "end"`, `resizeSpan(..., { edge })`에 전달), `TimetableItem`, `LayoutOptions`, `TimetableLayout`, `Placement`, `CardPlacement`, `BarPlacement`, `Row`, `HeaderCell`.
- **React (`@blueheart0/elastic-timetable-react`)**: `ElasticTimetableProps`, `ElasticTimetableHandle`, `ScrollToOptions`, `ItemChangeEvent`, `ResizeEdges` (`"end" | "start" | "both"`), `DropResult` (`boolean | string`), `DragMessage`, `RangeSelectEvent`, `ExternalDropEvent`, `CellInfo`, `RenderItemContext`, `ItemActionInfo`.

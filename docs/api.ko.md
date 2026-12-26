# React 컴포넌트 API

[English](./api.md)

`<ElasticTimetable>`의 모든 prop, 키보드·스크린리더 동작, 이동·리사이즈, 큰 표 가상화, 그리고 프레임워크 무관 코어 엔진 사용법을 안내합니다. 각 기능은 [Storybook](https://blueheart0.github.io/elastic-timetable/storybook/)에서 직접 조작해 볼 수 있습니다.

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
    <div className="et-snap-scroller">
      <ElasticTimetable
        items={items}
        columns={columns}
        start="09:00"
        end="18:00"
        step={10}
        mode="start"
        now={new Date()}
        responsive="snap"
        onItemClick={(item) => console.log(item)}
        onCellClick={({ column, start }) => console.log(column, start)}
        renderItem={({ item }) => <strong>{item.title}</strong>}
      />
    </div>
  );
}
```

![A 스튜디오의 09:00 예약이 3개여서 모든 방의 09:00 행이 3줄 높이로 맞춰진 실행 결과 (다크 모드 자동 전환)](./images/timetable-ko-light.png)

중첩 열(날짜 × 방 등)을 구성할 때 일정은 가장 아래 리프 열의 `id`를 가리킵니다.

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

## Props

### 데이터와 시간 축

| Prop            | 타입                  | 기본값               | 설명                                                               |
| --------------- | --------------------- | -------------------- | ------------------------------------------------------------------ |
| `items`         | `TimetableItem[]`     | —                    | `{ id, column, start, end, order? }` 및 사용자 필드                |
| `columns`       | `ColumnDef[]`         | —                    | `{ id, label?, width?, minWidth?, pinned?: ColumnPin, children? }` |
| `start` / `end` | `TimeInput`           | —                    | 표시 시간 범위 (`end` 미포함)                                      |
| `step`          | `number`              | —                    | 한 행의 간격(분)                                                   |
| `mode`          | `"start" \| "repeat"` | `"start"`            | 여러 행에 걸친 일정 표시 방식                                      |
| `minLines`      | `number`              | `1`                  | 행별 최소 줄 수                                                    |
| `maxBarLanes`   | `number`              | `Infinity`           | `"start"` 모드 열당 최대 막대 레인 수 (`0`이면 숨김)               |
| `nextDayColumn` | `NextDayColumnOption` | 다음 그룹 같은 위치  | 밤샘 일정이 이어질 열을 지정하는 함수. `false`는 이월을 끕니다.    |
| `now`           | `TimeInput \| null`   | —                    | 현재 시각이 포함된 행 강조                                         |
| `nowIndicator`  | `"row" \| "line"`     | `"row"`              | 행 배경 강조(`"row"`) 또는 비례 가로선(`"line"`) 표시              |
| `timeAdapter`   | `TimeAdapter`         | `defaultTimeAdapter` | 시간 입력을 파싱하고 기본 시간 라벨과 범위를 포맷합니다.           |

멤버와 레시피는 [시간 표기와 `TimeAdapter`](#시간-표기와-timeadapter)를 참고하세요.

### 렌더링과 셀 스타일

| Prop                        | 타입                                                        | 기본값                       | 설명                                                                                    |
| --------------------------- | ----------------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------- |
| `backgroundRanges`          | `readonly BackgroundRange[]`                                | —                            | 선언적 `business` / `break` / `blocked` / `custom` 배경 시간대                          |
| `collapseEmptyRanges`       | `boolean \| number`                                         | —                            | 연속 빈 행(`true` = 2행 이상)과 `collapsible` 구간 접기                                 |
| `renderCollapsedRange`      | `(range: CollapsedRangeSummary) => ReactNode`               | `defaultCollapsedRangeLabel` | `.et-collapsed-toggle` 버튼 내부 라벨 커스텀 렌더러                                     |
| `onCollapsedRangeToggle`    | `(range: CollapsedRangeSummary, expanded: boolean) => void` | —                            | 접힌 요약 행을 펼칠 때 호출                                                             |
| `collapsedGroupIds`         | `readonly string[]`                                         | —                            | 접힌 열 그룹 ID를 외부에서 제어합니다.                                                  |
| `defaultCollapsedGroupIds`  | `readonly string[]`                                         | —                            | 비제어 모드에서 처음 접힐 열 그룹 ID를 지정합니다.                                      |
| `onCollapsedGroupIdsChange` | `(ids: string[]) => void`                                   | —                            | 열 그룹을 전환할 때 다음 ID 목록을 전달합니다.                                          |
| `responsive`                | `"none" \| "snap" \| "compact"`                             | `none`                       | `snap`은 열 스냅을 적용하고 `compact`는 작은 화면의 간격도 줄입니다.                    |
| `activeItemId`              | `string \| null`                                            | —                            | 지정한 일정의 모든 카드·기간 막대 제어형 강조 (`--active`)                              |
| `renderItem`                | `({ item, placement }) => ReactNode`                        | `item.title` 또는 `item.id`  | 카드 내용 렌더러                                                                        |
| `itemClassName`             | `(item) => string \| undefined`                             | —                            | 일정의 카드와 기간 막대에 추가할 클래스                                                 |
| `cellClassName`             | `(cell, col) => string \| undefined`                        | —                            | 본문 셀에 추가할 클래스 (`isCellDisabled`와 병용 가능)                                  |
| `renderTime`                | `(row) => ReactNode`                                        | `"HH:mm"`                    | 시간 축 라벨 렌더러                                                                     |
| `renderColumnHeader`        | `(cell, meta: ColumnHeaderMeta) => ReactNode`               | `cell.label` (+ `+N` 배지)   | 열 헤더 렌더러 (`meta`: `{ barLanes, hiddenBars, itemCount, totalMinutes, occupancy }`) |
| `renderColumnFooter`        | `(column: LeafColumn, meta: ColumnHeaderMeta) => ReactNode` | —                            | 리프 열별 하단 고정 요약 푸터 셀 렌더러                                                 |
| `columnFooterLabel`         | `string`                                                    | `"Summary"` (sr-only)        | `.et-row--footer` 행 머리글 텍스트                                                      |

> **주의:** 상호작용 모드(`onItemClick`, `onItemMove` 등)에서는 카드 자체가 `<button>`으로 렌더링됩니다. `renderItem` 안에 `<button>`이나 `<a href>` 같은 대화형 요소를 중첩하지 말고, 보조 액션이나 메뉴는 `onItemClick`과 `onItemContextMenu`로 여세요.

### 상호작용과 편집

| Prop                   | 타입                                            | 기본값  | 설명                                                                 |
| ---------------------- | ----------------------------------------------- | ------- | -------------------------------------------------------------------- |
| `onItemClick`          | `(item, placement, info) => void`               | —       | 카드를 버튼으로 전환 (`info`: `anchor`, `point`, `via`)              |
| `onItemDoubleClick`    | `(item, placement, info) => void`               | —       | 카드 더블클릭 콜백 (리사이즈 핸들 무시)                              |
| `onItemContextMenu`    | `(item, placement, info) => void`               | —       | 우클릭, `ContextMenu` 키, `Shift+F10` 처리                           |
| `onItemHover`          | `(item \| null, placement \| null) => void`     | —       | 카드·기간 막대 포인터 호버 변경 콜백 (터치 무시)                     |
| `onItemMove`           | `(event) => void`                               | —       | 포인터·키보드 이동 콜백 (제어 컴포넌트)                              |
| `selectedIds`          | `readonly string[] \| ReadonlySet<string>`      | —       | 제어형 선택 일정 ID 목록/Set (`.et-card--selected`, `data-selected`) |
| `onSelectionChange`    | `(ids, event: SelectionChangeEvent<T>) => void` | —       | 다중 선택 및 `role="grid"`의 `aria-multiselectable="true"` 활성      |
| `onItemsMove`          | `(event: BatchItemMoveEvent<T>) => void`        | —       | 일괄 이동 콜백 (`onItemMove` 미지정 시 단일 이동도 처리)             |
| `canDropItems`         | `(event: BatchItemMoveEvent<T>) => DropResult`  | —       | 일괄 드롭 가드 (`findOverlappingItems` 겹침 방지 등)                 |
| `onItemResize`         | `(event) => void`                               | —       | 핸들·키보드 리사이즈 콜백 (`ItemChangeEvent`)                        |
| `onItemReorder`        | `(event: ItemReorderEvent<T>) => void`          | —       | 같은 셀 드래그·`Alt+ArrowUp/Down` 쌓임 `order` 변경 콜백             |
| `canReorderItem`       | `(event: ItemReorderEvent<T>) => DropResult`    | —       | `false` 또는 거부 사유 문자열 반환 시 삽입 위치 거부                 |
| `resizeEdges`          | `"end" \| "start" \| "both"`                    | `"end"` | 리사이즈 핸들을 표시할 카드 가장자리                                 |
| `canDropItem`          | `(event) => DropResult`                         | —       | `false` 또는 거부 사유 문자열 반환 시 이동 거부                      |
| `canDragItem`          | `(item, kind) => boolean`                       | —       | `false` 반환 시 해당 일정 잠금                                       |
| `isCellDisabled`       | `(cell, column) => boolean`                     | —       | 빈 셀 클릭 차단 및 드롭·범위 선택 거부                               |
| `onRangeSelect`        | `(event: RangeSelectEvent) => void`             | —       | 빈 셀 드래그·`Shift+방향키` 범위 선택 콜백                           |
| `canSelectRange`       | `(event: RangeSelectEvent) => DropResult`       | —       | `false` 또는 거부 사유 문자열 반환 시 선택 거부                      |
| `onExternalDrop`       | `(event: ExternalDropEvent) => void`            | —       | 외부 HTML5 `DragEvent` 드롭 처리                                     |
| `canDropExternal`      | `(event: ExternalDropEvent) => DropResult`      | —       | 외부 드래그 호버 중 `false` 또는 거부 사유 반환                      |
| `externalDropDuration` | `number \| ((dt) => number)`                    | `step`  | 외부 드래그 미리보기·드롭 길이(분)                                   |
| `onCellClick`          | `(cell) => void`                                | —       | 빈 셀을 버튼으로 전환 (`{ column, row, start, end }`)                |
| `onCellDoubleClick`    | `(cell) => void`                                | —       | 빈 셀 버튼 더블클릭 콜백 (비활성 셀 무시)                            |
| `onHeaderClick`        | `(cell, info: HeaderActionInfo) => void`        | —       | 열 헤더 버튼 클릭 (`meta` 포함, 단독 시 `role="table"` 유지)         |
| `resizableColumns`     | `boolean`                                       | `false` | 리프 열 헤더 끝 가장자리에 리사이즈 핸들 표시                        |
| `onColumnResize`       | `(event: ColumnResizeEvent) => void`            | —       | 제어형 리프 열 너비 리사이즈 콜백 (`applyColumnResize`)              |
| `onColumnReorder`      | `(event: ColumnReorderEvent) => void`           | —       | 형제 리프 열 드래그·`Alt+ArrowLeft/Right` 순서 변경 콜백             |
| `canReorderColumn`     | `(event: ColumnReorderEvent) => DropResult`     | —       | `false` 또는 거부 사유 문자열 반환 시 열 순서 변경 거부              |
| `ref`                  | `Ref<ElasticTimetableHandle>`                   | —       | `focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn`         |

### 가상화와 접근성

| Prop                  | 타입                         | 기본값                      | 설명                                                                                  |
| --------------------- | ---------------------------- | --------------------------- | ------------------------------------------------------------------------------------- |
| `virtualize`          | `"auto" \| boolean`          | `"auto"`                    | 화면 근처 행·열만 렌더링                                                              |
| `virtualizeThreshold` | `number`                     | `1500`                      | `"auto"`에서 가상화를 켜는 본문 셀 기준 수                                            |
| `findInPage`          | `boolean`                    | `true`                      | 미렌더링 행·열의 `Ctrl+F` 찾기 유지                                                   |
| `getItemText`         | `(item) => string`           | `item.title` 또는 `item.id` | 미렌더링 일정의 페이지 내 찾기 대상 텍스트                                            |
| `messages`            | `Partial<TimetableMessages>` | `enMessages`                | 내장·부분 다국어 메시지 번들 (`enMessages`, `koMessages`, `jaMessages`, `arMessages`) |
| `getDragMessage`      | `(message) => string`        | `messages.dragMessage`      | 키보드 편집 시 스크린리더 안내 문구                                                   |
| `getCellLabel`        | `(cell, column) => string`   | 그룹, 열 이름, 시각         | 빈 셀 버튼의 접근 가능한 이름                                                         |
| `timeColumnLabel`     | `string`                     | `messages.timeColumnLabel`  | 좌상단 코너 헤더의 스크린리더 텍스트                                                  |
| `aria-label`          | `string`                     | `messages.tableLabel`       | 표 전체의 접근 가능한 이름                                                            |

## 키보드와 스크린리더

클릭·편집 핸들러가 없으면 `role="table"`로 렌더링됩니다. `onItemClick`, `onItemMove`, `onCellClick` 등 상호작용 핸들러가 있으면 단일 탭 정지 `role="grid"`(roving tabindex)로 전환됩니다.

### 단축키

| 키                                | 탐색 모드                                   | 키보드 이동·리사이즈 모드               |
| --------------------------------- | ------------------------------------------- | --------------------------------------- |
| `ArrowUp` / `ArrowDown`           | 셀 내 대상 및 위아래 행 이동                | 목표 행 위아래 이동                     |
| `ArrowLeft` / `ArrowRight`        | 좌우 열 이동 (RTL 반전)                     | 목표 열 이동 (RTL 반전)                 |
| `Page Up` / `Page Down`           | 10행 단위 이동                              | 목표 행 10행 단위 이동                  |
| `Home` / `End`                    | 현재 행 첫/마지막 열 이동                   | —                                       |
| `Ctrl` / `Cmd` + `Home` / `End`   | 표의 시작/끝 모서리 이동                    | —                                       |
| `Space`                           | 실행 또는 포커스 일정 집기                  | 목표 위치에 놓기                        |
| `Enter`                           | 일정 또는 셀 실행                           | 놓기 (`onItemClick`이 있으면 클릭 우선) |
| `Shift+Space`                     | 끝 가장자리 리사이즈 시작                   | —                                       |
| `Alt+Shift+Space`                 | 시작 가장자리 리사이즈 (`"start"`/`"both"`) | —                                       |
| `Alt+ArrowUp` / `ArrowDown`       | 같은 셀 안에서 카드 순서 재정렬             | —                                       |
| `Alt+ArrowLeft` / `ArrowRight`    | 리프 열 헤더 순서 변경 (RTL 반전)           | —                                       |
| `ArrowLeft` / `ArrowRight` (핸들) | 열 너비 조절 (`Shift` 시 48px 단위)         | —                                       |
| `Shift+ArrowUp` / `ArrowDown`     | 빈 셀에서 범위 선택 확장                    | —                                       |
| `Ctrl`/`Cmd`+`A`                  | 전체 일정 선택 (`onSelectionChange`)        | —                                       |
| `Ctrl`/`Cmd`+`Space`              | 포커스 카드 선택 토글                       | —                                       |
| `Shift+Enter`                     | 포커스 카드까지 시각 순서 범위 선택         | —                                       |
| `Escape`                          | 선택 해제 (대기 상태일 때)                  | 이동·리사이즈·범위 선택 취소            |
| `ContextMenu` / `Shift+F10`       | `onItemContextMenu` 호출                    | —                                       |

### ARIA 및 RTL 동작

- 셀 버튼 이름은 그룹 라벨·열 라벨·시각으로 구성됩니다(예: `"Mon, Room A, 09:00"`, `getCellLabel`로 변경 가능).
- 각 카드는 스크린리더용 시간 범위 텍스트로 시작하며, 본문 셀과 상단 고정 셀의 쌓인 카드는 `role="list"` / `role="listitem"`으로 감싸 `aria-posinset`과 `aria-setsize`를 제공합니다.
- 그룹 열 헤더는 `aria-colspan` / `aria-rowspan`을 제공해 가상화 상태에서도 올바른 열 구조로 읽힙니다.
- `now`가 포함된 행의 시간 라벨과 셀에는 `aria-current="time"`이 부여됩니다.
- 가상화 표에서도 포커스된 행과 열은 항상 렌더링되며 자동으로 화면 안으로 스크롤됩니다.
- 키보드 편집 단계, 상단 고정 이동, 열 리사이즈·순서 변경 및 거부 사유는 live region으로 안내합니다. `messages={koMessages}` / `messages={jaMessages}` / `messages={arMessages}` / `messages={enMessages}`(또는 부분 `TimetableMessages`)로 모든 기본 라벨과 라이브 리전 문구를 한 번에 번역할 수 있으며, `aria-label`·`timeColumnLabel`·`pinnedTopLabel`·`columnFooterLabel`·`getDragMessage` 같은 명시적 prop이 우선합니다.
- `dir="rtl"` 환경에서는 좌우 방향키와 레이아웃·가상화 오프셋이 시각적 열 순서에 맞춰 반전됩니다.

## 항목 옮기기와 길이 바꾸기

`onItemMove`로 카드를 다른 행·열로 옮기고, `onItemResize`로 포인터·키보드 리사이즈를 켭니다(`resizeEdges` 기본값 `"end"`, `"start"`·`"both"`로 위쪽 가장자리 핸들 추가). 제어 컴포넌트이므로 `items`를 직접 변경하지 않고 변경 예정 값만 콜백으로 전달합니다.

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
  onItemReorder={(e) => setItems((list) => applyItemReorder(list, e))}
  canReorderItem={(e) => (e.toIndex === 0 ? "1번 자리 고정" : true)}
  resizeEdges="both"
  canDropItem={(e) => (e.column === "closed" ? "닫힌 방" : true)}
  canDragItem={(item) => !item.locked}
  onRangeSelect={(e) => openCreateModal(e)}
  onExternalDrop={(e) => addFromPalette(e)}
/>;
```

### `ItemChangeEvent` 필드

| 필드                        | 타입·설명                                                        |
| --------------------------- | ---------------------------------------------------------------- |
| `kind`                      | `"move"` 또는 `"resize"`                                         |
| `edge`                      | 리사이즈일 때 `"start"` 또는 `"end"`                             |
| `item` / `placement`        | 원본 일정 객체와 이동 전 배치 정보                               |
| `column`                    | 변경된 리프 열 ID                                                |
| `start` / `end`             | `00:00` 기준 분 (`end < start`면 밤샘, `1440`은 `24:00`)         |
| `startOnAxis` / `endOnAxis` | 자정을 넘겨도 래핑되지 않는 시간축 누적 분 (`Date` 변환 시 권장) |
| `previous`                  | 롤백용 변경 전 `{ column, start, end }`                          |
| `via`                       | `"pointer"` 또는 `"keyboard"`                                    |

### 이동·리사이즈·거부 사유 규칙

- **같은 셀 순서 재정렬:** `onItemReorder`는 `ItemReorderEvent<T>`(`item`, `placement`, `column`, `columnIndex`, `row`, `start`, `end`, `fromIndex`, `toIndex`, `orderedIds`, `beforeItemId`, `afterItemId`, `via`)를 전달하며 행 높이를 바꾸지 않고 `.et-drop-line` 삽입선을 표시합니다. `applyItemReorder(items, e)`로 `order`를 `0, 1, 2, ...` 순서로 반영할 수 있습니다. 셀 밖으로 끌면 `onItemMove` 미리보기로 전환되며(재정렬 전용 모드면 거부), `Alt+ArrowUp` / `Alt+ArrowDown` 또는 `onItemMove` 미지정 시 `Space` + `ArrowUp` / `ArrowDown`으로 재정렬합니다.
- **상단 고정 밴드·양방향 드래그:** `pinnedTopItems`(빈 드롭 밴드 유지 시 `[]`)를 넘기면 시간 본문 위에 고정 행이 나타나며 라벨은 `pinnedTopLabel`(기본 `"All day"`)로 설정합니다. `onItemMoveToPinnedTop` / `canMoveToPinnedTop`으로 본문 카드를 상단 밴드로 올리고(키보드 이동 중 0번 행 `ArrowUp` 포함), `onPinnedTopItemSchedule` / `canScheduleFromPinnedTop`으로 상단 항목을 시간 슬롯에 배정하며(길이는 `item.duration` → `pinnedTopDropDuration` → `step`), `onPinnedTopItemMove` / `canMovePinnedTopItem`과 `applyPinnedTopMove`로 같은 열 순서 변경(`Alt+ArrowUp`/`ArrowDown`) 및 열 간 이동을 처리합니다. 상단 카드는 `data-pinned-item`으로 본문 `data-item`과 분리되고, 가로 가상화 중에도 모든 리프 열이 마운트된 채 유지됩니다.
- **오프셋 보존:** 이동 시 길이와 행 내부 분 오프셋이 유지됩니다(`step={30}`에서 `09:05`를 한 행 아래로 옮기면 `09:35`).
- **경계와 이월 조각:** 시작 시각은 축 안에 머무르며, 끝이 축을 넘어 잘리는데 다음 날 열이 없으면 거부됩니다(`allowed: false`). 다음 날 열로 이월된 밤샘 조각은 이동할 수 없고 끝 가장자리만 리사이즈할 수 있습니다.
- **리사이즈 핸들:** 움직인 가장자리가 24시간 미만 범위에서 행 경계에 맞춰집니다. `.et-resize-handle--start`는 잘리지 않은 첫 카드, `.et-resize-handle--end`는 마지막 카드에 붙습니다(`.et-card--resize-both`는 터치 타깃을 각 28%로 조정).
- **거부 사유와 비활성 셀:** `canDropItem`이 `false`나 사유 문자열을 반환하면 미리보기에 `.et-drop--refused`가 적용되고 사유가 `.et-drop-reason` 및 `getDragMessage`의 `message.reason`으로 전달됩니다. `isCellDisabled` 셀은 클릭·드롭·리사이즈·범위 선택을 차단합니다.
- **범위 선택과 외부 드롭:** `onRangeSelect`는 빈 셀 드래그나 `Shift+ArrowUp/Down` → `Enter/Space`로 `{ column, columnIndex, start, end, via }`를 전달합니다(`canSelectRange`로 거부 가능). `onExternalDrop`은 외부 HTML5 `DragEvent`를 `externalDropDuration`(기본 `step`) 크기로 미리 보고 `{ column, columnIndex, row, start, end, dataTransfer }`를 전달합니다.
- **포인터·터치·RTL·인쇄:** `4px` 미만 이동은 클릭으로 유지되며, 표 밖에서 놓으면 취소됩니다. 터치 화면에서는 `0.4s` 길게 누르면 집히고(`.et-card--armed`) 움직이지 않고 놓으면 `onItemContextMenu`가 호출됩니다. 가장자리 드래그 시 자동 스크롤되며, `dir="rtl"` 반전과 `@media print` 라이트·정적 헤더 전환을 기본 지원합니다.

서버 저장 실패 시 `e.previous`로 되돌리는 낙관적 업데이트 예시입니다.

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

### 명령형 스크롤과 팝오버 앵커 (`ref`)

| 메서드                               | 설명                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------ |
| `focusItem(id)`                      | 해당 일정 카드로 포커스 이동 (가상화 밖이어도 렌더링·스크롤)                   |
| `scrollToTime(time, options?)`       | 지정 시각 행으로 스크롤 (`block`: `"start" \| "center" \| "end" \| "nearest"`) |
| `scrollToNow(options?)`              | `now` 행으로 스크롤                                                            |
| `scrollToColumn(columnId, options?)` | 지정 리프 열로 가로 스크롤 (`dir="rtl"` 논리 방향 자동 반영)                   |

각 메서드는 대상이 있으면 `true`를 반환합니다. 팝오버·컨텍스트 메뉴 위치 지정에는 `onItemClick`과 `onItemContextMenu`의 세 번째 인자 `{ anchor, point, via }`를 사용하세요(키보드 호출 시 `point`는 `null`).

```tsx
const table = useRef<ElasticTimetableHandle>(null);

<ElasticTimetable
  ref={table}
  onItemClick={(item, _p, info) => openModal(item, info.anchor, () => table.current?.focusItem(item.id))}
  onItemContextMenu={(item, _p, info) => openMenu(item, info.point ?? info.anchor.getBoundingClientRect())}
/>;

table.current?.scrollToNow({ block: "center" });
table.current?.scrollToTime("14:00", { block: "start", behavior: "smooth" });
table.current?.scrollToColumn("room-b", { inline: "nearest" });
```

## 날짜와 날짜 라이브러리

시간 입력은 `Date`(로컬 벽시계), dayjs·Moment(`hour()`·`minute()`로 `utc()`·`tz()` 보존), date-fns(`Date`), Temporal·Luxon 객체를 모두 허용합니다. 시각만 추출하며 날짜는 열이 결정합니다.

```ts
import { minutesToDate, splitMinutes } from "@blueheart0/elastic-timetable-react";

const day = new Date(2026, 11, 1); // 일정이 속한 열의 날짜
const apply = (e: ItemChangeEvent<Booking>) => {
  // Date: startOnAxis / endOnAxis를 써야 자정 이후 끝이 다음 날로 반영됩니다.
  const start = minutesToDate(day, e.startOnAxis);
  const end = minutesToDate(day, e.endOnAxis);
  // 문자열: formatMinutes(e.start), formatMinutes(e.end)
  // Temporal: Temporal.PlainTime.from(splitMinutes(e.start))
};
```

`minutesToDate`는 자정부터 벽시계 기준으로 분을 계산해 서머타임 전환일에도 표시 시각이 어긋나지 않습니다(`addMinutes` 등은 경과 시간을 더해 1시간 오차가 날 수 있습니다). dayjs와 date-fns는 패키지 의존성이 아닙니다.

## 시간 표기와 `TimeAdapter`

`timeAdapter`를 전달하면 시각을 쓰고 읽는 방식을 바꿀 수 있습니다. 라이브러리에는 런타임 의존성이 추가되지 않으며, prop이 없으면 `HH:mm`으로 표시합니다.

| 멤버              | 시그니처                                               | 기본값                                   |
| ----------------- | ------------------------------------------------------ | ---------------------------------------- |
| `formatTime`      | `(minutes: number) => string`                          | 필수                                     |
| `formatTimeRange` | `(startMinutes: number, endMinutes: number) => string` | `formatTime` 결과 두 개를 en dash로 연결 |
| `parseTime`       | `(input: TimeInput) => number`                         | `toMinutes`                              |

- `minutes`는 00:00부터의 분이며 자정을 넘는 축에서는 `1440` 이상일 수 있으므로 `splitMinutes`로 감아 사용하세요.
- 어댑터는 시간축 라벨, 빈 셀 `aria-label`, 카드의 스크린리더용 시간 범위, 접힌 구간 행 헤더와 토글, 드래그·리사이즈·상단 고정 배정·외부 드롭·범위 선택 미리보기, 키보드 드래그 안내, 가상화 표의 숨김 찾기 텍스트에 적용됩니다. `renderTime`, `renderCollapsedRange`, `getCellLabel`이 그리는 부분은 해당 prop이 우선합니다.
- 직접 만든 `parseTime`은 레이아웃, `backgroundRanges`, `now`, `scrollToTime`에도 적용됩니다. 이동·리사이즈 이벤트는 숫자를 돌려주므로 `number` 입력도 계속 받아야 합니다.
- 참조가 안정적이도록 어댑터는 컴포넌트 밖에서 만들거나 메모이즈하세요.
- `resolveTimeAdapter(adapter?)`는 세 메서드를 모두 채운 `ResolvedTimeAdapter`를 반환하며, 어댑터가 없으면 `defaultTimeAdapter`를 반환합니다.

`createIntlTimeAdapter(locale?, options?)`는 `Intl.DateTimeFormat` 기반이며 실행 환경의 시간대와 무관하게 벽시계 시각을 보여 줍니다. `IntlTimeAdapterOptions`는 `hour12`, `hourCycle`, `numberingSystem`, `hour`·`minute`(`"numeric" | "2-digit"`, 기본값 `"2-digit"`), `rangeSeparator`입니다. 자정을 넘기거나 하루 전체인 구간(`24:00` 끝 포함)은 두 시각을 대시로 이어 표시합니다.

### 레시피

아래 날짜 라이브러리는 패키지가 아니라 앱의 의존성입니다. 모든 레시피는 고정된 날짜로 포맷하므로 서머타임 때문에 라벨이 밀리지 않습니다.

#### `Intl.DateTimeFormat`

```tsx
import { createIntlTimeAdapter, ElasticTimetable } from "@blueheart0/elastic-timetable-react";

const timeAdapter = createIntlTimeAdapter("ko-KR");

<ElasticTimetable items={items} columns={columns} start="09:00" end="18:00" step={30} timeAdapter={timeAdapter} />;
```

#### dayjs

```ts
import { splitMinutes, type TimeAdapter } from "@blueheart0/elastic-timetable-react";
import dayjs from "dayjs";

const timeAdapter: TimeAdapter = {
  formatTime: (minutes) => {
    const { hour, minute } = splitMinutes(minutes);
    return dayjs(new Date(2000, 0, 1, hour, minute)).format("h:mm A");
  },
};
```

#### date-fns

```ts
import { splitMinutes, type TimeAdapter } from "@blueheart0/elastic-timetable-react";
import { format } from "date-fns";

const timeAdapter: TimeAdapter = {
  formatTime: (minutes) => {
    const { hour, minute } = splitMinutes(minutes);
    return format(new Date(2000, 0, 1, hour, minute), "h:mm a");
  },
};
```

#### Luxon

```ts
import { splitMinutes, type TimeAdapter } from "@blueheart0/elastic-timetable-react";
import { DateTime } from "luxon";

const timeAdapter: TimeAdapter = {
  formatTime: (minutes) =>
    DateTime.fromObject({ year: 2000, month: 1, day: 1, ...splitMinutes(minutes) }, { zone: "utc" }).toFormat("h:mm a"),
};
```

#### Temporal

```ts
import { splitMinutes, type TimeAdapter } from "@blueheart0/elastic-timetable-react";

// Temporal을 지원하는 런타임이나 polyfill이 필요합니다.
const timeAdapter: TimeAdapter = {
  formatTime: (minutes) =>
    Temporal.PlainTime.from(splitMinutes(minutes)).toLocaleString("ko-KR", { hour: "numeric", minute: "2-digit" }),
};
```

### 아랍어와 RTL

`dir="rtl"`(레이아웃과 방향키), `arMessages`(내장 라벨과 안내), 아랍어 어댑터(숫자와 오전·오후 표기)를 함께 사용합니다.

```tsx
import { arMessages, createIntlTimeAdapter, ElasticTimetable } from "@blueheart0/elastic-timetable-react";

const timeAdapter = createIntlTimeAdapter("ar-SA", { numberingSystem: "arab" });

<div dir="rtl">
  <ElasticTimetable
    items={items}
    columns={columns}
    start="09:00"
    end="18:00"
    step={30}
    timeAdapter={timeAdapter}
    messages={arMessages}
  />
</div>;
```

## 실행 취소·다시 실행 (`createScheduleHistory`)

표는 제어형이므로 실행 취소·다시 실행은 앱의 상태에서 처리합니다. `createScheduleHistory(initial, options?)`는 이를 위한 작은 프레임워크 무관 저장소이며, 코어와 세 어댑터에서 모두 export합니다.

| 옵션      | 기본값      | 설명                                                                                                                           |
| --------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `limit`   | `50`        | 실행 취소 항목의 최대 개수입니다. `Infinity`는 무제한, `0`은 기록하지 않으며, 음수나 정수가 아닌 값은 `RangeError`를 던집니다. |
| `isEqual` | `Object.is` | 새 상태가 변경인지 판단합니다.                                                                                                 |
| `clone`   | 그대로 사용 | 상태를 넣고 꺼낼 때 복사합니다. 중첩 객체를 직접 수정한다면 깊은 복사를 전달하세요.                                            |

| API                             | 동작                                                                                                                            |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `push(next, label?)`            | 새 상태(값 또는 `(current) => next`)를 기록하고 다시 실행 목록을 비웁니다. `isEqual`이 같다고 판단하면 아무 일도 하지 않습니다. |
| `replace(next, label?)`         | 실행 취소 항목을 만들지 않고 현재 상태만 바꿉니다. 기존 실행 취소·다시 실행 목록은 유지됩니다.                                  |
| `undo()` / `redo()`             | 한 단계 이동해 새 상태를 반환하며, 이동할 곳이 없으면 `undefined`를 반환합니다.                                                 |
| `batch(fn, label?)`             | `fn` 안의 동기 `push`를 실행 취소 한 단계로 묶습니다. 중첩할 수 있고, `fn`이 예외를 던지면 변경을 되돌린 뒤 다시 던집니다.      |
| `clear()`                       | 현재 상태는 두고 실행 취소·다시 실행 목록을 비웁니다.                                                                           |
| `reset(initial, label?)`        | 현재 상태를 바꾸고 이력을 모두 버립니다. 다른 날짜를 불러온 때처럼 사용합니다.                                                  |
| `getSnapshot()`                 | `{ present, past, future, canUndo, canRedo, label? }`를 반환합니다. 이력이 바뀌기 전까지 같은 객체를 돌려줍니다.                |
| `subscribe(listener)`           | 변경될 때마다(가장 바깥 batch는 한 번) `listener(snapshot)`을 호출하고 구독 해제 함수를 반환합니다.                             |
| `historyKeyAction(event)`       | `Ctrl/Cmd+Z`는 `"undo"`, `Ctrl/Cmd+Shift+Z`나 `Ctrl+Y`는 `"redo"`, 그 외는 `null`을 반환합니다.                                 |
| `applyItemChange(items, event)` | `ItemChangeEvent` 하나의 열·시작·끝을 반영한 새 배열을 반환합니다.                                                              |

단축키 처리기는 `window`가 아니라 시간표를 감싼 요소에 연결해야 다른 입력란의 자체 실행 취소가 유지됩니다.

```tsx
import {
  applyItemChange,
  applyItemReorder,
  createScheduleHistory,
  ElasticTimetable,
  historyKeyAction,
  type ItemChangeEvent,
} from "@blueheart0/elastic-timetable-react";
import { useState, useSyncExternalStore } from "react";

function Schedule() {
  const [history] = useState(() => createScheduleHistory(initialItems));
  const { present, canUndo, canRedo } = useSyncExternalStore(
    history.subscribe,
    history.getSnapshot,
    history.getSnapshot,
  );
  const change = (e: ItemChangeEvent<Booking>) => history.push((items) => applyItemChange(items, e), e.kind);

  return (
    <div
      onKeyDown={(event) => {
        const action = historyKeyAction(event);
        if (!action) return;
        event.preventDefault();
        history[action]();
      }}
    >
      <button type="button" disabled={!canUndo} onClick={() => history.undo()}>
        실행 취소
      </button>
      <button type="button" disabled={!canRedo} onClick={() => history.redo()}>
        다시 실행
      </button>
      <ElasticTimetable
        items={present}
        columns={columns}
        start="09:00"
        end="18:00"
        step={30}
        onItemMove={change}
        onItemResize={change}
        onItemReorder={(e) => history.push((items) => applyItemReorder(items, e), "reorder")}
      />
    </div>
  );
}
```

```vue
<script setup lang="ts">
import { createScheduleHistory } from "@blueheart0/elastic-timetable-vue";
import { onScopeDispose, shallowRef } from "vue";

const history = createScheduleHistory(initialItems);
const snapshot = shallowRef(history.getSnapshot());
onScopeDispose(history.subscribe((next) => (snapshot.value = next)));
// 템플릿: :items="snapshot.present", :disabled="!snapshot.canUndo"
</script>
```

```svelte
<script lang="ts">
  import { createScheduleHistory } from "@blueheart0/elastic-timetable-svelte";

  const history = createScheduleHistory(initialItems);
  let snapshot = $state.raw(history.getSnapshot());
  $effect(() => {
    snapshot = history.getSnapshot();
    return history.subscribe((next) => (snapshot = next));
  });
  // 마크업: items={snapshot.present}, disabled={!snapshot.canUndo}
</script>
```

## 큰 표와 테마 요약

- **자동 2D 가상화:** 본문 셀이 `1,500`개 이상이면 화면 근처 행·열만 CSS Grid로 렌더링하며, 미렌더링 일정도 `hidden="until-found"`로 `Ctrl+F` 검색이 됩니다(`virtualize={false}`로 해제 가능). 측정 수치와 한계는 [렌더링 성능](./performance.ko.md)을 참고하세요.
- **테마·다크 모드:** `--et-*` 변수와 `et--light`/`et--dark` 또는 `--et-color-scheme`으로 전환하며, Astryx 브리지(`themes/astryx.css`)와 독립 프리셋 3종(`neutral`, `matcha`, `y2k`)이 포함되어 있습니다. 상세 안내는 [테마와 다크 모드](./theming.ko.md)와 [스타일 커스터마이징](./customizing.ko.md)을 확인하세요.

## 코어 직접 쓰기

![코어 computeLayout 배치 파이프라인](./images/api-core-flow-ko.svg)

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

React 19, Vue 3.5+, Svelte 5는 공식 패키지와 [Vue · Svelte · Web Component 가이드](./frameworks.ko.md)를 사용할 수 있고, 다른 프레임워크에서는 [Web Component](#web-component)도 쓸 수 있습니다. React 18, 순수 DOM, 또는 다른 프레임워크에서는 `@blueheart0/elastic-timetable`과 `/dom` 컨트롤러로 CSS Grid에 직접 연결할 수 있습니다.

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

- **코어 (`@blueheart0/elastic-timetable`)**: `ColumnDef` (`width`, `minWidth`, `pinned`), `LeafColumn`, `ColumnPin`, `ColumnResizeEvent`, `ColumnReorderEvent`, `ColumnReorderPreview`, `ColumnSiblingInfo`, `ColumnReorderTarget`, `ResizeEdge` (`"start" | "end"`), `TimetableItem`, `LayoutOptions`, `TimetableLayout`, `Placement`, `CardPlacement`, `BarPlacement`, `Row`, `HeaderCell`, `PinnedTopItem`, `RenderPinnedTopItemContext`, `MoveToPinnedTopEvent`, `ScheduleFromPinnedTopEvent`, `PinnedTopMoveEvent`, `PinnedTopGroup`, `BackgroundRangeKind`, `BackgroundRange`, `BackgroundBandPlacement`, `ResolvedBackgroundRanges`, `CollapsedRangeSummary`, `CollapsedRangesOptions`, `CollapsedRangesResult`, `NowIndicatorMode`, `NowIndicatorPosition`, `OverlapCandidate`, `FindOverlappingOptions`, `SelectionAction`, `SelectionChangeEvent`, `ComputeNextSelectionOptions`, `ComputeNextSelectionResult`, `BatchMoveMember`, `BatchItemMoveEvent`, `BatchMoveBuildResult`, `TimeAdapter`, `ResolvedTimeAdapter`, `IntlTimeAdapterOptions`, `ScheduleHistory`, `ScheduleHistoryOptions`, `ScheduleHistorySnapshot`, `HistoryKeyAction`.
- **실행 취소 헬퍼 (`@blueheart0/elastic-timetable`)**: `createScheduleHistory`, `historyKeyAction`, `applyItemChange`.
- **시간·메시지 헬퍼 (`@blueheart0/elastic-timetable`)**: `createIntlTimeAdapter`, `resolveTimeAdapter`, `defaultTimeAdapter`, `enMessages`, `koMessages`, `jaMessages`, `arMessages`.
- **열 리사이즈·순서 변경 헬퍼 (`@blueheart0/elastic-timetable`)**: `DEFAULT_COLUMN_RESIZE_MIN`, `DEFAULT_COLUMN_RESIZE_STEP`, `DEFAULT_COLUMN_RESIZE_LARGE_STEP`, `clampColumnWidth`, `computeResizedWidth`, `applyColumnResize`, `findReorderableSiblings`, `computeColumnReorderTarget`, `buildColumnReorder`, `applyColumnReorder`, `resolveColumnDropResult`.
- **선택·일괄 이동·겹침 탐지 헬퍼 (`@blueheart0/elastic-timetable`)**: `findOverlappingItems`, `normalizeSelectedIds`, `orderedItemIds`, `computeNextSelection`, `collectBatchMembers`, `clampBatchTarget`, `buildBatchMove`, `applyItemsMove`, `computeGuardedCanDropBatch`.
- **범위·접기·현재선 헬퍼 (`@blueheart0/elastic-timetable`)**: `collapsedRangeKey`, `resolveBackgroundRanges`, `composeCellDisabled`, `computeCollapsedRanges`, `defaultCollapsedRangeLabel`, `computeNowIndicator`.
- **React (`@blueheart0/elastic-timetable-react`)**: `ElasticTimetableProps`, `ElasticTimetableHandle`, `ScrollToOptions`, `ItemChangeEvent`, `ResizeEdges` (`"end" | "start" | "both"`), `DropResult` (`boolean | string`), `DragMessage`, `RangeSelectEvent`, `ExternalDropEvent`, `CellInfo`, `RenderItemContext`, `ItemActionInfo`.

## Web Component

`@blueheart0/elastic-timetable-wc`는 `<elastic-timetable>` 커스텀 엘리먼트를 제공합니다. 외부 런타임 의존성이 없고 `@blueheart0/elastic-timetable`의 코어 타입·유틸을 재수출합니다. 스타일은 `@blueheart0/elastic-timetable-wc/styles.css`와 `themes/astryx*.css`입니다. 사용 예시는 [Web Component 가이드](./frameworks.ko.md#web-component)를 참고하세요.

### 내보내기

- `defineElasticTimetableElement(tagName = "elastic-timetable"): boolean` — 엘리먼트를 등록합니다. SSR·Node에서 안전하며, 중복 등록이면 `false`를 반환합니다.
- `ELASTIC_TIMETABLE_TAG` — `"elastic-timetable"`
- `ElasticTimetableElement` — Light DOM에 렌더링하는 엘리먼트 클래스이며 `ElasticTimetableHandle`(`focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn`)을 구현하고 `refresh`를 추가로 제공합니다.

### 속성과 프로퍼티

- 관찰하는 HTML 속성: `start`, `end`, `step`, `mode`, `min-lines`, `max-bar-lanes`, `now`, `now-indicator`, `virtualize`, `virtualize-threshold`, `find-in-page`, `pinned-top-label`, `column-footer-label`, `time-column-label`, `resizable-columns`, `collapse-empty-ranges`, `collapsed-group-ids`, `default-collapsed-group-ids`, `responsive`, `dir`, `aria-label`
- 그룹 ID HTML 속성은 쉼표로 구분한 값을 받습니다. JavaScript에서는 `collapsedGroupIds` 또는 `defaultCollapsedGroupIds`에 배열을 할당합니다.
- JS 프로퍼티: `items`, `columns`, `backgroundRanges`, `pinnedTopItems`, `selectedIds`, `activeItemId`, `messages`, `timeAdapter`, `resizeEdges`, `nextDayColumn`, `externalDropDuration`, `pinnedTopDropDuration`, `isCellDisabled`, `cellClassName`, `itemClassName`, `getItemText`, `pinnedTopItemClassName`, `getPinnedTopItemText`, `getCellLabel`, `getDragMessage`
- 가드 콜백 프로퍼티: `canDragItem`, `canDropItem`, `canDropItems`, `canReorderItem`, `canMoveToPinnedTop`, `canScheduleFromPinnedTop`, `canMovePinnedTopItem`, `canSelectRange`, `canDropExternal`, `canReorderColumn`
- 불리언 속성(`find-in-page`, `resizable-columns`)은 속성이 있으면 켜지고 `"false"`로 지정하면 꺼집니다.

`pinnedTopItemClassName(item)`은 상단 고정 카드에 추가할 CSS 클래스를 반환합니다. `getPinnedTopItemText(item)`은 상단 고정 카드를 드래그할 때 읽어 줄 라벨을 반환하며, 기본값은 문자열 `title` 또는 `id`입니다. 카드에 표시되는 내용은 `renderPinnedTopItem`으로 지정합니다.

### 이벤트 맵

각 상호작용은 콜백 프로퍼티와 버블링·composed `CustomEvent`를 모두 지원합니다. 이벤트 기반 기능을 활성화하려면 해당 콜백 프로퍼티를 설정하거나 `timetable.addEventListener("et-item-move", ...)`처럼 `<elastic-timetable>`에 직접 리스너를 등록하세요. 상위 요소에서 이벤트를 위임받으려면 먼저 이 방식으로 기능을 활성화해야 합니다.

`event.detail`은 콜백이 받는 객체와 같습니다. 인자가 여러 개인 콜백은 아래처럼 묶이며, 나머지 이벤트는 콜백의 이벤트·셀 객체를 그대로 전달합니다.

| 이벤트                                                          | `event.detail`              |
| --------------------------------------------------------------- | --------------------------- |
| `et-item-click`, `et-item-double-click`, `et-item-context-menu` | `{ item, placement, info }` |
| `et-item-hover`                                                 | `{ item, placement }`       |
| `et-header-click`                                               | `{ cell, info }`            |
| `et-pinned-top-item-click`, `et-pinned-top-item-double-click`   | `{ item, info }`            |
| `et-pinned-top-cell-click`                                      | `LeafColumn`                |
| `et-selection-change`                                           | `SelectionChangeEvent`      |
| `et-collapsed-range-toggle`                                     | `{ range, expanded }`       |
| `et-collapsed-group-ids-change`                                 | `{ ids }`                   |

`ElasticTimetableEventMap` 타입은 각 이벤트 이름을 `CustomEvent` 타입에 연결합니다.

| 이벤트                            | 콜백 프로퍼티                |
| --------------------------------- | ---------------------------- |
| `et-item-click`                   | `onItemClick`                |
| `et-item-double-click`            | `onItemDoubleClick`          |
| `et-item-context-menu`            | `onItemContextMenu`          |
| `et-item-hover`                   | `onItemHover`                |
| `et-cell-click`                   | `onCellClick`                |
| `et-cell-double-click`            | `onCellDoubleClick`          |
| `et-header-click`                 | `onHeaderClick`              |
| `et-item-move`                    | `onItemMove`                 |
| `et-items-move`                   | `onItemsMove`                |
| `et-item-resize`                  | `onItemResize`               |
| `et-item-reorder`                 | `onItemReorder`              |
| `et-range-select`                 | `onRangeSelect`              |
| `et-external-drop`                | `onExternalDrop`             |
| `et-selection-change`             | `onSelectionChange`          |
| `et-column-resize`                | `onColumnResize`             |
| `et-column-reorder`               | `onColumnReorder`            |
| `et-item-move-to-pinned-top`      | `onItemMoveToPinnedTop`      |
| `et-pinned-top-item-click`        | `onPinnedTopItemClick`       |
| `et-pinned-top-item-double-click` | `onPinnedTopItemDoubleClick` |
| `et-pinned-top-cell-click`        | `onPinnedTopCellClick`       |
| `et-pinned-top-item-schedule`     | `onPinnedTopItemSchedule`    |
| `et-pinned-top-item-move`         | `onPinnedTopItemMove`        |
| `et-collapsed-range-toggle`       | `onCollapsedRangeToggle`     |
| `et-collapsed-group-ids-change`   | `onCollapsedGroupIdsChange`  |

### 렌더러

`renderItem`, `renderTime`, `renderColumnHeader`, `renderColumnFooter`, `renderPinnedTopItem`, `renderCollapsedRange` 프로퍼티는 `string | Node | null`을 반환합니다. 문자열은 `textContent`로 안전하게 삽입됩니다.

## 버퍼 전/후 Padding

| Prop           | 유형     | 기본값 | 설명                                                                                                         |
| -------------- | -------- | ------ | ------------------------------------------------------------------------------------------------------------ |
| `bufferBefore` | `number` | —      | 아이템 앞에 예약된 시간(분). 유한한 양의 숫자만 적용됩니다. 카드에 `.et-card-buffer--before`가 렌더링됩니다. |
| `bufferAfter`  | `number` | —      | 아이템 뒤에 예약된 시간(분). 유한한 양의 숫자만 적용됩니다. 카드에 `.et-card-buffer--after`가 렌더링됩니다.  |

두 프로퍼트는 [`TimetableItem`](/api/#timetableitem)에서 정의되며, CSV 내보내기(`exportToCsv`)와 iCalendar 내보내기(`exportToIcs` `includeBuffers: true` 시)에 포함됩니다.

## groupId 연결 하이라이트

| Prop      | 유형     | 기본값 | 설명                                                                                                |
| --------- | -------- | ------ | --------------------------------------------------------------------------------------------------- |
| `groupId` | `string` | —      | 같은 `groupId`를 가진 카드와 막대는 CSS 클래스 `.et-card--linked` / `.et-bar--linked`가 적용됩니다. |

제어형 하이라이트(`activeItemId`)와 함께 사용하면 [연결 강조·세부 콜백(V10)](./api/#V10---연결-강조--콜백)을 참조하세요.

## 열 그룹 접기

| Prop          | 유형      | 기본값 | 설명                                                                                |
| ------------- | --------- | ------ | ----------------------------------------------------------------------------------- |
| `collapsible` | `boolean` | —      | `ColumnDef`에 `children`이 있을 때, 그룹을 단일 요약 리프 열로 접을 수 있게 합니다. |

관련 프로퍼터: [`collapsedGroupIds`](#collapsedgroupids--defaultcollapsedgroupids--oncollapsedgroupidschange), [`defaultCollapsedGroupIds`](#defaultcollapsedgroupids), [`onCollapsedGroupIdsChange`](#oncollapsedgroupidschange).

## `collapsedGroupIds` / `defaultCollapsedGroupIds` / `onCollapsedGroupIdsChange`

| Prop                        | 유형                      | 기본값 | 설명                                                                |
| --------------------------- | ------------------------- | ------ | ------------------------------------------------------------------- |
| `collapsedGroupIds`         | `readonly string[]`       | —      | 현재 요약 리프 열로 렌더링된 접을 수 있는 열 그룹 ID들 (controlled) |
| `defaultCollapsedGroupIds`  | `readonly string[]`       | —      | `collapsedGroupIds`가 제어되지 않을 때 초기화될 그룹 ID들           |
| `onCollapsedGroupIdsChange` | `(ids: string[]) => void` | —      | 콜라프스블 그룹이 열렸다가 닫히면 호출됩니다.                       |

위 세 프로퍼터는 [`LayoutOptions`](/api/#layoutoptions)에서 정의되며 `ElasticTimetableProps`를 통해 전달됩니다.

## `responsive` 프리셋

`responsive="snap"`은 `.et--snap-columns`를 추가해 헤더와 셀에 `scroll-snap-align: start`를 적용합니다. 사용 예제처럼 가로 스크롤을 담당하는 래퍼에 `.et-snap-scroller`를 붙이면 `overflow-x: auto`와 `scroll-snap-type: x mandatory`가 적용됩니다.

`responsive="compact"`는 스냅 클래스에 `.et--compact-mobile`을 더합니다. 뷰포트가 640px 이하일 때 시간 축 너비, 열 최소 너비, 셀 여백, 글자 크기의 기본값을 줄입니다.

## `findAvailableSlots` API

```ts
export function findAvailableSlots<T extends TimetableItem>(options: FindAvailableSlotsOptions<T>): AvailableSlot[];
```

```ts
export interface FindAvailableSlotsOptions<T extends TimetableItem = TimetableItem> {
  readonly columns: readonly ColumnDef[];
  readonly items: readonly T[];
  readonly start: TimeInput;
  readonly end: TimeInput;
  readonly step: number;
  readonly duration: number;
  readonly columnIds?: readonly string[];
  readonly nextDayColumn?: NextDayColumnOption;
  readonly backgroundRanges?: readonly BackgroundRange[];
  readonly blockedKinds?: readonly BackgroundRangeKind[];
  readonly isCellDisabled?: (column: LeafColumn, rowMinutes: number) => boolean;
  readonly includeBuffers?: boolean;
  readonly requestBufferBefore?: number;
  readonly requestBufferAfter?: number;
  readonly maxOverlap?: number;
  readonly after?: TimeInput;
  readonly limit?: number;
  readonly parseTime?: (input: TimeInput) => number;
  readonly formatTime?: (minutes: number) => string;
}
```

반환값은 `AvailableSlot[]`이며, 각 슬롯은 `columnId`, `start`, `end`, `startLabel`, `endLabel`을 갖습니다. `includeBuffers: true`(기본값)일 때 아이템의 버퍼가 반영됩니다. `requestBufferBefore` / `requestBufferAfter`는 요청된 슬롯 윈도우를 이동시킵니다. `maxOverlap`은 동시 중복 카운트 상한을 제한합니다. `after`는 검색 축의 시작을 오프셋합니다.

`findAvailableSlots`는 기본적으로 다음 최상위 그룹의 같은 위치에 있는 리프 열을 찾아 밤샘 일정의 이월분을 반영합니다. `nextDayColumn`에 `(columnId) => string | undefined` 함수를 넘겨 이월될 열 ID를 직접 지정하거나, `false`로 이월을 끌 수 있습니다. 함수가 `undefined`를 반환한 열은 이월 대상에서 제외됩니다.

## `findOverlappingItems` API

`findOverlappingItems(items, candidate, options?)`는 후보 일정과 시간이 겹치는 일정을 반환합니다. `FindOverlappingOptions.nextDayColumn`에 같은 형태의 함수를 넘기면 후보 열로 이월되는 일정도 검사합니다. 이 옵션을 생략하거나 `false`로 지정하면 후보와 같은 열만 검사합니다. 시간표의 시간 축을 기준으로 시간을 정규화하려면 `axisStart`와 `axisEnd`를 함께 지정하세요.

## iCalendar 내보내기 (`exportToIcs`)

```ts
export function exportToIcs<T extends TimetableItem>(
  items: readonly T[],
  columns: readonly ColumnDef[],
  options: ExportIcsOptions<T> = {},
): string;
```

```ts
export interface ExportIcsOptions<T extends TimetableItem = TimetableItem> {
  readonly prodId?: string;
  readonly date?: string | ((column: LeafColumn) => string);
  readonly getSummary?: (item: T, column: LeafColumn) => string | undefined;
  readonly getDescription?: (item: T, column: LeafColumn) => string | undefined;
  readonly getLocation?: (item: T, column: LeafColumn) => string | undefined;
  readonly includeBuffers?: boolean;
  readonly parseTime?: (input: TimeInput) => number;
  readonly axisStart?: TimeInput;
  readonly axisEnd?: TimeInput;
  readonly getUid?: (item: T, column: LeafColumn, startDate: string) => string;
}
```

RFC 5545 `VCALENDAR` 문자열을 내보냅니다. 기본 날짜는 `"1970-01-01"`이며, `date`에 `YYYY-MM-DD` 문자열이나 열별 날짜를 반환하는 함수를 지정할 수 있습니다. `DTSTART`와 `DTEND`는 `TZID`와 UTC 접미사 `Z`가 없는 floating time으로 기록합니다. 길이가 0인 일정은 `DTEND`를 생략합니다. 긴 줄은 UTF-8 문자를 중간에서 자르지 않고 RFC 5545에 따라 CRLF와 공백으로 접습니다. 각 줄은 이어지는 줄의 첫 공백을 포함해 최대 75옥텟입니다.

`axisStart`와 `axisEnd`를 지정했을 때 시작이 축 시작보다 이르거나 종료가 축 끝보다 늦으면 일정을 하루 뒤로 옮깁니다. 종료가 시작보다 이르면 자정을 넘는 일정으로 처리합니다. `getUid(item, column, startDate)`는 사용자 지정 UID를 반환하며, `startDate`에는 날짜 보정 후의 시작일이 `YYYYMMDD` 형식으로 전달됩니다. 기본 UID는 이스케이프한 일정 ID 뒤에 `@elastic-timetable`을 붙인 값입니다.

`prodId`의 기본값은 `"-//elastic-timetable//EN"`입니다. 요약의 기본값은 일정 ID이며, 위치의 기본값은 열 라벨입니다. `includeBuffers`는 기본적으로 `true`이며 양의 유한한 버퍼 값을 `X-ET-BUFFER-BEFORE`와 `X-ET-BUFFER-AFTER`에 기록합니다.

## CSV 내보내기 (`exportToCsv`)

```ts
export function exportToCsv<T extends TimetableItem>(
  items: readonly T[],
  columns: readonly ColumnDef[],
  options: ExportCsvOptions<T> = {},
): string;
```

```ts
export interface ExportCsvOptions<T extends TimetableItem = TimetableItem> {
  readonly bom?: boolean;
  readonly extraColumns?: readonly CsvExtraColumn<T>[];
  readonly parseTime?: (input: TimeInput) => number;
  readonly formatTime?: (minutes: number) => string;
  readonly sanitizeFormulas?: boolean;
  readonly axisStart?: TimeInput;
  readonly axisEnd?: TimeInput;
}
```

RFC 4180 CSV를 CRLF 줄 바꿈으로 내보냅니다. 열 순서: `id`, `columnId`, `column`, `start`, `end`, `duration`, `bufferBefore`, `bufferAfter`, `groupId`, `order`, 그 다음 extra columns. `bufferBefore` / `bufferAfter` / `groupId`는 항상 포함되며(설정되지 않았을 경우 빈 문자열), `extraColumns`가 추가됩니다.

`sanitizeFormulas`는 기본적으로 `true`입니다. 수식으로 해석될 수 있는 문자열 헤더나 셀 값(첫 문자가 `=`, `+`, `-`, `@`, 탭 또는 캐리지 리턴) 앞에 작은따옴표를 붙입니다. `axisStart`와 `axisEnd`는 iCalendar 내보내기와 같은 방식으로 자정을 넘는 시간을 보정합니다. `formatTime`은 보정된 분 값을 받습니다.

### 렌더러

`renderItem`, `renderTime`, `renderColumnHeader`, `renderColumnFooter`, `renderPinnedTopItem`, `renderCollapsedRange` 프로퍼티는 `string | Node | null`을 반환합니다. 문자열은 `textContent`로 안전하게 삽입됩니다.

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

| Prop                   | 타입                                         | 기본값                      |                                                                 |
| ---------------------- | -------------------------------------------- | --------------------------- | --------------------------------------------------------------- |
| `items`                | `TimetableItem[]`                            | —                           | `{ id, column, start, end, order? }`와 필요한 다른 필드         |
| `columns`              | `ColumnDef[]`                                | —                           | `{ id, label?, width?, minWidth?, children? }`                  |
| `start` / `end`        | `TimeInput`                                  | —                           | 보이는 범위 (end는 포함하지 않음)                               |
| `step`                 | `number`                                     | —                           | 한 줄의 크기(분)                                                |
| `mode`                 | `"start" \| "repeat"`                        | `"start"`                   | 여러 줄에 걸친 항목을 보여 주는 방식                            |
| `minLines`             | `number`                                     | `1`                         | 줄마다 최소 칸 수                                               |
| `maxBarLanes`          | `number`                                     | `Infinity`                  | `"start"` 모드에서 열당 최대 기간 막대 레인 수(`0`은 숨김)      |
| `nextDayColumn`        | `(columnId) => string \| undefined \| false` | 다음 묶음의 같은 위치       | 자정을 넘는 항목의 뒷부분이 이어질 열                           |
| `now`                  | `TimeInput \| null`                          | —                           | 이 시각이 든 줄을 강조                                          |
| `renderItem`           | `({ item, placement }) => ReactNode`         | `item.title` 또는 `item.id` | 카드 내용                                                       |
| `itemClassName`        | `(item) => string \| undefined`              | —                           | 항목의 카드와 기간 막대에 붙일 클래스                           |
| `cellClassName`        | `(cell, column) => string \| undefined`      | —                           | 본문 셀에 붙일 추가 클래스(`isCellDisabled` 참고)               |
| `renderTime`           | `(row) => ReactNode`                         | `"HH:mm"`                   | 시간 표시                                                       |
| `renderColumnHeader`   | `(cell) => ReactNode`                        | `cell.label`                | 헤더 내용                                                       |
| `onItemClick`          | `(item, placement, info) => void`            | —                           | 카드를 버튼으로 만듦. `info`에 `anchor`, `point`, `via`         |
| `onItemContextMenu`    | `(item, placement, info) => void`            | —                           | 항목 위 오른쪽 클릭, 메뉴 키, Shift+F10                         |
| `onItemMove`           | `(event) => void`                            | —                           | 끌기/키보드로 옮기기. 값은 사용자가 반영                        |
| `onItemResize`         | `(event) => void`                            | —                           | 길이 핸들/Shift+Space/Alt+Shift+Space. 같은 이벤트              |
| `resizeEdges`          | `"end" \| "start" \| "both"`                 | `"end"`                     | 길이 조절 핸들을 붙일 카드 가장자리(`start`, `end`, `both`)     |
| `canDropItem`          | `(event) => DropResult`                      | —                           | 끄는 중 `false`나 거부 사유 문자열을 돌려주면 그 자리를 거절    |
| `canDragItem`          | `(item, kind) => boolean`                    | —                           | `false`를 돌려주면 항목을 잠금                                  |
| `isCellDisabled`       | `(cell, column) => boolean`                  | —                           | 빈 셀 클릭을 막고 해당 셀 위·경유 드롭·범위 선택을 거절         |
| `onRangeSelect`        | `(event: RangeSelectEvent) => void`          | —                           | 빈 영역 드래그 또는 Shift+방향키 + Enter/Space로 시간 범위 선택 |
| `canSelectRange`       | `(event: RangeSelectEvent) => DropResult`    | —                           | 범위 선택 중 `false`나 거부 사유 문자열 반환 시 거절            |
| `onExternalDrop`       | `(event: ExternalDropEvent) => void`         | —                           | 표 외부에서 끌어온 HTML5 `DragEvent` 드롭 처리                  |
| `canDropExternal`      | `(event: ExternalDropEvent) => DropResult`   | —                           | 외부 드래그 호버 중 `false`나 거부 사유 문자열 반환 시 거절     |
| `externalDropDuration` | `number \| ((dt: DataTransfer) => number)`   | `step`                      | 외부 드래그 미리보기·드롭의 길이(분)                            |
| `ref`                  | `Ref<ElasticTimetableHandle>`                | —                           | `focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn`    |
| `getDragMessage`       | `(message) => string`                        | 영어                        | 키보드로 옮길 때 스크린리더가 읽는 문장                         |
| `onCellClick`          | `({ column, row, start, end }) => void`      | —                           | 칸의 빈 공간을 버튼으로 만듦                                    |
| `getCellLabel`         | `(cell, column) => string`                   | 묶음, 열 이름, `HH:mm`      | 칸 버튼의 접근 가능한 이름                                      |
| `timeColumnLabel`      | `string`                                     | `"Time"`                    | 왼쪽 위 헤더의 스크린리더 텍스트                                |
| `aria-label`           | `string`                                     | `"Timetable"`               | 표의 접근 가능한 이름                                           |
| `virtualize`           | `"auto" \| boolean`                          | `"auto"`                    | 화면 근처의 행/열만 그림 (아래 참고)                            |
| `virtualizeThreshold`  | `number`                                     | `1500`                      | `"auto"`일 때 가상화를 켜는 본문 셀 수                          |
| `findInPage`           | `boolean`                                    | `true`                      | 그려지지 않은 행/열에서도 Ctrl+F가 동작하게 함                  |
| `getItemText`          | `(item) => string`                           | `item.title` 또는 `item.id` | 그려지지 않은 동안 페이지 내 찾기가 검색할 항목 텍스트          |

> **`renderItem` 주의사항:** 상호작용 모드(`onItemClick`, `onItemMove` 등)에서는 카드 자체가 `<button>` 요소로 렌더링됩니다. `renderItem` 내부에 `<button>`이나 `<a href>` 같은 대화형 요소를 중첩하지 말고, 보조 액션이나 메뉴는 `onItemClick`과 `onItemContextMenu`를 사용하세요.

## 키보드와 스크린리더

`onItemClick`, `onItemMove`, `onCellClick` 같은 클릭·이동 핸들러가 있으면 표는 탭 한 번으로 들어가는 `role="grid"`가 됩니다. 방향키로 칸 안의 카드를
지나 다음 행이나 열로 이동하고 Home / End는 행의 처음과 끝, Ctrl+Home / Ctrl+End는 표의 모서리, Page Up / Page
Down은 10행씩 이동합니다. Enter나 Space로 실행합니다. 가상화된 표에서도 포커스가 있는 행은 항상 그려지고 화면에
스크롤됩니다. 칸 버튼의 이름은 열의 묶음, 열, 시각으로 붙고(`"Mon, Room A, 09:00"`, `getCellLabel`로 바꿀 수 있음),
각 카드는 스크린리더용 시간 범위로 시작합니다. 묶음 헤더는 아래 열들을 합쳐 덮으므로(`aria-colspan`) 가상화된
표에서도 칸이 올바른 날짜와 열 아래에서 읽히고 `now`가 든 행은 `aria-current="time"`으로 표시됩니다. 클릭 핸들러가
없으면 표는 일반 `role="table"`입니다.

키보드로 옮기기(`onItemMove` / `onItemResize`가 있을 때): Space로 포커스한 항목을 집고, 방향키(10행은 Page
Up / Page Down)로 놓을 자리를 고르고, Space나 Enter로 놓고, Escape로 취소합니다. Shift+Space는 끝 가장자리
길이 바꾸기이고 `resizeEdges`에 `"start"`가 포함되면 Alt+Shift+Space로 시작 가장자리 길이를 바꿉니다.
`onItemClick`이 있으면 Enter는 여전히 클릭입니다. 단계마다 live region으로 안내(거부 사유 포함)하고 문장은
`getDragMessage`로 바꿉니다. 메뉴 키와 Shift+F10은 `onItemContextMenu`를 호출합니다. `dir="rtl"` 컨테이너에서는
좌우 방향키 이동이 시각적 방향에 맞춰 반전됩니다.

## 항목 옮기기와 길이 바꾸기

`onItemMove`를 주면 카드를 끌어 다른 행이나 열로 옮길 수 있고, `onItemResize`를 주면 포인터나 키보드로 길이를
바꿀 수 있습니다(`resizeEdges` 기본값 `"end"`, `"start"` 또는 `"both"`로 위쪽 가장자리 핸들 추가 가능). 표는
`items`를 바꾸지 않습니다(controlled). 새 값을 알려 줄 뿐이고 반영은 사용자가 합니다.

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
  canDropItem={(e) => (e.column === "closed" ? "닫힌 방" : true)} /* false 또는 거부 사유 문자열로 거절 */
  canDragItem={(item) => !item.locked} /* renderItem처럼 안정된 함수로 */
  onRangeSelect={(e) => openCreateModal(e)}
  onExternalDrop={(e) => addFromPalette(e)}
/>;
```

이벤트에는 `kind`(`"move"` 또는 `"resize"`), 선택적 `edge`(`resize` 시 `"start"` 또는 `"end"`), `item`, `placement`(잡은 카드), `column`, `start`, `end`,
`previous`(바뀌기 전의 같은 값), `via`(`"pointer"` 또는 `"keyboard"`)가 있습니다. `start`와 `end`는
`TimetableItem`과 같은 형태의 0시부터의 분입니다. `end`가 `start`보다 작으면 자정을 넘기는 일정이고 `1440`은
24:00입니다. 사용자 데이터에 맞게 바꿔 쓰세요. `"HH:mm"`은 `formatMinutes(e.start)`, `Date`는 열의 날짜 00:00에
`e.startOnAxis`분을 더하면 됩니다(`startOnAxis`와 `endOnAxis`는 자정에서 되감기지 않아서 자정을 넘는 축에서 쓸모가
있습니다).

특수 케이스의 동작:

- 옮겨도 길이와 행 안의 분은 그대로입니다(step이 30분일 때 09:05를 한 행 아래로 옮기면 09:35). 시작은 축 안에
  머뭅니다. 끝은 자정을 넘을 수 있지만, 끝이 잘리게 되는 이동은 거부됩니다(`allowed`가 false라 빨간 미리보기가 나오고
  아무것도 알리지 않습니다). 축의 끝을 넘는데 나머지를 보여 줄 다음 날 열이 없을 때가 그렇습니다. 이미 잘려 있는
  일정은 그대로 둘 수 있습니다.
- 길이를 바꾸면 움직인 가장자리(`"end"` 또는 `"start"`)가 행 경계로 맞춰집니다(24시간 미만). `resizeEdges`에 따라
  맞는 카드에 핸들이 붙습니다(`.et-resize-handle--start`는 잘리지 않은 첫 카드, `.et-resize-handle--end`는
  마지막 카드; `"repeat"`에서는 각각 첫/마지막 카드; `.et-card--resize-both`는 터치 타깃을 각 28%로 제한). 자정을
  넘기는 일정에서 다음 날 열로 이어진 조각에는 끝 핸들이 유지되어 그 날의 끝을 바꿉니다.
- 다음 날 열로 이어진 조각은 옮길 수 없고 길이만 바꿀 수 있습니다.
- 스크롤 영역의 가장자리 근처로 끌면 스크롤되고, 가상화된 표에서는 끌고 있는 카드가 계속 그려집니다. 포인터와
  영역 가장자리를 읽는 것은 입력 처리에만 쓰이고 카드는 여전히 CSS Grid로 배치합니다.
- 표 본문 밖(표 아래, 헤더, 다른 요소)에서 놓으면 끌기가 취소되고, 포인터가 거기 있는 동안 미리보기는 사라집니다.
- 놓을 자리 미리보기는 `.et-drop` grid 항목입니다(`canDropItem`이 `false`나 거부 사유 문자열을 돌려주면
  `.et-drop--refused`가 되며, 사유는 `.et-drop-reason`에 표시되고 `getDragMessage`의 `message.reason`으로 전달됩니다).
- `onRangeSelect`를 주면 한 열의 빈 셀 위를 끌거나 `Shift+ArrowUp`/`ArrowDown` 후 `Enter`/`Space`를 눌러 `onCellClick`을
  발동하지 않고 `.et-select` 미리보기와 함께 `{ column, columnIndex, start, end, via }`를 선택할 수 있습니다.
  비활성화 셀이나 `canSelectRange`(`boolean | string`)가 거부하면 선택되지 않습니다.
- `onExternalDrop`을 주면 외부 요소에서 끌어온 HTML5 `DragEvent`를 `externalDropDuration`(분 또는 `(dataTransfer) => number`,
  기본 `step`) 크기로 미리 보고, `isCellDisabled`와 `canDropExternal`(`boolean | string`)을 거쳐 드롭 시
  `{ column, columnIndex, row, start, end, dataTransfer }`를 전달합니다.
- `dir="rtl"`과 `@media print`: 논리적 CSS 속성으로 열·고정 시간 열·기간 막대·`scrollToColumn`이 RTL에서도
  자연스럽게 동작하며, 인쇄 시에는 라이트 팔레트·정적 헤더·핸들/미리보기 숨김이 자동 적용됩니다.
- 4px보다 적게 움직인 누르기는 클릭으로 남습니다. 터치 화면에서는 카드를 0.4초 누르고 있으면 집히고
  (`et-card--armed` 클래스가 붙습니다) 이어서 움직이면 끌립니다. 그 전에 손가락이 움직이면 표가 스크롤됩니다.
  길이 핸들은 바로 끌립니다. 집은 카드를 움직이지 않고 놓으면 `onItemContextMenu`가 있을 때 호출됩니다.
- `items`는 같은 이벤트 핸들러에서 갱신하세요(일반 `setState`). 요청이 끝난 뒤에 갱신하면 카드가 잠깐 제자리로
  돌아가 보입니다. 먼저 반영하고 요청이 실패하면 `e.previous`로 되돌리세요:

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

`ref`를 넘기면 `ElasticTimetableHandle`의 명령형 메서드를 호출할 수 있습니다(`focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn`, 대상이 있으면 `true` 반환):

```tsx
const table = useRef<ElasticTimetableHandle>(null);

<ElasticTimetable ref={table} onItemClick={(item) => openModal(item, () => table.current?.focusItem(item.id))} />;

table.current?.scrollToNow({ block: "center" });
table.current?.scrollToTime("14:00", { block: "start", behavior: "smooth" });
table.current?.scrollToColumn("room-b", { inline: "nearest" });
```

항목의 메뉴나 모달은 `onItemClick`과 `onItemContextMenu`로 엽니다. 세 번째 인자에 `anchor`(팝오버를 붙이고
포커스를 되돌릴 카드), `point`(포인터의 화면 좌표, 키보드면 `null`), `via`가 있습니다.

```tsx
<ElasticTimetable
  onItemClick={(item, _p, info) => openModal(item, info.anchor)}
  onItemContextMenu={(item, _p, info) => openMenu(item, info.point ?? info.anchor.getBoundingClientRect())}
/>;
```

## 날짜와 날짜 라이브러리

시간은 `Date` 객체(로컬 벽시계 시각), dayjs나 Moment 객체(`hour()`와 `minute()`를 읽으므로 `dayjs.utc()`와
`dayjs.tz()`는 자기 시간대를 유지), date-fns의 결과(`Date`입니다), Temporal이나 Luxon 객체로 줄 수 있습니다. 시각
부분만 쓰이고 일정의 날짜는 열이 정합니다.

옮기기와 길이 바꾸기 이벤트는 분 단위 숫자를 돌려줍니다. 일정에 쓰는 것과 같은 종류의 값으로 저장하려면 이렇게
바꿉니다.

```ts
import { minutesToDate, splitMinutes } from "@blueheart0/elastic-timetable-react";

const day = new Date(2026, 11, 1); // 일정이 속한 열의 날짜
const apply = (e: ItemChangeEvent<Booking>) => {
  // Date: startOnAxis / endOnAxis를 쓰면 자정 뒤의 끝이 다음 날로 들어갑니다.
  const start = minutesToDate(day, e.startOnAxis);
  const end = minutesToDate(day, e.endOnAxis);
  // dayjs: dayjs(start), dayjs(end). date-fns: start와 end가 이미 Date입니다.
  // 문자열: formatMinutes(e.start), formatMinutes(e.end). Temporal: Temporal.PlainTime.from(splitMinutes(e.start)).
};
```

`minutesToDate`는 자정부터 벽시계 기준으로 분을 세므로 서머타임이 바뀌는 날에도 표에 보이는 시각이 그대로 저장됩니다.
`addMinutes`나 `dayjs().add(n, "minute")`는 흐른 시간을 세기 때문에 그런 날에는 한 시간 어긋날 수 있습니다. dayjs와
date-fns는 패키지의 의존성이 아닙니다.

## 큰 표

본문 셀(행 × 가장 아래 열)이 1,500개 이상이면 화면 근처의 행과 열만 그립니다. 배치는 그대로 CSS Grid가 합니다.
그려지지 않은 행은 줄 수로 크기를 정한 grid 트랙을 유지하고 화면에 나왔던 행은 실제 높이를 유지하므로 내용이
튀지 않고 스크롤바가 실제 크기에 맞춰집니다. 페이지를 포함해 어떤 스크롤 조상과도 동작합니다. 가로로 스크롤해도
행은 전체 표 기준의 높이를 유지하고 그려지지 않은 항목도 페이지 내 찾기로 찾을 수 있습니다(`hidden="until-found"`,
`getItemText` 참고). 항상 전부 그리려면 `virtualize={false}`, 항상 가상화하려면 `virtualize`를 넘깁니다. 측정 결과와
한계: [docs/performance.ko.md](./performance.ko.md).

## 테마와 다크 모드

`.et`이나 어느 부모에든 `--et-*` CSS 변수를 설정합니다. 다크 모드는 기본으로 OS를 따르고 클래스 `et--light` /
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
따라가고 프리셋 `themes/astryx-neutral.css`, `themes/astryx-y2k.css`, `themes/astryx-matcha.css`는 Astryx 없는
앱에 같은 모습을 줍니다. 요소별 스타일, 렌더 함수, cascade layer, Tailwind, CSS Modules:
[docs/customizing.ko.md](./customizing.ko.md).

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
layout.rows; // [{ index, start, end, lines }]  — `lines`는 항목 수로 센 줄 높이
layout.placements; // 카드 { row, line, columnIndex, ... }와 막대 { rowStart, rowEnd, lane, ... }
layout.hiddenBars; // `maxBarLanes` 제한으로 열별 생략된 기간 막대 수
layout.skipped; // 범위 밖이거나 없는 열에 든 항목
```

React 18, Vue, Svelte 또는 순수 DOM 환경이라면 `@blueheart0/elastic-timetable-react` 없이 위 배치 결과만 CSS Grid에 꽂아 바로 그릴 수 있습니다:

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

import type { ArgTypes } from "@storybook/react-vite";
import { bi } from "./i18n";

/**
 * The props table of `<ElasticTimetable>`, written by hand: Storybook reads component types with the TypeScript 6
 * compiler API, which TypeScript 7 does not ship. Keep in sync with `ElasticTimetableProps` and the README.
 */
const timeInput = "number | string | Date | { hour, minute }";

export const timetableArgTypes = {
  items: {
    description: bi(
      "Items to place. Each has `id`, `column` (a leaf column id), `start`, `end` and optional `order`, plus any fields your own `renderItem` needs (the default card shows `title`).",
      "배치할 일정입니다. 각 일정은 `id`, `column`(리프 열 id), `start`, `end`, 선택 항목인 `order`를 가지며, `renderItem`에 필요한 필드를 더 넣어도 됩니다(기본 카드는 `title`을 보여 줍니다).",
    ),
    table: { category: "Data", type: { summary: "readonly TimetableItem[]" } },
    type: { name: "other", value: "TimetableItem[]", required: true },
    control: "object",
  },
  columns: {
    description: bi(
      "Column definitions `{ id, label?, width?, minWidth?, pinned?, children? }`. Columns with `children` are groups (e.g. a date); items go into leaf columns.",
      "열 정의 `{ id, label?, width?, minWidth?, pinned?, children? }`입니다. `children`이 있는 열은 그룹(예: 날짜)이고, 일정은 리프 열에 들어갑니다.",
    ),
    table: { category: "Data", type: { summary: "readonly ColumnDef[]" } },
    type: { name: "other", value: "ColumnDef[]", required: true },
    control: "object",
  },
  backgroundRanges: {
    description: bi(
      "Declarative `business` / `break` / `blocked` / `custom` background time bands. `blocked` disables matching cells unless `disabled: false`.",
      "영업·휴식·차단·사용자 정의(`business` / `break` / `blocked` / `custom`) 배경 시간대입니다. `blocked`는 `disabled: false`를 주지 않으면 해당 셀을 비활성화합니다.",
    ),
    table: { category: "Ranges", type: { summary: "readonly BackgroundRange[]" } },
    type: { name: "other", value: "BackgroundRange[]" },
    control: "object",
  },
  collapseEmptyRanges: {
    description: bi(
      "Collapses contiguous empty rows (`true` = 2+ rows, or a minimum row count) and full-width `collapsible: true` background bands into summary rows.",
      "연속된 빈 행(`true` = 2행 이상, 또는 최소 행 수)과 전체 열 `collapsible: true` 배경 시간대를 요약 행으로 접습니다.",
    ),
    table: { category: "Ranges", type: { summary: "boolean | number" } },
    control: "boolean",
  },
  renderCollapsedRange: {
    description: bi(
      "Custom content inside a collapsed range toggle button (`#collapsed-range` in Vue, `collapsedRange` snippet in Svelte).",
      "접힌 구간 토글 버튼 안의 커스텀 라벨 렌더러입니다(Vue `#collapsed-range`, Svelte `collapsedRange` 스니펫).",
    ),
    type: { name: "function" },
    table: {
      category: "Ranges",
      type: { summary: "(range: CollapsedRangeSummary) => ReactNode" },
      defaultValue: { summary: "defaultCollapsedRangeLabel" },
    },
    control: false,
  },
  onCollapsedRangeToggle: {
    description: bi(
      "Called when a user expands a collapsed range summary row: `(range, expanded)`.",
      "사용자가 접힌 요약 행을 펼칠 때 `(range, expanded)` 인자로 호출됩니다.",
    ),
    type: { name: "function" },
    table: { category: "Ranges", type: { summary: "(range: CollapsedRangeSummary, expanded: boolean) => void" } },
    control: false,
  },
  nowIndicator: {
    description: bi(
      'Visual style of `now`: highlight the row background (`"row"`, default) or draw a proportional horizontal line (`"line"`). Keeps `aria-current="time"` in both modes.',
      '`now` 표시 방식입니다. 행 배경 강조(`"row"`, 기본값) 또는 비례 위치 가로선(`"line"`). 두 모드 모두 `aria-current="time"`을 유지합니다.',
    ),
    table: {
      category: "Display",
      type: { summary: '"row" | "line"' },
      defaultValue: { summary: '"row"' },
    },
    control: { type: "inline-radio" },
    options: ["row", "line"],
  },
  pinnedTopItems: {
    description: bi(
      "Items shown in a sticky band above the timed body rows (e.g. all-day events or an unscheduled queue). Pass `[]` to keep an empty drop band visible.",
      "시간 본문 행 위에 고정되는 상단 밴드에 표시할 항목입니다(예: 종일 일정, 미배정 대기열). 빈 드롭 밴드를 유지하려면 `[]`를 전달하세요.",
    ),
    table: { category: "Pinned top", type: { summary: "readonly PinnedTopItem[]" } },
    type: { name: "other", value: "PinnedTopItem[]" },
    control: "object",
  },
  pinnedTopLabel: {
    description: bi(
      'Row header label for the pinned top band. Defaults to `"All day"`.',
      '상단 고정 밴드 행 머리글 라벨입니다. 기본값은 `"All day"`입니다.',
    ),
    type: { name: "string" },
    table: { category: "Pinned top", type: { summary: "string" }, defaultValue: { summary: '"All day"' } },
    control: "text",
  },
  pinnedTopDropDuration: {
    description: bi(
      "Default duration in minutes (or resolver function) when scheduling a pinned top item without `duration`. Defaults to `step`.",
      "`duration`이 없는 상단 고정 항목을 시간 슬롯에 배정할 때 쓸 기본 길이(분 또는 함수)입니다. 기본값은 `step`입니다.",
    ),
    table: {
      category: "Pinned top",
      type: { summary: "number | ((item: P) => number)" },
      defaultValue: { summary: "step" },
    },
    control: "number",
  },
  pinnedTopItemClassName: {
    description: bi(
      "Extra class names on a pinned top item card.",
      "상단 고정 항목 카드에 붙일 추가 클래스 이름입니다.",
    ),
    type: { name: "function" },
    table: { category: "Pinned top", type: { summary: "(item: P) => string | undefined" } },
    control: false,
  },
  getPinnedTopItemText: {
    description: bi(
      "Text used for screen-reader labels on pinned top items (defaults to `item.title` or `item.id`).",
      "상단 고정 항목의 스크린 리더 안내에 쓸 텍스트입니다(기본값은 `item.title` 또는 `item.id`).",
    ),
    type: { name: "function" },
    table: { category: "Pinned top", type: { summary: "(item: P) => string" } },
    control: false,
  },
  renderPinnedTopItem: {
    description: bi("Custom content renderer for pinned top item cards.", "상단 고정 항목 카드의 커스텀 렌더러입니다."),
    type: { name: "function" },
    table: {
      category: "Pinned top",
      type: { summary: "({ item, column, index }) => ReactNode" },
      defaultValue: { summary: "item.title or item.id" },
    },
    control: false,
  },
  onPinnedTopItemClick: {
    description: bi(
      "Makes pinned top cards buttons. Called with `(item, { anchor, point, via })`.",
      "상단 고정 카드를 버튼으로 만듭니다. `(item, { anchor, point, via })`로 호출됩니다.",
    ),
    type: { name: "function" },
    table: { category: "Pinned top", type: { summary: "(item: P, info: ItemActionInfo) => void" } },
    control: false,
  },
  onPinnedTopItemDoubleClick: {
    description: bi("Double click handler for pinned top item cards.", "상단 고정 항목 카드의 더블클릭 핸들러입니다."),
    type: { name: "function" },
    table: { category: "Pinned top", type: { summary: "(item: P, info: ItemActionInfo) => void" } },
    control: false,
  },
  onPinnedTopCellClick: {
    description: bi(
      "Makes the empty space of each pinned top cell clickable. Called with the leaf `column`.",
      "상단 고정 셀의 빈 영역을 클릭 가능하게 만듭니다. 리프 `column`을 받아 호출됩니다.",
    ),
    type: { name: "function" },
    table: { category: "Pinned top", type: { summary: "(column: LeafColumn) => void" } },
    control: false,
  },
  onItemMoveToPinnedTop: {
    description: bi(
      "Enables dragging timed body cards up into the sticky pinned top band (and ArrowUp from row 0 during keyboard drag).",
      "본문 시간 카드를 상단 고정 밴드로 끌어 올릴 수 있게 합니다(키보드 이동 중 0번 행에서 ArrowUp 포함).",
    ),
    type: { name: "function" },
    table: { category: "Pinned top", type: { summary: "(event: MoveToPinnedTopEvent<T>) => void" } },
    control: false,
  },
  canMoveToPinnedTop: {
    description: bi(
      "Checked when hovering a body card over a pinned top cell. Return `false` or a refusal reason string.",
      "본문 카드를 상단 고정 셀 위로 올릴 때 검사합니다. `false`나 거부 사유 문자열을 반환할 수 있습니다.",
    ),
    type: { name: "function" },
    table: { category: "Pinned top", type: { summary: "(event: MoveToPinnedTopEvent<T>) => DropResult" } },
    control: false,
  },
  onPinnedTopItemSchedule: {
    description: bi(
      "Enables dragging pinned top items down into timed body slots to schedule them (Space + ArrowDown + Enter).",
      "상단 고정 항목을 본문 시간 슬롯으로 끌어 배정할 수 있게 합니다(Space + ArrowDown + Enter).",
    ),
    type: { name: "function" },
    table: { category: "Pinned top", type: { summary: "(event: ScheduleFromPinnedTopEvent<P>) => void" } },
    control: false,
  },
  canScheduleFromPinnedTop: {
    description: bi(
      "Checked while dragging a pinned top item over body slots. Return `false` or a refusal reason string.",
      "상단 고정 항목을 본문 셀 위로 끌 때 검사합니다. `false`나 거부 사유 문자열을 반환할 수 있습니다.",
    ),
    type: { name: "function" },
    table: { category: "Pinned top", type: { summary: "(event: ScheduleFromPinnedTopEvent<P>) => DropResult" } },
    control: false,
  },
  onPinnedTopItemMove: {
    description: bi(
      "Enables reordering within a pinned top cell (Alt+ArrowUp/Down) and moving across columns inside the pinned top band.",
      "상단 고정 셀 내부 순서 변경(Alt+ArrowUp/Down)과 상단 밴드 내 열 간 이동을 켭니다.",
    ),
    type: { name: "function" },
    table: { category: "Pinned top", type: { summary: "(event: PinnedTopMoveEvent<P>) => void" } },
    control: false,
  },
  canMovePinnedTopItem: {
    description: bi(
      "Checked while reordering or moving items inside the pinned top band. Return `false` or a refusal reason string.",
      "상단 고정 밴드 안에서 재정렬하거나 열을 옮길 때 검사합니다. `false`나 거부 사유 문자열을 반환할 수 있습니다.",
    ),
    type: { name: "function" },
    table: { category: "Pinned top", type: { summary: "(event: PinnedTopMoveEvent<P>) => DropResult" } },
    control: false,
  },
  start: {
    description: bi(
      'Start of the visible axis (inclusive). `"HH:mm"`, minutes since 00:00, ISO strings, `Date`, or `{ hour, minute }` objects such as `Temporal.PlainTime`; only the time of day is used.',
      '보이는 축의 시작입니다(포함). `"HH:mm"`, 00:00부터의 분, ISO 문자열, `Date`, `Temporal.PlainTime` 같은 `{ hour, minute }` 객체를 받고, 시각 부분만 씁니다.',
    ),
    table: { category: "Time axis", type: { summary: timeInput } },
    type: { name: "other", value: "TimeInput", required: true },
    control: "text",
  },
  end: {
    description: bi(
      'End of the visible axis (exclusive). An `end` before `start` runs past midnight (`"22:00"` → `"02:00"`).',
      '보이는 축의 끝입니다(미포함). `end`가 `start`보다 앞이면 자정을 넘깁니다(`"22:00"` → `"02:00"`).',
    ),
    table: { category: "Time axis", type: { summary: timeInput } },
    type: { name: "other", value: "TimeInput", required: true },
    control: "text",
  },
  step: {
    description: bi("Row size in minutes.", "행 하나의 크기(분)입니다."),
    table: { category: "Time axis", type: { summary: "number" } },
    type: { name: "number", required: true },
    control: { type: "select" },
    options: [5, 10, 15, 20, 30, 60],
  },
  now: {
    description: bi(
      "Highlights the row containing this time. `null` or omitted: no highlight.",
      "이 시각이 들어 있는 행을 강조합니다. `null`이거나 생략하면 강조하지 않습니다.",
    ),
    type: { name: "other", value: "TimeInput | null" },
    table: { category: "Time axis", type: { summary: `${timeInput} | null` } },
    control: "text",
  },
  activeItemId: {
    description: bi(
      "Highlights all cards and duration bars belonging to this item id (`.et-card--active`, `.et-bar--active`).",
      "지정한 일정 ID에 속한 모든 카드와 기간 막대를 강조합니다(`.et-card--active`, `.et-bar--active`).",
    ),
    type: { name: "string" },
    table: { category: "Rendering", type: { summary: "string | null" } },
    control: "text",
  },
  mode: {
    description: bi(
      '`"start"`: one card where the item starts and a duration bar beside the rows it covers. `"repeat"`: the card repeats in every row it covers.',
      '`"start"`는 일정이 시작하는 행에 카드 하나를 그리고 걸친 행 옆에 길이 막대를 붙입니다. `"repeat"`는 걸친 모든 행에 카드를 반복합니다.',
    ),
    type: { name: "enum", value: ["start", "repeat"] },
    table: { category: "Layout", type: { summary: '"start" | "repeat"' }, defaultValue: { summary: '"start"' } },
    control: "inline-radio",
    options: ["start", "repeat"],
  },
  minLines: {
    description: bi(
      "Minimum height of a row in lines. `0` lets empty rows collapse.",
      "행의 최소 높이(줄 수)입니다. `0`이면 빈 행이 접힙니다.",
    ),
    type: { name: "number" },
    table: { category: "Layout", type: { summary: "number" }, defaultValue: { summary: "1" } },
    control: { type: "number", min: 0, max: 4 },
  },
  maxBarLanes: {
    description: bi(
      'Max duration-bar lanes drawn side by side per column in `"start"` mode (`0` hides all bars; omitted bars are counted in `hiddenBars`).',
      '`"start"` 모드에서 열마다 나란히 그릴 수 있는 최대 기간 막대 레인 수입니다(`0`은 모든 막대를 숨기며 생략된 수는 `hiddenBars`에 집계됩니다).',
    ),
    type: { name: "number" },
    table: { category: "Layout", type: { summary: "number" }, defaultValue: { summary: "Infinity" } },
    control: { type: "number", min: 0, max: 6 },
  },
  nextDayColumn: {
    description: bi(
      "Where the after-midnight part of an overnight item continues. Default: the column with the same position in the next top-level group (e.g. the same room on the next day). `false`: nowhere; a function picks the column id.",
      "밤을 넘기는 일정의 자정 뒤 부분이 이어질 열입니다. 기본값은 다음 최상위 그룹에서 같은 위치에 있는 열입니다(예: 다음 날의 같은 방). `false`면 이어 그리지 않고, 함수를 주면 열 id를 직접 고릅니다.",
    ),
    type: { name: "other", value: "function | false" },
    table: {
      category: "Layout",
      type: { summary: "false | ((columnId: string) => string | undefined)" },
      defaultValue: { summary: "same room, next day" },
    },
    control: false,
  },
  virtualize: {
    description: bi(
      '`"auto"`: render only rows and columns near the visible area once the table has `virtualizeThreshold` body cells. `true` / `false`: always / never.',
      '`"auto"`는 본문 셀이 `virtualizeThreshold`개를 넘으면 보이는 영역 근처의 행과 열만 그립니다. `true` / `false`는 항상 / 절대 가상화합니다.',
    ),
    type: { name: "other", value: '"auto" | boolean' },
    table: {
      category: "Large tables",
      type: { summary: '"auto" | boolean' },
      defaultValue: { summary: '"auto"' },
    },
    control: "inline-radio",
    options: ["auto", true, false],
  },
  virtualizeThreshold: {
    description: bi(
      'Body cells (rows × leaf columns) from which `virtualize="auto"` turns on.',
      '`virtualize="auto"`가 켜지는 본문 셀 수(행 × 리프 열)입니다.',
    ),
    type: { name: "number" },
    table: { category: "Large tables", type: { summary: "number" }, defaultValue: { summary: "1500" } },
    control: { type: "number", min: 0, step: 100 },
  },
  findInPage: {
    description: bi(
      'Keep find in page (Ctrl+F / Cmd+F) working for rows and columns a virtualized table does not render, by adding their text with `hidden="until-found"`.',
      '가상화된 표가 그리지 않은 행과 열에서도 페이지 내 검색(Ctrl+F / Cmd+F)이 되도록, 그 텍스트를 `hidden="until-found"`로 추가합니다.',
    ),
    type: { name: "boolean" },
    table: { category: "Large tables", type: { summary: "boolean" }, defaultValue: { summary: "true" } },
    control: "boolean",
  },
  getItemText: {
    description: bi(
      'Text that find in page searches for an item that is not rendered. Return `""` to leave it out.',
      '그려지지 않은 일정에 대해 페이지 내 검색이 찾는 텍스트입니다. `""`를 돌려주면 검색 대상에서 뺍니다.',
    ),
    type: { name: "function" },
    table: {
      category: "Large tables",
      type: { summary: "(item: T) => string" },
      defaultValue: { summary: "item.title or item.id" },
    },
    control: false,
  },
  renderItem: {
    description: bi("Card content.", "카드 내용입니다."),
    type: { name: "function" },
    table: {
      category: "Rendering",
      type: { summary: "({ item, placement }) => ReactNode" },
      defaultValue: { summary: "item.title or item.id" },
    },
    control: false,
  },
  itemClassName: {
    description: bi(
      "Extra class names on an item's cards and duration bar, e.g. a category.",
      "일정의 카드와 길이 막대에 붙일 클래스 이름입니다. 예를 들어 분류를 나타낼 때 씁니다.",
    ),
    type: { name: "function" },
    table: {
      category: "Rendering",
      type: { summary: "(item) => string | undefined" },
    },
    control: false,
  },
  cellClassName: {
    description: bi(
      "Extra class names on a body cell, e.g. to highlight unavailable or break hours.",
      "본문 셀에 붙일 추가 클래스 이름입니다. 예를 들어 휴게 시간이나 비활성화 시간대를 표시할 때 씁니다.",
    ),
    type: { name: "function" },
    table: {
      category: "Rendering",
      type: { summary: "(cell: CellInfo, column: LeafColumn) => string | undefined" },
    },
    control: false,
  },
  renderTime: {
    description: bi("Time label of a row.", "행의 시간 라벨입니다."),
    type: { name: "function" },
    table: {
      category: "Rendering",
      type: { summary: "(row: Row) => ReactNode" },
      defaultValue: { summary: '"HH:mm"' },
    },
    control: false,
  },
  renderColumnHeader: {
    description: bi(
      "Header cell content. Receives `(cell, meta)` where `meta` has `{ barLanes, hiddenBars, itemCount, totalMinutes, occupancy }`. Default renders a `+N` badge on leaf headers when `hiddenBars > 0`.",
      "머리글 셀의 내용입니다. `{ barLanes, hiddenBars, itemCount, totalMinutes, occupancy }`를 담은 `meta`를 함께 받으며, 기본값은 `hiddenBars > 0`인 리프 헤더에 `+N` 배지를 표시합니다.",
    ),
    type: { name: "function" },
    table: {
      category: "Rendering",
      type: { summary: "(cell: HeaderCell, meta: ColumnHeaderMeta) => ReactNode" },
      defaultValue: { summary: "cell.label (+ hiddenBars badge)" },
    },
    control: false,
  },
  renderColumnFooter: {
    description: bi(
      "Renders a sticky summary footer cell for each leaf column (`#column-footer` in Vue, `columnFooter` snippet in Svelte). Receives `(column, meta)` with `itemCount`, `totalMinutes`, and `occupancy`.",
      "각 리프 열의 하단 고정 요약 푸터 셀을 렌더링합니다(Vue `#column-footer`, Svelte `columnFooter` 스니펫). `itemCount`, `totalMinutes`, `occupancy`가 담긴 `meta`를 함께 받습니다.",
    ),
    type: { name: "function" },
    table: {
      category: "Rendering",
      type: { summary: "(column: LeafColumn, meta: ColumnHeaderMeta) => ReactNode" },
    },
    control: false,
  },
  columnFooterLabel: {
    description: bi(
      'Row header label for the summary footer row. Defaults to visually hidden `"Summary"`.',
      '요약 푸터 행의 행 머리글 라벨입니다. 생략하면 스크린 리더용 `"Summary"`를 표시합니다.',
    ),
    type: { name: "string" },
    table: {
      category: "Rendering",
      type: { summary: "string" },
      defaultValue: { summary: '"Summary" (sr-only)' },
    },
    control: "text",
  },
  resizableColumns: {
    description: bi(
      "Adds a resize handle to the trailing edge of each leaf column header (drag or ArrowLeft/ArrowRight with Shift for larger steps). Requires `onColumnResize` to commit width changes.",
      "각 리프 열 머리글의 끝 가장자리에 리사이즈 핸들을 표시합니다(드래그 또는 ArrowLeft/ArrowRight, Shift로 큰 단위 조절). 너비 변경을 확정하려면 `onColumnResize`가 필요합니다.",
    ),
    type: { name: "boolean" },
    table: {
      category: "Interaction",
      type: { summary: "boolean" },
      defaultValue: { summary: "false" },
    },
    control: "boolean",
  },
  onColumnResize: {
    description: bi(
      "Called when a leaf column header resize finishes. Receives `ColumnResizeEvent` (`column`, `fromWidth`, `toWidth`, `via`); pair with `applyColumnResize(columns, event)`.",
      "리프 열 머리글 리사이즈가 끝나면 호출됩니다. `ColumnResizeEvent`(`column`, `fromWidth`, `toWidth`, `via`)를 받으며 `applyColumnResize(columns, event)`와 함께 사용합니다.",
    ),
    type: { name: "function" },
    table: {
      category: "Events",
      type: { summary: "(event: ColumnResizeEvent) => void" },
    },
    control: false,
  },
  onColumnReorder: {
    description: bi(
      "Makes leaf column headers draggable (and Alt+ArrowLeft/Right reorderable) within the same parent group and pin section. Pair with `applyColumnReorder(columns, event)`.",
      "리프 열 머리글을 같은 부모 그룹·고정 구역 안에서 드래그(또는 Alt+ArrowLeft/Right)로 재정렬할 수 있게 합니다. `applyColumnReorder(columns, event)`와 함께 사용합니다.",
    ),
    type: { name: "function" },
    table: {
      category: "Events",
      type: { summary: "(event: ColumnReorderEvent) => void" },
    },
    control: false,
  },
  canReorderColumn: {
    description: bi(
      "Optional guard for column reordering. Receives the proposed `ColumnReorderEvent` and returns `true`, `false`, or a refusal reason string.",
      "열 순서 변경을 검증하는 선택적 가드입니다. 예정된 `ColumnReorderEvent`를 받아 `true`, `false` 또는 거부 사유 문자열을 반환합니다.",
    ),
    type: { name: "function" },
    table: {
      category: "Interaction",
      type: { summary: "(event: ColumnReorderEvent) => DropResult" },
    },
    control: false,
  },
  onItemClick: {
    description: bi(
      "Makes cards buttons (keyboard reachable). Called with the item, its placement and `{ anchor, point, via }`: the card to anchor a popover to, the pointer position (`null` from the keyboard) and how it started.",
      "카드를 버튼으로 만듭니다(키보드로 닿을 수 있습니다). 일정, 배치 정보, `{ anchor, point, via }`(팝오버를 붙일 카드, 포인터 위치(키보드면 `null`), 시작한 방법)를 받아 호출됩니다.",
    ),
    type: { name: "function" },
    table: {
      category: "Events",
      type: { summary: "(item: T, placement: CardPlacement, info: ItemActionInfo) => void" },
    },
    control: false,
  },
  onItemDoubleClick: {
    description: bi(
      "Double click on a card (ignores resize handles). Same arguments as `onItemClick`.",
      "카드를 더블클릭할 때 호출됩니다(리사이즈 핸들은 무시). 인자는 `onItemClick`과 같습니다.",
    ),
    type: { name: "function" },
    table: {
      category: "Events",
      type: { summary: "(item: T, placement: CardPlacement, info: ItemActionInfo) => void" },
    },
    control: false,
  },
  onItemContextMenu: {
    description: bi(
      "Right click, the ContextMenu key or Shift+F10 on an item. The browser's menu is replaced; open your own menu or modal. Same arguments as `onItemClick`.",
      "일정 위의 오른쪽 클릭, ContextMenu 키, Shift+F10입니다. 브라우저 메뉴를 대신하므로 직접 만든 메뉴나 모달을 여세요. 인자는 `onItemClick`과 같습니다.",
    ),
    type: { name: "function" },
    table: {
      category: "Events",
      type: { summary: "(item: T, placement: CardPlacement, info: ItemActionInfo) => void" },
    },
    control: false,
  },
  onItemHover: {
    description: bi(
      "Called when hovering a card or duration bar changes, and with `(null, null)` on leave. Touch pointers are ignored.",
      "카드나 기간 막대 위에 포인터가 올라가거나 벗어날 때 호출됩니다(이탈 시 `(null, null)`, 터치 무시).",
    ),
    type: { name: "function" },
    table: {
      category: "Events",
      type: { summary: "(item: T | null, placement: CardPlacement | null) => void" },
    },
    control: false,
  },
  onItemMove: {
    description: bi(
      "Turns on dragging a card (and Space + arrow keys). Called on drop with `{ kind, item, column, start, end, previous, via }`; write `column`, `start`, `end` into your items. The table never changes `items`.",
      "카드 끌기(와 Space + 방향키)를 켭니다. 놓을 때 `{ kind, item, column, start, end, previous, via }`로 호출되고, `column`, `start`, `end`를 일정에 반영하세요. 표는 `items`를 바꾸지 않습니다.",
    ),
    type: { name: "function" },
    table: { category: "Editing", type: { summary: "(event: ItemChangeEvent<T>) => void" } },
    control: false,
  },
  selectedIds: {
    description: bi(
      "Controlled list or set of selected item ids. Adds `.et-card--selected`, `data-selected`, `.et-bar--selected`, and `aria-pressed` on interactive cards.",
      "선택된 일정 ID 목록 또는 Set입니다. `.et-card--selected`, `data-selected`, `.et-bar--selected`와 상호작용 카드의 `aria-pressed`를 표시합니다.",
    ),
    table: { category: "Editing", type: { summary: "readonly string[] | ReadonlySet<string>" } },
    type: { name: "other", value: "readonly string[] | ReadonlySet<string>" },
    control: "object",
  },
  onSelectionChange: {
    description: bi(
      'Enables multi-selection (click, Ctrl/Cmd+click, Shift+click, Ctrl/Cmd+Shift+click, Ctrl/Cmd+A, Ctrl/Cmd+Space, Shift+Enter, Escape, empty-cell click) and sets `aria-multiselectable="true"` on `role="grid"`.',
      '다중 선택(클릭, Ctrl/Cmd+클릭, Shift+클릭, Ctrl/Cmd+Shift+클릭, Ctrl/Cmd+A, Ctrl/Cmd+Space, Shift+Enter, Escape, 빈 셀 클릭)을 켜고 `role="grid"`에 `aria-multiselectable="true"`를 설정합니다.',
    ),
    type: { name: "function" },
    table: {
      category: "Editing",
      type: { summary: "(selectedIds: readonly string[], event: SelectionChangeEvent<T>) => void" },
    },
    control: false,
  },
  onItemsMove: {
    description: bi(
      "Turns on batch dragging when multiple selected cards are dragged together (pointer or Space + arrows + Enter). Also supports single-item moves when `onItemMove` is omitted.",
      "선택된 여러 카드를 함께 끌 때(포인터 또는 Space + 방향키 + Enter) 일괄 이동을 처리합니다. `onItemMove` 없이 단독으로도 단일 이동을 지원합니다.",
    ),
    type: { name: "function" },
    table: { category: "Editing", type: { summary: "(event: BatchItemMoveEvent<T>) => void" } },
    control: false,
  },
  canDropItems: {
    description: bi(
      "Checked while dragging a batch of items after bounds, disabled-cell, and `canDropItem` checks pass. Return `false` or a refusal reason string (e.g. with `findOverlappingItems`).",
      "일괄 이동 중 경계·비활성 셀·`canDropItem` 검사 이후 호출됩니다. `false`나 거부 사유 문자열을 반환할 수 있습니다(예: `findOverlappingItems` 겹침 방지).",
    ),
    type: { name: "function" },
    table: { category: "Editing", type: { summary: "(event: BatchItemMoveEvent<T>) => DropResult" } },
    control: false,
  },
  onItemResize: {
    description: bi(
      "Adds resize handles (Shift+Space for end, Alt+Shift+Space for start). Same event shape as `onItemMove`, plus `edge`.",
      "길이를 바꾸는 핸들을 붙입니다(Shift+Space는 끝, Alt+Shift+Space는 시작). 이벤트 형식은 `onItemMove`와 같고 `edge`가 포함됩니다.",
    ),
    type: { name: "function" },
    table: { category: "Editing", type: { summary: "(event: ItemChangeEvent<T>) => void" } },
    control: false,
  },
  onItemReorder: {
    description: bi(
      "Enables dragging cards inside the same cell (and Alt+ArrowUp/Down) to reorder stacking `order`. Shows `.et-drop-line` without changing row height.",
      "같은 셀 안에서 카드를 끌어(또는 Alt+ArrowUp/Down) 쌓임 `order`를 바꿉니다. 행 높이를 바꾸지 않고 `.et-drop-line` 삽입선을 표시합니다.",
    ),
    type: { name: "function" },
    table: { category: "Editing", type: { summary: "(event: ItemReorderEvent<T>) => void" } },
    control: false,
  },
  canReorderItem: {
    description: bi(
      "Checked while reordering a card inside its cell. Return `false` or a refusal reason string to refuse the insertion position.",
      "같은 셀 안에서 순서를 바꿀 때 삽입 위치마다 호출됩니다. `false`나 거부 사유 문자열을 돌려주면 거절합니다.",
    ),
    type: { name: "function" },
    table: { category: "Editing", type: { summary: "(event: ItemReorderEvent<T>) => DropResult" } },
    control: false,
  },
  resizeEdges: {
    description: bi(
      'Which edge(s) expose resize handles when `onItemResize` is set: `"end"`, `"start"`, or `"both"`.',
      '`onItemResize` 사용 시 핸들을 붙일 가장자리(`"end"`, `"start"`, `"both"`)입니다.',
    ),
    table: { category: "Editing", type: { summary: '"end" | "start" | "both"' }, defaultValue: { summary: '"end"' } },
    control: "inline-radio",
    options: ["end", "start", "both"],
  },
  canDropItem: {
    description: bi(
      "Checked for each target while an item is held. Return `false` or a refusal reason string to refuse it.",
      "일정을 쥔 동안 놓을 자리마다 호출됩니다. `false`나 거부 사유 문자열을 돌려주면 그 자리를 거절합니다.",
    ),
    type: { name: "function" },
    table: { category: "Editing", type: { summary: "(event: ItemChangeEvent<T>) => DropResult" } },
    control: false,
  },
  canDragItem: {
    description: bi(
      '`false` locks an item against `"move"` or `"resize"`. Keep the function stable, like `renderItem`.',
      '`false`를 돌려주면 일정이 `"move"` 또는 `"resize"`되지 않도록 잠급니다. `renderItem`처럼 안정된 함수를 넘기세요.',
    ),
    type: { name: "function" },
    table: { category: "Editing", type: { summary: '(item: T, kind: "move" | "resize") => boolean' } },
    control: false,
  },
  isCellDisabled: {
    description: bi(
      "Marks cells disabled (`.et-cell--disabled`, `aria-disabled`), blocks `onCellClick`, and refuses drops, resizes, or range selections overlapping disabled cells.",
      "셀을 비활성화(`.et-cell--disabled`, `aria-disabled`)해 `onCellClick`을 막고, 해당 셀을 밟거나 가로지르는 드롭·리사이즈·범위 선택을 거부합니다.",
    ),
    type: { name: "function" },
    table: { category: "Editing", type: { summary: "(cell: CellInfo, column: LeafColumn) => boolean" } },
    control: false,
  },
  onRangeSelect: {
    description: bi(
      "Selects a single-column time range by dragging across empty space or pressing Shift+ArrowUp/Down + Enter/Space without firing `onCellClick`.",
      "빈 영역을 끌거나 Shift+ArrowUp/Down + Enter/Space로 `onCellClick` 없이 단일 열 시간 범위를 선택합니다.",
    ),
    type: { name: "function" },
    table: { category: "Editing", type: { summary: "(event: RangeSelectEvent) => void" } },
    control: false,
  },
  canSelectRange: {
    description: bi(
      "Return `false` or a refusal reason string while selecting a time range.",
      "시간 범위 선택 중 `false`나 거부 사유 문자열을 돌려주면 선택을 거절합니다.",
    ),
    type: { name: "function" },
    table: { category: "Editing", type: { summary: "(event: RangeSelectEvent) => DropResult" } },
    control: false,
  },
  onExternalDrop: {
    description: bi(
      "Accepts HTML5 `DragEvent` drops from external elements over timetable cells.",
      "표 바깥 요소에서 끌어온 HTML5 `DragEvent` 드롭을 처리합니다.",
    ),
    type: { name: "function" },
    table: { category: "Editing", type: { summary: "(event: ExternalDropEvent) => void" } },
    control: false,
  },
  canDropExternal: {
    description: bi(
      "Return `false` or a refusal reason string while hovering an external HTML5 drag over cells.",
      "외부 HTML5 드래그가 셀 위를 지나갈 때 `false`나 거부 사유 문자열을 돌려주면 거절합니다.",
    ),
    type: { name: "function" },
    table: { category: "Editing", type: { summary: "(event: ExternalDropEvent) => DropResult" } },
    control: false,
  },
  externalDropDuration: {
    description: bi(
      "Duration in minutes (or `(dataTransfer) => number`) for external drag previews and drops. Defaults to `step`.",
      "외부 드래그 미리보기·드롭의 길이(분 또는 `(dataTransfer) => number`)입니다. 기본값은 `step`입니다.",
    ),
    table: {
      category: "Editing",
      type: { summary: "number | ((dt: DataTransfer) => number)" },
      defaultValue: { summary: "step" },
    },
    control: "number",
  },
  getDragMessage: {
    description: bi(
      "Text read to screen readers while an item is moved with the keyboard (and the instructions). Defaults to `messages.dragMessage` (`enMessages`); use it to override drag announcements alone.",
      "키보드로 일정을 옮기는 동안 스크린리더가 읽는 문장(과 사용 안내)입니다. 기본값은 `messages.dragMessage`(`enMessages`)이며 드래그 안내만 개별 재정의할 때 씁니다.",
    ),
    type: { name: "function" },
    table: { category: "Accessibility", type: { summary: "(message: DragMessage<T>) => string" } },
    control: false,
  },
  messages: {
    description: bi(
      "Built-in or partial i18n message bundle (`enMessages`, `koMessages`, `jaMessages`, `arMessages`). Localizes table/time/pinned-top/footer labels, hidden-bar badges, collapsed range labels, resize handles, and live-region announcements. Explicit props take precedence.",
      "내장 또는 부분 다국어 메시지 프리셋(`enMessages`, `koMessages`, `jaMessages`, `arMessages`)입니다. 표·시간·상단 고정·푸터 라벨, 숨겨진 막대 배지, 접힌 구간 라벨, 리사이즈 핸들, 라이브 리전 안내를 한 번에 번역합니다. 개별 prop이 우선합니다.",
    ),
    type: { name: "other", value: "Partial<TimetableMessages>" },
    table: {
      category: "Accessibility",
      type: { summary: "Partial<TimetableMessages>" },
      defaultValue: { summary: "enMessages" },
    },
    control: false,
  },
  timeAdapter: {
    description: bi(
      "Injected time formatting and parsing `{ formatTime, formatTimeRange?, parseTime? }`, e.g. `createIntlTimeAdapter(locale)` or a date library. Applies to time labels, accessible names, previews and announcements; `parseTime` also applies to layout, background ranges, `now` and `scrollToTime`. Keep the object stable.",
      "주입하는 시간 포맷·파싱 객체 `{ formatTime, formatTimeRange?, parseTime? }`입니다. `createIntlTimeAdapter(locale)`나 날짜 라이브러리를 연결합니다. 시간 라벨, 접근성 이름, 미리보기, 안내 문구에 적용되며 `parseTime`은 레이아웃, 배경 시간대, `now`, `scrollToTime`에도 적용됩니다. 객체 참조를 안정적으로 유지하세요.",
    ),
    type: { name: "other", value: "TimeAdapter" },
    table: {
      category: "Time axis",
      type: { summary: "TimeAdapter" },
      defaultValue: { summary: "defaultTimeAdapter (HH:mm)" },
    },
    control: false,
  },
  onCellClick: {
    description: bi(
      "Makes the empty space of each cell a button. Called with `{ column, row, start, end }` (minutes).",
      "각 셀의 빈 부분을 버튼으로 만듭니다. `{ column, row, start, end }`(분)를 받아 호출됩니다.",
    ),
    type: { name: "function" },
    table: { category: "Events", type: { summary: "(cell: CellInfo) => void" } },
    control: false,
  },
  onCellDoubleClick: {
    description: bi(
      "Double click on a cell's empty button (skipped on disabled cells). Same payload as `onCellClick`.",
      "셀의 빈 영역 버튼을 더블클릭할 때 호출됩니다(비활성 셀 무시). 인자는 `onCellClick`과 같습니다.",
    ),
    type: { name: "function" },
    table: { category: "Events", type: { summary: "(cell: CellInfo) => void" } },
    control: false,
  },
  onHeaderClick: {
    description: bi(
      'Wraps column headers in buttons (keeps `role="table"` when used alone). Called with `(cell, { anchor, point, via, meta })`.',
      '열 머리글을 버튼으로 감쌉니다(단독 사용 시 `role="table"` 유지). `(cell, { anchor, point, via, meta })`로 호출됩니다.',
    ),
    type: { name: "function" },
    table: { category: "Events", type: { summary: "(cell: HeaderCell, info: HeaderActionInfo) => void" } },
    control: false,
  },
  getCellLabel: {
    description: bi(
      "Accessible name of a cell's button (with `onCellClick`). Defaults to the column's group labels, its label and the row's start time, e.g. `\"Mon, Room A, 09:00\"`.",
      '셀 버튼의 접근성 이름입니다(`onCellClick`과 함께 씁니다). 기본값은 열의 그룹 라벨, 열 라벨, 행의 시작 시각을 이은 것입니다(예: `"Mon, Room A, 09:00"`).',
    ),
    type: { name: "function" },
    table: {
      category: "Accessibility",
      type: { summary: "(cell: CellInfo, column: LeafColumn) => string" },
      defaultValue: { summary: "groups, label, HH:mm" },
    },
    control: false,
  },
  timeColumnLabel: {
    description: bi(
      "Screen-reader text of the empty top-left header above the time labels.",
      "시간 라벨 위에 있는 비어 있는 왼쪽 위 머리글의 스크린 리더용 텍스트입니다.",
    ),
    type: { name: "string" },
    table: { category: "Accessibility", type: { summary: "string" }, defaultValue: { summary: '"Time"' } },
    control: "text",
  },
  "aria-label": {
    description: bi("Accessible name of the table.", "표의 접근성 이름입니다."),
    type: { name: "string" },
    table: { category: "Accessibility", type: { summary: "string" }, defaultValue: { summary: '"Timetable"' } },
    control: "text",
  },
  className: {
    description: bi("Extra class on the root element (`.et`).", "루트 요소(`.et`)에 붙일 클래스입니다."),
    type: { name: "string" },
    table: { category: "Element", type: { summary: "string" } },
    control: "text",
  },
  style: {
    description: bi(
      "Inline style on the root element, e.g. `--et-*` custom properties.",
      "루트 요소의 인라인 스타일입니다. `--et-*` 커스텀 프로퍼티를 지정할 때 씁니다.",
    ),
    type: { name: "object", value: {} },
    table: { category: "Element", type: { summary: "CSSProperties" } },
    control: "object",
  },
  ref: {
    description: bi(
      "Ref to `ElasticTimetableHandle`: `focusItem(id)`, `scrollToTime(time, opts?)`, `scrollToNow(opts?)`, and `scrollToColumn(columnId, opts?)`.",
      "`ElasticTimetableHandle`에 닿는 ref입니다. `focusItem(id)`, `scrollToTime(time, opts?)`, `scrollToNow(opts?)`, `scrollToColumn(columnId, opts?)`를 호출할 수 있습니다.",
    ),
    table: { category: "Element", type: { summary: "Ref<ElasticTimetableHandle>" } },
    control: false,
  },
} satisfies ArgTypes;

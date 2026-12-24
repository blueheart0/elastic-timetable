import {
  type ColumnHeaderMeta,
  createIntlTimeAdapter,
  enMessages,
  koMessages,
  resolveTimeAdapter,
} from "@blueheart0/elastic-timetable-svelte";

export type Lang = "ko" | "en";
export type LocalizedText = Readonly<Record<Lang, string>>;
const storageKey = "et-demo-lang";

function isLang(value: string | null): value is Lang {
  return value === "ko" || value === "en";
}

export function initialLang(params: URLSearchParams): Lang {
  const query = params.get("lang");
  if (isLang(query)) return query;
  try {
    const stored = localStorage.getItem(storageKey);
    if (isLang(stored)) return stored;
  } catch {
    // The demo still works when storage is unavailable.
  }
  return /^ko(?:-|$)/i.test(navigator.language) ? "ko" : "en";
}

export function syncDocument(lang: Lang, title: string) {
  document.documentElement.lang = lang;
  document.title = title;
}

export function persistLang(lang: Lang) {
  const url = new URL(window.location.href);
  url.searchParams.set("lang", lang);
  window.history.replaceState(window.history.state, "", url);
  try {
    localStorage.setItem(storageKey, lang);
  } catch {
    // The URL retains the preference when storage is unavailable.
  }
}

export function inBothLanguages(format: (lang: Lang) => string): LocalizedText {
  return { en: format("en"), ko: format("ko") };
}

const copy = {
  en: {
    heading: "elastic-timetable Demo",
    title: (framework: string) => `elastic-timetable — ${framework} Demo`,
    subtitle: (lunch: string) =>
      `Rows grow across every column when bookings overlap. Try dragging bookings, resizing from either edge, selecting a range, or dropping a template. Bookings cannot be dropped during lunch (${lunch}).`,
    links: "Links",
    docs: "Docs",
    otherDemo: (framework: string) => `${framework} Demo`,
    options: "Demo options",
    language: "Language",
    longItems: "Long items",
    durationBar: "Card + duration bar",
    repeat: "Repeat in every row",
    columns: "Columns",
    rooms: "Rooms",
    daysAndRooms: "Days × rooms",
    step: "Step",
    minutes: (count: number) => `${count} min`,
    theme: "Theme",
    themes: { default: "Default", neutral: "Astryx Neutral", matcha: "Astryx Matcha", y2k: "Astryx Y2K" },
    density: (count: number) => `Bookings per column: ${count}`,
    collapseEmpty: "Collapse empty ranges",
    preventOverlap: "Prevent overlap",
    pinFirst: "Pin first column",
    now: (time: string) => `Now (${time})`,
    nowStyle: "Now style",
    row: "Row",
    line: "Line",
    clearSelection: (count: number) => `Clear selection (${count})`,
    scrollToNow: "Scroll to now",
    templates: "External draggable templates",
    drop: "External drop:",
    chips: { walkIn: "Walk-in", consult: "Consult" },
    instructions:
      "Ctrl/Cmd+Click or Shift+Click to multi-select. Drag selected cards together, reorder within a cell (Alt+↑/↓), or drop a template.",
    business: "Business hours",
    lunch: "Lunch break",
    overlap: "Overlap blocked",
    queue: "Queue",
    summary: "Summary",
    table: "Studio bookings",
    footer: (meta: ColumnHeaderMeta) =>
      `${meta.itemCount} · ${meta.totalMinutes} min · ${Math.round(meta.occupancy * 100)}%`,
    bookingStatus: { booked: "Booked", "in-progress": "In progress", done: "Done" },
    via: { pointer: "pointer", keyboard: "keyboard" },
    action: { replace: "replace", toggle: "toggle", range: "range", add: "add", clear: "clear", all: "all" },
    edge: { start: "start", end: "end" },
    selected: (count: number, action: string, via: string) => `Selected ${count} (${action}, ${via})`,
    selectionCleared: "Selection cleared",
    collapsedRange: (range: string, expanded: boolean) => `${expanded ? "Expanded" : "Collapsed"} range ${range}`,
    clicked: (title: string, range: string, status: string) => `Clicked ${title} — ${range} (${status})`,
    doubleClicked: (title: string, range: string) => `Double-clicked ${title} (${range})`,
    columnResized: (column: string, width: number, via: string) => `Resized ${column} to ${width}px (${via})`,
    columnMoved: (column: string, position: number, via: string) => `Moved column ${column} to #${position} (${via})`,
    header: (column: string, meta: ColumnHeaderMeta) =>
      `${column}: ${meta.itemCount} bookings, ${meta.totalMinutes} min, ${Math.round(meta.occupancy * 100)}%, ${meta.hiddenBars} hidden bars`,
    itemMoved: (title: string, column: string, range: string) => `Moved ${title} to ${column} at ${range}`,
    itemsMoved: (count: number, column: string, range: string, via: string) =>
      `Moved ${count} items (primary → ${column}, ${range}, ${via})`,
    itemResized: (title: string, range: string, edge: string) => `Resized ${title} to ${range} (${edge})`,
    itemReordered: (title: string, position: number, via: string) => `Reordered ${title} to #${position} (${via})`,
    movedToQueue: (title: string, column: string, via: string) => `Moved ${title} to the queue (${column}, ${via})`,
    scheduled: (title: string, column: string, range: string) => `Scheduled ${title} in ${column} at ${range}`,
    queueMoved: (title: string, column: string, position: number) => `Queue: moved ${title} to ${column} #${position}`,
    newBooking: (number: number) => `New booking #${number}`,
    created: (title: string, column: string, range: string) => `Created ${title} in ${column} at ${range}`,
    dropped: (title: string, column: string, range: string) => `Dropped “${title}” in ${column} at ${range}`,
  },
  ko: {
    heading: "elastic-timetable 데모",
    title: (framework: string) => `elastic-timetable — ${framework} 데모`,
    subtitle: (lunch: string) =>
      `예약이 겹치면 모든 열에서 해당 시간 행이 함께 늘어납니다. 예약을 끌어 옮기거나 양 끝에서 시간을 조정하고, 시간 범위를 선택하거나 템플릿을 놓아 보세요. 점심시간(${lunch})에는 예약을 놓을 수 없습니다.`,
    links: "관련 링크",
    docs: "문서",
    otherDemo: (framework: string) => `${framework} 데모`,
    options: "데모 설정",
    language: "언어",
    longItems: "긴 예약 표시",
    durationBar: "카드와 시간 막대",
    repeat: "모든 행에 반복",
    columns: "열 구성",
    rooms: "공간별",
    daysAndRooms: "요일 × 공간",
    step: "시간 간격",
    minutes: (count: number) => `${count}분`,
    theme: "테마",
    themes: { default: "기본", neutral: "Astryx 뉴트럴", matcha: "Astryx 말차", y2k: "Astryx Y2K" },
    density: (count: number) => `열당 예약 수: ${count}건`,
    collapseEmpty: "빈 시간 접기",
    preventOverlap: "예약 겹침 방지",
    pinFirst: "첫 열 고정",
    now: (time: string) => `현재 시각 (${time})`,
    nowStyle: "현재 시각 표시",
    row: "행",
    line: "선",
    clearSelection: (count: number) => `선택 해제 (${count}건)`,
    scrollToNow: "현재 시각으로 이동",
    templates: "끌어 놓을 수 있는 외부 템플릿",
    drop: "외부 템플릿:",
    chips: { walkIn: "현장 방문", consult: "상담" },
    instructions:
      "Ctrl/Cmd+클릭 또는 Shift+클릭으로 여러 예약을 선택하세요. 선택한 카드를 함께 옮기거나, 같은 셀 안에서 순서를 바꾸거나(Alt+↑/↓), 템플릿을 끌어 놓을 수 있습니다.",
    business: "운영 시간",
    lunch: "점심시간",
    overlap: "예약이 겹쳐 놓을 수 없습니다",
    queue: "대기 목록",
    summary: "요약",
    table: "스튜디오 예약",
    footer: (meta: ColumnHeaderMeta) =>
      `${meta.itemCount}건 · ${meta.totalMinutes}분 · ${Math.round(meta.occupancy * 100)}%`,
    bookingStatus: { booked: "예약됨", "in-progress": "진행 중", done: "완료" },
    via: { pointer: "포인터", keyboard: "키보드" },
    action: {
      replace: "선택 교체",
      toggle: "선택 전환",
      range: "범위 선택",
      add: "선택 추가",
      clear: "선택 해제",
      all: "전체 선택",
    },
    edge: { start: "시작", end: "종료" },
    selected: (count: number, action: string, via: string) => `${count}건 선택 (${action}, ${via})`,
    selectionCleared: "선택을 해제했습니다",
    collapsedRange: (range: string, expanded: boolean) => `${range} 구간을 ${expanded ? "펼쳤습니다" : "접었습니다"}`,
    clicked: (title: string, range: string, status: string) => `${title} 클릭 — ${range} (${status})`,
    doubleClicked: (title: string, range: string) => `${title} 두 번 클릭 (${range})`,
    columnResized: (column: string, width: number, via: string) =>
      `${column} 열 너비를 ${width}px로 조정했습니다 (${via})`,
    columnMoved: (column: string, position: number, via: string) =>
      `${column} 열을 ${position}번째로 옮겼습니다 (${via})`,
    header: (column: string, meta: ColumnHeaderMeta) =>
      `${column}: 예약 ${meta.itemCount}건, ${meta.totalMinutes}분, 점유율 ${Math.round(meta.occupancy * 100)}%, 숨긴 막대 ${meta.hiddenBars}개`,
    itemMoved: (title: string, column: string, range: string) => `${title} 예약을 ${column} ${range}(으)로 옮겼습니다`,
    itemsMoved: (count: number, column: string, range: string, via: string) =>
      `예약 ${count}건을 옮겼습니다 (기준 예약 → ${column}, ${range}, ${via})`,
    itemResized: (title: string, range: string, edge: string) =>
      `${title} 예약을 ${range}(으)로 조정했습니다 (${edge} 시각)`,
    itemReordered: (title: string, position: number, via: string) =>
      `${title} 예약을 ${position}번째로 옮겼습니다 (${via})`,
    movedToQueue: (title: string, column: string, via: string) =>
      `${title} 예약을 대기 목록으로 옮겼습니다 (${column}, ${via})`,
    scheduled: (title: string, column: string, range: string) => `${title} 일정을 ${column} ${range}에 배정했습니다`,
    queueMoved: (title: string, column: string, position: number) =>
      `대기 목록의 ${title} 항목을 ${column} ${position}번째로 옮겼습니다`,
    newBooking: (number: number) => `새 예약 #${number}`,
    created: (title: string, column: string, range: string) => `${column} ${range}에 ${title}을(를) 만들었습니다`,
    dropped: (title: string, column: string, range: string) => `${column} ${range}에 ‘${title}’을(를) 추가했습니다`,
  },
};

export type Chip = keyof (typeof copy)["en"]["chips"];

export const locales = {
  en: { ...copy.en, messages: enMessages, time: resolveTimeAdapter(createIntlTimeAdapter("en-US", { hour12: false })) },
  ko: { ...copy.ko, messages: koMessages, time: resolveTimeAdapter(createIntlTimeAdapter("ko-KR", { hour12: false })) },
};

import type { Lang } from "./router";

const en = {
  nav: { docs: "Docs", storybook: "Storybook", github: "GitHub", npm: "npm", other: "한국어", otherLang: "ko" as Lang },
  scheme: { light: "Light", dark: "Dark", system: "Auto", label: "Color scheme" },
  hero: {
    title: "A timetable whose rows grow with the bookings",
    body: "A React component for booking screens. When bookings share a time slot, that row grows in every column and they stack in order. Nothing is squeezed or hidden, and times stay aligned across rooms.",
    start: "Read the docs",
    storybook: "Open Storybook",
  },
  demo: {
    label: "Live example",
    add: "Book another at 09:30",
    reset: "Reset",
    note: (row: string, n: number) =>
      n === 1
        ? `The ${row} row holds one booking per room at most, so it keeps the default height. Drag cards to move them, or their bottom edge to resize.`
        : `The ${row} row is ${n} lines tall in every room, because its busiest room has ${n} bookings there. Drag cards to move them, or their bottom edge to resize.`,
    mode: "Long bookings",
    modeStart: "Card + bar",
    modeRepeat: "Card in every row",
    theme: "Theme",
    clicked: (title: string) => `Clicked: ${title}`,
    moved: (title: string, time: string) =>
      `Moved: ${title} to ${time}. Drag a card to move it, or its bottom edge to resize.`,
    rooms: ["Studio A", "Studio B", "Fitting room"],
    names: ["Kim", "Park", "Cho", "Lee", "Han", "Oh", "Jung", "Kang", "Yoon", "Lim", "Seo", "Shin", "Kwon", "Song"],
    services: ["Profile shoot", "Check-in", "Consult", "Family shoot", "Fitting", "Review", "Product shoot", "Wrap-up"],
  },
  cases: {
    title: "What it handles",
    intro: "Cases a calendar grid does not cover. Each is a numbered rule with tests and a story.",
    items: [
      [
        "Rows grow in every column",
        "Three bookings at 09:00 in one room make that row three lines tall in every room, so empty rooms still line up.",
      ],
      [
        "You set the order in a cell",
        "Cards stack by `order`, then by input order. Starting a few minutes later in the same row does not move a card down.",
      ],
      [
        "Bookings snap to rows",
        "09:07 goes in the 09:00 row. A booking that ends at 09:10 stays out of the 09:10 row. A zero-length reminder still gets a row.",
      ],
      [
        "Long bookings",
        '`mode="start"` draws one card and a bar beside the rows it covers. `mode="repeat"` puts a card in each row.',
      ],
      [
        "Past midnight",
        "The axis can run from 22:00 to 02:00. A 23:30 to 00:30 booking continues in the next day's column.",
      ],
      ["Days × rooms", "Columns nest, such as dates and then rooms."],
      [
        "Bad data throws",
        "Malformed times, duplicate ids and a NaN order throw an error instead of drawing a wrong schedule.",
      ],
      [
        "Large tables",
        "A week of 5-minute rows (12,000+ cells) renders only the part near the viewport. Placement is still CSS Grid, and Ctrl+F finds bookings that are off screen.",
      ],
      [
        "Moving and resizing",
        "Drag cards or use Space and arrow keys to move across rows and columns, or pull the bottom handle to resize, with `canDropItem` and `canDragItem` guards.",
      ],
      [
        "Accessible by default",
        'Uses table and `role="grid"` semantics, roving tabindex navigation, `aria-current="time"`, and live-region drag announcements verified with axe-core.',
      ],
    ] as [string, string][],
    rules: "All layout rules",
  },
  quick: {
    title: "Quick start",
    install: "Install",
    use: "Render",
    needs:
      "React 19, ESM only, TypeScript types included. The layout engine is also on npm by itself as @blueheart0/elastic-timetable.",
  },
  docs: {
    title: "Documentation",
    guide: "Guide",
    contributing: "Contributing",
    desc: {
      api: "Props, keyboard use, large tables, core API.",
      behavior: "Every layout rule, with an id and tests.",
      theming: "CSS variables, dark mode, Astryx themes.",
      customizing: "Single parts, cascade layers, Tailwind, CSS Modules.",
      performance: "Why CSS Grid, with measurements.",
      comparison: "Calendar comparison and React 18 / Vue core guide.",
      storybook: "A story per rule, plus CI browser checks.",
      releasing: "Publishing a version to npm.",
    } as Record<string, string>,
    onThisPage: "On this page",
    edit: "Edit this page on GitHub",
    notFound: "This page does not exist.",
    home: "Go to the home page",
    searchLabel: "Search docs",
    searchPlaceholder: "Search docs…",
    searchEmpty: "No matching docs.",
    pagerLabel: "Document navigation",
    prev: "Previous",
    next: "Next",
  },
  footer: "MIT License. Site built with Astryx.",
};

type Strings = typeof en;

const ko: Strings = {
  nav: { docs: "문서", storybook: "Storybook", github: "GitHub", npm: "npm", other: "English", otherLang: "en" },
  scheme: { light: "라이트", dark: "다크", system: "자동", label: "색상 모드" },
  hero: {
    title: "예약이 몰리면 줄이 늘어나는 시간표",
    body: "예약 화면용 React 컴포넌트입니다. 한 시간대에 예약이 몰리면 그 줄이 모든 열에서 함께 높아지고 예약은 순서대로 쌓입니다. 카드가 좁아지거나 가려지지 않고 방이 달라도 시간이 맞습니다.",
    start: "문서 보기",
    storybook: "Storybook 열기",
  },
  demo: {
    label: "실제 동작",
    add: "09:30에 예약 하나 더",
    reset: "처음으로",
    note: (row: string, n: number) =>
      n === 1
        ? `${row} 줄은 방마다 예약이 1개 이하라서 기본 높이입니다. 카드를 끌어 옮기거나 아래쪽 가장자리를 끌어 길이를 바꿀 수 있습니다.`
        : `${row} 줄은 가장 바쁜 방에 예약이 ${n}개라서 모든 방에서 ${n}칸 높이입니다. 카드를 끌어 옮기거나 아래쪽 가장자리를 끌어 길이를 바꿀 수 있습니다.`,
    mode: "긴 예약",
    modeStart: "카드 + 막대",
    modeRepeat: "줄마다 카드",
    theme: "테마",
    clicked: (title: string) => `클릭: ${title}`,
    moved: (title: string, time: string) =>
      `옮김: ${title}, ${time}. 카드를 끌면 옮기고 아래쪽 가장자리를 끌면 길이가 바뀝니다.`,
    rooms: ["A 스튜디오", "B 스튜디오", "피팅룸"],
    names: ["김", "박", "조", "이", "한", "오", "정", "강", "윤", "임", "서", "신", "권", "송"],
    services: ["프로필 촬영", "접수", "상담", "가족 촬영", "피팅", "검토", "제품 촬영", "마무리"],
  },
  cases: {
    title: "다루는 경우",
    intro: "일반 캘린더 그리드가 다루지 않는 경우입니다. 경우마다 번호 붙은 규칙과 테스트, 스토리가 있습니다.",
    items: [
      [
        "바쁜 줄은 모든 열에서 늘어납니다",
        "한 방의 09:00 예약이 세 개면 그 줄은 모든 방에서 세 칸 높이가 되어 빈 방도 줄이 맞습니다.",
      ],
      [
        "칸 안의 순서는 직접 정합니다",
        "카드는 `order` 순으로 쌓이고 같으면 입력 순서를 따릅니다. 같은 줄 안에서 몇 분 늦게 시작해도 아래로 밀리지 않습니다.",
      ],
      [
        "예약은 줄 단위로 놓입니다",
        "09:07 예약은 09:00 줄에 들어갑니다. 09:10에 끝나는 예약은 09:10 줄에 걸치지 않고 길이가 0인 알림도 줄 하나를 차지합니다.",
      ],
      [
        "여러 줄에 걸친 예약",
        '`mode="start"`는 카드 하나와 걸친 줄 옆의 막대를 그립니다. `mode="repeat"`는 걸친 줄마다 카드를 놓습니다.',
      ],
      [
        "자정을 넘는 예약",
        "시간축을 22:00부터 02:00까지 잡을 수 있습니다. 23:30에 시작해 00:30에 끝나는 예약은 다음 날 열에서 이어집니다.",
      ],
      ["날짜 × 방", "열을 날짜 아래 방처럼 중첩할 수 있습니다."],
      [
        "잘못된 데이터는 오류를 냅니다",
        "형식이 틀린 시간, 중복 id, NaN order는 틀린 일정을 그리지 않고 오류를 냅니다.",
      ],
      [
        "큰 표",
        "5분 단위 일주일(12,000칸 이상)은 화면 근처만 그립니다. 배치는 CSS Grid 그대로이고 그리지 않은 예약도 Ctrl+F로 찾습니다.",
      ],
      [
        "이동과 길이 바꾸기",
        "마우스·터치 드래그나 Space + 방향키로 행과 열 사이를 이동하고 아래쪽 핸들로 길이를 바꿉니다(`canDropItem`·`canDragItem` 지원).",
      ],
      [
        "기본 내장 접근성",
        '표 구조와 `role="grid"`, roving tabindex 방향키 이동, `aria-current="time"`, live region 안내를 갖추고 axe-core로 검증합니다.',
      ],
    ],
    rules: "레이아웃 규칙 전체",
  },
  quick: {
    title: "빠른 시작",
    install: "설치",
    use: "그리기",
    needs:
      "React 19, ESM 전용, TypeScript 타입 포함. 레이아웃 엔진만 @blueheart0/elastic-timetable로 따로 쓸 수도 있습니다.",
  },
  docs: {
    title: "문서",
    guide: "가이드",
    contributing: "기여하기",
    desc: {
      api: "prop, 키보드 사용, 큰 표, core API",
      behavior: "모든 레이아웃 규칙. 규칙마다 id와 테스트가 있습니다.",
      theming: "CSS 변수, 다크 모드, Astryx 테마",
      customizing: "부분별 스타일, cascade layer, Tailwind, CSS Modules",
      performance: "CSS Grid로 배치하는 이유(측정 결과)",
      comparison: "캘린더 라이브러리 비교와 React 18 / Vue 코어 가이드",
      storybook: "규칙별 스토리와 CI 브라우저 검사",
      releasing: "npm 배포 방법",
    },
    onThisPage: "이 페이지 목차",
    edit: "GitHub에서 이 페이지 고치기",
    notFound: "없는 페이지입니다.",
    home: "홈으로 가기",
    searchLabel: "문서 검색",
    searchPlaceholder: "문서 검색…",
    searchEmpty: "일치하는 문서가 없습니다.",
    pagerLabel: "문서 앞뒤 이동",
    prev: "이전",
    next: "다음",
  },
  footer: "MIT 라이선스. 사이트는 Astryx로 만들었습니다.",
};

export function strings(lang: Lang): Strings {
  return lang === "ko" ? ko : en;
}

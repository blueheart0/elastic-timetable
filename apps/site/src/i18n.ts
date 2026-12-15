import type { Lang } from "./router";

const en = {
  nav: { docs: "Docs", storybook: "Storybook", github: "GitHub", npm: "npm", other: "한국어", otherLang: "ko" as Lang },
  scheme: { light: "Light", dark: "Dark", system: "Auto", label: "Color scheme" },
  hero: {
    title: "A timetable whose rows grow instead of squeezing",
    body: "When several bookings fall into the same time slot, that row gets taller, in every column at once, and the bookings stack in order. Every card stays full width and readable, and times stay aligned across rooms.",
    start: "Read the docs",
    storybook: "Open Storybook",
  },
  demo: {
    label: "Live example",
    add: "Book another at 09:30",
    reset: "Reset",
    note: (row: string, n: number) =>
      n === 1
        ? `The ${row} row holds one booking per room at most, so it keeps the default height.`
        : `The ${row} row is ${n} lines tall in every room, because its busiest room has ${n} bookings there.`,
    mode: "Long bookings",
    modeStart: "Card + bar",
    modeRepeat: "Card in every row",
    theme: "Theme",
    clicked: (title: string) => `Clicked: ${title}`,
    rooms: ["Studio A", "Studio B", "Fitting room"],
    names: ["Kim", "Park", "Cho", "Lee", "Han", "Oh", "Jung", "Kang", "Yoon", "Lim", "Seo", "Shin", "Kwon", "Song"],
    services: ["Profile shoot", "Check-in", "Consult", "Family shoot", "Fitting", "Review", "Product shoot", "Wrap-up"],
  },
  cases: {
    title: "Made for booking screens, not calendars",
    intro:
      "elastic-timetable comes from front-desk screens where many short appointments pile up on the same rooms at the same minutes. These are the cases it handles that a calendar does not. Each is a numbered rule with tests and a story.",
    items: [
      [
        "Busy rows grow in every column",
        "Three bookings at 09:00 in one room make that row three lines tall in every room, so an empty room still lines up with a busy one.",
      ],
      [
        "The order inside a cell is yours",
        "Cards are ordered by `order`, such as registration order, then input order. A later start inside the row does not reorder them.",
      ],
      [
        "Items snap to rows",
        "A booking at 09:07 sits in the 09:00 row. One that ends at 09:10 does not touch the 09:10 row. A zero-length reminder still gets a row.",
      ],
      [
        "Long items: a card and a bar, or a card in every row",
        '`mode="start"` draws one card and a thin bar over the rows it covers. `mode="repeat"` repeats the card in each row.',
      ],
      [
        "Overnight bookings",
        "An axis can run from 22:00 to 02:00. A 23:30–00:30 booking is overnight, not an error, and continues in the next day's column.",
      ],
      [
        "Days × rooms",
        "Columns nest, such as dates and then rooms. The date of a booking comes from its column, not from its time.",
      ],
      [
        "Bad data fails loudly",
        "Malformed times, duplicate ids and a NaN order throw instead of drawing a wrong schedule.",
      ],
      [
        "A week of 5-minute rows",
        "Over 12,000 cells render only near the viewport, still placed by CSS Grid, and Ctrl+F still finds bookings that are not rendered.",
      ],
    ] as [string, string][],
    rules: "All layout rules",
  },
  quick: {
    title: "Quick start",
    install: "Install",
    use: "Render",
    needs:
      "Needs React 19. ESM only, with TypeScript types. The layout engine is also published on its own as @blueheart0/elastic-timetable for other frameworks.",
  },
  docs: {
    title: "Documentation",
    guide: "Guide",
    contributing: "Contributing",
    desc: {
      api: "Every prop, keyboard use, large tables and the core API.",
      behavior: "The exact layout rules, each with an id and tests.",
      theming: "CSS variables, dark mode and the Astryx themes.",
      customizing: "Style single parts, cascade layers, Tailwind, CSS Modules.",
      performance: "Why placement is CSS Grid, measured, and how big tables stay fast.",
      storybook: "Stories for every rule and the browser checks run in CI.",
      releasing: "How a version is published to npm.",
    } as Record<string, string>,
    onThisPage: "On this page",
    edit: "Edit this page on GitHub",
    notFound: "This page does not exist.",
    home: "Go to the home page",
  },
  footer: "MIT License. Site built with Astryx.",
};

type Strings = typeof en;

const ko: Strings = {
  nav: { docs: "문서", storybook: "Storybook", github: "GitHub", npm: "npm", other: "English", otherLang: "en" },
  scheme: { light: "라이트", dark: "다크", system: "자동", label: "색상 모드" },
  hero: {
    title: "줄이 좁아지는 대신 늘어나는 시간표",
    body: "같은 시간 줄에 예약이 여러 개 들어오면 그 줄이 모든 열에서 함께 높아지고, 예약은 순서대로 쌓입니다. 카드는 항상 전체 폭이라 읽기 쉽고, 방이 달라도 시간이 가로로 맞습니다.",
    start: "문서 보기",
    storybook: "Storybook 열기",
  },
  demo: {
    label: "실제 동작",
    add: "09:30에 예약 하나 더",
    reset: "처음으로",
    note: (row: string, n: number) =>
      n === 1
        ? `${row} 줄은 방마다 예약이 1개 이하라서 기본 높이입니다.`
        : `${row} 줄은 가장 바쁜 방에 예약이 ${n}개라서, 모든 방에서 ${n}칸 높이입니다.`,
    mode: "긴 예약",
    modeStart: "카드 + 막대",
    modeRepeat: "줄마다 카드",
    theme: "테마",
    clicked: (title: string) => `클릭: ${title}`,
    rooms: ["A 스튜디오", "B 스튜디오", "피팅룸"],
    names: ["김", "박", "조", "이", "한", "오", "정", "강", "윤", "임", "서", "신", "권", "송"],
    services: ["프로필 촬영", "접수", "상담", "가족 촬영", "피팅", "검토", "제품 촬영", "마무리"],
  },
  cases: {
    title: "캘린더가 아니라 예약 화면을 위해",
    intro:
      "elastic-timetable은 같은 방, 같은 시각에 짧은 예약이 몰리는 접수 화면에서 나왔습니다. 아래는 일반 캘린더가 다루지 않는 경우들입니다. 각각 번호가 붙은 규칙이고, 테스트와 스토리가 있습니다.",
    items: [
      [
        "바쁜 줄은 모든 열에서 늘어남",
        "한 방의 09:00에 예약이 세 개면 그 줄이 모든 방에서 세 칸 높이가 됩니다. 빈 방도 바쁜 방과 줄이 맞습니다.",
      ],
      [
        "칸 안의 순서는 직접 정함",
        "카드는 `order`(예: 접수 순서), 그다음 입력 순서로 쌓입니다. 줄 안에서 늦게 시작해도 순서가 바뀌지 않습니다.",
      ],
      [
        "항목은 줄에 맞춰짐",
        "09:07 예약은 09:00 줄에 놓입니다. 09:10에 끝나는 예약은 09:10 줄에 걸치지 않고, 길이 0인 알림도 줄을 하나 차지합니다.",
      ],
      [
        "긴 항목: 카드와 막대, 또는 줄마다 카드",
        '`mode="start"`는 카드 하나와 걸친 줄의 얇은 막대를, `mode="repeat"`는 줄마다 카드를 그립니다.',
      ],
      [
        "자정을 넘는 예약",
        "시간축을 22:00부터 02:00까지 둘 수 있습니다. 23:30–00:30 예약은 오류가 아니라 밤샘 예약이고, 다음 날 열에서 이어집니다.",
      ],
      ["날짜 × 방", "열을 날짜 아래 방처럼 중첩할 수 있습니다. 예약의 날짜는 시간이 아니라 열에서 정해집니다."],
      ["잘못된 데이터는 바로 실패", "형식이 틀린 시간, 중복 id, NaN order는 틀린 일정을 그리지 않고 오류를 냅니다."],
      [
        "5분 단위 일주일",
        "12,000칸이 넘어도 화면 근처만 그리고, 배치는 그대로 CSS Grid이며, Ctrl+F로 그리지 않은 예약도 찾습니다.",
      ],
    ],
    rules: "레이아웃 규칙 전체",
  },
  quick: {
    title: "빠른 시작",
    install: "설치",
    use: "그리기",
    needs:
      "React 19가 필요합니다. ESM 전용이고 TypeScript 타입이 들어 있습니다. 다른 프레임워크용으로 레이아웃 엔진만 @blueheart0/elastic-timetable로도 배포합니다.",
  },
  docs: {
    title: "문서",
    guide: "가이드",
    contributing: "기여하기",
    desc: {
      api: "모든 prop, 키보드 사용, 큰 표, core API",
      behavior: "정확한 레이아웃 규칙. 규칙마다 id와 테스트가 있습니다.",
      theming: "CSS 변수, 다크 모드, Astryx 테마",
      customizing: "부분별 스타일, cascade layer, Tailwind, CSS Modules",
      performance: "배치를 CSS Grid로 하는 이유(측정 결과)와 큰 표를 빠르게 유지하는 방법",
      storybook: "규칙별 스토리와 CI에서 도는 브라우저 검사",
      releasing: "npm에 버전을 배포하는 방법",
    },
    onThisPage: "이 페이지 목차",
    edit: "GitHub에서 이 페이지 고치기",
    notFound: "없는 페이지입니다.",
    home: "홈으로 가기",
  },
  footer: "MIT 라이선스. 사이트는 Astryx로 만들었습니다.",
};

export function strings(lang: Lang): Strings {
  return lang === "ko" ? ko : en;
}

import type { Lang } from "./router";

const en = {
  nav: { docs: "Docs", storybook: "Storybook", github: "GitHub", npm: "npm", other: "한국어", otherLang: "ko" as Lang },
  scheme: { light: "Light", dark: "Dark", system: "Auto", label: "Color scheme" },
  hero: {
    title: "A timetable whose rows grow when bookings pile up",
    body: "When several bookings fall into one time slot, that row gets taller in every column and the bookings stack in order. Cards keep their full width, and the times still line up across rooms.",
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
    moved: (title: string, time: string) =>
      `Moved: ${title} to ${time}. Drag a card to move it, or its bottom edge to resize.`,
    rooms: ["Studio A", "Studio B", "Fitting room"],
    names: ["Kim", "Park", "Cho", "Lee", "Han", "Oh", "Jung", "Kang", "Yoon", "Lim", "Seo", "Shin", "Kwon", "Song"],
    services: ["Profile shoot", "Check-in", "Consult", "Family shoot", "Fitting", "Review", "Product shoot", "Wrap-up"],
  },
  cases: {
    title: "What it handles",
    intro:
      "The library comes from front-desk screens where many short appointments land on the same rooms at the same minutes. These are the cases it handles that a calendar does not. Each one is a numbered rule with tests and a story.",
    items: [
      [
        "Busy rows grow in every column",
        "Three bookings at 09:00 in one room make that row three lines tall in every room, so an empty room still lines up with the busy one.",
      ],
      [
        "You set the order inside a cell",
        "Cards follow `order` (registration order, say), then input order. Starting a few minutes later inside the row does not move a card down.",
      ],
      [
        "Bookings snap to rows",
        "A booking at 09:07 goes in the 09:00 row. One that ends at 09:10 stays out of the 09:10 row, and a zero-length reminder still gets a row.",
      ],
      [
        "Long bookings",
        '`mode="start"` draws one card and a thin bar beside the rows it covers. `mode="repeat"` puts a card in each of those rows.',
      ],
      [
        "Overnight bookings",
        "The axis can run from 22:00 to 02:00. A booking from 23:30 to 00:30 is treated as overnight and continues in the next day's column.",
      ],
      ["Days × rooms", "Columns can nest, such as dates and then rooms. A booking takes its date from its column."],
      [
        "Bad data throws",
        "Malformed times, duplicate ids and a NaN order throw an error instead of drawing a wrong schedule.",
      ],
      [
        "A week of 5-minute rows",
        "With over 12,000 cells, only the part near the viewport is rendered. Placement is still CSS Grid, and Ctrl+F still finds bookings that are off screen.",
      ],
    ] as [string, string][],
    rules: "All layout rules",
  },
  quick: {
    title: "Quick start",
    install: "Install",
    use: "Render",
    needs:
      "Needs React 19. ESM only, with TypeScript types. For other frameworks, the layout engine is published on its own as @blueheart0/elastic-timetable.",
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
    title: "예약이 몰리면 줄이 늘어나는 시간표",
    body: "한 시간 줄에 예약이 여러 개 들어오면 그 줄이 모든 열에서 함께 높아지고 예약은 순서대로 쌓입니다. 카드는 폭이 줄지 않고 방이 달라도 시간이 가로로 맞습니다.",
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
        : `${row} 줄은 가장 바쁜 방에 예약이 ${n}개라서 모든 방에서 ${n}칸 높이입니다.`,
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
    intro:
      "같은 방, 같은 시각에 짧은 예약이 몰리는 접수 화면에서 나온 라이브러리입니다. 아래는 일반 캘린더가 다루지 않는 경우입니다. 경우마다 번호 붙은 규칙과 테스트, 스토리가 있습니다.",
    items: [
      [
        "바쁜 줄은 모든 열에서 늘어납니다",
        "한 방의 09:00 예약이 세 개면 그 줄은 모든 방에서 세 칸 높이가 됩니다. 그래서 빈 방도 바쁜 방과 줄이 맞습니다.",
      ],
      [
        "칸 안의 순서는 직접 정합니다",
        "카드는 `order`(예: 접수 순서) 순으로 쌓이고 `order`가 같으면 입력 순서를 따릅니다. 같은 줄 안에서 몇 분 늦게 시작해도 아래로 밀리지 않습니다.",
      ],
      [
        "예약은 줄 단위로 놓입니다",
        "09:07 예약은 09:00 줄에 들어갑니다. 09:10에 끝나는 예약은 09:10 줄에 걸치지 않고 길이가 0인 알림도 줄 하나를 차지합니다.",
      ],
      [
        "여러 줄에 걸친 예약",
        '`mode="start"`는 카드 하나와 걸친 줄 옆의 얇은 막대를 그립니다. `mode="repeat"`는 걸친 줄마다 카드를 놓습니다.',
      ],
      [
        "자정을 넘는 예약",
        "시간축을 22:00부터 02:00까지 잡을 수 있습니다. 23:30에 시작해 00:30에 끝나는 예약은 다음 날 열에서 이어집니다.",
      ],
      ["날짜 × 방", "열을 날짜 아래 방처럼 중첩할 수 있습니다. 예약의 날짜는 그 예약이 놓인 열에서 정해집니다."],
      [
        "잘못된 데이터는 오류를 냅니다",
        "형식이 틀린 시간, 중복 id, NaN order가 들어오면 틀린 일정을 그리지 않고 오류를 냅니다.",
      ],
      [
        "5분 단위 일주일",
        "12,000칸이 넘으면 화면 근처만 그립니다. 배치는 그대로 CSS Grid이고 그리지 않은 예약도 Ctrl+F로 찾을 수 있습니다.",
      ],
    ],
    rules: "레이아웃 규칙 전체",
  },
  quick: {
    title: "빠른 시작",
    install: "설치",
    use: "그리기",
    needs:
      "React 19가 필요합니다. ESM 전용이고 TypeScript 타입이 들어 있습니다. 다른 프레임워크에서 쓸 수 있게 레이아웃 엔진만 @blueheart0/elastic-timetable로 따로 배포합니다.",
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

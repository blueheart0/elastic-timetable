import type { Lang } from "./router";

const en = {
  nav: {
    docs: "Docs",
    themeBuilder: "Theme builder",
    storybook: "Storybook",
    github: "GitHub",
    npm: "npm",
    other: "한국어",
    otherLang: "ko" as Lang,
  },
  scheme: { light: "Light", dark: "Dark", system: "Auto", label: "Color scheme" },
  hero: {
    title: "A timetable whose rows grow with the bookings",
    body: "Official React 19, Vue 3.5+, Svelte 5, and Web Component packages for booking screens. When bookings share a time slot, that row grows in every column and they stack in order. Nothing is squeezed or hidden, and times stay aligned across rooms.",
    start: "Read the docs",
    themeBuilder: "Theme builder",
    storybook: "Open Storybook",
    vueDemo: "Vue 3 demo",
    svelteDemo: "Svelte 5 demo",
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
        "09:07 goes in the 09:00 row. A booking ending at 09:10 stays out of the 09:10 row. Zero-length reminders still get a row.",
      ],
      [
        "Long bookings & bar lanes",
        '`mode="start"` draws one card and a bar capped by `maxBarLanes`. `mode="repeat"` places a card in every row it covers.',
      ],
      [
        "Past midnight & nested columns",
        "Axes can run from 22:00 to 02:00 and cross into the next day. Nest columns like days × rooms with per-column widths.",
      ],
      [
        "Bad data throws",
        "Malformed times, duplicate ids and a `NaN` order throw an error instead of drawing a wrong schedule.",
      ],
      [
        "Large tables & scrolling",
        "A week of 5-minute rows (12,000+ cells) virtualizes off-screen rows while keeping CSS Grid, Ctrl+F and imperative scrolling.",
      ],
      [
        "Editing & guard rails",
        "Move, resize both edges, reorder within a cell, use sticky pinned queues, draw background bands, collapse empty ranges, show a proportional now line, select ranges, drop external items, and enforce `isCellDisabled` with refusal reasons.",
      ],
      [
        "Accessible, RTL & print-ready",
        '`role="grid"` semantics, roving tabindex, `aria-current="time"`, live-region updates, RTL layout, print styles, `prefers-contrast: more`/`forced-colors` support, sticky-safe focus scrolling and axe-core checks.',
      ],
      [
        "Buffers & padding",
        "`bufferBefore` and `bufferAfter` reserve minutes before and after an item. Slots and ICS/CSV export respect these buffers; `X-ET-BUFFER-BEFORE` / `X-ET-BUFFER-AFTER` headers appear in ICS output.",
        "`bufferBefore`과 `bufferAfter`는 일정 전·후 여분 분을 예약합니다. 슬롯 찾기와 ICS/CSV 내보내기가 이러한 버퍼를 존중하며, ICS 출력에 `X-ET-BUFFER-BEFORE` / `X-ET-BUFFER-AFTER` 헤더가 포함됩니다.",
      ],
      [
        "Linked bookings (`groupId`)",
        "Items sharing the same `groupId` are highlighted together across columns/rows via `.et-card--linked` / `.et-bar--linked`. Useful for multi-step or split reservations.",
        "같은 `groupId`를 가진 아이템은 `.et-card--linked` / `.et-bar--linked`로 열/행 전반에 강조 표시됩니다. 다단계 또는 분할 예약에 유용합니다.",
      ],
      [
        "Collapsible column groups",
        "Set `collapsible` on a column definition and control state with `defaultCollapsedGroupIds` / `onCollapsedGroupIdsChange`. Collapsed groups render as summary rows with `aria-expanded`.",
        "열 정의에 `collapsible` 을 설정하고 `defaultCollapsedGroupIds` / `onCollapsedGroupIdsChange` 로 상태를 제어합니다. 접힌 그룹은 `aria-expanded` 가 달린 요약 행으로 렌더링됩니다.",
      ],
      [
        "Responsive presets",
        "`responsive='snap'` aligns columns during horizontal scrolling in a `.et-snap-scroller` wrapper. `responsive='compact'` uses smaller default time-axis and column widths, cell padding, and text on viewports up to 640 px wide.",
        "`responsive='snap'`은 `.et-snap-scroller` 래퍼에서 가로로 스크롤할 때 열을 시작점에 맞춥니다. `responsive='compact'`는 뷰포트가 640px 이하일 때 시간 축 너비, 열 최소 너비, 셀 여백, 글자 크기의 기본값을 줄입니다.",
      ],
      [
        "findAvailableSlots",
        "Imperatively find conflict-free slots of a given duration with `findAvailableSlots`. Supports `includeBuffers`, `columnIds`, `maxOverlap`, `blockedKinds`, and `isCellDisabled` filtering.",
        "Imperatively `findAvailableSlots` 로 주어진 지속 시간의 충돌 없는 슬롯을 찾습니다. `includeBuffers`, `columnIds`, `maxOverlap`, `blockedKinds`, `isCellDisabled` 필터링을 지원합니다.",
      ],
      [
        "ICS & CSV export",
        "Serialize items to RFC 5545 iCalendar (`exportToIcs`) or RFC 4180 CSV (`exportToCsv`). Includes `bufferBefore`/`bufferAfter` in ICS (`X-ET-BUFFER-BEFORE`/`X-ET-BUFFER-AFTER`) and custom extra columns in CSV.",
        "RFC 5545 iCalendar (`exportToIcs`) 또는 RFC 4180 CSV (`exportToCsv`) 로 일정을 직렬화합니다. ICS에 `bufferBefore`/`bufferAfter` (`X-ET-BUFFER-BEFORE`/`X-ET-BUFFER-AFTER`) 포함 및 CSV에 커스텀 추가 열 지원.",
      ],
    ] as [string, string][],
    rules: "Read all layout rules →",
  },
  quick: {
    title: "Quick start",
    install: "Install",
    use: "Render",
    frameworkLabel: "Framework",
    needs:
      "React 19, Vue 3.5+, Svelte 5, and Web Component (`@blueheart0/elastic-timetable-wc`) packages share the same spec, CSS, and TypeScript types (ESM only). The layout engine and DOM controllers are also on npm as `@blueheart0/elastic-timetable`. Features in v0.8.0: `bufferBefore`/`bufferAfter` padding, `groupId` for linked bookings, `collapsible` column groups, `responsive='snap'`/`'compact'` presets, `findAvailableSlots`, and ICS/CSV export (`@blueheart0/elastic-timetable/export`).",
    guideLink: "Compare React, Vue & Svelte →",
    vueDemo: "Open Vue 3 live demo →",
    svelteDemo: "Open Svelte 5 live demo →",
  },
  docs: {
    title: "Documentation",
    guide: "Guide",
    contributing: "Contributing",
    navTitle: {
      api: "Component API",
      frameworks: "Frameworks",
      behavior: "Layout behavior",
      theming: "Theming & dark mode",
      customizing: "Customizing styles",
      performance: "Performance",
      comparison: "Comparison",
      storybook: "Storybook",
      releasing: "Releasing",
    } as Record<string, string>,
    desc: {
      api: "Props, keyboard & a11y, move & resize, core API.",
      frameworks: "React 19, Vue 3.5+, and Svelte 5 setup, examples, and differences.",
      behavior: "Numbered layout rules (R1–V18) backed by tests and stories.",
      theming: "--et-* CSS variables, light/dark mode, Astryx themes.",
      customizing: "Public selectors, style recipes, @layer, Tailwind, CSS Modules.",
      performance: "CSS Grid benchmarks, 2D virtualization, and Ctrl+F.",
      comparison: "Calendar library comparison and framework guide.",
      storybook: "Rule & showcase stories plus CI browser verification.",
      releasing: "5-package npm release flow and GitHub Pages deploy.",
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
    menuOpen: "Docs & search",
    menuClose: "Hide docs & search",
  },
  footer: "MIT License. Site built with Astryx.",
};

type Strings = typeof en;

const ko: Strings = {
  nav: {
    docs: "문서",
    themeBuilder: "테마 빌더",
    storybook: "Storybook",
    github: "GitHub",
    npm: "npm",
    other: "English",
    otherLang: "en",
  },
  scheme: { light: "라이트", dark: "다크", system: "자동", label: "색상 모드" },
  hero: {
    title: "예약이 몰리면 행이 늘어나는 시간표",
    body: "예약 화면용 React 19 · Vue 3.5+ · Svelte 5 · Web Components 공식 패키지입니다. 한 시간대에 일정이 몰리면 그 행이 모든 열에서 함께 높아지고 카드는 순서대로 쌓입니다. 카드가 좁아지거나 가려지지 않고, 방이 달라도 시간이 정확히 맞습니다.",
    start: "문서 보기",
    themeBuilder: "테마 빌더",
    storybook: "Storybook 열기",
    vueDemo: "Vue 3 데모",
    svelteDemo: "Svelte 5 데모",
  },
  demo: {
    label: "라이브 데모",
    add: "09:30 예약 추가",
    reset: "초기화",
    note: (row: string, n: number) =>
      n === 1
        ? `${row} 행은 방마다 일정이 1개 이하라 기본 높이입니다. 카드를 끌어 옮기거나 아래쪽 가장자리를 끌어 리사이즈할 수 있습니다.`
        : `${row} 행은 가장 바쁜 방에 일정이 ${n}개라 모든 방에서 ${n}줄 높이입니다. 카드를 끌어 옮기거나 아래쪽 가장자리를 끌어 리사이즈할 수 있습니다.`,
    mode: "긴 일정",
    modeStart: "카드 + 막대",
    modeRepeat: "행마다 카드",
    theme: "테마",
    clicked: (title: string) => `클릭: ${title}`,
    moved: (title: string, time: string) =>
      `옮김: ${title}, ${time}. 카드를 끌면 이동하고 아래쪽 가장자리를 끌면 리사이즈됩니다.`,
    rooms: ["A 스튜디오", "B 스튜디오", "피팅룸"],
    names: ["김", "박", "조", "이", "한", "오", "정", "강", "윤", "임", "서", "신", "권", "송"],
    services: ["프로필 촬영", "접수", "상담", "가족 촬영", "피팅", "검토", "제품 촬영", "마무리"],
  },
  cases: {
    title: "해결하는 문제",
    intro: "일반 캘린더 그리드가 다루기 어려운 요구사항입니다. 항목마다 규칙 ID와 테스트, 스토리가 있습니다.",
    items: [
      [
        "바쁜 행은 모든 열에서 늘어납니다",
        "한 방의 09:00 일정이 세 개면 그 행은 모든 방에서 세 줄 높이가 되어 빈 방도 시각선이 맞습니다.",
      ],
      [
        "셀 안의 순서는 직접 정합니다",
        "카드는 `order` 순으로 쌓이고 같으면 입력 순서를 따릅니다. 같은 행에서 몇 분 늦게 시작해도 아래로 밀리지 않습니다.",
      ],
      [
        "일정은 행 단위로 놓입니다",
        "09:07 일정은 09:00 행에 들어갑니다. 09:10에 끝나면 다음 행을 침범하지 않고, 길이 0 알림도 행 하나를 차지합니다.",
      ],
      [
        "긴 일정과 막대 레인 제한",
        '`mode="start"`는 카드 하나와 `maxBarLanes`로 제한된 막대를 그립니다. `mode="repeat"`는 걸친 행마다 카드를 놓습니다.',
      ],
      [
        "자정 넘김·중첩 열·열 너비",
        "22:00–02:00처럼 자정을 넘는 시간축과 날짜 × 방 중첩 열, 열별 개별 너비를 지원합니다.",
      ],
      [
        "잘못된 데이터는 오류를 냅니다",
        "형식이 틀린 시간, 중복 `id`, `NaN` `order`는 잘못된 시간표를 그리지 않고 즉시 오류를 던집니다.",
      ],
      [
        "큰 표 가상화와 스크롤 이동",
        "5분 단위 일주일(12,000셀 이상)은 화면 근처만 그립니다. CSS Grid 배치·Ctrl+F·명령형 스크롤을 그대로 유지합니다.",
      ],
      [
        "이동·양쪽 리사이즈·재정렬·접기",
        "드래그·키보드 이동, 시작·끝 리사이즈, 같은 셀 재정렬, 상단 고정 대기열, 배경 시간대, 빈 구간 접기, 현재 시각 선, 범위 선택, 외부 드롭, `isCellDisabled` 거부 사유를 지원합니다.",
      ],
      [
        "접근성·RTL·인쇄 기본 지원",
        '`role="grid"`, roving tabindex, `aria-current="time"`, live region 안내, RTL, 인쇄 스타일, `prefers-contrast: more`·`forced-colors` 지원, sticky 대응 포커스 스크롤을 axe-core로 검증합니다.',
      ],
    ],
    rules: "레이아웃 규칙 전체 보기 →",
  },
  quick: {
    title: "빠른 시작",
    install: "설치",
    use: "그리기",
    frameworkLabel: "프레임워크",
    needs:
      "React 19, Vue 3.5+, Svelte 5, Web Component(`@blueheart0/elastic-timetable-wc`) 패키지가 동일한 기능·CSS·TypeScript 타입(ESM 전용)을 공유합니다. 레이아웃 엔진과 DOM 컨트롤러는 `@blueheart0/elastic-timetable` 패키지로 따로 쓸 수 있습니다.",
    guideLink: "React · Vue · Svelte 비교 →",
    vueDemo: "Vue 3 라이브 데모 열기 →",
    svelteDemo: "Svelte 5 라이브 데모 열기 →",
  },
  docs: {
    title: "문서",
    guide: "가이드",
    contributing: "기여하기",
    navTitle: {
      api: "컴포넌트 API",
      frameworks: "Vue · Svelte 가이드",
      behavior: "레이아웃 동작 명세",
      theming: "테마와 다크 모드",
      customizing: "스타일 커스터마이징",
      performance: "렌더링 성능",
      comparison: "라이브러리 비교",
      storybook: "Storybook",
      releasing: "배포하기",
    },
    desc: {
      api: "Props, 키보드·스크린리더, 이동·리사이즈, 코어 API",
      frameworks: "React 19 · Vue 3.5+ · Svelte 5 설치, 예제, 프레임워크별 차이점",
      behavior: "테스트·스토리와 연결된 레이아웃 규칙 명세 (R1–V18)",
      theming: "--et-* CSS 변수, 라이트/다크 모드, Astryx 테마",
      customizing: "공개 선택자, 스타일 레시피, @layer·Tailwind·CSS Modules",
      performance: "CSS Grid 벤치마크와 2D 가상화·Ctrl+F 동작 원리",
      comparison: "주요 캘린더 라이브러리 비교와 프레임워크 선택 가이드",
      storybook: "규칙·쇼케이스 스토리 구성과 CI 실제 브라우저 검증",
      releasing: "npm 5패키지 동시 배포 절차와 GitHub Pages 자동 배포",
    },
    onThisPage: "이 페이지 목차",
    edit: "GitHub에서 이 문서 수정하기",
    notFound: "요청하신 페이지를 찾을 수 없습니다.",
    home: "홈으로 가기",
    searchLabel: "문서 검색",
    searchPlaceholder: "문서 검색…",
    searchEmpty: "일치하는 문서가 없습니다.",
    pagerLabel: "문서 앞뒤 이동",
    prev: "이전",
    next: "다음",
    menuOpen: "문서 목록 · 검색",
    menuClose: "문서 목록 닫기",
  },
  footer: "MIT 라이선스. 사이트는 Astryx로 만들었습니다.",
};

export function strings(lang: Lang): Strings {
  return lang === "ko" ? ko : en;
}

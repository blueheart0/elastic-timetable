# 변경 기록

[English](./CHANGELOG.md)

`@blueheart0/elastic-timetable`와 `@blueheart0/elastic-timetable-react`의 주요 변경 사항을 기록합니다. 두 패키지는 항상 함께,
같은 버전으로 배포합니다.

형식은 [Keep a Changelog](https://keepachangelog.com/ko/1.1.0/)를, 버전은 [유의적 버전](https://semver.org/lang/ko/)을
따릅니다. 0.x 동안에는 마이너 버전(0.**x**.0)에 호환되지 않는 변경이 들어갈 수 있고, 그런 변경은 **Breaking**
항목에 적습니다.

## [Unreleased]

## [0.1.0] - unreleased

첫 공개 버전입니다.

### Added

#### `@blueheart0/elastic-timetable`

- `computeLayout(items, columns, options)`: 고정 간격의 행이 가장 바쁜 칸에 맞춰 늘어나고, 같은 행의 모든 열이 함께
  늘어납니다. `rows`, `placements`(카드와 진행 막대), 이유가 붙은 `skipped` 항목을 돌려줍니다.
- 칸 안의 쌓기 순서: `order`, 그다음 입력 순서.
- 여러 행에 걸친 항목의 두 가지 모드: `"start"`(카드 하나 + 진행 막대)와 `"repeat"`(걸친 모든 행에 카드 반복).
- 날짜 × 방 같은 중첩 열과 여러 단계 헤더 칸(`flattenColumns`).
- 자정을 넘는 일정은 다음 날 열로 이어집니다(`nextDayColumns`, `nextDayColumn` 옵션). 문자열 시간축은 자정을 넘을 수
  있습니다.
- 분, `"HH:mm"`, ISO 문자열, `Date`, `Temporal` 객체로 시간 입력(`toMinutes`, `formatMinutes`).
- 입력 검증: 잘못된 시간, 중복된 항목 id, 유한하지 않은 `order`는 설명이 붙은 오류를 던집니다.
- 의존성 없음, ESM 전용, TypeScript 타입과 source map 포함.

#### `@blueheart0/elastic-timetable-react`

- CSS Grid로 카드를 배치하는 `<ElasticTimetable>` 컴포넌트(React 19)와 `--et-*` CSS 변수, 라이트/다크 테마를 담은
  `styles.css`.
- 테마 인터페이스([docs/theming.ko.md](./docs/theming.ko.md)): `.et`나 어느 부모에든 설정할 수 있는 공개 `--et-*`
  CSS 변수. 다크 모드는 기본으로 OS를 따르고, 클래스 `et--light` / `et--dark`나 부모의 `--et-color-scheme`으로
  고릅니다. 기본 색은 `light-dark()` 쌍이며 두 팔레트 모두 axe 색 대비 검사를 통과합니다.
- Astryx(MIT)에서 가져온 opt-in 테마: `themes/astryx.css`(클래스 `et-theme-astryx`)는 모든 `--et-*` 변수를
  Astryx 토큰에 연결하고, `themes/astryx-neutral.css`, `themes/astryx-y2k.css`, `themes/astryx-matcha.css`는
  Astryx 테마 패키지에서 생성한 프리셋입니다. 각각 라이트/다크 지원.
- 열 제목 글자 색 `--et-header-fg`.
- 열 제목 정렬 `--et-header-align`, 카드 글자 굵기 `--et-card-font-weight`, 카드 그림자 `--et-card-shadow`(그림자나 안쪽 강조 띠, 자리를 차지하지 않음).
- `itemClassName` prop: 항목의 카드와 기간 막대에 붙일 클래스(예: 종류).
- 스타일 커스터마이징 안내(`docs/customizing.ko.md`): 고정 클래스 이름과 data 속성, 선택자로 덮어쓰기, cascade layer, Tailwind, CSS Modules. Storybook "Customizing styles", "Style recipes".
- `now` 행 강조(`aria-current="time"`), `renderItem`, `renderTime`, `renderColumnHeader`.
- 접근성: 표 구조. `onItemClick` / `onCellClick`이 있으면 탭 한 번으로 들어가는 `role="grid"`가 되고 방향키,
  Home/End, Ctrl+Home/End, Page Up/Down으로 이동합니다. 이름이 붙은 칸 버튼(`getCellLabel`), 스크린리더용 시간 범위,
  열을 합쳐 덮는 묶음 헤더. 실제 브라우저에서 axe-core로 검사합니다.
- 큰 표의 행·열 가상화(`virtualize`, 본문 셀 1,500개부터 자동). 배치는 그대로 CSS Grid가 하고, 실제로 잰 행 높이로
  스크롤바를 보정합니다.
- 페이지 내 찾기(Ctrl+F)가 그려지지 않은 항목도 찾습니다(`findInPage`, `getItemText`).

[Unreleased]: https://github.com/blueheart0/elastic-timetable/commits/main
[0.1.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.1.0

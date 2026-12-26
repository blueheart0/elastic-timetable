# 라이브러리 비교

[English](./comparison.md)

대부분의 캘린더 라이브러리는 고정된 시간축 위에 동시간대 일정을 가로로 나눠 나란히 배치하거나 `+more` 팝오버로 숨깁니다. `elastic-timetable`은 같은 방, 같은 시각에 짧은 일정이 몰리는 예약 화면을 위해 행 높이를 늘려 전폭으로 쌓는 방식을 택했습니다.

![일반 고정축 캘린더(가로 분할·잘림)와 elastic-timetable(행 확장·전폭 스택) 구조 비교](./images/comparison-elastic-vs-fixed-ko.svg)

## 적합한 사용 사례

| 사용 사례                                     | 적합도         | 이유                                                                                      |
| --------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------- |
| 병원·치과·미용실·스튜디오·정비소 접수판       | 적합           | 동시간대 일정이 `order` 순 전폭 스택되고 모든 열의 행 높이가 함께 맞음                    |
| 고밀도 일간·다일간 × 방 시간표                | 적합           | 2D 가상화로 12,000셀 이상에서도 DOM 약 300개 유지 및 `Ctrl+F` 지원; gzip 압축 CSS 약 15KB |
| 키보드·터치 접근성이 중요한 사내 운영 툴      | 적합           | `role="grid"`, roving tabindex, 키보드 편집, RTL, 인쇄, `axe-core` 기본 검증              |
| 월간 달력, 반복 규칙(`RRULE`), 타임존 변환 UI | 다른 도구 권장 | 범위 밖 기능; FullCalendar, Schedule-X, `@event-calendar/core` 권장                       |
| 간트 의존성 및 자원 부하 평준화               | 다른 도구 권장 | Bryntum, DayPilot Pro, DHTMLX 같은 전문 간트·플래너 권장                                  |

> **v0.8.0 기능:** 버퍼 전/후 여 padding, groupId 연결 하이라이트, 접을 수 있는 열 그룹, 반응형 스냅/컴팩트 프리셋, `findAvailableSlots` API, ICS/CSV 내보내기.

## 주요 라이브러리 비교

| 라이브러리                           | 리소스 열             | 겹침 처리               | 드래그·리사이즈                  | 큰 표 · `Ctrl+F`          | 라이선스 / 크기                                                            |
| ------------------------------------ | --------------------- | ----------------------- | -------------------------------- | ------------------------- | -------------------------------------------------------------------------- |
| `elastic-timetable`                  | MIT (다단·열 너비)    | 행 확장 + `order` 스택  | MIT (이동·양끝·재정렬·상단 고정) | 2D 가상화 + `until-found` | MIT (코어 31.4KB, React 16.6KB, Vue 16.4KB, Svelte 14.9KB, WC 17.3KB gzip) |
| FullCalendar v7.1                    | Premium               | 고정축 + 분할 / `+more` | 표준 MIT / 리소스 유료           | 스크롤만 (찾기 없음)      | MIT (순수 React / `temporal-polyfill`) / `$480/년`~                        |
| Schedule-X v4                        | 유료 (Resource)       | 고정축 + 가로 분할      | 유료 (v4 전환)                   | 무한 스크롤 (유료)        | MIT / `€479/년` (`€999` 영구)                                              |
| `react-big-calendar`                 | MIT (`resources`)     | 고정축 + 가로 분할      | MIT (`withDragAndDrop`)          | 가상화 없음               | MIT (localizer·SASS 필요)                                                  |
| MUI X Scheduler v9                   | 유료 확장             | 고정축 + 가로 분할      | Community MIT                    | 지연 로딩 (유료)          | MIT / `$599/dev/년` (beta)                                                 |
| `@event-calendar/core`               | MIT (`Resource`)      | 고정축 + 가로 분할      | MIT (`Interaction`)              | 경량 CSS Grid DOM         | MIT (~39KB Brotli)                                                         |
| Bryntum 8 / DayPilot / Syncfusion 35 | 유료 Pro (Lite: ASL2) | 고정축 위주             | 매우 풍부 (대기열·양끝·검증)     | 유료 티어 제공            | 상용 (Bryntum 8.0, Syncfusion 35 순수 React 지원)                          |

> v0.8.0 비압축 `tsc` 산출물 기준 실측 크기: `@blueheart0/elastic-timetable` `130.6 KB` raw / `31.4 KB` gzip (`./dom`·`./export` 포함 `260.3 KB` raw / `54.7 KB` gzip, `./export` 단독 `6.2 KB` raw / `1.9 KB` gzip), `styles.css` `42.7 KB` raw / `8.2 KB` gzip, `@blueheart0/elastic-timetable-react` `86.7 KB` raw / `16.6 KB` gzip, `@blueheart0/elastic-timetable-vue` `99.2 KB` raw / `16.4 KB` gzip, `@blueheart0/elastic-timetable-svelte` `74.7 KB` raw / `14.9 KB` gzip, `@blueheart0/elastic-timetable-wc` `76.5 KB` raw / `17.3 KB` gzip. 앱 번들러에서 추가 트리셰이킹·축소되며, 다섯 패키지 모두 외부 런타임 의존성이 0이고 동일한 기능(`maxBarLanes`, 거부 사유, `isCellDisabled`, 같은 셀 재정렬, 연동 강조 및 `groupId` 연결 예약, 준비·정리 버퍼, 열 그룹 접기, 모바일 `responsive` 프리셋, `findAvailableSlots`, `./export` ICS/CSV, 상단 고정 `pinnedTopItems` 밴드, `backgroundRanges`, `collapseEmptyRanges`, `nowIndicator="line"`, 다중 선택·일괄 이동, 열 고정·푸터·리사이즈·순서 변경, i18n 프리셋·`timeAdapter` DI, `createScheduleHistory`, CSS 모션 토큰, 명령형 스크롤, RTL, 인쇄 스타일)을 공유합니다.

## 지원 프레임워크 및 직접 연동

- **React 19 (`^19.0.0`):** `@blueheart0/elastic-timetable-react` — 제네릭 일반 `ref` prop과 2인자 `useDeferredValue` 사용.
- **Vue 3.5+ (`^3.5.0`):** `@blueheart0/elastic-timetable-vue` — Composition API 및 scoped slots 지원.
- **Svelte 5 (`^5.20.0`):** `@blueheart0/elastic-timetable-svelte` — Runes(`$props`, `$state.raw`) 및 Snippets 지원.
- **Web Components:** `@blueheart0/elastic-timetable-wc` — 프레임워크 무관 Light DOM `<elastic-timetable>` 커스텀 엘리먼트.

설치 방법과 프레임워크별 예제는 [프레임워크 가이드](./frameworks.ko.md)를 참고하세요. React 18, Angular, Solid 또는 순수 DOM/Canvas 환경에서는 프레임워크 의존성이 없는 [`@blueheart0/elastic-timetable`](https://www.npmjs.com/package/@blueheart0/elastic-timetable) (`computeLayout`, `./dom`, `./styles.css`)을 직접 사용할 수 있습니다([코어 직접 쓰기](./api.ko.md#코어-직접-쓰기)).

## 브라우저 지원

| 기능                                  | Chromium | Firefox | Safari             | 미지원 시 동작                      |
| ------------------------------------- | -------- | ------- | ------------------ | ----------------------------------- |
| CSS Grid & subgrid                    | 지원     | 지원    | 지원               | 표준 CSS Grid 트랙 사용             |
| `light-dark()` & `color-mix()`        | 지원     | 지원    | 지원 (17.5+)       | 라이트 16진수 기본값으로 폴백       |
| `hidden="until-found"` (`findInPage`) | 지원     | 최신    | 일반 `hidden` 동작 | 화면 밖 행만 브라우저 찾기에서 제외 |
| `ResizeObserver`                      | 지원     | 지원    | 지원               | 초기 측정은 첫 paint 전에 동기 실행 |

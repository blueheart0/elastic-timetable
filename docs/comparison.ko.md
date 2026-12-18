# 다른 캘린더 라이브러리와 비교

[English](./comparison.md)

대부분의 캘린더 라이브러리는 **고정된 시간축** 위에서 동시간대 예약을 가로로 잘게 쪼개 나란히 배치하거나 `+more` 팝오버로 숨깁니다. `elastic-timetable`은 같은 방, 같은 시각에 짧은 예약이 몰리는 접수 화면을 위해 정반대의 레이아웃을 택했습니다.

## 언제 elastic-timetable이 맞을까?

| 사용 사례                                                 | 적합도                   | 이유                                                                                                                        |
| --------------------------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| 병원·치과·한의원·미용실·스튜디오·정비소 접수판            | **최적**                 | 동시간대 예약이 좁아지지 않고 `order`(접수 순번) 순으로 전폭 쌓이며, 모든 열의 시간 행 높이가 함께 맞아 떨어집니다          |
| 밀도가 높은 일간·다일간 × 방 시간표                       | **최적**                 | 2D 가상화로 12,000칸 이상에서도 DOM ~300개 수준을 유지하고 `Ctrl+F`(`findInPage`)가 동작합니다                              |
| 키보드·터치 접근성이 중요한 사내 운영 툴                  | **최적**                 | `role="grid"` roving tabindex, 키보드 이동·길이 바꾸기, live region 안내, `axe-core` 검증을 기본 제공합니다                 |
| 월간 달력(Month view), 반복 규칙(`RRULE`), 타임존 변환 UI | **다른 라이브러리 권장** | 월간 보기, 반복 규칙 엔진, 타임존 변환 UI는 범위 밖입니다. FullCalendar, Schedule-X, `@event-calendar/core`가 더 적합합니다 |
| 공정 간트(Gantt) 의존성 및 자원 부하 평준화               | **다른 라이브러리 권장** | Bryntum, DayPilot Pro, DHTMLX 같은 전문 간트/플래너를 쓰세요                                                                |

## 주요 라이브러리 비교

| 라이브러리                          | 리소스 열                                       | 동시간대 겹침 처리                                 | 드래그·리사이즈                               | 큰 표 및 `Ctrl+F`                           | 라이선스 및 크기                                                  |
| ----------------------------------- | ----------------------------------------------- | -------------------------------------------------- | --------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------- |
| **elastic-timetable**               | MIT (다단 중첩 헤더 포함)                       | 행 높이가 함께 늘어나고 `order` 순 전폭 스택       | MIT (포인터·터치 길게 누르기·키보드)          | 2D CSS Grid 가상화 + `hidden="until-found"` | **MIT** (unminified 코어 5.9 KB gzip, React 21.3 KB + CSS 4.0 KB) |
| **FullCalendar** (v6/v7)            | 유료 Premium (`resource-timegrid` / `timeline`) | 고정 시간축 + 가로 분할 / `+more` 팝오버           | 표준 무료, 리소스 유료                        | 스크롤 컨테이너 (화면 밖 `Ctrl+F` 미지원)   | Core MIT / Premium `$480/년`~                                     |
| **Schedule-X** (v4)                 | 유료 Premium (`Resource Scheduler`)             | 고정 시간축 + 가로 분할                            | 유료 Premium (v4부터 유료 전환)               | Premium 무한 스크롤                         | Core MIT / Premium `€479/년` 또는 `€999` 영구                     |
| **react-big-calendar**              | MIT (`resources`)                               | 고정 시간축 + 가로 분할                            | MIT (`withDragAndDrop` HOC 수동 설정)         | 가상화 없음                                 | MIT (외부 localizer·SASS 설정 필요)                               |
| **MUI X Scheduler** (v9 beta)       | 타임라인·리소스 확장 유료 Premium               | 고정 시간축 + 가로 분할                            | Community MIT                                 | Premium 데이터소스 지연 로딩                | MIT / Premium `$599/dev/년` (beta)                                |
| **`@event-calendar/core`**          | MIT (`ResourceTimeGrid` / `Timeline`)           | 고정 시간축 + 가로 분할                            | MIT (`Interaction`)                           | CSS Grid 기반 경량 DOM                      | MIT (단독 번들 ~39 KB Brotli)                                     |
| **DayPilot / Bryntum / Mobiscroll** | 주로 유료 Pro (DayPilot Lite는 Apache-2.0)      | 고정 시간축 위주 (일부 Timeline만 auto row height) | 매우 풍부 (대기열·양끝 리사이즈·차단 규칙 등) | 유료 티어 제공                              | 개발자·프로젝트당 유료 라이선스                                   |

> `@blueheart0/elastic-timetable`(원본 `19.2 KB` / gzip `5.9 KB`)과 `@blueheart0/elastic-timetable-react`(원본 `80.6 KB` / gzip `21.3 KB`, `styles.css` gzip `4.0 KB`) 수치는 minify 전 `tsc` 빌드 기준이며, 앱 번들러로 묶으면 더 작아집니다. 두 패키지 모두 런타임 외부 의존성이 0개입니다.

## React 19, React 18 및 다른 프레임워크

`@blueheart0/elastic-timetable-react`는 제네릭 컴포넌트 `<ElasticTimetable<T>>`의 일반 `ref` prop과 첫 화면 지연을 막기 위한 2인자 `useDeferredValue(value, initialValue)` 때문에 **React 19**(`^19.0.0`)를 요구합니다.

**React 18, Vue, Svelte 또는 순수 DOM/Canvas** 환경에서는 프레임워크 의존성이 없는 레이아웃 엔진 [`@blueheart0/elastic-timetable`](https://www.npmjs.com/package/@blueheart0/elastic-timetable) (`computeLayout`, `flattenColumns`, `toMinutes`, `formatMinutes`)을 직접 사용할 수 있습니다. [코어 직접 쓰기](./api.ko.md#코어-직접-쓰기)의 Vanilla JS 예제를 참고하세요.

## 브라우저 지원

| 기능                                       | 최신 Chromium (Chrome/Edge) | Firefox        | Safari / WebKit    | 미지원 시 동작                                                                |
| ------------------------------------------ | --------------------------- | -------------- | ------------------ | ----------------------------------------------------------------------------- |
| CSS Grid & subgrid 배치                    | 지원                        | 지원           | 지원               | 기본 테이블 배치는 표준 CSS Grid 트랙을 사용합니다                            |
| `light-dark()` 및 `color-mix()` 색상       | 지원                        | 지원           | 지원 (17.5+)       | `styles.css`가 `.et`에 라이트 16진수 기본값을 먼저 선언해 안전하게 폴백합니다 |
| `hidden="until-found"` (`findInPage`)      | 지원                        | 최신 버전 지원 | 일반 `hidden` 동작 | 표 동작에는 영향 없으며 화면 밖 행만 브라우저 찾기에서 제외됩니다             |
| `ResizeObserver` (가상화·다단 sticky 헤더) | 지원                        | 지원           | 지원               | 초기 레이아웃 측정은 paint 전에 동기적으로 먼저 실행됩니다                    |

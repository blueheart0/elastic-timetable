# 다른 캘린더 라이브러리와 비교

[English](./comparison.md)

대부분의 캘린더 라이브러리는 **고정된 시간축** 위에서 동시간대 일정을 가로로 쪼개 나란히 놓거나 `+more` 팝오버로 숨깁니다. `elastic-timetable`은 같은 방, 같은 시각에 짧은 일정이 몰리는 접수 화면을 위해 정반대의 레이아웃을 택했습니다.

![일반 고정축 캘린더(가로 분할·잘림)와 elastic-timetable(행 확장·전폭 스택) 구조 비교](./images/comparison-elastic-vs-fixed-ko.svg)

## 언제 elastic-timetable이 맞을까?

| 사용 사례                                     | 적합도                   | 이유                                                                         |
| --------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------- |
| 병원·치과·미용실·스튜디오·정비소 접수판       | **최적**                 | 동시간대 일정이 `order` 순 전폭 스택되고 모든 열의 행 높이가 함께 맞음       |
| 고밀도 일간·다일간 × 방 시간표                | **최적**                 | 2D 가상화로 12,000셀 이상에서도 DOM ~300개 유지 및 `Ctrl+F` 지원             |
| 키보드·터치 접근성이 중요한 사내 운영 툴      | **최적**                 | `role="grid"`, roving tabindex, 키보드 편집, RTL, 인쇄, `axe-core` 기본 검증 |
| 월간 달력, 반복 규칙(`RRULE`), 타임존 변환 UI | **다른 라이브러리 권장** | 범위 밖 기능; FullCalendar, Schedule-X, `@event-calendar/core` 권장          |
| 간트 의존성 및 자원 부하 평준화               | **다른 라이브러리 권장** | Bryntum, DayPilot Pro, DHTMLX 같은 전문 간트·플래너 권장                     |

## 주요 라이브러리 비교

| 라이브러리                 | 리소스 열             | 겹침 처리               | 드래그·리사이즈                    | 큰 표 · `Ctrl+F`          | 라이선스 / 크기                    |
| -------------------------- | --------------------- | ----------------------- | ---------------------------------- | ------------------------- | ---------------------------------- |
| **elastic-timetable**      | MIT (다단·열 너비)    | 행 확장 + `order` 스택  | MIT (이동·양끝 리사이즈·범위·외부) | 2D 가상화 + `until-found` | **MIT** (코어 5.9KB, React 21.3KB) |
| **FullCalendar** v6/v7     | Premium               | 고정축 + 분할 / `+more` | 표준 MIT / 리소스 유료             | 스크롤만 (찾기 없음)      | MIT / `$480/년`~                   |
| **Schedule-X** v4          | 유료 (Resource)       | 고정축 + 가로 분할      | 유료 (v4 전환)                     | 무한 스크롤 (유료)        | MIT / `€479/년` (`€999` 영구)      |
| **react-big-calendar**     | MIT (`resources`)     | 고정축 + 가로 분할      | MIT (`withDragAndDrop`)            | 가상화 없음               | MIT (localizer·SASS 필요)          |
| **MUI X Scheduler** v9     | 유료 확장             | 고정축 + 가로 분할      | Community MIT                      | 지연 로딩 (유료)          | MIT / `$599/dev/년` (beta)         |
| **`@event-calendar/core`** | MIT (`Resource`)      | 고정축 + 가로 분할      | MIT (`Interaction`)                | 경량 CSS Grid DOM         | MIT (~39KB Brotli)                 |
| **DayPilot / Bryntum**     | 유료 Pro (Lite: ASL2) | 고정축 위주             | 매우 풍부 (대기열·양끝·검증)       | 유료 티어 제공            | 개발자·프로젝트당 유료             |

> `@blueheart0/elastic-timetable`(원본 `19.2 KB` / gzip `5.9 KB`)과 `@blueheart0/elastic-timetable-react`(원본 `80.6 KB` / gzip `21.3 KB`, `styles.css` gzip `4.0 KB`) 수치는 minify 전 `tsc` 빌드 기준이며 앱 번들러로 묶으면 더 작아집니다. 두 패키지 모두 런타임 외부 의존성이 0개이며, 0.3.0부터 `maxBarLanes`, 거부 사유, `isCellDisabled`, 명령형 스크롤, RTL, 인쇄 스타일을 포함합니다.

## React 19, React 18 및 다른 프레임워크

`@blueheart0/elastic-timetable-react`는 제네릭 `<ElasticTimetable<T>>`의 일반 `ref` prop과 첫 화면 지연을 막는 2인자 `useDeferredValue(value, initialValue)` 때문에 **React 19**(`^19.0.0`)를 요구합니다.

**React 18, Vue, Svelte 또는 순수 DOM/Canvas** 환경에서는 프레임워크 의존성이 없는 [`@blueheart0/elastic-timetable`](https://www.npmjs.com/package/@blueheart0/elastic-timetable) (`computeLayout`, `flattenColumns`, `toMinutes`, `formatMinutes`)을 직접 사용할 수 있습니다. [코어 직접 쓰기](./api.ko.md#코어-직접-쓰기) 예제를 참고하세요.

## 브라우저 지원

| 기능                                  | Chromium | Firefox | Safari             | 미지원 시 동작                      |
| ------------------------------------- | -------- | ------- | ------------------ | ----------------------------------- |
| CSS Grid & subgrid                    | 지원     | 지원    | 지원               | 표준 CSS Grid 트랙 사용             |
| `light-dark()` & `color-mix()`        | 지원     | 지원    | 지원 (17.5+)       | 라이트 16진수 기본값으로 안전 폴백  |
| `hidden="until-found"` (`findInPage`) | 지원     | 최신    | 일반 `hidden` 동작 | 화면 밖 행만 브라우저 찾기에서 제외 |
| `ResizeObserver`                      | 지원     | 지원    | 지원               | 초기 측정은 첫 paint 전에 동기 실행 |

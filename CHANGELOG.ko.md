# 변경 기록

[English](./CHANGELOG.md)

`@blueheart0/elastic-timetable`, `@blueheart0/elastic-timetable-react`, `@blueheart0/elastic-timetable-vue`,
`@blueheart0/elastic-timetable-svelte`, `@blueheart0/elastic-timetable-wc`의 주요 변경 사항을 기록합니다. 다섯 패키지는 항상 함께, 같은 버전으로 배포합니다.

형식은 [Keep a Changelog](https://keepachangelog.com/ko/1.1.0/)를, 버전은 [유의적 버전](https://semver.org/lang/ko/)을
따릅니다. 0.x 동안에는 마이너 버전(0.**x**.0)에 호환되지 않는 변경이 들어갈 수 있고, 그런 변경은 **Breaking**
항목에 적습니다.

## [Unreleased]

## [0.8.1] - 2026-12-26

### Changed

- `@blueheart0/elastic-timetable-svelte`는 이제 Svelte `^5.20.0`이 필요합니다(`$props.id()` 사용).
- `exportToCsv`는 기본적으로 문자열의 스프레드시트 수식을 무력화합니다(`sanitizeFormulas`, 기본값 `true`). 음수 숫자는 그대로 유지합니다.

### Added

- 내보내기 옵션 `sanitizeFormulas`(CSV), `axisStart` / `axisEnd`(자정을 넘는 시간 보정), `getUid`(ICS).
- `findAvailableSlots`와 `findOverlappingItems`의 밤샘 이월을 지정하는 `nextDayColumn`.
- Web Component: 상단 고정 API 다섯 가지(`pinnedTopItemClassName`, `getPinnedTopItemText`, `onPinnedTopItemClick`, `onPinnedTopItemDoubleClick`, `onPinnedTopCellClick`)와 `et-pinned-top-item-click`, `et-pinned-top-item-double-click`, `et-pinned-top-cell-click` 이벤트.
- `packages/wc/README.ko.md`.

### Fixed

- **접힌 그룹:** 세로 이동 시 자식 열을 유지하고, 접힌 요약 열로의 드롭과 범위 선택을 거부합니다. 드롭 가드에 `collapsedGroupIds`를 전달하고, 자식 열의 상단 고정 항목과 차단 구간을 유지합니다. `collapsible: true`가 아닌 그룹의 `collapsedGroupIds` 항목은 무시합니다.
- **편집·레이아웃:** 편집 중 레이아웃이 바뀌면 다시 검증합니다. `maxBarLanes: 0`에서도 일정이 차지한 행은 빈 구간으로 접지 않습니다. 유한하지 않은 레이아웃 옵션과 100,000행 초과는 `RangeError`를 던집니다. 열 편집의 `pointerdown` 리스너 중복 누수와 `batch` 안의 이력 `reset` 처리를 고치고, CSS에 전달하는 열 너비를 검증하며, 24시간 일정을 이동해도 길이를 유지합니다.
- **빈 시간·겹침:** `findAvailableSlots`와 `findOverlappingItems`가 밤샘 이월을 반영하고, 누적이 아닌 동시 겹침 수를 스윕 라인으로 셉니다. 자정을 넘는 차단 구간은 배경 구간과 같은 방식으로 처리합니다.
- **내보내기:** 길이가 0인 일정은 `duration=0`(CSV), `DTEND` 생략(ICS)으로 내보냅니다. ICS는 제어 문자를 제거하고 UTF-8 75옥텟에서 줄을 접습니다(RFC 5545).
- **어댑터:** Web Component는 첫 렌더링 예외에서 복구하며, `getItemText` 표시와 `.et-bar--group-linked` 클래스를 다른 어댑터와 맞췄습니다. React·Vue·Svelte는 `parseTime` prop을 따르고, Svelte는 CSS 너비 값을 검증합니다.
- **접근성(네 어댑터 공통):** 접힌 구간을 펼친 뒤 포커스를 복원하고, 범위 선택을 live region으로 안내하며, 버퍼를 스크린 리더에 설명하고, 상단 고정 카드도 `groupId` 강조에 참여합니다.
- **CSS:** 접기 화살표는 RTL에서 좌우 반전되고 회전 모션은 `prefers-reduced-motion`을 따르며, coarse pointer에서는 열 리사이즈 핸들이 커집니다.
- **도구·CI:** `check:packages`가 `README.ko.md`를 검사하고, `check-release --notes`는 검사 실패 시 중단합니다. CI와 Release는 `./export.js`를 순수 Node ESM에서 확인하며, Release 워크플로는 `test:coverage`, `test:bdd`, Astryx 테마 동기화 검사도 실행합니다.

## [0.8.0] - 2026-12-26

### Added

- 준비·정리 버퍼 시간(`TimetableItem.bufferBefore`, `TimetableItem.bufferAfter`)과 시각 인디케이터(`.et-buffer--before`, `.et-buffer--after`)를 React, Vue, Svelte, Web Component 네 어댑터에 추가했습니다.
- 연결 예약 강조(`TimetableItem.groupId`, `PinnedTopItem.groupId`): 항목을 호버하거나 활성화하면 같은 `groupId`를 공유하는 형제 예약(열·행·상단 고정 카드 포함)을 함께 강조(`data-group-linked`, `.et-card--group-linked`, `.et-bar--group-linked`)합니다.
- 열 그룹 접기/펼치기(`ColumnDef.collapsible`, `collapsedGroupIds`, `defaultCollapsedGroupIds`, `onCollapsedGroupIdsChange`, WC `collapsed-group-ids` / `default-collapsed-group-ids` 속성 및 `et-collapsed-group-ids-change` 이벤트)와 `aria-expanded` 기반 `.et-header-collapse-btn` 버튼·다국어 라벨을 추가했습니다.
- 모바일 반응형 프리셋(`responsive?: "none" | "snap" | "compact"`, `.et--snap-columns`, `.et--compact-mobile`)을 추가해 수평 열 스크롤 스냅과 좁은 화면의 컴팩트 간격·터치 타겟을 지원합니다.
- 빈 시간 검색 유틸리티 `findAvailableSlots`(`FindAvailableSlotsOptions`, `AvailableSlot`)를 코어와 네 어댑터 모두에서 제공합니다.
- 외부 의존성 없는 내보내기 서브패스 `@blueheart0/elastic-timetable/export`(`exportToIcs` RFC 5545, `exportToCsv` RFC 4180)를 추가했습니다.
- Next.js App Router, Nuxt 3, SvelteKit, Astro, Web Component SSR 통합 가이드(`docs/frameworks.{md,ko.md}`), Storybook `Docs/Accessibility`(`Accessibility.mdx`) 및 `BookingFeatures` 스토리를 추가했습니다.

## [0.7.2] - 2026-12-26

### Added

- 키보드 포커스가 sticky 헤더, 상단 고정 행, 시간·고정 열, 푸터에 가려지지 않도록 sticky를 반영한 초점 `scroll-margin`(`--_et-focus-scroll-{top,start,end,bottom}`)을 추가했습니다(WCAG 2.2 SC 2.4.11).
- 구분선, 카드 테두리, 3px 포커스 링을 강화하는 `@media (prefers-contrast: more)` 지원(`--et-*` 재정의 존중)과 `@media (forced-colors: active)` 적용 범위 확대(이어지는 일정의 점선 테두리, armed 카드, 선택된 막대, 열 리사이즈 핸들, 순서 변경 가능한 헤더)를 추가했습니다.
- `.et-header--reorderable` 헤더에 `:focus-visible` 아웃라인을 추가했습니다(WCAG 2.2 SC 2.4.7).
- 네 어댑터(React, Vue, Svelte, Web Component) 모두에 ARIA를 맞췄습니다. 열 리사이즈 `role="separator"` 핸들에 `aria-valuemin`(`minWidth` 존중)과 `aria-valuemax`를, 드래그 가능한 `pinnedTopItems` 카드에 비어 있지 않은 드래그 안내를 담은 `aria-describedby`를 제공합니다.

## [0.7.1] - 2026-12-25

### Added

- 카드·기간 막대·셀·헤더·리사이즈 핸들·드롭 피드백에 CSS 마이크로 인터랙션을 추가했습니다. `--et-motion-duration`, `--et-motion-fast`, `--et-motion-enter-duration`, `--et-motion-easing`, `--et-motion-spring`으로 조정합니다. 이동·스케일·진입 모션·거부 흔들림은 `prefers-reduced-motion: no-preference`에서만 동작하고, 가상화 표(`.et--virtual`)는 카드 진입 모션을 제외하며, `@media print`에서는 모든 transition과 animation을 끕니다. 테마 빌더에는 전환 길이와 진입 모션 길이 슬라이더를 추가했습니다.

## [0.7.0] - 2026-12-24

### Added

- Vue 3·Svelte 5 데모 앱에 한국어·영어 전환을 추가했습니다.
- 문서 사이트에 인터랙티브 `--et-*` 테마 빌더(`/theme-builder`, `/ko/theme-builder`)를 추가했습니다. 프리셋, 라이트·다크 편집, 실시간 시간표 미리보기, CSS 복사를 제공합니다.
- 제어형 시간표를 위한 실행 취소·다시 실행: `createScheduleHistory`(`push`, `replace`, `undo`, `redo`, `batch`, `clear`, `reset`, `getSnapshot`, `subscribe`, 옵션 `limit`·`isEqual`·`clone`), `historyKeyAction`, `applyItemChange`를 코어와 React·Vue·Svelte 패키지에서 export하고, Storybook `E12ScheduleHistory`와 동작 명세 `V18`을 반영했습니다.
- 외부 런타임 의존성이 없는 Web Component 패키지 `@blueheart0/elastic-timetable-wc`를 추가했습니다. `defineElasticTimetableElement`, `ELASTIC_TIMETABLE_TAG`, `ElasticTimetableElement`(Light DOM 렌더링, HTML 속성, JS 프로퍼티, 콜백 프로퍼티와 버블링·composed `et-*` `CustomEvent`, `string | Node | null` 렌더러, `ElasticTimetableHandle` 메서드)를 제공하며, 코어 타입·유틸을 재수출하고 `styles.css`와 `themes/astryx*.css`를 포함합니다.

## [0.6.0] - 2026-12-24

### Added

- 다중 선택 및 일괄 드래그 이동(`selectedIds`, `onSelectionChange`, `onItemsMove`, `canDropItems`)과 겹침 탐지·일괄 이동 헬퍼(`findOverlappingItems`, `normalizeSelectedIds`, `orderedItemIds`, `computeNextSelection`, `collectBatchMembers`, `clampBatchTarget`, `buildBatchMove`, `applyItemsMove`, `computeGuardedCanDropBatch`)를 React 19·Vue 3.5+·Svelte 5에 동등하게 추가하고, `--et-selected-border`·`--et-selected-bg`, `.et-card--selected`·`.et-bar--selected`·`[data-selected]`, `aria-multiselectable`·`aria-pressed`, Storybook `E11MultiSelectAndBatchMove`, 동작 명세 `V13`을 반영했습니다.
- 열 고정(`ColumnPin`, `ColumnDef.pinned?: "start" | "end"`, `computePinnedColumnEdges`, `computePinnedOffsets`, `observeStickyColumns`, `pinnedColumnClassNames`, `stickyBottomHeight`), 하단 고정 열 요약 푸터(`renderColumnFooter` / `#column-footer` / `columnFooter` 스니펫, `columnFooterLabel`, `.et-row--footer`), 헤더 통계(`ColumnHeaderMeta.totalMinutes`, `occupancy`)를 React 19·Vue 3.5+·Svelte 5에 동등하게 추가하고, `--et-pinned-col-bg`·`--et-pinned-col-shadow`·`--et-footer-bg`·`--et-footer-fg`·`--et-footer-border`, Storybook `C6PinnedAndFooter`, 동작 명세 `C6` / `V14`를 반영했습니다.
- 대화형 리프 열 너비 드래그·키보드 리사이즈(`resizableColumns`, `onColumnResize`, `ColumnResizeEvent`, `applyColumnResize`, `clampColumnWidth`, `computeResizedWidth`, `.et-col-resize-handle`) 및 형제 리프 열 드래그·키보드 순서 변경(`onColumnReorder`, `canReorderColumn`, `ColumnReorderEvent`, `applyColumnReorder`, `findReorderableSiblings`, `computeColumnReorderTarget`, `buildColumnReorder`, `resolveColumnDropResult`, `createColumnEditController`, `.et-col-drop-line--start`/`--end`/`--refused`)을 React 19·Vue 3.5+(`@column-resize`, `@column-reorder`)·Svelte 5에 동등하게 추가하고, RTL 반전·고정 구역/부모 그룹 경계 보존, Storybook `C7ResizableAndReorderable`, 동작 명세 `V15`를 반영했습니다.
- 세밀한 카드 목록 접근성(본문·상단 고정 셀의 쌓인 카드를 `.et-card-list` / `.et-card-item` `role="list"` / `role="listitem"`으로 감싸 1부터 시작하는 `aria-posinset`·`aria-setsize` 제공)과 내장 다국어 메시지 프리셋(`TimetableMessages`, `PinnedAnnouncement`, `enMessages`, `koMessages`, `jaMessages`, `resolveMessages`, 개별 prop 우선 `messages` prop)을 React 19·Vue 3.5+·Svelte 5에 동등하게 추가하고, Storybook `V16A11yAndMessages`, 동작 명세 `V16`을 반영했습니다.
- React 19, Vue 3.5+, Svelte 5에 `timeAdapter` prop과 아랍어 메시지 프리셋 `arMessages`를 추가했습니다. 시간 입력 파싱, 시간축과 접근성 라벨, 편집 미리보기와 키보드 안내에 같은 어댑터가 적용됩니다. `TimeAdapter`, `resolveTimeAdapter`, `defaultTimeAdapter`, 의존성 없는 `Intl.DateTimeFormat` 어댑터(`createIntlTimeAdapter`)를 포함하며, Storybook `V17TimeAdapterAndArabicRtl`과 동작 명세 `V17`을 반영했습니다.

## [0.5.0] - 2026-12-20

### Added

- React 19·Vue 3.5+(`@item-reorder`)·Svelte 5 공통으로 같은 셀 카드 `order` 드래그·키보드 재정렬(`onItemReorder`, `canReorderItem`, `ItemReorderEvent`, `applyItemReorder`), `.et-drop-line` 삽입선, `Alt+ArrowUp`/`Alt+ArrowDown` 단축키, 재정렬 전용 픽업 모드, Storybook `E9SameCellReorder` 스토리 및 동작 명세 `V9`를 추가했습니다.
- 카드 ↔ 기간 막대 / 야간 연장 호버·포커스 하이라이트 연동(`activeItemId`, `.et-card--linked`, `.et-card--active`, `.et-bar--linked`, `.et-bar--active`, `--et-active-border`, `--et-active-bg`), `ColumnHeaderMeta`(`{ barLanes, hiddenBars, itemCount }`)와 기본 `+N` `.et-header-badge`, 그리고 `onItemDoubleClick`, `onCellDoubleClick`, `onHeaderClick`, `onItemHover` 콜백을 React 19·Vue 3.5+·Svelte 5에 동등하게 추가했습니다(동작 명세 `V10`, Storybook `V10LinkedHighlightAndCallbacks`).
- 상단 고정 종일·대기열 밴드(`pinnedTopItems`, `pinnedTopLabel`, `pinnedTopDropDuration`, `renderPinnedTopItem` / `#pinned-top-item` / `pinnedTopItem` snippet, `groupPinnedTopItems`, `resolvePinnedTopDuration`, `applyPinnedTopMove`)와 본문 시간 슬롯 간 양방향 포인터·키보드 드래그(`onItemMoveToPinnedTop`, `onPinnedTopItemSchedule`, `onPinnedTopItemMove`, 거부 가드), `--et-pinned-top-bg`·`--et-pinned-top-border`·`--et-pinned-top-max-height` CSS 변수, Storybook `E10PinnedTopBand` 스토리 및 동작 명세 `V11`을 React 19·Vue 3.5+·Svelte 5에 동등하게 추가했습니다.
- 선언적 `backgroundRanges`(`business`·`break`·`blocked`·`custom` 라벨 띠 및 `blocked` 셀 자동 비활성화·클릭/드래그/리사이즈/범위 선택/외부 드롭/상단 고정 배정 거부 사유 전파), 선택형 `collapseEmptyRanges` 및 전체 열 `collapsible` 요약 행(`renderCollapsedRange` / `#collapsed-range` / `collapsedRange` 스니펫, `onCollapsedRangeToggle`, `layout.rows` 인덱스를 보존하는 `0px` 숨김 트랙, 키보드 건너뛰기, `scrollToTime` 요약 행 매핑), `nowIndicator: "row" | "line"` 모드와 신규 8개 `--et-*` CSS 변수, Storybook `V12BackgroundRangesCollapsedAndNowLine` 스토리 및 동작 명세 `V12`를 React 19·Vue 3.5+·Svelte 5에 동등하게 추가했습니다.

### Changed

- `docs/comparison.md` / `docs/comparison.ko.md`에 `v0.4.0` 실측 패키지 크기와 2026년 하반기 경쟁 라이브러리 현황(FullCalendar v7.1 순수 React/`temporal-polyfill`, Bryntum Calendar 8.0, Syncfusion 35 순수 React)을 반영했습니다.

### Fixed

- `computeLayout`에서 `barLanes`와 `hiddenBars`를 `Map`으로 누적한 뒤 `Object.fromEntries`로 생성하도록 수정해 `__proto__`, `constructor`, `toString` 같은 열 ID에서도 프로토타입 충돌 및 `Object.prototype` 오염이 발생하지 않습니다.
- `.github/workflows/release.yml`의 배포 스텝 이름 표현식을 수정해 실제 배포(`publish=true`) 시 `(dry run)` 문구가 표시되지 않도록 했습니다.

## [0.4.0] - 2026-12-19

### Added

- `@blueheart0/elastic-timetable-vue`(Vue `^3.5.0`): scoped slots(`#item`, `#time`, `#column-header`), 이벤트 콜백 props(`@item-move`, `@item-resize`, `@range-select`, `@external-drop`), `useTemplateRef` 핸들(`focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn`), 2D 가상화·Ctrl+F, RTL, 다크 모드, Astryx 테마, SSR 및 Chromium `axe-core` 테스트를 갖춘 풀 스펙 어댑터를 추가했습니다.
- `@blueheart0/elastic-timetable-svelte`(Svelte `^5.0.0`, Runes & Snippets): `{#snippet item}`, `{#snippet time}`, `{#snippet columnHeader}`, 콜백 props, `bind:this` 핸들, 클라이언트·서버 양쪽 컴파일 검증을 거친 순수 JS `.svelte` 배포본, SSR 및 Chromium `axe-core` 테스트를 갖춘 풀 스펙 어댑터를 추가했습니다.
- `@blueheart0/elastic-timetable/dom` 서브패스 export를 추가해 프레임워크 무관 상호작용 컨트롤러(`createItemEditController`, `createRangeSelectController`, `createVirtualWindowController`), 스크롤·스티키 헤더 유틸, 외부 드래그 해석, 순수 뷰 모델 헬퍼(`view.ts`)를 공개합니다.
- `styles.css`와 `themes/astryx*.css`를 `@blueheart0/elastic-timetable` 단일 원본으로 통합해 React·Vue·Svelte 패키지에서 공유 배포합니다.
- 인터랙티브 데모 앱(`apps/demo-vue`, `apps/demo-svelte`)을 신설해 GitHub Pages(`/demos/vue/`, `/demos/svelte/`)에 함께 배포하고, `docs/frameworks.ko.md` / `docs/frameworks.md` 가이드와 랜딩 페이지 프레임워크 전환 탭을 추가했습니다.

### Changed

- `drag.ts`, `keyboard.ts`, `virtual.ts`, `interaction-logic.feature`, `styles.css`, `themes/astryx*.css`를 `packages/react`에서 `packages/core`로 승격했습니다(`@blueheart0/elastic-timetable-react`의 기존 export 및 CSS 경로 하위 호환 유지).
- `scripts/check-release.mjs`, `scripts/check-packages.mjs`, `ci.yml`, `release.yml`, `pages.yml`, `stryker.config.mjs`를 4개 패키지 동시 검증·빌드·배포 기준으로 확장했습니다.

### Fixed

- Vue·Svelte의 네이티브 `focusout`이 카드 DOM 이동(unmount/remount) 직전 `relatedTarget === null`로 발사될 때 키보드 드롭 후 포커스 복구 대상(`pendingFocus`)이 조기 초기화되던 문제를 수정했습니다.

## [0.3.0] - 2026-12-18

### Added

- `computeLayout`과 `<ElasticTimetable>`에 `maxBarLanes` 옵션을 추가해 `"start"` 모드에서 열당 나란히 그려지는 기간 막대 레인 수를 제한하고, 생략된 막대 수를 `TimetableLayout.hiddenBars`로 반환합니다.
- `<ElasticTimetable>`에 `cellClassName`과 `isCellDisabled` prop을 추가했습니다(`.et-cell--disabled`, `[data-disabled]`, `aria-disabled="true"`, `--et-disabled-bg` 토큰 적용, 빈 셀 클릭 차단 및 비활성화 셀 위·경유 드롭/리사이즈 거부, `role="grid"` 방향키 이동 유지).
- `ElasticTimetableHandle`에 명령형 스크롤 메서드(`scrollToTime`, `scrollToNow`, `scrollToColumn`)와 `ScrollToOptions` 타입을 추가해 일반 표와 가상화 표 모두에서 동작합니다.
- 경쟁 라이브러리 비교 및 헤드리스 코어 가이드(`docs/comparison*.md`), `apps/site/public/llms.txt`, 문서 사이트 클라이언트 검색·이전/다음 이동, Storybook `M4BarLaneCap`·`E7DisabledCells`·`VirtualizedEditing`·`Showcases`(`ClinicReception`, `MobileTouch`) 스토리를 추가했습니다.
- `resizeEdges` prop(`"end" | "start" | "both"`)과 코어 `resizeSpan(..., { edge })`, `.et-resize-handle--start`/`--end`, 키보드 시작 가장자리 리사이즈(`Alt+Shift+Space`), 양쪽 핸들 터치 높이 균형(`.et-card--resize-both`)을 추가했습니다.
- `canDropItem`, `canSelectRange`, `canDropExternal`에서 문자열 거부 사유(`DropResult = boolean | string`)를 반환해 미리보기(`.et-drop-reason`)와 라이브 영역(`DragMessage.reason`)으로 안내할 수 있습니다.
- 빈 영역 시간 범위 선택(`onRangeSelect`, `canSelectRange`, `RangeSelectEvent`: 포인터 드래그 및 키보드 `Shift+ArrowUp`/`ArrowDown` + `Enter`/`Space`, `onCellClick` 미발동)을 지원합니다.
- 외부 HTML5 드래그 앤 드롭(`onExternalDrop`, `canDropExternal`, `externalDropDuration`, `ExternalDropEvent`)과 실시간 그리드 미리보기를 지원합니다.
- `ColumnDef`/`LeafColumn`의 열별 `width` 및 `minWidth` 지정을 지원해 CSS Grid 트랙, `--_et-table-min-width`, 가변 열 너비 2D 가상화 오프셋에 반영합니다.
- `dir="rtl"` 논리 레이아웃·좌우 방향키 반전·가상화 뷰포트·`scrollToColumn` 지원과 `@media print` 인쇄 스타일을 추가했습니다.
- Storybook `E8AdvancedEditing`·`C5ColumnWidths` 스토리와 API·동작 명세(`C5`, `V8`)·선택자 문서를 갱신했습니다.

### Changed

- LTR/RTL 전환이 자연스럽게 동작하도록 `styles.css`의 수평 물리 속성을 논리 CSS 속성(`border-inline-*`, `inset-inline-*`, `padding-inline-start`, `margin-inline-start`, `text-align: start/end`)으로 전환했습니다.
- Storybook 가이드(`Introduction`, `GettingStarted`, `SpecialCases`), props(`ref`), `Playground` 스토리를 배포 상태에 맞추고 드래그 이동·리사이즈·클릭 체험을 연결했습니다.
- 공개 CSS 선택자 표, 테마 변수(`--et-disabled-bg`), 동작 명세(`M4`, `V7`), API 실전 레시피(`docs/*.md`, `docs/*.ko.md`, Storybook MDX)를 동기화하고 랜딩 페이지 기능 소개 및 초기 데모 안내 문구를 보완했습니다.

### Fixed

- 2단 이상 중첩 열을 세로로 스크롤할 때 위쪽 헤더 행 높이를 측정해 아래쪽 헤더 행의 sticky `top` 오프셋을 누적 적용하도록 수정해 헤더가 겹치지 않게 했습니다.
- 넓은 표를 가로로 스크롤할 때 `.et` 박스에 전체 열 너비를 감싸는 최소 너비(`min-width`)를 부여해 `.et-corner`와 `.et-time`이 왼쪽에 고정 유지되도록 수정했습니다.
- 랜딩 페이지 새 예약 강조 선택자 오타(`.hero-new.et-item` → `.hero-new.et-card`)를 바로잡았습니다.

## [0.2.1] - 2026-12-17

### Changed

- 끌던 일정을 표 본문 밖에서 놓으면 이제 취소됩니다(예전에는 포인터가 마지막으로 지난 칸에 놓였습니다). 포인터가 밖에 있는 동안 미리보기는 사라집니다.
- 끝이 잘리게 되는 이동(축의 끝을 넘는데 나머지를 보여 줄 다음 날 열이 없는 경우)은 `canDropItem`이 거부한 것처럼 거부해서, 알려 주는 끝이 항상 화면과 같습니다.
- 길이를 바꾸는 동안 미리보기의 시간 라벨을 아래쪽에 두어 카드 제목과 겹치지 않게 했습니다.
- 터치 화면(`pointer: coarse`)에서는 길이 핸들이 더 높습니다(`--et-handle-touch-size`, 16px, 중앙 탭·스크롤·이동과 겹치지 않도록 카드 높이의 최대 40%로 제한). 보이는 선은 그대로입니다.

### Fixed

- 터치: 길이 핸들을 손가락으로 끌면 시작하자마자 끝나서 길이를 바꿀 수 없던 문제를 고쳤습니다.
- 터치: `onItemContextMenu`가 없을 때도 길게 눌러 집은 뒤 떼면 클릭이 실행되지 않게 하고, 연속 터치 시 브라우저 기본 컨텍스트 메뉴 억제가 끊기지 않게 했으며, 두 번째 손가락이 닿으면 길게 누르기 대기를 취소하고, 터치 핸들이 카드 세로 중앙을 덮지 않도록 보완했습니다.
- 키보드 이동·길이 바꾸기: 놓을 자리 미리보기가 sticky 헤더와 시간 열을 피해 화면 안으로 자동 스크롤되고, `"repeat"` 모드와 길이 바꾸기 경계에서 방향키가 헛돌지 않으며, 잠긴 카드의 이동 불가 안내와 제자리 놓기 안내, 드래그 중 다른 카드 클릭 시 취소가 바르게 동작합니다.
- 자정 넘김 일정: 미리보기 시간 라벨이 잡은 날짜 조각에 표시되고, `carriedOver` 카드에서도 키보드 길이 바꾸기 후 포커스가 유지되며 `focusItem`이 동작합니다.
- 포인터·스크롤: 가로 전용 스크롤 컨테이너에서도 가장자리 자동 스크롤이 동작하고 스크롤 끝에서 루프가 멈추며, 미리보기 라벨의 색상 대비를 4.5:1 이상으로 보강했고, `renderItem` 내부의 `data-row` 속성·창 포커스 이탈(`blur`)·드래그 중 항목/핸들러 변경·표 밖 바로 놓기 처리를 고쳤습니다.

## [0.2.0] - 2026-12-16

### 추가

- `@blueheart0/elastic-timetable`: `itemSpan`, `moveSpan`, `resizeSpan`, `toItemTimes`. 놓을 칸(행과 열)을 항목의
  새 `column`, `start`, `end`로 바꿔 주는 순수 함수입니다. 자정을 넘기는 일정, 다음 날 열로 이어진 조각, 자정을
  넘는 축 같은 특수 케이스를 그대로 지킵니다.
- `@blueheart0/elastic-timetable-react`: 카드를 끌어서 옮기기(`onItemMove`)와 마지막 카드 아래의 핸들로 길이 바꾸기
  (`onItemResize`). 표는 `items`를 바꾸지 않고 새 값만 알려 주며, 값을 반영하는 일은 사용자가 합니다.
  `canDropItem`으로 놓을 수 없는 칸을 거절하고 `canDragItem`으로 항목을 잠급니다. 미리보기는 막대와 같이 CSS
  Grid로 배치하고, 가상화된 표에서도 동작합니다(끌고 있는 카드는 계속 그려지고 가장자리에서 자동 스크롤됩니다).
- 키보드: Space로 집고, 방향키로 옮기고, Enter로 놓고, Escape로 취소합니다. Shift+Space는 길이 바꾸기입니다.
  단계마다 live region으로 안내합니다(`getDragMessage`로 번역).
- 시간에 `Date`, 문자열, 숫자, Temporal / Luxon 객체뿐 아니라 dayjs / Moment 객체도 쓸 수 있습니다(자기 시간대로 읽음). `minutesToDate(day, minutes)`와 `splitMinutes(minutes)`로 옮기기·길이 바꾸기 결과를 `Date`나 `{ hour, minute }`로 되돌립니다.
- 터치: 카드를 0.4초 누르고 있으면 집혀서 옮길 수 있고, 움직이지 않고 놓으면 `onItemContextMenu`가 호출됩니다.
- `ref`의 `focusItem(id)`로 항목의 카드에 포커스를 되돌립니다(예: 모달을 닫은 뒤).
- `onItemContextMenu`(오른쪽 클릭, ContextMenu 키, Shift+F10)와 `onItemClick`의 세 번째 인자(메뉴나 모달을 붙일
  카드, 포인터 위치).

### 바뀜

- `onItemMove`나 `onItemResize`가 있으면 Space는 클릭 대신 항목을 집습니다(Enter는 그대로 클릭). 이 props가 없는
  표는 전과 같습니다.

## [0.1.0] - 2026-12-15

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

[Unreleased]: https://github.com/blueheart0/elastic-timetable/compare/v0.8.1...HEAD
[0.8.1]: https://github.com/blueheart0/elastic-timetable/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.8.0
[0.7.2]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.7.2
[0.7.1]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.7.1
[0.7.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.7.0
[0.6.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.6.0
[0.5.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.5.0
[0.4.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.4.0
[0.3.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.3.0
[0.2.1]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.2.1
[0.2.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.2.0
[0.1.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.1.0

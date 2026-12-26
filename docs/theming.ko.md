# 테마와 다크 모드

[English](./theming.md)

기본 스타일시트(`styles.css`)는 런타임이 없는 순수 CSS이며 `@blueheart0/elastic-timetable`, `@blueheart0/elastic-timetable-react`, `@blueheart0/elastic-timetable-vue`, `@blueheart0/elastic-timetable-svelte`, `@blueheart0/elastic-timetable-wc` 다섯 패키지 모두 동일한 `styles.css`와 `themes/*.css`를 제공합니다. 공개 인터페이스는 `--et-*` 커스텀 속성과 색상 모드 스위치(`--et-color-scheme`)로 구성되며, 값만 바꾸면 행 높이까지 포함해 표 전체 스타일이 즉시 바뀝니다.

```css
@import "@blueheart0/elastic-timetable-react/styles.css";

.my-schedule {
  --et-line-height: 1.5rem;
  --et-card-bg: #fff3bf;
  --et-bar: #f59f00;
}
```

개별 요소 선택자, 렌더 함수, `@layer`, Tailwind, CSS Modules 연동 방법은 [스타일 커스터마이징](./customizing.ko.md)을 참고하세요.

## 인터랙티브 테마 빌더

문서 사이트의 [인터랙티브 `--et-*` 테마 빌더](https://blueheart0.github.io/elastic-timetable/ko/theme-builder)에서는 Default, Astryx Neutral, Astryx Matcha, Astryx Y2K 프리셋을 바탕으로 라이트·다크 색상, 모서리, 글자 크기, 간격, 모션 길이를 조정합니다. 실시간 시간표로 결과를 확인한 뒤 변경한 변수만 또는 빌더의 전체 토큰을 CSS 블록으로 복사할 수 있습니다.

## 변수 지정 위치와 우선순위

| 지정 위치                 | 예시                                        | 적합한 용도                  |
| ------------------------- | ------------------------------------------- | ---------------------------- |
| 상위 요소 (`:root`, 래퍼) | `.my-schedule { --et-card-bg: #fff3bf }`    | 앱·페이지 전체 공통 테마     |
| 표 `className`            | `<ElasticTimetable className="dense" />`    | 특정 표에만 다른 스타일 적용 |
| `style` prop              | `style={{ "--et-line-height": "1.25rem" }}` | 런타임 계산 값 동적 반영     |

일반 CSS 상속 규칙에 따라 표에 가장 가까운 값이 우선합니다. 스타일시트는 공개 변수명을 직접 선언하지 않고 `var(--et-card-bg, #e8f0fe)` 형태로 읽어 내부 `--_et-*` 변수에 저장하므로, 상위 요소에 지정한 값이 기본값에 가려지지 않습니다. `--_et-*` 이름은 내부용이며 버전마다 달라질 수 있습니다.

## 다크 모드

| 원하는 동작             | 설정 방법                                                             |
| ----------------------- | --------------------------------------------------------------------- |
| OS 설정 따름 (기본)     | 별도 설정 없음 (`--et-color-scheme` 기본값 `light dark`)              |
| 항상 라이트 / 다크 고정 | 표 `className`에 `et--light` 또는 `et--dark` 추가                     |
| 앱 자체 테마 전환 연동  | 전환 토글이 바꾸는 요소에 `--et-color-scheme: light` 또는 `dark` 지정 |

```css
/* 자체 테마 토글 예시 (<html data-theme="dark">) */
:root {
  --et-color-scheme: light;
}
[data-theme="dark"] {
  --et-color-scheme: dark;
}
```

`--et-color-scheme`은 표의 CSS `color-scheme`에 연결되며 기본 팔레트는 모두 [`light-dark()`](https://developer.mozilla.org/docs/Web/CSS/color_value/light-dark) 쌍으로 정의되어 있습니다. `light-dark()` 미지원 브라우저(Chrome 123, Firefox 120, Safari 17.5 이전)에서는 라이트 색으로 표시됩니다.

직접 지정한 단일 색상은 라이트·다크 모드 모두에 똑같이 적용됩니다. 모드별로 다른 색을 쓰려면 `light-dark()`를 쓰거나 `.my-schedule .et--dark { … }` 선택자로 구분하세요.

```css
.my-schedule {
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-card-fg: light-dark(#5c3c00, #ffe8a3);
}
```

![기본 라이트(.et--light)와 다크(.et--dark) 팔레트 비교](./images/theming-light-dark-ko.png)

## CSS 변수 레퍼런스

![주요 --et-* CSS 변수가 적용되는 시간표 부위 위치 지도](./images/theming-anatomy-ko.svg)

### 크기·모양·글꼴

| 변수                      | 기본값      | 설명                                         |
| ------------------------- | ----------- | -------------------------------------------- |
| `--et-line-height`        | `1.75rem`   | 한 줄(쌓인 카드 하나)의 높이                 |
| `--et-line-gap`           | `2px`       | 쌓인 카드 사이 간격                          |
| `--et-cell-padding`       | `2px`       | 본문 셀 안쪽 여백                            |
| `--et-column-min-width`   | `9rem`      | 리프 열의 최소 너비                          |
| `--et-time-width`         | `4.5rem`    | 시간 열 너비                                 |
| `--et-bar-width`          | `4px`       | 기간 막대 너비                               |
| `--et-bar-gap`            | `3px`       | 기간 막대 사이 간격                          |
| `--et-card-radius`        | `4px`       | 카드 모서리 둥글기                           |
| `--et-font`               | 상속        | 표의 `font-family`                           |
| `--et-font-size`          | `0.8125rem` | 표 안 글자 크기                              |
| `--et-header-font-weight` | `600`       | 열 헤더 글자 굵기                            |
| `--et-header-align`       | `center`    | 열 헤더 `text-align`                         |
| `--et-card-font-weight`   | 상속        | 카드 글자 굵기                               |
| `--et-card-shadow`        | `none`      | 카드 `box-shadow` (그림자 또는 안쪽 강조 띠) |

행 높이는 `줄 수 × --et-line-height`에 간격과 여백을 더한 값으로 CSS가 직접 계산합니다. 가상화 표는 숨겨진 probe 요소에서 이 값을 읽어 행 높이를 추정하며, 창 크기가 바뀌면 다시 측정합니다.

### 색상

| 변수                         | 라이트                           | 다크      | 설명                                                          |
| ---------------------------- | -------------------------------- | --------- | ------------------------------------------------------------- |
| `--et-bg`                    | `#ffffff`                        | `#0d1117` | 표 배경                                                       |
| `--et-fg`                    | `#1f2328`                        | `#e6edf3` | 기본 글자색                                                   |
| `--et-muted`                 | `#6a737d`                        | `#8b949e` | 시간 라벨                                                     |
| `--et-border`                | `#e1e4e8`                        | `#30363d` | 격자선                                                        |
| `--et-header-bg`             | `#f6f8fa`                        | `#161b22` | 열 헤더·시간 열 배경                                          |
| `--et-header-fg`             | `--et-fg`                        | `--et-fg` | 열 헤더 글자색                                                |
| `--et-card-bg`               | `#e8f0fe`                        | `#1c2d4a` | 카드 배경                                                     |
| `--et-card-fg`               | `#1a3a6b`                        | `#cfe0ff` | 카드 글자색                                                   |
| `--et-card-border`           | `#b6cdf7`                        | `#2f4f86` | 카드 테두리                                                   |
| `--et-bar`                   | `#4f86ec`                        | `#6ea2ff` | 기간 막대                                                     |
| `--et-now`                   | `#fff4e5`                        | `#2b2111` | `now` 행 배경                                                 |
| `--et-now-accent`            | `#cf7300`                        | `#f08c00` | `now` 행 강조선                                               |
| `--et-now-fg`                | `#a35200`                        | `#f08c00` | 현재 시각 라벨 글자색                                         |
| `--et-focus`                 | `#0969da`                        | `#4493f8` | 포커스 외곽선                                                 |
| `--et-active-border`         | `--et-focus`                     | 동일      | 호버·포커스·활성 일정의 테두리 및 막대 강조색                 |
| `--et-active-bg`             | `--et-focus` 14%                 | 동일      | 제어형 `activeItemId` 카드 배경 혼합색                        |
| `--et-selected-border`       | `--et-focus`                     | 동일      | `selectedIds` 다중 선택 카드·기간 막대 강조 테두리/링 색상    |
| `--et-selected-bg`           | `--et-focus` 18%                 | 동일      | `selectedIds` 다중 선택 카드 배경 혼합색                      |
| `--et-hover`                 | `--et-focus`의 6%                | 동일      | 클릭 가능한 빈 셀 hover                                       |
| `--et-disabled-bg`           | `--et-fg`의 5%                   | 동일      | `isCellDisabled` 비활성화 셀 배경                             |
| `--et-drop`                  | `--et-focus`                     | 동일      | 드롭 미리보기 테두리                                          |
| `--et-drop-bg`               | `--et-drop`의 14%                | 동일      | 드롭 미리보기 배경                                            |
| `--et-drop-refused`          | `#cf222e`                        | `#ff7b72` | `canDropItem`이 거부한 위치 미리보기                          |
| `--et-drag-opacity`          | `0.45`                           | 동일      | 드래그 중인 카드 투명도                                       |
| `--et-handle-size`           | `6px`                            | 동일      | 리사이즈 핸들 높이                                            |
| `--et-handle-touch-size`     | `16px`                           | 동일      | 터치 환경(`pointer: coarse`) 핸들 높이 (최대 카드 높이의 40%) |
| `--et-pinned-top-bg`         | `--et-header-bg`                 | 동일      | 상단 고정 밴드 배경색                                         |
| `--et-pinned-top-border`     | `--et-border`                    | 동일      | 상단 고정 밴드 하단 구분선 색                                 |
| `--et-pinned-top-max-height` | `8rem`                           | 동일      | 상단 고정 밴드 셀 최대 스크롤 높이                            |
| `--et-range-business-bg`     | `--et-focus`의 5%                | 동일      | `kind: "business"` 배경 시간대 색                             |
| `--et-range-break-bg`        | `--et-now-accent`의 9%           | 동일      | `kind: "break"` 배경 시간대 색                                |
| `--et-range-blocked-bg`      | `--et-fg` 6% 사선 패턴           | 동일      | `kind: "blocked"` 차단 배경 시간대 패턴                       |
| `--et-range-custom-bg`       | `--et-fg`의 5%                   | 동일      | `kind: "custom"` 배경 시간대 색                               |
| `--et-range-label-fg`        | `--et-fg` 78% / `--et-bg`        | 동일      | `.et-bg-range` 배경 시간대 라벨 글자색                        |
| `--et-collapsed-bg`          | `--et-header-bg`                 | 동일      | 접힌 빈 구간·휴식 요약 행 배경색                              |
| `--et-collapsed-fg`          | `--et-fg` 80% / `--et-header-bg` | 동일      | 접힌 구간 토글 버튼 글자색                                    |
| `--et-now-line`              | `--et-now-accent`                | 동일      | `nowIndicator="line"` 현재 시각 가로선·원형 점 색상           |
| `--et-pinned-col-bg`         | `--et-bg`                        | 동일      | 고정 열 본문 셀의 불투명 sticky 배경색                        |
| `--et-pinned-col-shadow`     | `--et-fg` 12%                    | 동일      | 고정 열 start/end 경계 그림자 색상                            |
| `--et-footer-bg`             | `--et-header-bg`                 | 동일      | 하단 고정 요약 푸터 행(`.et-row--footer`) 배경색              |
| `--et-footer-fg`             | `--et-header-fg`                 | 동일      | 하단 고정 요약 푸터 행 텍스트 색상                            |
| `--et-footer-border`         | `--et-border`                    | 동일      | 하단 고정 요약 푸터 행 상단 구분선 색상                       |

두 기본 팔레트는 모두 axe 색 대비 검사를 통과합니다(`theme.browser.test.tsx`, `a11y.browser.test.tsx`). 색상을 변경할 때는 글자 명도 대비를 4.5:1 이상으로 유지하세요.

### 모션

| 변수                         | 기본값                              | 설명                                                                                                               |
| ---------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `--et-motion-duration`       | `160ms`                             | 카드·기간 막대·상태 전환 길이                                                                                      |
| `--et-motion-fast`           | `110ms`                             | 셀·헤더·리사이즈 핸들·드롭 피드백 전환 길이                                                                        |
| `--et-motion-enter-duration` | `220ms`                             | 비가상화 카드(`@starting-style`)·드롭 미리보기 진입 모션 길이                                                      |
| `--et-motion-easing`         | `cubic-bezier(0.2, 0, 0, 1)`        | 표준 전환 이징                                                                                                     |
| `--et-motion-spring`         | `cubic-bezier(0.34, 1.56, 0.64, 1)` | 카드 집기·기간 막대 강조용 스프링 이징. `linear()` 지원 브라우저에는 미세한 물리 스프링 `linear(…)` 곡선 자동 적용 |

### 버퍼 및 접기 관련 CSS 변수 (내부)

이 내부 `--_et-*` 변수는 보조 렌더링 기능을 제어합니다. 사용자가 직접 설정하는 변수는 아니지만 스타일시트 변수 체계의 일부입니다.

| 변수                  | 기본값                                                        | 설명                                    |
| --------------------- | ------------------------------------------------------------- | --------------------------------------- |
| `--_et-buffer-bg`     | `color-mix(in srgb, var(--_et-fg) 8%, transparent)`           | 버퍼 인디케이터 카드·바의 배경 색상     |
| `--_et-buffer-border` | `color-mix(in srgb, var(--_et-fg) 22%, transparent)`          | 버퍼 인디케이터 카드·바의 테두리 색상   |
| `--_et-collapsed-bg`  | `var(--_et-header-bg)`                                        | 접힌 빈 구간·비근무 요약 행의 배경 색상 |
| `--_et-collapsed-fg`  | `color-mix(in srgb, var(--_et-fg) 80%, var(--_et-header-bg))` | 접힌 구간 토글 버튼의 텍스트 색상       |

#### 모션과 `prefers-reduced-motion`

- 색상·테두리·그림자처럼 움직임이 없는 피드백은 기본으로 적용합니다.
- 공간 이동·스케일·`@starting-style` 진입·거부 흔들림은 `@media (prefers-reduced-motion: no-preference)`에서만 동작합니다. 모션 감소 환경에서는 정적인 최종 상태를 유지합니다.
- 가상화 표(`.et--virtual`)는 스크롤 깜빡임을 막기 위해 카드 진입 모션을 제외합니다.
- `@media print`에서는 모든 transition과 animation을 끕니다.

모션을 바로 끄려면 세 가지 길이를 0으로 지정하세요.

```css
.my-schedule {
  --et-motion-duration: 0ms;
  --et-motion-fast: 0ms;
  --et-motion-enter-duration: 0ms;
}
```

### 색상 모드

| 변수                | 기본값       | 설명                                                                                        |
| ------------------- | ------------ | ------------------------------------------------------------------------------------------- |
| `--et-color-scheme` | `light dark` | `light`, `dark`, `light dark`(OS 설정 따름). `.et--light`/`.et--dark` 클래스도 이 값을 설정 |

### 반응형 프리셋

라이브러리가 `responsive` prop에 따라 적용하는 CSS 클래스입니다.

| 클래스                | 효과                                                                                                                                                                                                                                                                          |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.et--snap-columns`   | 헤더·셀·고정 셀·푸터 셀에 수평 열 스크롤 스냅(`scroll-snap-align: start`)을 적용합니다. `.et-snap-scroller`(`overflow-x: auto; scroll-snap-type: x mandatory`)와 함께 사용하면 가로 스크롤이 스냅됩니다.                                                                      |
| `.et--compact-mobile` | 좁은 화면·모바일 뷰포트(`max-width: 640px`)에서 간격을 줄입니다. `--_et-time-width`는 `3.25rem`, `--_et-column-min-width`는 `7.5rem`, `--_et-cell-padding`은 `4px`, `--_et-font-size`는 `0.8125rem`으로 줄어듭니다. 접기·토글·리사이즈 핸들의 최소 터치 타겟 크기도 커집니다. |

## 내장 Astryx 테마

Meta의 오픈소스 디자인 시스템 [Astryx](https://github.com/facebook/astryx)(MIT)를 기반으로 만든 테마가 패키지에 포함되어 있습니다. 색·글꼴·모서리·카드 스타일·줄 높이를 바꾸며 열 너비와 배치 규칙은 유지합니다.

![Astryx Neutral, Matcha, Y2K 프리셋을 같은 시간표에 적용한 모습](./images/themes.png)

### 독립 프리셋 (Astryx 미사용 앱)

```css
@import "@blueheart0/elastic-timetable-react/styles.css";
@import "@blueheart0/elastic-timetable-react/themes/astryx-neutral.css"; /* 또는 astryx-matcha.css, astryx-y2k.css */
```

표 또는 상위 요소에 아래 클래스를 붙이면 Astryx 패키지 없이도 라이트·다크 색과 카드 형태가 함께 적용됩니다.

| 클래스                    | 테마    | 카드 스타일                                 | 열 헤더                     | 줄 높이 |
| ------------------------- | ------- | ------------------------------------------- | --------------------------- | ------- |
| `et-theme-astryx-neutral` | Neutral | 테두리 없는 회색 면, 6px 모서리             | Figtree, 회색, 배경 없음    | `28px`  |
| `et-theme-astryx-matcha`  | Matcha  | `--shadow-low` 그림자, 흰 카드, 12px 모서리 | 올리브색, 배경 없음         | `36px`  |
| `et-theme-astryx-y2k`     | Y2K     | 직각 흰 카드, 1px 짙은 테두리, 3px 강조 띠  | 채워진 헤더 띠 위 짙은 글자 | `32px`  |

- 색조: Neutral(흰/회색, 다크: 차콜), Matcha(올리브, 다크: 초록빛 검정·세이지), Y2K(종이 위 짙은 갈색, 다크: 남색).
- 프리셋 CSS는 `node scripts/build-astryx-themes.mjs`로 `@astryxdesign/theme-*`에서 생성하며 CI가 `--check`로 동기화를 검증합니다.
- 글꼴은 이름만 지정하고 번들하지 않으므로 별도로 불러오지 않으면 시스템 글꼴이 사용됩니다.

### Astryx 앱 브리지 (`et-theme-astryx`)

```css
@import "@blueheart0/elastic-timetable-react/styles.css";
@import "@blueheart0/elastic-timetable-react/themes/astryx.css";
```

`data-astryx-theme` 내부에 `et-theme-astryx` 클래스를 붙이면 앱의 실시간 토큰을 읽어 테마와 라이트/다크 전환을 그대로 따라갑니다. `.et--light`/`.et--dark`는 여전히 우선하며, Astryx 테마 밖에서는 기본값이 적용됩니다.

| 시간표 변수                      | Astryx 토큰                                        | Astryx 사용 위치                         |
| -------------------------------- | -------------------------------------------------- | ---------------------------------------- |
| `--et-bg`, `--et-header-bg`      | `--color-background-card`                          | Card 표면 (Table 헤더는 배경 없음)       |
| `--et-fg`, `--et-card-fg`        | `--color-text-primary`                             | 본문 글자                                |
| `--et-muted`, `--et-header-fg`   | `--color-text-secondary`                           | Table 헤더 글자                          |
| `--et-header-font-weight`        | `--font-weight-semibold`                           | Table 헤더 글자                          |
| `--et-header-align`              | `start`                                            | Table 헤더 정렬                          |
| `--et-card-font-weight`          | `--text-label-weight`                              | 라벨 굵기                                |
| `--et-line-height`               | `--size-element-sm`                                | 작은 컨트롤 높이 (Matcha 36px, Y2K 32px) |
| `--et-border`                    | `--color-border`                                   | Table 셀 구분선                          |
| `--et-card-bg`                   | `--color-accent-muted`                             | Calendar 범위, Table 선택 행             |
| `--et-card-border`               | `--color-border-emphasized`                        | Calendar 오늘 표시 테두리                |
| `--et-card-radius`               | `--radius-inner`                                   | 카드 안쪽 모서리                         |
| `--et-bar`                       | `--color-accent`                                   | Calendar 선택일                          |
| `--et-focus`                     | `--color-accent`                                   | 포커스 외곽선 (`--focus-outline-color`)  |
| `--et-hover`                     | `--color-overlay-hover`                            | Table 행 hover                           |
| `--et-now`                       | `--color-background-card` 위 `--color-warning` 14% | 현재 시각 행 배경                        |
| `--et-now-fg`, `--et-now-accent` | `--color-text-warning`                             | 경고 텍스트                              |
| `--et-font`                      | `--font-family-body`                               | 본문 글꼴                                |

브리지와 프리셋 모두 라이트/다크 axe 명도 대비 검사(텍스트 4.5:1 이상)를 통과하며, `now` 행 위에서도 강조선·포커스 외곽선·기간 막대가 3:1 이상 대비를 유지합니다(`theme.browser.test.tsx`).

## 레이아웃 전용 변수 (직접 설정 금지)

아래 변수는 렌더러가 CSS Grid 배치를 위해 셀·막대마다 지정하므로 직접 덮어쓰지 마세요.

| 변수             | 설정 위치 | 역할                               |
| ---------------- | --------- | ---------------------------------- |
| `--et-lines`     | 본문 셀   | 행의 줄 수 (카드 단위 행 높이)     |
| `--et-bar-lanes` | 본문 셀   | 기간 막대 레인 수 (막대 공간 확보) |
| `--et-bar-lane`  | 기간 막대 | 막대가 배치된 레인 번호            |

Windows 고대비 모드(`forced-colors: active`)에서는 테마 색 대신 시스템 색으로 카드·막대·현재 행에 테두리를 그리며, 여러 행에 걸친 점선 이어짐 테두리·armed/선택 상태·순서 변경 가능한 헤더의 포커스 링도 유지합니다. `@media (prefers-contrast: more)`에서는 구분선·카드 테두리·3px 포커스 링을 강화하되 명시적으로 지정한 `--et-*` 값은 존중합니다. 모든 변수 컨트롤과 프리셋 비교는 [Storybook 가이드](./storybook.ko.md)의 **Theming** 구역에서 직접 조작해 볼 수 있습니다.

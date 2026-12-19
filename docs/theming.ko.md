# 테마와 다크 모드

[English](./theming.md)

기본 스타일시트(`@blueheart0/elastic-timetable-react/styles.css`)는 순수 CSS입니다. 공개 인터페이스는 `--et-*` CSS 변수들과
색 구성(color scheme) 스위치 하나입니다. JavaScript가 끼지 않으므로 값만 바꾸면 행 높이까지 포함해 표 모양이 바뀝니다.

```css
@import "@blueheart0/elastic-timetable-react/styles.css";

/* 표보다 위 어디든: :root, 앱의 테마 래퍼, 또는 .et 자체 */
.my-schedule {
  --et-line-height: 1.5rem;
  --et-card-bg: #fff3bf;
  --et-bar: #f59f00;
}
```

변수 밖의 커스터마이징(요소별 스타일, 렌더 함수, cascade layer, Tailwind, CSS Modules)은
[customizing.ko.md](./customizing.ko.md)를 보세요.

## 변수를 어디에 설정하나

`.et`, 어느 부모 요소든(`:root`, 테마 래퍼, 페이지의 한 구역), 또는 컴포넌트의 `style` prop에 설정합니다.
일반적인 상속 CSS 속성처럼 가장 가까운 값이 이깁니다. 표에 직접 준 값(`style` 등)이 부모의 값보다 우선합니다.

스타일시트는 공개 변수 이름을 직접 선언하지 않습니다. 각 변수를 기본값과 함께 읽고(예: `var(--et-card-bg, #e8f0fe)`)
결과를 내부용 `--_et-*` 변수에 담습니다. 그래서 부모에 설정한 값이 `.et`의 기본값에 가려지지 않습니다.
`--_et-*` 이름은 내부용이며 버전에 따라 바뀔 수 있습니다.

## 다크 모드

| 원하는 동작                | 방법                                                               |
| -------------------------- | ------------------------------------------------------------------ |
| OS 설정 따르기 (기본)      | 아무것도 안 함 (`--et-color-scheme` 기본값 `light dark`)           |
| 항상 라이트 / 항상 다크    | 표에 클래스 `et--light` / `et--dark` (`className` prop)            |
| 앱 자체의 테마 전환 따르기 | 전환 스위치가 바꾸는 요소에 `--et-color-scheme: light` 또는 `dark` |

```css
/* 자체 토글이 있는 앱, 예: <html data-theme="dark"> */
:root {
  --et-color-scheme: light;
}
[data-theme="dark"] {
  --et-color-scheme: dark;
}
```

`--et-color-scheme`은 표의 CSS `color-scheme`이 되고 기본 색은 모두
[`light-dark()`](https://developer.mozilla.org/docs/Web/CSS/color_value/light-dark) 쌍입니다. `light-dark()`를
지원하지 않는 브라우저(Chrome 123, Firefox 120, Safari 17.5 이전)에서는 라이트 색으로 보입니다.

직접 설정한 색은 두 구성 모두에 적용됩니다. 구성마다 다른 값을 쓰려면 `light-dark()`를 직접 쓰세요.

```css
.my-schedule {
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-card-fg: light-dark(#5c3c00, #ffe8a3);
}
```

또는 `.my-schedule .et--dark { … }`처럼 선택자로 한쪽 구성에만 적용할 수도 있습니다.

![기본 라이트(.et--light)와 다크(.et--dark) 팔레트 비교](./images/theming-light-dark-ko.png)

## 변수 목록

![주요 --et-* CSS 변수가 적용되는 시간표 부위 위치 지도](./images/theming-anatomy-ko.svg)

### 크기, 모양, 글꼴

| 변수                      | 기본값      | 설명                                                           |
| ------------------------- | ----------- | -------------------------------------------------------------- |
| `--et-line-height`        | `1.75rem`   | 한 줄(쌓인 카드 하나)의 높이                                   |
| `--et-line-gap`           | `2px`       | 쌓인 카드 사이 간격                                            |
| `--et-cell-padding`       | `2px`       | 본문 셀 안쪽 여백                                              |
| `--et-column-min-width`   | `9rem`      | 최하위 열의 최소 너비                                          |
| `--et-time-width`         | `4.5rem`    | 시간 열 너비                                                   |
| `--et-bar-width`          | `4px`       | 기간 막대 너비                                                 |
| `--et-bar-gap`            | `3px`       | 기간 막대 사이 간격                                            |
| `--et-card-radius`        | `4px`       | 카드 모서리 둥글기                                             |
| `--et-font`               | 상속        | 표의 `font-family`                                             |
| `--et-font-size`          | `0.8125rem` | 표 안 글자 크기                                                |
| `--et-header-font-weight` | `600`       | 열 헤더 글자 굵기                                              |
| `--et-header-align`       | `center`    | 열 헤더 `text-align`                                           |
| `--et-card-font-weight`   | 상속        | 카드 글자 굵기                                                 |
| `--et-card-shadow`        | `none`      | 카드 `box-shadow`: 그림자나 안쪽 강조 띠(자리를 차지하지 않음) |

행 높이는 `줄 수 × --et-line-height`에 간격과 여백을 더한 값이며 모두 CSS로 계산됩니다. 가상화된 표는 숨겨진
probe 요소에서 이 크기를 다시 읽고 창 크기가 바뀌면 변경을 따라갑니다.

### 색

| 변수                     | 라이트            | 다크      | 설명                                                                |
| ------------------------ | ----------------- | --------- | ------------------------------------------------------------------- |
| `--et-bg`                | `#ffffff`         | `#0d1117` | 표 배경                                                             |
| `--et-fg`                | `#1f2328`         | `#e6edf3` | 글자                                                                |
| `--et-muted`             | `#6a737d`         | `#8b949e` | 시간 라벨                                                           |
| `--et-border`            | `#e1e4e8`         | `#30363d` | 격자 선                                                             |
| `--et-header-bg`         | `#f6f8fa`         | `#161b22` | 열 헤더와 시간 열 배경                                              |
| `--et-header-fg`         | `--et-fg`         | `--et-fg` | 열 헤더 글자                                                        |
| `--et-card-bg`           | `#e8f0fe`         | `#1c2d4a` | 카드 배경                                                           |
| `--et-card-fg`           | `#1a3a6b`         | `#cfe0ff` | 카드 글자                                                           |
| `--et-card-border`       | `#b6cdf7`         | `#2f4f86` | 카드 테두리                                                         |
| `--et-bar`               | `#4f86ec`         | `#6ea2ff` | 기간 막대                                                           |
| `--et-now`               | `#fff4e5`         | `#2b2111` | `now`가 속한 행의 배경                                              |
| `--et-now-accent`        | `#cf7300`         | `#f08c00` | `now` 행의 강조 선                                                  |
| `--et-now-fg`            | `#a35200`         | `#f08c00` | 현재 시각 라벨 글자                                                 |
| `--et-focus`             | `#0969da`         | `#4493f8` | 포커스 외곽선                                                       |
| `--et-hover`             | `--et-focus`의 6% | 같음      | 클릭 가능한 빈 셀 위 hover                                          |
| `--et-disabled-bg`       | `--et-fg`의 5%    | 같음      | `isCellDisabled`로 비활성화된 셀 배경                               |
| `--et-drop`              | `--et-focus`      | 같음      | 놓을 자리 미리보기의 테두리                                         |
| `--et-drop-bg`           | `--et-drop`의 14% | 같음      | 놓을 자리 미리보기의 배경                                           |
| `--et-drop-refused`      | `#cf222e`         | `#ff7b72` | `canDropItem`이 거부한 자리의 미리보기                              |
| `--et-drag-opacity`      | `0.45`            | 같음      | 끌고 있는 카드의 투명도                                             |
| `--et-handle-size`       | `6px`             | 같음      | 리사이즈 핸들의 높이                                                |
| `--et-handle-touch-size` | `16px`            | 같음      | 터치 화면(`pointer: coarse`)에서 핸들의 높이 (카드 높이의 최대 40%) |

두 기본 팔레트 모두 axe 색 대비 검사를 통과합니다(`theme.browser.test.tsx`, `a11y.browser.test.tsx`에서 검사).
글자나 배경 색을 바꿀 때는 글자 대비를 4.5:1 이상으로 유지하세요.

### 색 구성

| 변수                | 기본값       | 설명                                                                                            |
| ------------------- | ------------ | ----------------------------------------------------------------------------------------------- |
| `--et-color-scheme` | `light dark` | `light`, `dark`, 또는 `light dark`(OS 따름). 클래스 `et--light`, `et--dark`가 표에 이 값을 설정 |

## Astryx 테마

Meta의 오픈소스 디자인 시스템 [Astryx](https://github.com/facebook/astryx)(MIT)에서 가져온 테마가 패키지에 들어
있습니다. 색, 글꼴, 모서리, 카드 모양, 줄 높이를 바꾸며 열 너비와 배치는 그대로입니다.

![Astryx Neutral, Matcha, Y2K 프리셋을 같은 시간표에 적용한 모습](./images/themes.png)

### Astryx 앱에서: 연결 테마

```css
@import "@blueheart0/elastic-timetable-react/styles.css";
@import "@blueheart0/elastic-timetable-react/themes/astryx.css";
```

`data-astryx-theme` 안의 표나 부모에 `et-theme-astryx`를 붙입니다. 그러면 각 `--et-*` 변수가 Astryx의 Table,
Calendar, Card가 같은 역할에 쓰는 토큰을 읽어서 표가 앱의 테마와 라이트/다크 전환을 그대로 따라갑니다.

| 시간표 변수                      | Astryx 토큰                                        | Astryx 자체 컴포넌트에서 쓰는 곳                  |
| -------------------------------- | -------------------------------------------------- | ------------------------------------------------- |
| `--et-bg`, `--et-header-bg`      | `--color-background-card`                          | Card 바탕(Table 제목 행은 바탕색 없음)            |
| `--et-fg`, `--et-card-fg`        | `--color-text-primary`                             | 본문 글자                                         |
| `--et-muted`, `--et-header-fg`   | `--color-text-secondary`                           | Table 제목 글자                                   |
| `--et-header-font-weight`        | `--font-weight-semibold`                           | Table 제목 글자                                   |
| `--et-header-align`              | `start`                                            | Table 제목 글자                                   |
| `--et-card-font-weight`          | `--text-label-weight`                              | 라벨                                              |
| `--et-line-height`               | `--size-element-sm`                                | 작은 컨트롤 높이(Matcha 36px, Y2K 32px)           |
| `--et-border`                    | `--color-border`                                   | Table 셀 구분선                                   |
| `--et-card-bg`                   | `--color-accent-muted`                             | Calendar 범위, Table 선택 행                      |
| `--et-card-border`               | `--color-border-emphasized`                        | Calendar 오늘 표시 테두리                         |
| `--et-card-radius`               | `--radius-inner`                                   | 카드 안쪽 모서리                                  |
| `--et-bar`                       | `--color-accent`                                   | Calendar 선택한 날                                |
| `--et-focus`                     | `--color-accent`                                   | 포커스 외곽선(컴포넌트의 `--focus-outline-color`) |
| `--et-hover`                     | `--color-overlay-hover`                            | Table 행 hover                                    |
| `--et-now`                       | `--color-background-card`에 `--color-warning` 14 % | (현재 시각 행)                                    |
| `--et-now-fg`, `--et-now-accent` | `--color-text-warning`                             | 경고 글자                                         |
| `--et-font`                      | `--font-family-body`                               | 본문 글꼴                                         |

색 구성은 Astryx 앱의 나머지 부분처럼 페이지에서 물려받고 표에 붙인 `et--light` / `et--dark`는 여전히 우선합니다.
Astryx 테마 밖에서는 토큰이 없으므로 기본값이 적용됩니다.

### Astryx 없이: 프리셋

```css
@import "@blueheart0/elastic-timetable-react/themes/astryx-neutral.css"; /* 또는 astryx-matcha.css, astryx-y2k.css */
```

각 프리셋은 Astryx 테마 하나에서 연결 테마의 값을 가져오고 그 테마가 자기 컴포넌트에 쓰는 카드와 제목 처리를
같은 토큰으로 더합니다. 그래서 색뿐 아니라 모양과 글꼴도 다릅니다.

| 클래스                    | Astryx 테마 | 카드                                                             | 열 헤더                  | 줄 높이 |
| ------------------------- | ----------- | ---------------------------------------------------------------- | ------------------------ | ------- |
| `et-theme-astryx-neutral` | Neutral     | 테두리 없이 채운 회색, 6px 모서리(Astryx 기본 Card)              | Figtree, 회색, 바탕 없음 | 28px    |
| `et-theme-astryx-matcha`  | Matcha      | 흰 카드가 `--shadow-low`로 떠 있음, 12px 모서리(Matcha는 둥글게) | 올리브색, 바탕 없음      | 36px    |
| `et-theme-astryx-y2k`     | Y2K         | 흰 직각 카드, 짙은 1px 외곽선, 3px 강조 띠(Y2K는 둥글림 없음)    | 채운 띠 위의 짙은 글자   | 32px    |

색: Neutral은 흰색과 회색에 거의 검은 강조색(다크: 짙은 회색), Matcha는 흰 바탕에 올리브색(다크: 초록빛 검정과
세이지색), Y2K는 종이 위의 짙은 갈색 잉크와 진한 격자선(다크: 남색)입니다.

값은 연결 테마와 위 처리가 해당 Astryx 테마 안에서 계산한 결과를 라이트/다크 값으로 적어 둔 것입니다.
`node scripts/build-astryx-themes.mjs`가 `@astryxdesign/theme-*` 패키지에서 생성하며 CI가 `--check`로 실행해
프리셋이 최신이 아니면 실패합니다. 글꼴은 이름만 지정하고 포함하지 않으므로 직접 불러오지 않으면 시스템 글꼴이
쓰입니다.

연결 테마와 프리셋 모두 라이트/다크에서 axe 색 대비 검사를 통과하고 현재 시각 강조 선, 포커스 외곽선, 기간
막대가 `now` 행 위에서도 3:1 이상이며 카드가 `now` 행 색과 구분됩니다(`theme.browser.test.tsx`). 변수는 평소처럼
덮어쓸 수 있습니다.

## 테마가 아닌 것: 배치 변수

배치는 CSS Grid가 합니다([performance.ko.md](./performance.ko.md) 참고). 아래 변수는 렌더러가 셀과 막대마다
설정하는 레이아웃의 일부이며 테마가 아닙니다. 직접 설정하지 마세요.

| 변수             | 설정 위치 | 설명                              |
| ---------------- | --------- | --------------------------------- |
| `--et-lines`     | 본문 셀   | 행의 줄 수(카드 단위 행 높이)     |
| `--et-bar-lanes` | 본문 셀   | 기간 막대 레인 수(막대 자리 확보) |
| `--et-bar-lane`  | 기간 막대 | 막대가 놓인 레인                  |

Windows 고대비 모드(`forced-colors: active`)에서는 테마 색 대신 시스템 색을 쓰고 카드와 막대, 현재 행에 실제
테두리를 그립니다.

## Storybook

`pnpm storybook` → **Theming**에 이 문서의 내용이 살아 있는 예시와 함께 정리되어 있습니다.

- **Overview**: 변수를 어디에 설정하는지, 바꿔도 되는 것과 안 되는 것
- **Variables**: 모든 변수와 라이트/다크 기본값
- **Dark mode**: 색 구성을 고르는 세 가지 방법과 `light-dark()` 팔레트
- **Themes**: Astryx 연결 테마와 프리셋, 토큰 대응표, 직접 만드는 템플릿
- **Customizing styles**: 고를 수 있는 요소, 선택자로 덮어쓰기, layer, Tailwind, CSS Modules
- **Variable controls**: 모든 변수를 controls로 조절
- **Style recipes**: 종류별 카드 색, 열 강조, 이어지는 항목
- **Astryx themes**: 실제 Astryx 테마 안의 연결 테마와 각 프리셋을 라이트/다크로 나란히 보기

툴바의 **Color scheme**(System / Light / Dark)과 **Theme**(Default / Astryx Neutral / Matcha / Y2K) 버튼은 앱이 페이지 루트에
설정하듯 모든 스토리에 적용됩니다.

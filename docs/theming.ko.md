# 테마와 다크 모드

[English](./theming.md)

기본 스타일시트(`@elastic-timetable/react/styles.css`)는 순수 CSS입니다. 공개 인터페이스는 `--et-*` CSS 변수들과
색 구성(color scheme) 스위치 하나입니다. JavaScript가 끼지 않으므로 값만 바꾸면 행 높이까지 포함해 표 모양이 바뀝니다.

```css
@import "@elastic-timetable/react/styles.css";

/* 표보다 위 어디든: :root, 앱의 테마 래퍼, 또는 .et 자체 */
.my-schedule {
  --et-line-height: 1.5rem;
  --et-card-bg: #fff3bf;
  --et-bar: #f59f00;
}
```

## 변수를 어디에 설정하나

`.et`, **어느 부모 요소든**(`:root`, 테마 래퍼, 페이지의 한 구역), 또는 컴포넌트의 `style` prop에 설정합니다.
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

`--et-color-scheme`은 표의 CSS `color-scheme`이 되고, 기본 색은 모두
[`light-dark()`](https://developer.mozilla.org/docs/Web/CSS/color_value/light-dark) 쌍입니다. `light-dark()`를
지원하지 않는 브라우저(Chrome 123, Firefox 120, Safari 17.5 이전)에서는 라이트 색으로 보입니다.

직접 설정한 색은 **두 구성 모두**에 적용됩니다. 구성마다 다른 값을 쓰려면 `light-dark()`를 직접 쓰세요.

```css
.my-schedule {
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-card-fg: light-dark(#5c3c00, #ffe8a3);
}
```

또는 `.my-schedule .et--dark { … }`처럼 선택자로 한쪽 구성에만 적용할 수도 있습니다.

## 변수 목록

### 크기

| 변수                      | 기본값      | 설명                         |
| ------------------------- | ----------- | ---------------------------- |
| `--et-line-height`        | `1.75rem`   | 한 줄(쌓인 카드 하나)의 높이 |
| `--et-line-gap`           | `2px`       | 쌓인 카드 사이 간격          |
| `--et-cell-padding`       | `2px`       | 본문 셀 안쪽 여백            |
| `--et-column-min-width`   | `9rem`      | 최하위 열의 최소 너비        |
| `--et-time-width`         | `4.5rem`    | 시간 열 너비                 |
| `--et-bar-width`          | `4px`       | 기간 막대 너비               |
| `--et-bar-gap`            | `3px`       | 기간 막대 사이 간격          |
| `--et-card-radius`        | `4px`       | 카드 모서리 둥글기           |
| `--et-font`               | 상속        | 표의 `font-family`           |
| `--et-font-size`          | `0.8125rem` | 표 안 글자 크기              |
| `--et-header-font-weight` | `600`       | 열 제목 글자 굵기            |

행 높이는 `줄 수 × --et-line-height`에 간격과 여백을 더한 값이며 모두 CSS로 계산됩니다. 가상화된 표는 숨겨진
probe 요소에서 이 크기를 다시 읽고, 창 크기가 바뀌면 변경을 따라갑니다.

### 색

| 변수               | 라이트            | 다크      | 설명                       |
| ------------------ | ----------------- | --------- | -------------------------- |
| `--et-bg`          | `#ffffff`         | `#0d1117` | 표 배경                    |
| `--et-fg`          | `#1f2328`         | `#e6edf3` | 글자                       |
| `--et-muted`       | `#6a737d`         | `#8b949e` | 시간 라벨                  |
| `--et-border`      | `#e1e4e8`         | `#30363d` | 격자 선                    |
| `--et-header-bg`   | `#f6f8fa`         | `#161b22` | 열 제목과 시간 열 배경     |
| `--et-header-fg`   | `--et-fg`         | `--et-fg` | 열 제목 글자               |
| `--et-card-bg`     | `#e8f0fe`         | `#1c2d4a` | 카드 배경                  |
| `--et-card-fg`     | `#1a3a6b`         | `#cfe0ff` | 카드 글자                  |
| `--et-card-border` | `#b6cdf7`         | `#2f4f86` | 카드 테두리                |
| `--et-bar`         | `#5b8def`         | `#6ea2ff` | 기간 막대                  |
| `--et-now`         | `#fff4e5`         | `#2b2111` | `now`가 속한 행의 배경     |
| `--et-now-accent`  | `#f08c00`         | `#f08c00` | `now` 행의 강조 선         |
| `--et-now-fg`      | `#a35200`         | `#f08c00` | 현재 시각 라벨 글자        |
| `--et-focus`       | `#0969da`         | `#4493f8` | 포커스 외곽선              |
| `--et-hover`       | `--et-focus`의 6% | 같음      | 클릭 가능한 빈 셀 위 hover |

두 기본 팔레트 모두 axe 색 대비 검사를 통과합니다(`theme.browser.test.tsx`, `a11y.browser.test.tsx`에서 검사).
글자나 배경 색을 바꿀 때는 글자 대비를 4.5:1 이상으로 유지하세요.

### 색 구성

| 변수                | 기본값       | 설명                                                                                            |
| ------------------- | ------------ | ----------------------------------------------------------------------------------------------- |
| `--et-color-scheme` | `light dark` | `light`, `dark`, 또는 `light dark`(OS 따름). 클래스 `et--light`, `et--dark`가 표에 이 값을 설정 |

## 예시 테마

이 인터페이스만으로 만든 opt-in 테마 세 개가 패키지에 들어 있습니다. 모두 라이트/다크와 위의 모든 색 구성 설정에서
동작하며 크기나 배치는 바꾸지 않습니다.

```css
@import "@elastic-timetable/react/styles.css";
@import "@elastic-timetable/react/themes/ledger.css"; /* 또는 themes/riso.css, themes/cyanotype.css */
```

표(`className="et-theme-ledger"`)나 어느 부모에든(예: `<body class="et-theme-riso">`) 클래스를 붙입니다.

| 클래스               | 분위기                                                                                                                                                                       |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `et-theme-ledger`    | 종이 예약 장부: 장부 같은 초록 괘선, 카드 앞쪽의 짙은 초록 잉크 선, 세리프 시간 숫자, 현재 시각을 가로지르는 노란 형광펜. 다크: 초록빛 검은 칠판과 민트색 분필 글씨          |
| `et-theme-riso`      | 리소그래프로 인쇄한 스튜디오 일정표: 형광 분홍의 둥근 카드에 파란 잉크가 살짝 어긋나게 겹친 느낌(그림자라 크기 변화 없음), 차가운 종이색. 다크: 같은 잉크를 짙은 남색 종이에 |
| `et-theme-cyanotype` | 햇빛으로 인화한 청사진: 열 제목과 시간 열은 프러시안 블루 띠, 옅은 청사진 종이 위의 흰 카드, 현재 시각은 햇빛 노랑. 다크: 종이 전체가 프러시안 블루, 노란 표시는 그대로      |

세 테마 모두 라이트/다크에서 axe 색 대비 검사를 통과하고, 현재 시각 강조 선, 포커스 외곽선, 기간 막대가 `now` 행 위에서도 3:1 이상이며, 카드가 `now` 행 색과 구분됩니다(`theme.browser.test.tsx`). 변수는 평소처럼 덮어쓸 수 있고,
파일 하나를 복사해 값만 바꾸면 자신만의 테마의 출발점이 됩니다.

## 테마가 아닌 것: 배치 변수

배치는 CSS Grid가 합니다([performance.ko.md](./performance.ko.md) 참고). 아래 변수는 렌더러가 셀과 막대마다
설정하는 레이아웃의 일부이며 테마가 아닙니다. 직접 설정하지 마세요.

| 변수             | 설정 위치 | 설명                              |
| ---------------- | --------- | --------------------------------- |
| `--et-lines`     | 본문 셀   | 행의 줄 수(카드 단위 행 높이)     |
| `--et-bar-lanes` | 본문 셀   | 기간 막대 레인 수(막대 자리 확보) |
| `--et-bar-lane`  | 기간 막대 | 막대가 놓인 레인                  |

Windows 고대비 모드(`forced-colors: active`)에서는 테마 색 대신 시스템 색을 쓰고, 카드와 막대, 현재 행에 실제
테두리를 그립니다.

## Storybook

`pnpm storybook` → **Theming**에 이 문서의 내용이 살아 있는 예시와 함께 정리되어 있습니다.

- **Overview**: 변수를 어디에 설정하는지, 바꿔도 되는 것과 안 되는 것
- **Variables**: 모든 변수와 라이트/다크 기본값
- **Dark mode**: 색 구성을 고르는 세 가지 방법과 `light-dark()` 팔레트
- **Themes**: 예시 테마 세 개와 직접 만드는 템플릿
- **Variable controls**: 모든 변수를 controls로 조절
- **Example themes**: 테마별 라이트/다크 나란히 보기

툴바의 **Color scheme**(System / Light / Dark)과 **Theme**(Default / Ledger / Riso / Cyanotype) 버튼은 앱이 페이지 루트에
설정하듯 모든 스토리에 적용됩니다.

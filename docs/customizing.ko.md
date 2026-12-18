# 스타일 커스터마이징

[English](./customizing.md)

안전한 것부터 구체적인 것까지 세 단계가 있습니다. 목적을 이루는 가장 앞 단계를 쓰세요.

| 단계           | 바꾸는 것                                 | 방법                                                   |
| -------------- | ----------------------------------------- | ------------------------------------------------------ |
| 1. 테마 변수   | 색, 크기, 글꼴, 모서리, 그림자, 다크 모드 | `--et-*` 커스텀 속성([theming.ko.md](./theming.ko.md)) |
| 2. 요소 선택자 | 변수로 안 되는 나머지                     | 아래의 고정 클래스 이름과 data 속성에 직접 CSS 작성    |
| 3. 렌더 함수   | 카드, 시간 라벨, 열 제목 안의 내용        | `renderItem`, `renderTime`, `renderColumnHeader` prop  |

## CSS 불러오기

스타일시트는 런타임이 없는 일반 CSS입니다. 내 CSS보다 먼저 한 번 불러옵니다.

```ts
// JavaScript에서 (Vite, webpack, Next.js 등 번들러):
import "@blueheart0/elastic-timetable-react/styles.css";
import "@blueheart0/elastic-timetable-react/themes/astryx-neutral.css"; // 선택: 완성된 테마
import "./my-timetable.css"; // 내 변수와 덮어쓰기
```

```css
/* 또는 CSS에서: */
@import "@blueheart0/elastic-timetable-react/styles.css";
@import "@blueheart0/elastic-timetable-react/themes/astryx-neutral.css";
```

`dist/` 파일을 `<link rel="stylesheet">`로 걸어도 같습니다. 일반 CSS라서 서버 렌더링한 HTML도 처음 그릴 때부터
스타일이 적용되고 색 구성도 CSS가 고르므로 잘못된 테마가 잠깐 보이는 일이 없습니다.

## 표의 prop

| Prop                 | 용도                                                              |
| -------------------- | ----------------------------------------------------------------- |
| `className`          | 루트 `.et` 요소에 클래스 추가: 테마 클래스, `et--dark`, 내 클래스 |
| `style`              | 루트의 인라인 스타일, 예: `{ "--et-line-height": "1.5rem" }`      |
| `itemClassName`      | 항목의 카드와 기간 막대에 붙일 클래스(예: 종류)                   |
| `cellClassName`      | 본문 셀에 붙일 추가 클래스(예: 점심시간, 휴무 시간대)             |
| `renderItem`         | 카드 내용. 기본값: 항목의 `title`                                 |
| `renderTime`         | 시간 라벨 내용. 기본값: `HH:MM`                                   |
| `renderColumnHeader` | 열 제목 내용. 기본값: 열의 `label`                                |

## 요소

아래 클래스 이름과 data 속성은 공개 인터페이스이며 메이저 버전이 아니면 바뀌지 않습니다.

| 선택자                                                                                                                                      | 요소                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `.et`                                                                                                                                       | 표(grid). `.et--start` / `.et--repeat`(모드), `.et--virtual`도 붙음                                    |
| `.et--light`, `.et--dark`                                                                                                                   | 고정 색 구성                                                                                           |
| `.et-corner`                                                                                                                                | 시간 열 위 왼쪽 위 모서리                                                                              |
| `.et-header`                                                                                                                                | 열 제목. `.et-header--leaf` 또는 `.et-header--group`(중첩 열)                                          |
| `.et-time`                                                                                                                                  | 왼쪽 열의 시간 라벨. 현재 시각은 `.et-time--now`                                                       |
| `.et-cell`                                                                                                                                  | 본문 셀. `now`가 든 행은 `.et-cell--now`, `isCellDisabled`가 `true`면 `.et-cell--disabled`             |
| `.et-card`                                                                                                                                  | 항목 카드(`onItemClick`이 있으면 `<button>`)                                                           |
| `.et-card--continues`, `.et-card--continued`                                                                                                | `mode="repeat"`에서 카드가 다음 행으로 이어짐 / 위 행에서 이어짐                                       |
| `.et-bar`                                                                                                                                   | 기간 막대(`mode="start"`, 여러 행에 걸친 항목)                                                         |
| `.et-drop`, `.et-drop--refused`, `.et-drop--continued`, `.et-drop-label`, `.et-drop-reason`                                                 | 옮기기·길이 바꾸기·외부 드롭 미리보기, 거절 상태, 자정 뒤 이어짐, 미리보기 시간 라벨, 거절 사유 텍스트 |
| `.et-select`, `.et-select--refused`, `.et-select-label`                                                                                     | 시간 범위 선택 미리보기(`onRangeSelect`), 거절 상태, 선택 시간·사유 라벨                               |
| `.et-card--dragging`, `.et-card--armed`, `.et-card--resize-both`, `.et-resize-handle`, `.et-resize-handle--start`, `.et-resize-handle--end` | 끌고 있는 카드, 터치 길게 누르기로 집힌 카드, 양쪽 핸들 카드, 길이 조절 핸들(`--start` / `--end`)      |
| `.et--editable`, `.et--dragging`, `.et--resize`, `.et--resize-start`, `.et--resize-end`, `.et--selecting`, `.et--drop-refused`              | 표에 붙음: 편집 가능할 때, 끄는 동안, 길이 바꾸는 동안(가장자리별), 범위 선택 중, 자리가 거절되었을 때 |
| `.et-cell-hit`                                                                                                                              | `onCellClick`이 있을 때 카드 뒤의 클릭 영역                                                            |
| `[data-column="<id>"]`                                                                                                                      | 열 제목과 본문 셀: 열 id                                                                               |
| `[data-row="<index>"]`                                                                                                                      | 시간 라벨과 본문 셀: 행 번호                                                                           |
| `[data-item="<id>"]`                                                                                                                        | 카드와 막대: 항목 id                                                                                   |
| `[data-disabled]`                                                                                                                           | `isCellDisabled`로 비활성화된 본문 셀(버튼 또는 셀에 `aria-disabled="true"`가 함께 붙음)               |
| `[aria-current="time"]`                                                                                                                     | 현재 행의 시간 라벨과 셀                                                                               |

내부 이름(`.et-row`, `.et-gap`, `.et-probe`, `.et-find`, `.et-sr-only`, `--_et-*`)은 어느 버전에서든 바뀔 수 있습니다.

## 선택자로 덮어쓰기

스타일시트는 클래스 하나짜리 선택자를 씁니다. 내 규칙을 클래스 하나 더 아래에 두면 불러온 순서와 상관없이 이깁니다.

```css
/* <div class="my-schedule"><ElasticTimetable … /></div> */
.my-schedule .et-header {
  text-align: start;
  text-transform: none;
}

.my-schedule .et-card[data-item="42"] {
  background: #fff3bf;
  border-color: #fab005;
}
```

변수는 `.et`에서 한 번 읽으므로 카드 하나에 `--et-card-bg`를 설정해도 아무 일도 일어나지 않습니다. 카드 하나나 열
하나만 바꾸려면 위처럼 속성 자체(`background`, `border-color`, `color`)를 설정하세요.

### 표가 제대로 동작하게 지킬 것

- **크기는 변수로만.** 카드와 셀에 padding, border, height를 더하지 말고 `--et-line-height`, `--et-cell-padding` 같은
  크기 변수를 바꾸세요. 가상화된 표가 이 값을 잽니다.
- `--et-lines`, `--et-bar-lanes`, `--et-bar-lane`은 **절대 설정하지 마세요.** 렌더러가 배치에 씁니다.
- **포커스를 보이게 유지하세요.** `.et-card`나 `.et-cell-hit`의 `outline`을 바꾸면 `:focus-visible`에 보이는 대체
  표시를 주세요.
- 자리를 차지하지 않는 장식은 괜찮습니다: `box-shadow`, `background-image`, `border-color`, `border-style`,
  `font-*`, `letter-spacing`, `text-transform`.

## 예제

Storybook의 **Theming → Style recipes**에서 실제로 볼 수 있습니다.

```tsx
const kindClass = (item) => `kind-${item.kind}`; // 고정: 컴포넌트 밖에서 한 번 정의
<ElasticTimetable itemClassName={kindClass} … />
```

```css
/* 항목 종류별 색: itemClassName이 카드와 기간 막대에 클래스를 붙입니다. */
.my-schedule .et-card.kind-meeting {
  background: light-dark(#e7f5ff, #10304a);
  border-color: light-dark(#74c0fc, #1c7ed6);
  color: light-dark(#0b3d66, #d0ebff);
}
.my-schedule .et-bar.kind-meeting {
  background: light-dark(#1c7ed6, #4dabf7);
}
```

```css
/* 열 하나 강조: 열 제목과 셀이 같은 data-column을 가집니다. */
.my-schedule .et-header[data-column="room-3"] {
  box-shadow: inset 0 -2px 0 #7048e8;
}
.my-schedule .et-cell[data-column="room-3"] {
  background: #f3f0ff;
}

/* mode="repeat": 항목이 이어지는 쪽 모서리를 점선으로 엽니다. */
.my-schedule .et-card--continues {
  border-bottom-style: dashed;
  border-end-start-radius: 0;
  border-end-end-radius: 0;
}
.my-schedule .et-card--continued {
  border-top-style: dashed;
  border-start-start-radius: 0;
  border-start-end-radius: 0;
}
```

## cascade layer와 Tailwind

스타일시트는 cascade layer에 들어 있지 **않습니다.** layer 밖의 규칙은 명시도와 상관없이 모든 layer 안의 규칙을
이기므로 내 CSS가 `@layer` 안에 있다면(Tailwind v4는 유틸리티를 `@layer utilities`에 둡니다) 표를 별도 layer로,
내 layer보다 앞에 불러오세요.

```css
@layer elastic-timetable, base, components, utilities;
@import "@blueheart0/elastic-timetable-react/styles.css" layer(elastic-timetable);
```

변수는 layer의 영향을 받지 않으므로(스타일시트는 읽기만 함) `--et-*` 값은 어느 쪽이든 동작합니다.

Tailwind에서는 arbitrary property로 표나 부모에 변수를 설정할 수 있습니다.

```tsx
<ElasticTimetable className="[--et-card-bg:var(--color-amber-100)] [--et-line-height:1.5rem]" … />
```

## CSS Modules와 CSS-in-JS

커스텀 속성은 전역이라 모듈 클래스나 styled component에서 설정한 변수도 표에 닿습니다. 표의 요소를 고르는 선택자는
CSS Modules에서 `:global`이 필요합니다.

```css
/* Schedule.module.css */
.schedule {
  --et-card-bg: #fff3bf;
}
.schedule :global(.et-card--continues) {
  border-bottom-style: dashed;
}
```

```tsx
const Schedule = styled.div`
  --et-card-bg: #fff3bf;
  .et-header { text-align: start; }
`;
```

## Windows 고대비 모드

`forced-colors: active`에서는 브라우저가 색을 바꾸고 그림자를 없앱니다. 그때 스타일시트는 카드, 막대, 현재 행에
시스템 색으로 실제 테두리를 그립니다. 정보를 색만으로 전하지 말고 모양이나 글자로도 전하세요.

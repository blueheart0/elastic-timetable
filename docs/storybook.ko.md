# Storybook

[English](./storybook.md)

`apps/storybook`은 elastic-timetable을 보고 직접 써 보는 곳입니다. 소개와 시작하기 안내, 모든 props를 바로 바꿔 보는
controls, 그리고 [behavior.ko.md](./behavior.ko.md)의 모든 규칙과 큰 표 기능(가상화, 페이지 내 찾기)을 story로
보여 줍니다. 실제 브라우저에서 눈으로 확인할 수 있습니다.

```sh
pnpm install
pnpm storybook          # http://localhost:6006
pnpm build-storybook    # 정적 빌드: apps/storybook/storybook-static
```

데모처럼 패키지의 TypeScript 소스를 바로 쓰기 때문에 패키지를 먼저 빌드할 필요가 없습니다.

## 구성

| 구역                                         | 다루는 규칙                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------------ |
| `Introduction`                               | 이 표가 무엇을 위한 것인지, 원칙, Storybook 안내 (`src/docs/Introduction.mdx`) |
| `Getting started`                            | 설치, 가장 작은 예제, 항목 형태, 시간 입력, 열, React 없이 core 쓰기           |
| `Special cases`                              | 이 표를 다르게 만드는 동작들, 각각 보여주는 story로 연결                       |
| `ElasticTimetable`                           | 모든 props를 Controls와 props 표로, 클릭 핸들러는 Actions 패널에               |
| `Theming`                                    | `--et-*` CSS 변수를 controls로, 라이트/다크(툴바 "Color scheme")               |
| `Behavior/R - Rows and the time axis`        | R1–R4                                                                          |
| `Behavior/P - Which rows an item occupies`   | P1–P7 (배치되지 않은 항목은 표 아래에 표시)                                    |
| `Behavior/S - Stacking inside a cell`        | S1, S2, S4                                                                     |
| `Behavior/M - Items that cover several rows` | M1–M3                                                                          |
| `Behavior/C - Columns`                       | C1–C5                                                                          |
| `Behavior/T, I - Time input and validation`  | T1–T3, I1–I2 (오류는 글로 표시)                                                |
| `Behavior/V - React rendering`               | V1–V2                                                                          |
| `Large tables/Virtualization`                | 1,500칸 기준 자동 켜짐/꺼짐, 행·열 가상화, 줄바꿈 카드, 페이지 스크롤          |
| `Large tables/Find in page`                  | 그려지지 않은 항목의 Ctrl+F / Cmd+F, `getItemText`, `findInPage={false}`       |
| `Playground`                                 | 모든 옵션 조합                                                                 |

도구 모음의 **Language** 버튼으로 가이드, story 설명, prop 설명을 영어와 한국어로 바꿉니다. 주소에 `&globals=locale:ko`가
붙으므로 공유한 링크도 언어가 유지됩니다. 링크와 사이드바 순서가 바뀌지 않도록 story 제목과 이름은 영어로 둡니다. 글은
소스에 두 번 씁니다. story는 `note={{ en, ko }}`, 설명은 `bi(en, ko)`, MDX는 `<En>` / `<Ko>` 블록이고
(`apps/storybook/src/i18n.tsx` 참고), 두 언어가 모두 페이지에 있고 CSS가 한쪽만 보여 줍니다. 번역이 빠지면 노트는 타입
에러가 나고 나머지는 브라우저 검사가 잡습니다.

각 story 위에 무엇을 보면 되는지 적은 설명이 있습니다. `Behavior` 그룹, `ElasticTimetable`, `Theming`에는 모든 story를
규칙 설명과 함께 보여주는 **Docs** 페이지도 있습니다.

props 표는 [`apps/storybook/src/argTypes.ts`](../apps/storybook/src/argTypes.ts)에 직접 적습니다. Storybook은 TypeScript 6
컴파일러 API로 컴포넌트 타입을 읽는데 이 저장소는 TypeScript 7을 쓰기 때문입니다. prop이 바뀌면 이 파일도 고칩니다.
사이드바 순서는 `.storybook/main.ts`의 `storySorts`에 있습니다.

## 브라우저 검사

CI(`.github/workflows/ci.yml`의 `browser` 작업)는 Storybook을 빌드해서 띄운 뒤 실제 브라우저로 스크립트 두 개를 실행합니다.
둘 다 Storybook 주소를 인자로 받습니다(기본값 `http://localhost:6006`이라 `pnpm storybook`에도 그대로 쓸 수 있습니다).

- [`apps/storybook/scripts/browser-checks.cjs`](../apps/storybook/scripts/browser-checks.cjs) (`pnpm --filter storybook test:browser`),
  헤드리스 Chromium:
  - 모든 story가 Storybook 오류 화면이나 잡히지 않은 오류 없이 그려지는지
  - 모든 문서 페이지(안내 페이지와 Docs 페이지)가 그려지고 다른 페이지로 가는 링크가 실제 있는 항목을 가리키는지
  - `Large tables/Virtualization`: 기준 이상이면 화면 근처 행만, 기준 미만이면 모든 행이 DOM에 있는지, 스크롤할 때 내용이
    튀지 않고 따라 움직이는지, 마지막 행(`23:55`)까지 스크롤되는지, 근처 열만 그려지는지, 가로 스크롤해도 행 높이가
    바뀌지 않는지(줄바꿈 카드 포함)
  - Playwright의 Chromium이 필요합니다(`pnpm --filter storybook exec playwright install chromium`). 또는 `CHROMIUM`에
    Chrome 실행 파일 경로를 넣습니다.
- [`apps/storybook/scripts/find-in-page.cjs`](../apps/storybook/scripts/find-in-page.cjs) (`pnpm --filter storybook test:find`):
  아래의 페이지 내 찾기 검사입니다. CI에서는 `xvfb-run`으로 실행합니다.

## 페이지 내 찾기 확인하기

헤드리스 브라우저는 찾기 막대를 열 수 없습니다. 대신 [`apps/storybook/scripts/find-in-page.cjs`](../apps/storybook/scripts/find-in-page.cjs)가
Playwright로 Electron을 띄워 `webContents.findInPage`를 호출합니다. 이건 Chrome 찾기 막대와 같은 Chromium 찾기 코드라서
`beforematch`가 발생하고 `hidden="until-found"`가 풀립니다. 실행 방법은 스크립트 맨 위에 있고 아래 네 story를 검사합니다.

페이지 내 찾기는 숨은 결과를 드러내고 스크롤하는 일을 화면 갱신 단계에서 하므로 페이지가 프레임을 그릴 때까지 기다립니다.
CI 러너에서 막 시작한 Electron은 몇 초 동안(측정값 최대 8.5초) 프레임을 그리지 못할 때가 있어서 스크립트는 검색마다
페이지가 프레임을 그리기 시작할 때까지 기다립니다.

설명 문구 안의 검색어는 CSS 생성 콘텐츠로 그려서, 찾기가 설명 문구 자체에 걸리지 않습니다.

직접 확인하는 방법:

1. `Large tables/Find in page/Far-away item`을 열고 "Open canvas in new tab"을 눌러 story만 따로 엽니다.
2. Ctrl+F / Cmd+F로 `Zebra-7731`을 찾습니다 (Day 7 / Room 6, 23:30).
3. 기대 결과: 표가 아래와 오른쪽으로 스크롤되고 그 자리에 실제 카드가 보입니다.
4. "getItemText" story에서는 `Quokka`, "Far-away item with wrapping cards"에서는 `Zebra-7731`로 똑같이 확인합니다.
5. "findInPage={false}"에서는 그 행과 열을 스크롤해서 화면에 보이기 전까지 찾아지지 않습니다.

`hidden="until-found"`는 Chromium 계열 브라우저와 최신 Firefox에서 동작합니다. Safari에서는 일반 `hidden`처럼
동작해서 3번 결과를 기대할 수 없습니다.

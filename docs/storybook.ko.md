# Storybook

[English](./storybook.md)

`apps/storybook`은 [behavior.ko.md](./behavior.ko.md)의 모든 규칙과 큰 표 기능(가상화, 페이지 내 찾기)을
story로 보여줘요. 실제 브라우저에서 눈으로 확인할 수 있어요.

```sh
pnpm install
pnpm storybook          # http://localhost:6006
pnpm build-storybook    # 정적 빌드: apps/storybook/storybook-static
```

데모처럼 패키지의 TypeScript 소스를 바로 쓰기 때문에 패키지를 먼저 빌드할 필요가 없어요.

## 구성

| 구역                                         | 다루는 규칙                                                              |
| -------------------------------------------- | ------------------------------------------------------------------------ |
| `Behavior/R - Rows and the time axis`        | R1–R4                                                                    |
| `Behavior/P - Which rows an item occupies`   | P1–P7 (배치되지 않은 항목은 표 아래에 표시)                              |
| `Behavior/S - Stacking inside a cell`        | S1, S2, S4                                                               |
| `Behavior/M - Items that cover several rows` | M1–M3                                                                    |
| `Behavior/C - Columns`                       | C1–C4                                                                    |
| `Behavior/T, I - Time input and validation`  | T1–T3, I1–I2 (오류는 글로 표시)                                          |
| `Behavior/V - React rendering`               | V1–V2                                                                    |
| `Large tables/Virtualization`                | 1,500칸 기준 자동 켜짐/꺼짐, 행·열 가상화, 줄바꿈 카드, 페이지 스크롤    |
| `Large tables/Find in page`                  | 그려지지 않은 항목의 Ctrl+F / Cmd+F, `getItemText`, `findInPage={false}` |
| `Playground`                                 | 모든 옵션 조합                                                           |

각 story 위에 무엇을 보면 되는지 적은 설명이 있어요.

## 브라우저 검사

CI(`.github/workflows/ci.yml`의 `browser` 작업)는 Storybook을 빌드해서 띄운 뒤 실제 브라우저로 스크립트 두 개를 실행해요.
둘 다 Storybook 주소를 인자로 받아요(기본값 `http://localhost:6006`이라 `pnpm storybook`에도 그대로 쓸 수 있어요).

- [`apps/storybook/scripts/browser-checks.cjs`](../apps/storybook/scripts/browser-checks.cjs) (`pnpm --filter storybook test:browser`),
  헤드리스 Chromium:
  - 모든 story가 Storybook 오류 화면이나 잡히지 않은 오류 없이 그려지는지
  - `Large tables/Virtualization`: 기준 이상이면 화면 근처 행만, 기준 미만이면 모든 행이 DOM에 있는지, 스크롤할 때 내용이
    튀지 않고 따라 움직이는지, 마지막 행(`23:55`)까지 스크롤되는지, 근처 열만 그려지는지, 가로 스크롤해도 행 높이가
    바뀌지 않는지(줄바꿈 카드 포함)
  - Playwright의 Chromium이 필요해요(`pnpm --filter storybook exec playwright install chromium`). 또는 `CHROMIUM`에
    Chrome 실행 파일 경로를 넣어요.
- [`apps/storybook/scripts/find-in-page.cjs`](../apps/storybook/scripts/find-in-page.cjs) (`pnpm --filter storybook test:find`):
  아래의 페이지 내 찾기 검사예요. CI에서는 `xvfb-run`으로 실행해요.

## 페이지 내 찾기 확인하기

헤드리스 브라우저는 찾기 막대를 열 수 없어요. 대신 [`apps/storybook/scripts/find-in-page.cjs`](../apps/storybook/scripts/find-in-page.cjs)가
Playwright로 Electron을 띄워 `webContents.findInPage`를 호출해요. 이건 Chrome 찾기 막대와 같은 Chromium 찾기 코드라서
`beforematch`가 발생하고 `hidden="until-found"`가 풀려요. 실행 방법은 스크립트 맨 위에 있고, 아래 네 story를 검사해요.

페이지 내 찾기는 숨은 결과를 드러내고 스크롤하는 일을 화면 갱신 단계에서 하므로, 페이지가 프레임을 그릴 때까지 기다려요.
CI 러너에서 막 시작한 Electron은 몇 초 동안(측정값 최대 8.5초) 프레임을 그리지 못할 때가 있어서, 스크립트는 검색마다
페이지가 프레임을 그리기 시작할 때까지 기다려요.

설명 문구 안의 검색어는 CSS 생성 콘텐츠로 그려서, 찾기가 설명 문구 자체에 걸리지 않아요.

직접 확인하는 방법:

1. `Large tables/Find in page/Far-away item`을 열고 "Open canvas in new tab"을 눌러 story만 따로 열어요.
2. Ctrl+F / Cmd+F로 `Zebra-7731`을 찾아요 (Day 7 / Room 6, 23:30).
3. 기대 결과: 표가 아래와 오른쪽으로 스크롤되고, 그 자리에 실제 카드가 보여요.
4. "getItemText" story에서는 `Quokka`, "Far-away item with wrapping cards"에서는 `Zebra-7731`로 똑같이 확인해요.
5. "findInPage={false}"에서는 그 행과 열을 스크롤해서 화면에 보이기 전까지 찾아지지 않아요.

`hidden="until-found"`는 Chromium 계열 브라우저와 최신 Firefox에서 동작해요. Safari에서는 일반 `hidden`처럼
동작해서 3번 결과를 기대할 수 없어요.

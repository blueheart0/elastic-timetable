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

## 페이지 내 찾기 확인하기

헤드리스 브라우저는 찾기 막대를 열 수 없어요. 대신 [`apps/storybook/scripts/find-in-page.cjs`](../apps/storybook/scripts/find-in-page.cjs)가
Playwright로 Electron을 띄워 `webContents.findInPage`를 호출해요. 이건 Chrome 찾기 막대와 같은 Chromium 찾기 코드라서
`beforematch`가 발생하고 `hidden="until-found"`가 풀려요. 실행 방법은 스크립트 맨 위에 있고, 아래 네 story를 검사해요.

설명 문구 안의 검색어는 CSS 생성 콘텐츠로 그려서, 찾기가 설명 문구 자체에 걸리지 않아요.

직접 확인하는 방법:

1. `Large tables/Find in page/Far-away item`을 열고 "Open canvas in new tab"을 눌러 story만 따로 열어요.
2. Ctrl+F / Cmd+F로 `Zebra-7731`을 찾아요 (Day 7 / Room 6, 23:30).
3. 기대 결과: 표가 아래와 오른쪽으로 스크롤되고, 그 자리에 실제 카드가 보여요.
4. "getItemText" story에서는 `Quokka`, "Far-away item with wrapping cards"에서는 `Zebra-7731`로 똑같이 확인해요.
5. "findInPage={false}"에서는 그 행과 열을 스크롤해서 화면에 보이기 전까지 찾아지지 않아요.

`hidden="until-found"`는 Chromium 계열 브라우저와 최신 Firefox에서 동작해요. Safari에서는 일반 `hidden`처럼
동작해서 3번 결과를 기대할 수 없어요.

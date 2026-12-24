# Storybook

[English](./storybook.md)

`apps/storybook`은 `elastic-timetable`의 소개 가이드, 전체 props 컨트롤, [레이아웃 동작 명세](./behavior.ko.md)의 모든 규칙(`R1`–`V17`), 편집 인터랙션, 큰 표 가상화·페이지 내 찾기를 실제 브라우저에서 확인하는 환경입니다.

```sh
pnpm install
pnpm storybook          # http://localhost:6006
pnpm build-storybook    # 정적 빌드: apps/storybook/storybook-static
```

패키지 TypeScript 소스를 직접 불러오므로 별도 빌드 단계 없이 바로 실행됩니다.

![Storybook 병원 접수 데스크 쇼케이스와 컨트롤 화면](./images/storybook-showcases-ko.png)

## 스토리 구성

| 구역                                         | 다루는 내용                                                                                                                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Introduction`                               | 라이브러리 개요, 설계 원칙, Storybook 안내 (`src/docs/Introduction.mdx`)                                                                                                              |
| `Getting started`                            | 설치, 최소 예제, 일정·시간·열 구조, React 없이 코어 사용                                                                                                                              |
| `Special cases`                              | 일반 캘린더와 다른 동작 요약 및 해당 스토리 링크                                                                                                                                      |
| `ElasticTimetable`                           | 전체 prop Controls·props 표 및 Actions 패널                                                                                                                                           |
| `Theming`                                    | `Overview`, `Variables`, `Dark mode`, `Themes`, `Customizing styles`, `Variable controls`, `Astryx themes`, `Style recipes` (8개)                                                     |
| `Behavior/R - Rows and the time axis`        | `R1–R4`                                                                                                                                                                               |
| `Behavior/P - Which rows an item occupies`   | `P1–P7` (`skipped` 목록 표시 포함)                                                                                                                                                    |
| `Behavior/S - Stacking inside a cell`        | `S1, S2, S4`                                                                                                                                                                          |
| `Behavior/M - Items that cover several rows` | `M1–M4` (막대 레인 및 `maxBarLanes` 상한 포함)                                                                                                                                        |
| `Behavior/C - Columns`                       | `C1–C7` (중첩 열, 열별 `width`/`minWidth`, 열 고정 및 요약 푸터, 대화형 열 리사이즈·순서 변경)                                                                                        |
| `Behavior/T, I - Time input and validation`  | `T1–T3, I1–I2` (오류 메시지 표시)                                                                                                                                                     |
| `Behavior/V - React rendering`               | `V1–V17` (연동 강조, 헤더 배지, 배경 시간대, 접기, 현재선, 다중 선택, 고정 열·푸터, 열 리사이즈·재정렬, 목록 접근성·i18n 프리셋, 시간 어댑터·아랍어 RTL `V17TimeAdapterAndArabicRtl`) |
| `Behavior/E - Moving and resizing`           | 이동, 양끝 리사이즈, 같은 셀 재정렬, 상단 고정 밴드, 다중 선택 일괄 이동·겹침 방지, 거부 사유, 비활성 셀, 범위 선택, 외부 드롭                                                        |
| `Large tables/Virtualization`                | 1,500셀 자동 전환, 행·열 가상화, 줄바꿈 카드, 페이지 스크롤                                                                                                                           |
| `Large tables/Find in page`                  | 미렌더링 일정 `Ctrl+F`/`Cmd+F`, `getItemText`, `findInPage={false}`                                                                                                                   |
| `Playground`                                 | 모든 옵션 조합 테스트                                                                                                                                                                 |
| `Showcases`                                  | 병원 접수 데스크(`Clinic reception`), 390px 모바일 터치(`Mobile touch`)                                                                                                               |

## 다국어와 Props 표 관리

- **한·영 전환:** 툴바의 **Language** 버튼으로 가이드·스토리 설명·prop 설명을 전환합니다(`&globals=locale:ko` 쿼리로 링크 언어 유지). 사이드바 순서와 링크 고정을 위해 스토리 제목은 영어를 유지합니다.
- **이중 언어 작성 방식:** 스토리는 `note={{ en, ko }}`, 설명은 `bi(en, ko)`, MDX는 `<En>` / `<Ko>` 블록으로 병기합니다([`apps/storybook/src/i18n.tsx`](../apps/storybook/src/i18n.tsx)). 누락된 번역은 타입 검사 및 브라우저 검사가 잡아냅니다.
- **수동 Props 표:** 이 저장소는 TypeScript 7을 사용하며 Storybook의 자동 타입 추출은 TypeScript 6 컴파일러 API를 요구하므로, props 표는 [`apps/storybook/src/argTypes.ts`](../apps/storybook/src/argTypes.ts)에서 직접 관리합니다. prop 변경 시 이 파일도 함께 수정하세요. 사이드바 순서는 `.storybook/main.ts`의 `storySorts`에 정의되어 있습니다.

## CI 실제 브라우저 검증

CI(`.github/workflows/ci.yml`의 `browser` 작업)는 정적 Storybook을 서빙한 뒤 두 스크립트를 실행합니다. 기본 URL은 `http://localhost:6006`입니다.

- **헤드리스 Chromium 검증** ([`browser-checks.cjs`](../apps/storybook/scripts/browser-checks.cjs), `pnpm --filter storybook test:browser`):
  - 한·영 모든 스토리와 문서 페이지가 오류 없이 렌더링되고 언어 혼용·누락이 없는지 확인
  - 문서 페이지 내부 `?path=` 링크가 실제 존재하는 항목을 가리키는지 확인
  - `Large tables/Virtualization`의 1,500셀 자동 전환, 스크롤 튐 없음, 마지막 행(`23:55`) 도달, 가로 스크롤 시 행 높이 유지 확인
  - Playwright Chromium 또는 `CHROMIUM` 환경 변수의 실행 파일 사용
- **페이지 내 찾기 검증** ([`find-in-page.cjs`](../apps/storybook/scripts/find-in-page.cjs), `pnpm --filter storybook test:find`):
  - 헤드리스 브라우저는 찾기 막대를 열 수 없으므로 Electron의 `webContents.findInPage`(Chrome과 동일한 Chromium 엔진)로 `beforematch` 및 `hidden="until-found"` 해제를 검증합니다. CI에서는 `xvfb-run`으로 실행합니다.
  - CI 러너에서 막 시작한 Electron은 첫 프레임을 그리기까지 지연될 수 있어(측정 최대 8.5초) 검색 전 프레임 준비를 대기하며, 설명 문구의 검색어는 CSS 생성 콘텐츠로 그려 찾기 결과와 섞이지 않게 합니다.

## 페이지 내 찾기(`Ctrl+F`) 직접 확인하기

1. `Large tables/Find in page/Far-away item`을 열고 **Open canvas in new tab**으로 스토리만 단독으로 엽니다.
2. `Ctrl+F` / `Cmd+F`로 `Zebra-7731`(Day 7 / Room 6, `23:30`)을 검색합니다.
3. 표가 해당 위치로 스크롤되고 실제 카드가 화면에 렌더링되는지 확인합니다.
4. `getItemText` 스토리에서는 `Quokka`, `Far-away item with wrapping cards`에서는 `Zebra-7731`로 동일하게 확인합니다.
5. `findInPage={false}` 스토리에서는 해당 행·열을 직접 스크롤하기 전까지 검색되지 않습니다.

`hidden="until-found"`는 Chromium 계열 브라우저와 최신 Firefox에서 동작하며, Safari에서는 일반 `hidden`처럼 동작합니다.

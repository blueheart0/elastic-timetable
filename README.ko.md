# elastic-timetable

[![npm](https://img.shields.io/npm/v/@blueheart0/elastic-timetable-react?label=npm)](https://www.npmjs.com/package/@blueheart0/elastic-timetable-react)
[![CI](https://github.com/blueheart0/elastic-timetable/actions/workflows/ci.yml/badge.svg)](https://github.com/blueheart0/elastic-timetable/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

같은 방, 같은 시각에 짧은 예약이 몰리는 예약 화면용 React 시간표입니다. 시간 줄 간격은 고정입니다. 한 줄에
예약이 여러 개 들어오면 그 줄이 모든 열에서 함께 높아지고 예약은 순서대로 쌓입니다. 카드가 옆으로 좁아지거나
겹치지 않습니다.

**[웹사이트와 라이브 데모](https://blueheart0.github.io/elastic-timetable/ko/)** ·
[문서](https://blueheart0.github.io/elastic-timetable/ko/docs/api) ·
[Storybook](https://blueheart0.github.io/elastic-timetable/storybook/) ·
[English](./README.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/timetable-ko-dark.png">
  <img alt="방 세 개의 시간표. A 스튜디오에 09:00 예약이 세 개라서 세 방 모두 09:00 줄이 세 칸 높이이고 긴 예약은 걸친 줄 옆에 막대로 표시됩니다." src="./docs/images/timetable-ko-light.png">
</picture>

A 스튜디오의 09:00 예약이 세 개라서 09:00 줄은 모든 방에서 세 칸 높이입니다. 방이 달라도 시간이 가로로 맞습니다.
일반 캘린더라면 세 예약을 좁은 칸 셋으로 쪼개 나란히 놓았을 겁니다.

> **상태:** 초기 개발 단계(v0.x)입니다. API가 바뀔 수 있습니다. 변경 사항은 [CHANGELOG.ko.md](./CHANGELOG.ko.md)에
> 기록합니다.

## 빠른 시작

```bash
npm install @blueheart0/elastic-timetable-react
```

```tsx
import { ElasticTimetable } from "@blueheart0/elastic-timetable-react";
import "@blueheart0/elastic-timetable-react/styles.css";

const columns = [
  { id: "a", label: "A실" },
  { id: "b", label: "B실" },
];

const items = [
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "김 · 피팅", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "박 · 준비", order: 2 },
  { id: "3", column: "b", start: "09:10", end: "09:20", title: "이 · 검토" },
];

export function Schedule() {
  return <ElasticTimetable items={items} columns={columns} start="09:00" end="18:00" step={10} />;
}
```

React 19가 필요합니다. ESM 전용이고 TypeScript 타입이 들어 있습니다. prop 전체와 키보드 사용, 큰 표는
[React 컴포넌트 API](./docs/api.ko.md)에 있습니다.

## 예약 화면에서 다루는 경우

병원, 스튜디오, 미용실처럼 같은 방, 같은 시각에 짧은 예약이 몰리는 접수 화면에서 나온 라이브러리입니다. 일반
캘린더가 다루지 않는 아래 경우를 처리합니다. 경우마다 [레이아웃 동작 명세](./docs/behavior.ko.md)에 번호 붙은
규칙이 있고 그 규칙을 지키는 테스트와 스토리가 있습니다.

- 바쁜 줄은 모든 열에서 같이 늘어납니다. 그래서 빈 방도 바쁜 방과 줄이 맞습니다.
- 칸 안의 카드는 `order`(예: 접수 순서) 순으로 쌓입니다. `order`가 같으면 입력 순서를 따릅니다.
- 예약은 줄 단위로 놓입니다. 09:07 예약은 09:00 줄에 들어가고 09:10에 끝나는 예약은 09:10 줄에 걸치지 않습니다.
- 여러 줄에 걸친 예약은 카드 하나와 막대로 보여 주거나(`mode="start"`) 줄마다 카드를 반복합니다(`mode="repeat"`).
- 시간축을 22:00부터 02:00까지 잡을 수 있습니다. 자정을 넘는 예약은 다음 날 열에서 이어집니다.
- 열을 날짜 아래 방처럼 중첩할 수 있고 헤더도 여러 단으로 그립니다.
- 형식이 틀린 시간, 중복 id, `NaN` order가 들어오면 틀린 화면을 그리지 않고 오류를 냅니다.
- 5분 단위 일주일(12,000칸 이상)처럼 큰 표는 화면 근처만 그립니다. 배치는 그대로 CSS Grid이고 그리지 않은 예약도
  Ctrl+F로 찾을 수 있습니다.

표 구조와 진짜 버튼을 쓰고 방향키로 이동하며 스크린리더가 카드의 시간 범위를 읽습니다. 접근성은 실제 브라우저에서
axe-core로 검사합니다. 시간은 분, `"HH:mm"`, ISO 문자열, `Date`, `Temporal` 어느 형식으로 넣어도 됩니다.

## 테마

스타일은 순수 CSS이고 `--et-*` 변수로 바꿉니다. 라이트/다크 모드를 지원합니다. [Astryx](https://github.com/facebook/astryx)
테마 세 가지가 함께 들어 있습니다. Astryx 앱에서는 `themes/astryx.css`가 앱의 토큰을 그대로 읽습니다.

<img alt="같은 시간표를 Astryx Neutral, Matcha, Y2K 테마로 그린 모습" src="./docs/images/themes.png">

```css
.my-schedule {
  --et-line-height: 1.5rem;
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-bar: #f59f00;
}
```

변수 목록은 [테마와 다크 모드](./docs/theming.ko.md)에, 부분별 스타일과 cascade layer, Tailwind, CSS Modules는
[스타일 커스터마이징](./docs/customizing.ko.md)에 있습니다.

## 패키지

| 패키지                                                    | 설명                                                      |
| --------------------------------------------------------- | --------------------------------------------------------- |
| [`@blueheart0/elastic-timetable-react`](./packages/react) | React 컴포넌트와 기본 스타일 (core를 다시 내보냄)         |
| [`@blueheart0/elastic-timetable`](./packages/core)        | 프레임워크와 의존성이 없는 레이아웃 엔진: 항목 → 줄, 배치 |

두 패키지는 npm에 올라 있습니다: [react](https://www.npmjs.com/package/@blueheart0/elastic-timetable-react), [core](https://www.npmjs.com/package/@blueheart0/elastic-timetable). 버전은 항상 같습니다.

core는 줄 높이와 배치만 계산합니다. DOM이든 canvas든 원하는 방식으로 그리면 됩니다([코어 직접 쓰기](./docs/api.ko.md#코어-직접-쓰기)).

## 문서

| 페이지                                          | 내용                                                           |
| ----------------------------------------------- | -------------------------------------------------------------- |
| [React 컴포넌트 API](./docs/api.ko.md)          | 모든 prop, 키보드와 스크린리더, 큰 표, core API                |
| [레이아웃 동작 명세](./docs/behavior.ko.md)     | 정확한 레이아웃 규칙. 규칙마다 테스트가 쓰는 id가 있음         |
| [테마와 다크 모드](./docs/theming.ko.md)        | `--et-*` 변수, 다크 모드, Astryx 테마                          |
| [스타일 커스터마이징](./docs/customizing.ko.md) | 부분별 스타일, 렌더 함수, cascade layer, Tailwind, CSS Modules |
| [렌더링 성능](./docs/performance.ko.md)         | 배치를 CSS Grid로 하는 이유(측정 결과), 가상화 한계            |
| [비교 및 선택 가이드](./docs/comparison.ko.md)  | 캘린더 라이브러리 비교와 React 18 / Vue / Vanilla 코어 가이드  |
| [Storybook](./docs/storybook.ko.md)             | 규칙별 스토리와 CI의 실제 브라우저 검사                        |
| [배포하기](./docs/releasing.ko.md)              | npm에 버전을 배포하는 방법                                     |

같은 문서를 영어와 한국어로 [웹사이트](https://blueheart0.github.io/elastic-timetable/ko/)에서도 볼 수 있습니다.

## 개발

Node 22 이상과 pnpm이 필요합니다.

```bash
pnpm install
pnpm dev                # 데모 앱 (라이브러리 소스 핫 리로드)
pnpm storybook          # 모든 레이아웃 규칙과 큰 표 사례
pnpm --filter site dev  # 웹사이트 (랜딩 페이지와 문서)
pnpm test               # 단위 테스트(Vitest)와 브라우저 테스트(Playwright Chromium)
pnpm test:coverage      # 같은 테스트를 커버리지와 함께 (최소 기준은 vitest.config.ts)
pnpm typecheck
pnpm lint               # Biome
pnpm build              # 패키지 빌드
pnpm check:packages     # 빌드 후: 패키지를 묶어서 publint와 are-the-types-wrong으로 검사
pnpm check:release      # 두 패키지 버전이 같고 변경 기록에 그 버전 절이 있는지 확인
```

CI는 Storybook을 실제 브라우저에서도 실행합니다(모든 스토리 렌더링, 가상화, 페이지 내 찾기).

## 로드맵

- [x] 늘어나는 줄, 쌓기 순서, 두 가지 걸침 모드를 갖춘 레이아웃 엔진
- [x] 중첩 열, 현재 시각 줄 강조, 접근 가능한 클릭을 갖춘 React 렌더러
- [x] 키보드 이동 (방향키, `role="grid"`)
- [x] 문서 사이트
- [x] npm 배포 (0.1.0, 0.2.0, 0.2.1, 0.3.0)
- [x] 드래그로 항목을 행과 열 사이로 옮기기, 행 단위로 길이 바꾸기 (포인터와 키보드)
- [x] 아주 바쁜 열에서 진행 막대 레인 수 제한

## 라이선스

[MIT](./LICENSE)

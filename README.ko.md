# elastic-timetable

[![npm](https://img.shields.io/npm/v/@blueheart0/elastic-timetable-react?label=npm)](https://www.npmjs.com/package/@blueheart0/elastic-timetable-react)
[![CI](https://github.com/blueheart0/elastic-timetable/actions/workflows/ci.yml/badge.svg)](https://github.com/blueheart0/elastic-timetable/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

**여러 자원에 짧은 예약이 촘촘하게 몰리는 예약 화면**을 위한 React 시간표입니다. 시간 줄은 고정 간격이고, 한 줄에
예약이 여러 개 들어오면 **그 줄이 모든 열에서 함께 높아지고** 예약을 순서대로 쌓습니다. 카드가 옆으로 좁아지거나
서로 가려지지 않습니다.

**[웹사이트와 라이브 데모](https://blueheart0.github.io/elastic-timetable/ko/)** ·
[문서](https://blueheart0.github.io/elastic-timetable/ko/docs/api) ·
[Storybook](https://blueheart0.github.io/elastic-timetable/storybook/) ·
[English](./README.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/timetable-ko-dark.png">
  <img alt="방 세 개의 시간표. A 스튜디오에 09:00 예약이 세 개라서 세 방 모두 09:00 줄이 세 칸 높이이고, 긴 예약은 걸친 줄 옆에 막대로 표시됩니다." src="./docs/images/timetable-ko-light.png">
</picture>

A 스튜디오에 09:00 예약이 세 개라서 모든 방에서 09:00 줄이 세 칸 높이가 되고, 시간은 가로로 맞습니다. 일반
캘린더라면 세 예약을 좁은 칸 세 개로 나눠 옆에 붙였을 겁니다.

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

React 19가 필요합니다. ESM 전용이고 TypeScript 타입이 들어 있습니다. 모든 prop, 키보드 사용, 큰 표:
[React 컴포넌트 API](./docs/api.ko.md).

## 캘린더가 아니라 예약 화면을 위해

elastic-timetable은 병원, 스튜디오, 미용실처럼 같은 방, 같은 시각에 짧은 예약이 몰리는 접수 화면에서 나왔습니다.
아래 경우를 다루고, 각각 [docs/behavior.ko.md](./docs/behavior.ko.md)에 번호가 붙은 규칙이며 테스트와 스토리가
있습니다.

- **바쁜 줄은 모든 열에서 늘어납니다.** 빈 방도 바쁜 방과 줄이 맞습니다.
- **칸 안의 순서는 직접 정합니다.** 카드는 `order`(예: 접수 순서), 그다음 입력 순서로 쌓입니다.
- **항목은 줄에 맞춰집니다.** 09:07은 09:00 줄에 놓이고, 09:10에 끝나는 예약은 09:10 줄에 걸치지 않습니다.
- **긴 항목**은 카드 하나와 걸친 줄의 막대로(`mode="start"`), 또는 줄마다 카드로(`mode="repeat"`) 보여 줍니다.
- **자정을 넘는 예약.** 시간축을 22:00부터 02:00까지 둘 수 있고, 자정을 넘는 예약은 다음 날 열에서 이어집니다.
- **날짜 × 방.** 열을 중첩하고 여러 단계 헤더를 그립니다.
- **잘못된 데이터는 바로 실패합니다.** 형식이 틀린 시간, 중복 id, `NaN` order는 오류를 냅니다.
- **큰 표.** 5분 단위 일주일(12,000칸 이상)도 화면 근처만 그리고, 배치는 그대로 CSS Grid이며, Ctrl+F로 그리지 않은
  예약도 찾습니다.

기본 접근성(표 구조, 진짜 버튼, 방향키 이동, 스크린리더용 시간 안내, 실제 브라우저에서 axe-core 검사)을 갖추고 있고,
시간은 분, `"HH:mm"`, ISO 문자열, `Date`, `Temporal`로 넣을 수 있습니다.

## 테마

`--et-*` CSS 변수로 바꾸는 순수 CSS이고, 라이트/다크를 지원합니다. [Astryx](https://github.com/facebook/astryx)
테마 세 가지가 함께 들어 있고, `themes/astryx.css`는 Astryx 앱의 토큰을 그대로 따라갑니다.

<img alt="같은 시간표를 Astryx Neutral, Matcha, Y2K 테마로 그린 모습" src="./docs/images/themes.png">

```css
.my-schedule {
  --et-line-height: 1.5rem;
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-bar: #f59f00;
}
```

변수 전체: [테마와 다크 모드](./docs/theming.ko.md). 부분별 스타일, cascade layer, Tailwind, CSS Modules:
[스타일 커스터마이징](./docs/customizing.ko.md).

## 패키지

| 패키지                                                    | 설명                                                      |
| --------------------------------------------------------- | --------------------------------------------------------- |
| [`@blueheart0/elastic-timetable-react`](./packages/react) | React 컴포넌트와 기본 스타일 (core를 다시 내보냄)         |
| [`@blueheart0/elastic-timetable`](./packages/core)        | 프레임워크와 의존성이 없는 레이아웃 엔진: 항목 → 줄, 배치 |

core는 줄 높이와 배치만 계산하므로 무엇으로든 그릴 수 있습니다: [코어 직접 쓰기](./docs/api.ko.md#코어-직접-쓰기).

## 문서

| 페이지                                          | 내용                                                           |
| ----------------------------------------------- | -------------------------------------------------------------- |
| [React 컴포넌트 API](./docs/api.ko.md)          | 모든 prop, 키보드와 스크린리더, 큰 표, core API                |
| [레이아웃 동작 명세](./docs/behavior.ko.md)     | 정확한 레이아웃 규칙. 규칙마다 테스트가 쓰는 id가 있음         |
| [테마와 다크 모드](./docs/theming.ko.md)        | `--et-*` 변수, 다크 모드, Astryx 테마                          |
| [스타일 커스터마이징](./docs/customizing.ko.md) | 부분별 스타일, 렌더 함수, cascade layer, Tailwind, CSS Modules |
| [렌더링 성능](./docs/performance.ko.md)         | 배치를 CSS Grid로 하는 이유(측정 결과), 가상화 한계            |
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
- [ ] npm 배포
- [ ] 드래그로 항목을 행과 열 사이로 옮기기, 행 단위로 길이 바꾸기
- [ ] 아주 바쁜 열에서 진행 막대 레인 수 제한

## 라이선스

[MIT](./LICENSE)

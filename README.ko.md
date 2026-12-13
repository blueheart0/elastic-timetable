# elastic-timetable

[English](./README.md)

**여러 자원에 짧은 예약이 촘촘하게 몰리는 일정**을 위한 시간표 레이아웃입니다. 시간 줄은 고정 간격이고, 한 줄에 항목이 여러 개 들어오면 **그 줄의 높이가 늘어나** 항목을 순서대로 쌓습니다. 같은 줄은 모든 열에서 함께 늘어나서, 가로로 시간이 항상 맞습니다.

```
         │      A실         │      B실         │
  09:00  │ [1. 김 · 피팅  ] │ [1. 이 · 검토  ] │  ← 3개라서 이 줄은 3칸 높이
         │ [2. 박 · 준비  ] │                  │    (모든 열이 같이 높아짐)
         │ [3. 조 · 상담  ] │                  │
  09:10  │ [1. 한 · 촬영  ] │                  │  ← 1개, 기본 높이
  09:20  │                  │ [1. 오 · 정리  ] │
```

일반 캘린더는 시간축을 고정하고, 겹치는 일정을 점점 좁은 칸으로 나눕니다. 병원, 스튜디오, 미용실, 회의실처럼 같은 자원에 짧은 예약이 몰리면 카드가 너무 좁아져 읽을 수 없게 됩니다. elastic-timetable은 카드를 항상 전체 폭으로 유지하고, 대신 시간축을 늘립니다.

> **상태:** 초기 개발 단계(v0.x)입니다. API가 바뀔 수 있고, 아직 npm에 배포하지 않았습니다.

## 특징

- **늘어나는 줄**: 줄 높이는 그 줄에서 가장 바쁜 칸에 맞춰지고, 같은 줄의 모든 열이 함께 늘어납니다.
- **안정적인 쌓기 순서**: 칸 안에서는 `order`(예: 등록 순서), 그다음 입력 순서로 위에서 아래로 쌓습니다.
- **긴 항목 보기 모드 2가지**
  - `"start"`: 시작 줄에 카드 하나 + 이어지는 줄에 진행 막대
  - `"repeat"`: 걸친 모든 줄에 카드 반복
- **중첩 열**: 날짜 × 방처럼 여러 단계 헤더를 지원합니다.
- **headless 코어**: `@elastic-timetable/core`는 프레임워크와 무관한, 의존성 없는 TypeScript입니다.
- **다양한 시간 입력**: 분, `"HH:mm"`, ISO 문자열, `Date`, `Temporal` 객체
- **기본 접근성**: 표 구조, 클릭 가능한 항목과 칸은 진짜 버튼, 탭 한 번으로 들어가 방향키로 이동, 스크린리더용 시간 안내, 실제 브라우저에서 axe-core로 검사
- **테마**: `--et-*` CSS 변수로 바꿀 수 있는 순수 CSS, 라이트/다크 모드

사용법, props, 테마 변수, 코어 API, 개발 명령은 [영어 README](./README.md)를 참고하세요.

## 동작 명세

쌓는 순서, 긴 일정 표시 방식, 범위 밖 처리 같은 레이아웃 규칙은 [docs/behavior.ko.md](./docs/behavior.ko.md)에 정리되어 있습니다. 규칙마다 id가 있고, 그 규칙을 지키는 테스트 이름에 같은 id가 붙어 있습니다.

모든 규칙과 큰 표 사례(가상화, Ctrl+F)는 Storybook story로도 볼 수 있습니다: `pnpm storybook` ([docs/storybook.ko.md](./docs/storybook.ko.md)).

## 렌더링 성능

본문 셀이 1,500개 이상이면 화면 근처의 행과 열만 그리는 가상화가 자동으로 켜집니다. 배치는 그대로 CSS Grid가 하고, 화면에 나왔던 행의 실제 높이로 스크롤바를 보정하고, 가로로 스크롤해도 행 높이가 유지되며, 그려지지 않은 아이템도 브라우저 찾기(Ctrl+F)로 찾을 수 있습니다. `virtualize={false}`로 끄거나 `virtualize`로 항상 켤 수 있습니다.

CSS Grid 배치와 JS 절대 좌표 방식의 비교, 가상화 측정 결과와 한계는 [docs/performance.ko.md](./docs/performance.ko.md)에 측정 결과와 함께 정리되어 있습니다(벤치마크 앱: `apps/bench`).

## 개발

Node 22 이상과 pnpm이 필요합니다.

```bash
pnpm install
pnpm dev             # 데모 앱 (라이브러리 소스 핫 리로드)
pnpm storybook       # 모든 레이아웃 규칙과 큰 표 사례 (docs/storybook.ko.md)
pnpm test            # 단위 테스트(Vitest)와 브라우저 테스트(*.browser.test.tsx, Playwright Chromium)
pnpm test:coverage   # 같은 테스트를 커버리지와 함께 (결과는 coverage/, 최소 기준은 vitest.config.ts)
pnpm typecheck
pnpm lint            # Biome
pnpm build           # 패키지 빌드
pnpm check:packages  # 빌드 후: 패키지를 묶어서 publint와 are-the-types-wrong으로 검사
```

CI는 Storybook을 실제 브라우저에서도 실행합니다(모든 story 렌더링, 가상화, 페이지 내 찾기).
[docs/storybook.ko.md](./docs/storybook.ko.md#브라우저-검사)를 참고하세요.

## 라이선스

[MIT](./LICENSE)

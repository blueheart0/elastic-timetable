# AGENTS.md

`blueheart0/elastic-timetable` 모노레포에서 작업하는 AI 에이전트를 위한 프로젝트 안내서입니다.

## 프로젝트 개요

- **목적**: 병원·스튜디오·미용실처럼 같은 방, 같은 시각에 짧은 예약이 몰리는 예약 화면용 탄력적 시간표 라이브러리.
- **핵심 동작**: 시간 줄 간격은 고정이고, 한 줄에 예약이 여러 개 몰리면 그 줄이 모든 열에서 함께 늘어나며 카드는 `order`(및 입력 순서)대로 쌓입니다.
- **현재 버전**: `0.8.1` (`0.x` 초기 개발 단계, API 변경 가능). React 19 · Vue 3.5+ · Svelte 5 · Web Components + ESM 전용 + TypeScript(`typescript@^7.0.2`).

## 저장소 구조

- `packages/core` (`@blueheart0/elastic-timetable`): 의존성 없는 프레임워크 무관 레이아웃 엔진(`computeLayout`, `flattenColumns`, `toMinutes`, `formatMinutes`), `./dom` 공용 상호작용·가상화 컨트롤러, `./styles.css` 및 `./themes/astryx*.css` 단일 원본.
- `packages/react` (`@blueheart0/elastic-timetable-react`): React 19 `<ElasticTimetable>` 어댑터.
- `packages/vue` (`@blueheart0/elastic-timetable-vue`): Vue 3.5+ `<ElasticTimetable>` 어댑터 (`#item`/`#time`/`#column-header` scoped slots, `useTemplateRef` 핸들).
- `packages/svelte` (`@blueheart0/elastic-timetable-svelte`): Svelte 5(Runes & Snippets) `<ElasticTimetable>` 어댑터 (`dist/ElasticTimetable.svelte` 순수 JS 변환 배포).
- `packages/wc` (`@blueheart0/elastic-timetable-wc`): 무의존성 Web Component `<elastic-timetable>` 어댑터 (Light DOM, SSR 안전).
- `apps/demo`, `apps/demo-vue`, `apps/demo-svelte`: React / Vue / Svelte 인터랙티브 데모 앱 (`pnpm dev`, `pnpm dev:vue`, `pnpm dev:svelte`).
- `apps/storybook`: 레이아웃 규칙별 스토리, 한국어/영어 전환, 큰 표/가상화/Ctrl+F 검증 (`pnpm storybook`).
- `apps/site`: GitHub Pages용 랜딩(프레임워크 전환 탭) 및 문서 사이트 (`pnpm --filter site dev`).
- `apps/bench`: CSS Grid 및 가상화 성능 벤치마크.
- `docs/`: 영문(`*.md`)과 한국어(`*.ko.md`) 문서 쌍 (`api`, `behavior`, `theming`, `customizing`, `performance`, `comparison`, `frameworks`, `storybook`, `releasing`).
- `scripts/`: `build-astryx-themes.mjs`, `check-packages.mjs`, `check-release.mjs`, `coverage-summary.mjs`, `capture-doc-media.mjs`.

## Remote `/env-setup` 및 개발 환경

- **런타임 요구사항**: Node `>=22` (CI 기준 Node 24), `pnpm@12.23.0` (`packageManager`).
- **초기 환경 구성 명령**:

  ```bash
  corepack enable
  pnpm install --frozen-lockfile
  pnpm exec playwright install --with-deps chromium
  ```
- `vitest.config.ts`의 브라우저 테스트(`*.browser.test.{ts,tsx}`)는 Playwright Chromium을 사용합니다. 시스템 Chrome 경로가 있으면 `CHROMIUM=/path/to/chrome` 환경 변수로 지정할 수 있습니다.

## 검증 명령어 (CI 기준)

작업 후 관련 검증을 실행하세요. PR 전에는 아래 CI 기준을 모두 만족해야 합니다.

```bash
pnpm lint                                      # Biome 검사 (format + lint)
pnpm check:release                             # 다섯 패키지 버전 일치 및 CHANGELOG 섹션 확인
pnpm typecheck                                 # 전체 워크스페이스 타입 검사
pnpm test                                      # 단위(unit) + 브라우저(browser) Vitest 실행
pnpm test:bdd                                  # vitest-cucumber BDD 스펙 실행
pnpm test:coverage                             # 커버리지 기준 포함 테스트 (vitest.config.ts)
pnpm test:mutation                             # Stryker 변이 테스트 (stryker.config.mjs, 단위 테스트 기반)
pnpm test:mutation:bdd                         # Stryker 변이 테스트 (stryker.bdd.config.mjs, BDD 시나리오 전체 실행)
node scripts/build-astryx-themes.mjs --check   # Astryx 테마 프리셋 동기화 검사
pnpm build                                     # packages/* 빌드
node --input-type=module -e "await import('./packages/core/dist/index.js'); await import('./packages/core/dist/dom/index.js'); await import('./packages/react/dist/index.js'); await import('./packages/vue/dist/index.js'); await import('./packages/wc/dist/index.js')"
pnpm check:packages                            # pack 후 publint + are-the-types-wrong 검사
pnpm --filter demo build
pnpm --filter demo-vue build
pnpm --filter demo-svelte build
pnpm --filter site build
pnpm --filter storybook build-storybook
```

## 핵심 컨벤션 및 주의사항

1. **코드 스타일 (Biome)**: `biome.json` 기준 — 스페이스 2칸, 큰따옴표(`"`), trailing comma(`all`), 세미콜론(`always`), 줄 너비 120, import 자동 정렬.
2. **문서 한/영 동시 관리**: 공개 API·동작·테마·릴리스 변경 시 `README.md`/`README.ko.md`, `CHANGELOG.md`/`CHANGELOG.ko.md`, `docs/*.md`/`docs/*.ko.md`를 함께 갱신합니다.
3. **레이아웃 동작 명세 연동**: 레이아웃 계산이나 렌더링 규칙을 바꾸면 `docs/behavior.md`·`docs/behavior.ko.md`의 번호 붙은 규칙 ID와 대응하는 테스트·Storybook 스토리를 함께 업데이트합니다.
4. **접근성(a11y) 유지**:
   - 표 구조(`role="table"` / 상호작용 시 `role="grid"`), roving tabindex 방향키 이동, `aria-current="time"`, `aria-colspan`/`aria-rowspan`/`aria-colindex` 정합성을 깨뜨리지 않습니다.
   - 브라우저 테스트의 `axe-core` 검사와 Biome 접근성 lint 규칙을 통과해야 합니다.
5. **ESM 및 패키지 배포 제약**:
   - `packages/core`와 `packages/react`의 버전은 항상 동일하게 유지합니다.
   - 빌드된 `dist/index.js`가 번들러 없이 순수 Node ESM에서 바로 `import`되어야 하므로 상대 경로 import 규칙(`.js` 확장자 등)과 `package.json` `exports`를 유지합니다.
   - 배포되는 `packages/*`에는 `workspace:` 의존성 범위가 남지 않도록 `pnpm check:packages`로 확인합니다(`@blueheart0/elastic-timetable-react`는 pack 시 변환 검증).
6. **커버리지 임계값**: `vitest.config.ts`에 `statements: 95`, `branches: 87`, `functions: 95`, `lines: 97` 기준이 설정되어 있습니다.
7. **Git / PR 워크플로**:
   - `blueheart0/elastic-timetable` 저장소는 squash-only 병합과 병합 후 브랜치 자동 삭제를 사용합니다.
   - 커밋 제목과 PR 제목은 간결한 한국어로 작성하고, 변경 이유와 검증 결과를 요약합니다.
8. **새 버전·기능 릴리스 전 필수 동기화 체크리스트**:
   - `docs/*.{md,ko.md}` (`api`, `behavior`, `theming`, `customizing`, `comparison`, `frameworks`, `storybook`, `releasing`) 및 `docs/images/releasing-pipeline-*.svg`
   - `apps/storybook/src/docs/**` (MDX 문서) 및 `apps/storybook/src/*.stories.tsx` (예제 스토리)
   - `apps/site` (`src/i18n.ts`, `src/pages/ThemeBuilderPage.tsx`, `public/llms.txt`)
   - `README.md`/`README.ko.md`, `CHANGELOG.md`/`CHANGELOG.ko.md`, `AGENTS.md`

## 개인 위키(`llm-wiki`) 양방향 연동 규칙 (Multi-Repo Remote / 로컬 공용)

- **조회**: 같은 워크스페이스 또는 상위 디렉토리(`../llm-wiki`)에 `llm-wiki` 저장소가 함께 연결되어 있다면, 과거 설계 결정·트러블슈팅을 추측하지 말고 먼저 `llm-wiki/index.md`와 공통 개발 원칙(`wiki/concepts/dev-preferences.md`)을 읽은 뒤 관련 페이지(`wiki/projects/develop-elastic-timetable.md`, `wiki/concepts/elastic-timetable-*`, `wiki/howto/elastic-timetable-*` 등) 1~3개만 조회합니다.
- **기록 (양방향)**: 중요한 설계 결정·트러블슈팅 교훈을 남길 때는 기존 위키 페이지를 수정하지 말고 `llm-wiki/raw/remote/YYYY-MM-DD-elastic-timetable-<주제>.md`로 **새 파일만 추가**합니다(비밀값 절대 금지). `llm-wiki`가 연결되어 있지 않으면 이 규칙은 무시합니다.

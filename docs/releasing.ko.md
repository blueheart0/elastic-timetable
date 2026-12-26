# 배포하기

[English](./releasing.md)

`@blueheart0/elastic-timetable`, `@blueheart0/elastic-timetable-react`, `@blueheart0/elastic-timetable-vue`, `@blueheart0/elastic-timetable-svelte`, `@blueheart0/elastic-timetable-wc`는 항상 동일한 버전으로 함께 배포합니다. npm 배포는 수동 실행 전용 **Release** 워크플로([`.github/workflows/release.yml`](../.github/workflows/release.yml))로만 진행되며, push·병합·태그 생성만으로는 npm에 배포되지 않습니다. 반면 문서 사이트, Storybook, Vue/Svelte 데모는 `main` 병합 시 **Pages** 워크플로로 자동 배포됩니다.

![CI 검증부터 npm 동시 배포 및 GitHub Pages 자동 배포까지의 흐름](./images/releasing-pipeline-ko.svg)

## 새 버전 배포 절차

1. **버전 동기화:** `packages/core`, `packages/react`, `packages/vue`, `packages/svelte`, `packages/wc` 다섯 곳의 `package.json` `version`을 같은 값으로 올립니다. `0.x`에서는 호환성이 깨지는 변경을 마이너 버전(`0.3.0` → `0.4.0`), 그 외 변경을 패치 버전으로 올립니다. `0.4.0-beta.1` 같은 사전 배포 버전은 npm `next` dist-tag로 발행됩니다.
2. **CHANGELOG 갱신:** [`CHANGELOG.md`](../CHANGELOG.md)와 [`CHANGELOG.ko.md`](../CHANGELOG.ko.md) 모두에서 `[Unreleased]` 항목을 오늘 날짜의 `## [x.y.z] - YYYY-MM-DD` 섹션으로 옮기고 하단 비교 링크를 추가합니다.
3. **사전 검사 및 PR 병합:** `pnpm check:release`를 통과한 뒤 PR을 열고, CI 통과 후 `main`에 스쿼시 병합합니다.
4. **Dry run 검증:** GitHub Actions → **Release** → **Run workflow**를 `main`에서 `publish`를 끈 상태로 실행합니다. 전체 검사(lint, 타입, `pnpm test:coverage`, `pnpm test:bdd`, Astryx 테마 동기화 검사 `node scripts/build-astryx-themes.mjs --check`, 빌드, `./export.js`를 포함한 `dist` 진입점의 순수 Node ESM `import` 확인, `pnpm check:packages`), `npm whoami` 토큰 확인, `pnpm publish --dry-run`이 실행됩니다.
5. **실제 배포:** `publish`를 켜고 다시 실행합니다. 같은 검사를 거친 뒤 다섯 패키지를 [provenance](https://docs.npmjs.com/generating-provenance-statements)와 함께 동시 배포하고, `vx.y.z` 태그 푸시와 GitHub Release 생성(`CHANGELOG.md` 본문 사용)을 수행합니다.

배포 도중 일부 패키지만 발행된 채 실패하면 원인을 해결하고 워크플로를 다시 실행하세요. `pnpm publish`는 이미 npm에 존재하는 버전을 자동으로 건너뛰며, 태그와 GitHub Release는 다섯 패키지 배포가 모두 완료된 뒤에만 생성됩니다.

## 릴리스 보호 검사

| 검사                                       | 차단하는 문제                                                                     |
| ------------------------------------------ | --------------------------------------------------------------------------------- |
| `pnpm check:release`                       | 다섯 패키지 버전 불일치, CHANGELOG 섹션 누락                                      |
| `node scripts/check-release.mjs --release` | 섹션 날짜 누락, `vx.y.z` 태그 중복                                                |
| `pnpm check:packages`                      | tarball 검증: `publint`, `are-the-types-wrong`, 잔여 `workspace:` 범위, 포함 파일 |
| 순수 Node ESM `import` + Svelte 컴파일     | 번들러 없이 Node에서 직접 로드할 수 없는 `dist` 파일·Svelte runes 컴파일 오류     |

## npm 인증 및 환경 설정

1. **npm 계정 및 공개 설정:** 개인 scope `@blueheart0` 아래에 배포하며 2FA를 활성화합니다. 다섯 패키지의 `publishConfig.access`가 `"public"`이고 워크플로가 `--access public`을 전달하므로 공개 패키지로 발행됩니다.
2. **GitHub environment (`npm`):** 저장소 **Settings → Environments →** `npm`에 `NPM_TOKEN`(granular access token, _Read and write_ 권한, CI용 2FA bypass 활성)을 등록합니다. 필요하면 required reviewer를 지정해 수동 승인 단계를 추가할 수 있습니다.
3. **OIDC Trusted Publishing 전환 (권장):** 패키지 생성 후에는 각 패키지에 이 저장소와 `release.yml`을 [trusted publisher](https://docs.npmjs.com/trusted-publishers)로 등록하고 장기 토큰(`NPM_TOKEN`)을 제거할 수 있습니다.

## 웹사이트·Storybook·프레임워크 데모 배포 (GitHub Pages)

- [blueheart0.github.io/elastic-timetable](https://blueheart0.github.io/elastic-timetable/) 웹사이트(`apps/site`, Astryx 기반)는 랜딩 페이지와 `docs/*.md`를 한·영으로 제공하며, `/storybook/`에 정적 Storybook, `/demos/vue/`와 `/demos/svelte/`에 각 프레임워크 데모 앱을 함께 포함합니다.
- **Pages** 워크플로([`.github/workflows/pages.yml`](../.github/workflows/pages.yml))는 `apps/site/**`, `apps/storybook/**`, `apps/demo-vue/**`, `apps/demo-svelte/**`, `docs/**`, `packages/**`, `pnpm-lock.yaml`을 수정하는 `main` push 또는 수동 실행 시 자동으로 빌드·배포합니다.
- 최초 1회 **Settings → Pages → Build and deployment → Source: GitHub Actions** 설정이 필요하며, 무료 플랜에서는 공개 저장소여야 합니다.
- 패키지 README(`packages/{react,vue,svelte,wc}/README*.md`)의 이미지는 npm 페이지에서도 표시되도록 `raw.githubusercontent.com` 절대 URL을 사용합니다.

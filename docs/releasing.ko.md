# 배포하기

[English](./releasing.md)

`@blueheart0/elastic-timetable`와 `@blueheart0/elastic-timetable-react`는 항상 함께, 같은 버전으로 배포합니다. npm 배포는
**Release** 워크플로([`.github/workflows/release.yml`](../.github/workflows/release.yml))만 하고, 이 워크플로는
관리자가 직접 실행할 때만 돕니다. push, 머지, 태그로는 아무것도 배포되지 않습니다.

## 처음 한 번 준비

1. **npm 계정.** 패키지는 npm 사용자 `blueheart0`의 개인 scope인 `@blueheart0`로 배포합니다. 조직은 필요 없고,
   npmjs.com에 그 사용자 이름으로 가입한 뒤 2FA를 켜면 됩니다. scope가 붙은 패키지는 기본이 비공개라서 두
   `package.json`에 `publishConfig.access: "public"`을 두었고 워크플로도 `--access public`으로 배포하므로, 첫 배포부터
   공개 패키지로 만들어집니다.
2. **토큰.** npmjs.com에서 패키지 _Read and write_ 권한이 있는 granular access token을 만듭니다. 첫 배포 전에는
   패키지가 없으므로 _All packages_를 고릅니다(배포 후 두 패키지로 좁힐 수 있습니다). CI는 일회용 비밀번호를 입력할
   수 없으므로 2FA 우회(bypass 2FA)를 켭니다.
3. **GitHub environment.** 저장소의 Settings → Environments → `npm`(첫 실행 때 자동으로 생기며, 직접 만들어도 됩니다)에
   그 토큰을 `NPM_TOKEN` secret으로 넣습니다. 원하면 자신을 required reviewer로 추가해서, 실행할 때마다 한 번 더
   승인해야 시작되게 할 수 있습니다.

첫 배포 후에는 npm에 패키지가 생기므로 [trusted publishing](https://docs.npmjs.com/trusted-publishers)(OIDC, 오래
쓰는 토큰 없음)으로 바꿀 수 있습니다. 각 패키지의 trusted publisher로 이 저장소와 `release.yml`을 등록하고 토큰은
지웁니다.

## 버전 배포 순서

1. **버전.** `packages/core/package.json`과 `packages/react/package.json`의 `version`을 같은 값으로 바꿉니다. 0.x
   동안에는 호환되지 않는 변경은 마이너 버전(0.1.0 → 0.2.0), 나머지는 패치 버전으로 올립니다. `0.2.0-beta.1` 같은
   사전 배포 버전은 npm dist-tag `next`로 배포됩니다.
2. **변경 기록.** [`CHANGELOG.md`](../CHANGELOG.md)와 [`CHANGELOG.ko.md`](../CHANGELOG.ko.md) 모두에서
   `[Unreleased]` 아래 항목을 오늘 날짜의 `## [x.y.z] - YYYY-MM-DD` 절로 옮기고, 맨 아래에 링크를 추가합니다.
3. `pnpm check:release`(버전과 변경 기록 확인)를 실행하고 PR을 엽니다. CI가 통과하면 `main`에 머지합니다.
4. **dry run.** Actions → Release → Run workflow를 `main`에서 *publish*를 끈 채로 실행합니다. 모든 검사(lint, 타입,
   테스트, 빌드, 묶은 패키지 검사)를 하고, `npm whoami`로 `NPM_TOKEN`을 확인한 뒤(로그에 npm 사용자가 나옵니다)
   `pnpm publish --dry-run`을 실행합니다. 실제 배포를 막을 문제가 남아 있으면 경고로 알려 줍니다.
5. **배포.** *publish*를 켜고 다시 실행합니다. 같은 검사를 거친 뒤 두 패키지를
   [provenance](https://docs.npmjs.com/generating-provenance-statements)와 함께 배포하고, `vx.y.z` 태그를 push하고,
   `CHANGELOG.md`의 해당 버전 절을 내용으로 GitHub release를 만듭니다.

배포가 중간에 실패하면(예: core는 배포됐는데 react는 실패) 원인을 고치고 워크플로를 다시 실행하면 됩니다.
`pnpm publish`는 이미 npm에 있는 버전은 건너뜁니다. 태그와 GitHub release는 두 패키지가 모두 배포된 뒤에만 만듭니다.

## 배포를 지키는 검사

| 검사                                       | 잡아내는 것                                                         |
| ------------------------------------------ | ------------------------------------------------------------------- |
| `pnpm check:release`                       | 두 패키지 버전이 다름, 변경 기록에 그 버전 절이 없음                |
| `node scripts/check-release.mjs --release` | 추가로: 그 절에 날짜가 아직 없음, `vx.y.z` 태그가 이미 있음         |
| `pnpm check:packages`                      | 묶은 tarball: publint, are-the-types-wrong, `workspace:` 범위, 파일 |
| `dist`를 Node ESM으로 import               | 번들러로는 읽히지만 Node에서 그대로는 안 읽히는 배포 파일           |

## 웹사이트 (GitHub Pages)

<https://blueheart0.github.io/elastic-timetable/>의 웹사이트는 랜딩 페이지와 모든 `docs/*.md` 문서를 영어와
한국어로 보여 주고(`apps/site`, [Astryx](https://github.com/facebook/astryx) 컴포넌트로 만듦), Storybook은
`/storybook/` 아래에 있습니다. **Pages** 워크플로([`.github/workflows/pages.yml`](../.github/workflows/pages.yml))가
사이트, 문서, 패키지, Storybook을 바꾸는 `main` push마다, 그리고 Actions 탭에서 직접 실행할 때 둘을 빌드해서
배포합니다. 처음 한 번 **Settings → Pages → Build and deployment → Source: GitHub Actions**를 설정해야 하고, 무료
플랜에서 GitHub Pages를 쓰려면 저장소가 공개여야 합니다.

`docs/images/`의 README 이미지는 사이트 라이브 예시의 스크린샷입니다. 패키지 README는 npm에서도 보이도록 이
이미지를 `raw.githubusercontent.com` 주소로 연결합니다.

# 저장소 전체 리뷰 (ponytail-audit, 2026-12-12)

리뷰 기준: [ponytail](https://github.com/dietrichgebert/ponytail)의 `ponytail-audit` 지침(정확성 → 안전 → 부하 → 테스트 → 속도 → 군더더기 순서, 발견마다 구체적인 사례, 가장 작은 수정 제안, 코드 변경 없음).
대상: `main` 7041752 (PR 3 가상화, PR 4 Storybook 머지 이후).
지켜야 할 원칙: [behavior.md](../behavior.md)의 특수 케이스 동작과 CSS Grid 배치는 그대로 두는 것을 전제로 수정안을 골랐습니다.

**이 저장소가 하는 일:** 같은 시간대에 겹치는 일정을 좁게 나누지 않고 행 높이를 늘려 위아래로 쌓는 시간표입니다. `@blueheart0/elastic-timetable`가 행·열·줄 번호만 계산하고, `@blueheart0/elastic-timetable-react`가 그 번호를 CSS Grid에 꽂아 그리며, 큰 표에서는 보이는 행과 열만 렌더링합니다(가상화).
**가정한 부하:** 브라우저 한 탭, 한 사람. 큰 표는 performance.md의 XL(288행 × 60열, 17,280칸) 수준, 아이템 수천 개.

확인한 것: `pnpm lint`, `pnpm typecheck`, `pnpm test`(83개 통과), `pnpm build`가 모두 통과합니다. 아래 1번과 2번은 직접 실행해서 재현했습니다.

## 반영 결과 (같은 PR)

사용자 결정(2026-12-12): React peer 범위는 19로 맞추고, 아래 1–8번을 모두 고칩니다.

- 1번: 찾지 못하면 하루를 더해 다시 찾도록 고치고, 22:00–02:00 축의 `now="01:00"` 테스트를 추가했습니다(수정 전 실패, 수정 후 통과 확인).
- 2번: core와 react 소스의 상대 import에 `.js`를 붙이고, CI의 build 다음에 두 패키지의 `dist`를 Node ESM으로 불러오는 단계를 넣었습니다.
- 3번: `react`, `react-dom` peer 범위를 `>=19`로 올렸습니다.
- 4번: 막대 key에 `carriedOver`를 넣었습니다. 서버 렌더 테스트로는 중복 key를 잡을 수 없어 테스트는 추가하지 않았습니다.
- 5–7번: `rowOffsets` 삭제, 기본 텍스트 함수 하나로 합침, 막대 목록을 `useMemo`로 한 번만 거름.
- 8번: 아이템이 있는 칸만 `Map`에 담도록 바꿨습니다. 같은 조건(1,440행 × 300열, 아이템 2,000개)에서 54ms → 약 4ms. 배치 결과와 순서는 그대로이고 기존 테스트가 모두 통과합니다.

## 꼭 고칠 것

1. **자정을 넘는 축에서 `now` 강조가 사라짐** (`packages/react/src/ElasticTimetable.tsx:140-144`)
   - **무엇인가:** `now`로 받은 시각이 들어 있는 행을 찾아 강조합니다.
   - **문제:** 축이 `"22:00"`–`"02:00"`이면 자정 이후 행의 `start`는 1440, 1500처럼 24시간을 더한 값입니다(R4). 그런데 `now="01:00"`은 60분으로 바뀌어 어느 행과도 맞지 않습니다. 실제로 행 시작값은 `[1320, 1380, 1440, 1500]`, `toMinutes("01:00")`은 `60`으로 확인했습니다. 야간 근무표에서 새벽에는 강조가 사라집니다.
   - **수정:** 찾지 못하면 하루를 더해서 한 번 더 찾습니다. `const hit = (m) => layout.rows.findIndex((r) => m >= r.start && m < r.end); const i = hit(minutes); return i >= 0 ? i : hit(minutes + 1440);` 그리고 이 경우를 react 테스트에 하나 추가합니다(지금 `now` 테스트가 하나도 없습니다).
   - **안 고치면:** 자정 넘는 시간표(R4)의 새벽 시간대에 현재 시각 표시가 안 됩니다.

2. **빌드 결과물을 Node에서 불러오면 오류** (`packages/core/src/index.ts:1-3`, `packages/react/src/index.ts`, `packages/react/src/ElasticTimetable.tsx` 등의 상대 경로 import)
   - **무엇인가:** `tsc`가 만든 `dist/index.js`에 `from "./columns"`처럼 확장자가 없는 import가 남습니다.
   - **문제:** Node의 ESM은 확장자를 추측하지 않습니다. `node -e "import('./packages/core/dist/index.js')"`가 `ERR_MODULE_NOT_FOUND`로 실패합니다. 번들러 없이 쓰는 경우(SSR, 테스트 러너, Node 스크립트)에서 패키지가 열리지 않습니다. 이미 알려진 이슈인데, react 패키지(`./ElasticTimetable`, `./useVirtualWindow`, `./virtual`)도 같은 문제라는 점을 덧붙입니다.
   - **수정:** 소스의 상대 import에 `.js`를 붙입니다(`./columns.js`). 지금 설정(`moduleResolution: Bundler`)에서도 그대로 `.ts`로 해석되므로 다른 설정은 바꿀 필요가 없습니다. CI의 `pnpm build` 다음에 `node -e "import('./packages/core/dist/index.js')"` 한 줄을 넣어 다시 깨지지 않게 막습니다.
   - **안 고치면:** npm에 올리는 순간 Node ESM 사용자에게는 import부터 실패합니다. npm 배포 전에 반드시 고쳐야 합니다.

## 고치면 좋은 것

3. **React 18을 지원한다고 되어 있지만 React 19에서만 의도대로 동작** (`packages/react/package.json:34`, `ElasticTimetable.tsx:226`)
   - **무엇인가:** `peerDependencies`는 `react >=18`인데, 개발과 테스트는 19.3만 씁니다.
   - **문제:** `useDeferredValue(value, initialValue)`의 두 번째 인자는 React 19에서 생긴 기능입니다. React 18은 이를 무시하므로 `findReady`가 첫 렌더부터 `true`가 되어, 화면에 없는 모든 행의 찾기용 텍스트를 첫 화면 그리기 전에 만듭니다. 주석이 막으려던 바로 그 지연입니다. 18에서 다른 부분이 도는지도 확인한 적이 없습니다.
   - **수정:** 가장 작은 수정은 `"react": ">=19"`, `"react-dom": ">=19"`로 올리는 것입니다. 18을 꼭 지원해야 한다면 CI에 React 18 테스트 작업을 하나 추가합니다.
   - **안 고치면:** React 18 사용자는 큰 표의 첫 렌더가 느리고, 알려지지 않은 차이를 직접 겪게 됩니다.

4. **같은 열로 이어지는 밤샘 일정에서 막대 key가 겹침** (`ElasticTimetable.tsx:302`)
   - **무엇인가:** `"start"` 모드의 막대를 `bar:${itemId}:${column}`을 key로 그립니다.
   - **문제:** `nextDayColumn: (id) => id`처럼 다음 날도 같은 열로 잇게 하면(열이 하나인 하루 보기 등), 22:00–08:00 일정은 저녁 막대와 아침 막대가 같은 열에 둘 다 생기고 key가 같아집니다. React가 중복 key 경고를 내고, 스크롤로 한쪽만 보였다 사라질 때 다른 막대를 재사용할 수 있습니다.
   - **수정:** key에 `carriedOver`를 넣습니다. ``key={`bar:${p.itemId}:${p.column}:${p.carriedOver ? 1 : 0}`}`` 한 줄입니다.
   - **안 고치면:** 사용자 정의 `nextDayColumn`을 쓰는 경우에만 경고와 잘못된 막대 재사용이 생깁니다.

5. **쓰이지 않는 함수 `rowOffsets`** (`packages/react/src/virtual.ts:96-99`)
   - **무엇인가:** 한 줄 추정치의 누적 높이를 돌려주는 함수입니다.
   - **문제:** 테스트, 스토리, 벤치마크, 문서를 포함해 저장소 어디에서도 부르지 않고, 패키지 밖으로 내보내지도 않습니다. `rowSizes(rows, m).offsets`와 같습니다.
   - **수정:** 삭제합니다.
   - **안 고치면:** 읽고 관리할 코드가 4줄 남습니다.

6. **같은 일을 하는 기본 함수 두 개** (`ElasticTimetable.tsx:82-89`)
   - **무엇인가:** `defaultRenderItem`과 `defaultGetItemText`가 둘 다 "`title`이 문자열이면 그것, 아니면 id"를 계산합니다.
   - **문제:** 한쪽 규칙만 바꾸면 화면 글자와 Ctrl+F로 찾는 글자가 달라집니다.
   - **수정:** `const defaultRenderItem = ({ item }) => defaultGetItemText(item);`로 하나만 남깁니다.
   - **안 고치면:** 나중에 둘 중 하나만 고치는 실수가 생길 수 있습니다.

## 있으면 좋은 것

7. **스크롤할 때마다 모든 배치를 훑어서 막대를 고름** (`ElasticTimetable.tsx:295`)
   - **무엇인가:** 막대를 그리려고 `layout.placements` 전체(카드 포함)를 렌더마다 순회합니다.
   - **문제:** 가상화된 표는 스크롤 한 번마다 렌더하므로, 아이템 수천 개면 매 프레임 수천 개를 확인합니다. 지금 규모에서는 작지만 이벤트 처리 시간에 그대로 더해집니다.
   - **수정:** `const bars = useMemo(() => layout.placements.filter((p) => p.kind === "bar"), [layout.placements]);`로 한 번만 걸러두고 그것을 순회합니다.
   - **안 고치면:** 아이템이 아주 많을 때 스크롤이 조금 무거워집니다.

8. **core가 빈 칸까지 모두 배열로 만듦** (`packages/core/src/layout.ts:137`)
   - **무엇인가:** `cells[row][column]` 배열을 행 × 열 개수만큼 미리 만듭니다.
   - **문제:** 1분 단위 하루(1,440행) × 300열, 아이템 2,000개로 재보니 `computeLayout` 한 번에 약 54ms 걸렸습니다. 아이템이 하나 바뀔 때마다 다시 계산합니다. performance.md의 XL 크기에서는 문제가 되지 않는 수준입니다.
   - **수정:** 아이템이 있는 칸만 `Map`(키 `row * columns + column`)에 담고, 행의 `lines`는 그 Map에서 행별 최댓값으로 구합니다. 결과(행·열·줄 번호)는 그대로라 CSS Grid 배치에는 영향이 없습니다.
   - **안 고치면:** 아주 촘촘한 축과 열이 많은 표에서만 편집 반응이 늦어집니다.

**판정:** 전반적으로 건강합니다. 테스트, 타입, 린트, 빌드가 모두 통과하고 특수 케이스 동작은 명세와 테스트로 잘 묶여 있습니다. 1번(자정 넘는 축의 `now`)과 2번(ESM 확장자)을 먼저 고치고, npm 배포 전에 3번(React 버전 범위)을 정하면 됩니다.

**군더더기:** -7줄, 의존성 -0개 가능.

**확인하지 못한 것:**

- 실제 브라우저에서 가상화의 스크롤 보정과 Ctrl+F 동작은 돌려보지 않았습니다(코드만 읽었고, Storybook 검증은 PR 4에서 한 결과를 믿었습니다). `useVirtualWindow`의 측정·보정 로직은 단위 테스트가 없어 브라우저 검증에만 기대고 있습니다.
- React 18에서 실제로 실행해보지 않았습니다.
- `styles.css`는 가상화와 관련된 부분만 봤고, `apps/demo`, `apps/bench`, `apps/storybook`은 구조만 훑었습니다.

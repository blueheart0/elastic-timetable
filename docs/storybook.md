# Storybook

[한국어](./storybook.ko.md)

`apps/storybook` is the interactive sandbox for `elastic-timetable`: introductory guides, live controls for every prop, every rule in the [layout behavior specification](./behavior.md) (`R1`–`V17`), editing flows, and large-table virtualization and find-in-page verification in a real browser.

```sh
pnpm install
pnpm storybook          # http://localhost:6006
pnpm build-storybook    # static build: apps/storybook/storybook-static
```

Stories import the packages' TypeScript sources directly, so no build step is required.

![Storybook clinic reception showcase and controls](./images/storybook-showcases-en.png)

## Story map

| Section                                      | Covers                                                                                                                                                                                                                             |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Introduction`                               | Overview, principles, and Storybook map (`src/docs/Introduction.mdx`)                                                                                                                                                              |
| `Getting started`                            | Install, smallest example, items/time/columns, core without React                                                                                                                                                                  |
| `Special cases`                              | Behaviors that differentiate this table, linked to live stories                                                                                                                                                                    |
| `ElasticTimetable`                           | Full prop Controls, props table, and Actions panel                                                                                                                                                                                 |
| `Theming`                                    | `Overview`, `Variables`, `Dark mode`, `Themes`, `Customizing styles`, `Variable controls`, `Astryx themes`, `Style recipes` (8 entries)                                                                                            |
| `Behavior/R - Rows and the time axis`        | `R1–R4`                                                                                                                                                                                                                            |
| `Behavior/P - Which rows an item occupies`   | `P1–P7` (including skipped-item display)                                                                                                                                                                                           |
| `Behavior/S - Stacking inside a cell`        | `S1, S2, S4`                                                                                                                                                                                                                       |
| `Behavior/M - Items that cover several rows` | `M1–M4` (bar lanes and `maxBarLanes` cap)                                                                                                                                                                                          |
| `Behavior/C - Columns`                       | `C1–C7` (nested columns, per-column `width`/`minWidth`, pinned columns & summary footer, interactive resize & reorder)                                                                                                             |
| `Behavior/T, I - Time input and validation`  | `T1–T3, I1–I2` (error messages)                                                                                                                                                                                                    |
| `Behavior/V - React rendering`               | `V1–V17` (linked highlight, header badges, background ranges, collapse, now line, multi-select, pinned columns, column resize/reorder, a11y list positions & i18n presets, time adapter & Arabic RTL `V17TimeAdapterAndArabicRtl`) |
| `Behavior/E - Moving and resizing`           | Drag move, 2-edge resize, same-cell reorder, pinned top band, multi-select batch move & overlap guard, refusal reasons, range, external                                                                                            |
| `Large tables/Virtualization`                | 1,500-cell threshold, 2D virtualization, wrapping cards, page scroll                                                                                                                                                               |
| `Large tables/Find in page`                  | Off-screen `Ctrl+F`/`Cmd+F`, `getItemText`, `findInPage={false}`                                                                                                                                                                   |
| `Playground`                                 | All options combined                                                                                                                                                                                                               |
| `Showcases`                                  | `Clinic reception` and 390px `Mobile touch` examples                                                                                                                                                                               |

## Bilingual authoring and props table

- **Language switch:** Use the toolbar **Language** toggle to switch guides, story notes, and prop descriptions (`&globals=locale:ko` persists in shared links). Story titles stay in English so URLs and sidebar order remain stable.
- **Paired text:** Stories use `note={{ en, ko }}`, descriptions use `bi(en, ko)`, and MDX guides use `<En>` / `<Ko>` blocks ([`apps/storybook/src/i18n.tsx`](../apps/storybook/src/i18n.tsx)). Missing translations are caught by TypeScript and browser checks.
- **Manual props table:** This repository uses TypeScript 7, while Storybook's automatic docgen requires TypeScript 6 compiler APIs. Maintain the props table in [`apps/storybook/src/argTypes.ts`](../apps/storybook/src/argTypes.ts) whenever props change. Sidebar ordering lives in `storySorts` inside `.storybook/main.ts`.

## CI browser verification

The `browser` job in `.github/workflows/ci.yml` serves the built Storybook and runs two scripts (default URL: `http://localhost:6006`):

- **Headless Chromium checks** ([`browser-checks.cjs`](../apps/storybook/scripts/browser-checks.cjs), `pnpm --filter storybook test:browser`):
  - Renders every story and docs page in both English and Korean with zero errors and no language leakage
  - Confirms all internal `?path=` links resolve to existing entries
  - Verifies `Large tables/Virtualization`: threshold behavior, jump-free scrolling, reaching `23:55`, and stable row heights on horizontal scroll
  - Uses Playwright's Chromium or the executable pointed to by `CHROMIUM`
- **Find-in-page checks** ([`find-in-page.cjs`](../apps/storybook/scripts/find-in-page.cjs), `pnpm --filter storybook test:find`):
  - Because headless browsers cannot open the native find bar, this script drives Electron's `webContents.findInPage` (same Chromium find engine) to verify `beforematch` and `hidden="until-found"` reveal under `xvfb-run` in CI.
  - Waits for Electron to start painting frames before each search (up to 8.5 s measured on CI) and renders search terms inside notes via CSS generated content so find matches only the timetable.

## Testing find in page (`Ctrl+F`) manually

1. Open `Large tables/Find in page/Far-away item` and choose **Open canvas in new tab**.
2. Press `Ctrl+F` / `Cmd+F` and search for `Zebra-7731` (Day 7 / Room 6, `23:30`).
3. Confirm the table scrolls to the target and renders the real card.
4. Repeat with `Quokka` in `getItemText` and `Zebra-7731` in `Far-away item with wrapping cards`.
5. In `findInPage={false}`, confirm off-screen items are not found until scrolled into view.

`hidden="until-found"` works in Chromium browsers and recent Firefox; Safari treats it as plain `hidden`.

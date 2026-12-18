# Storybook

[한국어](./storybook.ko.md)

`apps/storybook` is the place to see and try elastic-timetable: an introduction and getting-started guide, every prop
with live controls, and every rule in [behavior.md](./behavior.md) and the large-table features (virtualization, find in
page) as stories, so they can be checked by eye in a real browser.

```sh
pnpm install
pnpm storybook          # http://localhost:6006
pnpm build-storybook    # static build in apps/storybook/storybook-static
```

Stories use the packages' TypeScript sources directly (no build step), like the demo.

## What is where

| Section                                      | Covers                                                                                     |
| -------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `Introduction`                               | what the table is for, principles, a map of the Storybook (`src/docs/Introduction.mdx`)    |
| `Getting started`                            | install, the smallest example, items, time input, columns, core without React              |
| `Special cases`                              | the behaviors that make this table different, each linked to the stories that show it      |
| `ElasticTimetable`                           | every prop with Controls and a props table; click handlers in the Actions panel            |
| `Theming`                                    | the `--et-*` custom properties as controls, light/dark (toolbar "Color scheme")            |
| `Behavior/R - Rows and the time axis`        | R1–R4                                                                                      |
| `Behavior/P - Which rows an item occupies`   | P1–P7 (skipped items are listed under the table)                                           |
| `Behavior/S - Stacking inside a cell`        | S1, S2, S4                                                                                 |
| `Behavior/M - Items that cover several rows` | M1–M3                                                                                      |
| `Behavior/C - Columns`                       | C1–C5                                                                                      |
| `Behavior/T, I - Time input and validation`  | T1–T3, I1–I2 (errors are shown as text)                                                    |
| `Behavior/V - React rendering`               | V1–V2                                                                                      |
| `Large tables/Virtualization`                | auto on/off around the 1,500-cell threshold, rows and columns, wrapping cards, page scroll |
| `Large tables/Find in page`                  | Ctrl+F / Cmd+F on items that are not rendered, `getItemText`, `findInPage={false}`         |
| `Playground`                                 | all options together                                                                       |

The toolbar's **Language** button switches the guides, story notes and prop descriptions between English and Korean
(`&globals=locale:ko` in the address keeps it in a shared link). Story titles and names stay English so links and
sidebar order do not change. Text is written twice in the source: `note={{ en, ko }}` in stories, `bi(en, ko)` for
descriptions and `<En>` / `<Ko>` blocks in MDX (see `apps/storybook/src/i18n.tsx`). Both languages are in the page and
CSS shows one, so a missing translation is a type error for notes and is caught by the browser checks for the rest.

Each story starts with a note that says what to look at. The `Behavior` groups, `ElasticTimetable` and `Theming` also
have a **Docs** page that shows all their stories with a description of the rules.

The props table is written by hand in [`apps/storybook/src/argTypes.ts`](../apps/storybook/src/argTypes.ts), because
Storybook reads component types with the TypeScript 6 compiler API and this repository uses TypeScript 7. Update it
when a prop changes. The sidebar order is `storySorts` in `.storybook/main.ts`.

## Browser checks

CI (`browser` job in `.github/workflows/ci.yml`) builds the Storybook, serves it, and runs two scripts in a real
browser. Both take the Storybook URL as an argument (default `http://localhost:6006`, so they also work against
`pnpm storybook`).

- [`apps/storybook/scripts/browser-checks.cjs`](../apps/storybook/scripts/browser-checks.cjs) (`pnpm --filter storybook test:browser`),
  headless Chromium:
  - every story renders without Storybook's error screen or an uncaught error;
  - every docs page (the guides and the Docs pages) renders, and its links to other pages point to entries that exist;
  - `Large tables/Virtualization`: only rows near the view are in the DOM above the threshold and all of them below
    it, content moves with the scroll without jumping, scrolling reaches the last row (`23:55`), only nearby columns
    are rendered, and scrolling sideways does not change row heights (also with wrapping cards).
  - Needs Playwright's Chromium (`pnpm --filter storybook exec playwright install chromium`), or set `CHROMIUM` to
    a Chrome binary.
- [`apps/storybook/scripts/find-in-page.cjs`](../apps/storybook/scripts/find-in-page.cjs) (`pnpm --filter storybook test:find`):
  find in page, below. CI runs it under `xvfb-run`.

## Checking find in page

Headless browsers cannot open the find bar. [`apps/storybook/scripts/find-in-page.cjs`](../apps/storybook/scripts/find-in-page.cjs)
instead drives Electron with Playwright and calls `webContents.findInPage`, which runs Chromium's own find-in-page
(the code behind Chrome's find bar, which fires `beforematch` and reveals `hidden="until-found"`). How to run it is
at the top of the script. It checks the four "Find in page" stories below.

Find in page reveals and scrolls to a hidden match during a rendering update, so it waits for the page to draw
frames. On a CI runner a freshly started Electron sometimes draws no frames for several seconds (measured: up to 8.5 s),
so the script waits until the page renders frames before each search.

The search word in each note is drawn with CSS generated content, so find does not match the note itself.

By hand:

1. Open `Large tables/Find in page/Far-away item` and choose "Open canvas in new tab", so the find bar
   searches the story only.
2. Press Ctrl+F / Cmd+F and search for `Zebra-7731` (Day 7 / Room 6, 23:30).
3. Expected: the table scrolls down and right to the item, and the real card is shown there.
4. Do the same for `Quokka` in "getItemText" and for `Zebra-7731` in "Far-away item with wrapping cards".
5. In "findInPage={false}" the word is not found until its row and column are scrolled into view.

`hidden="until-found"` works in Chromium browsers and recent Firefox. Safari treats it as plain `hidden`, so
step 3 is not expected there.

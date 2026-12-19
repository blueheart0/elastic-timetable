# Rendering performance

[한국어](./performance.ko.md)

`elastic-timetable` places every card with CSS Grid (`grid-row` / `grid-column`, `--et-lines`, `--et-bar-lane`) without measuring the DOM. From 1,500 body cells upward, 2D row/column virtualization (`virtualize="auto"`) turns on automatically and pins the DOM near 300 nodes regardless of table size.

## Summary

- **CSS Grid beats JS absolute positioning at every size.** Initial render is 1.1–1.3× faster; resize and adding an item are 3–5× faster (measured against the most favourable JS implementation).
- **Past 1,500 cells, node count is the bottleneck.** Rendering 17,280 cells without virtualization takes about 1 s on initial render.
- **2D virtualization pins the DOM at about 300 nodes.** At 17,280 cells: initial render 1,009 ms → 71 ms, resize 214 ms → 6 ms, one scroll step about 11 ms.
- **`content-visibility: auto` does not fit this layout.** Initial render barely improves and scrolling becomes over 8× slower.
- **Omitting empty cells (`grid-band`) cuts the DOM by about 35%.** Without `onCellClick`, initial render and resize drop by around 30%.

![Initial render, resize, and add-item comparison between CSS Grid and JS absolute positioning at XL 17,280 cells](./images/performance-grid-vs-abs-en.svg)

![DOM node count and render, resize, and scroll timings across placement strategies at 17,280 cells](./images/performance-virtual-2d-en.svg)

## Using `virtualize`

```tsx
<ElasticTimetable virtualize="auto" virtualizeThreshold={1500} … />  // defaults
<ElasticTimetable virtualize … />          // always on
<ElasticTimetable virtualize={false} … />  // always off
```

### Automatic threshold (1,500 cells)

Initial render (ms, median of 5) with 20 columns and a growing number of rows. Below 1,000 cells virtualization offers little or negative gain; from 1,440 cells it saves 25–35%, so **1,500 cells** is the default threshold. Raw data: [`apps/bench/results/threshold.json`](../apps/bench/results/threshold.json).

|  Cells | One-line cards: off / on | Wrapping cards: off / on |
| -----: | ------------------------ | ------------------------ |
|    480 | 48.5 / 66.1              | 66.1 / 71.9              |
|    960 | 85.4 / 78.5              | 94.9 / 85.4              |
|  1,440 | 113 / 75.6               | 127 / 97.9               |
|  1,920 | 131 / 70.0               | 161 / 89.2               |
|  2,880 | 178 / 75.8               | 219 / 87.4               |
|  7,200 | 431 / 88.2               | 517 / 99.8               |
| 17,280 | 1,001 / 96.7             | 1,216 / 142              |

With virtualization on at 17,280 cells: about 300–360 DOM nodes, 5 ms resize, 16–18 ms to add an item, and 12–13 ms per scroll step.

### How it works

- **Stable CSS Grid tracks:** Virtualization only decides which rows and columns to render. Unrendered rows keep their own grid tracks, so scrolling never shifts `grid-row` or re-renders rows already on screen.
- **Estimated and corrected heights:** Unrendered rows start with a `calc()` from `lines` and theme variables. For one-line cards this equals the real height (20,186 px total height matches at 17,280 cells). Rendered rows measure their time label once and cache the real height; never-rendered rows scale by the average measured ÷ estimated ratio.
- **Built-in scroll anchoring:** `overflow-anchor: none` prevents double compensation from the browser. Every commit compares the DOM position of an already-rendered visible row against the prior commit (avoiding 1 px drift from summing hundreds of fractional tracks) and adjusts scroll before paint. Scrolling 17,280 wrapping cells in 300 px steps gave 0 jumps; [`useVirtualWindow.browser.test.tsx`](../packages/react/src/useVirtualWindow.browser.test.tsx) checks scrolling down, up over measured rows, and up into unrendered rows within 1 px.
- **Cache resets and scroll container:** Window resizes clear the cache; data changes preserve cached heights for rows whose `lines` stayed equal. Any scrolling ancestor (including the page) is detected automatically.
- **What it reads:** scroll position, boxes of the table and scroll container, header height, rendered row height (once per row), and theme metrics (once from a hidden element). It never computes element coordinates to move nodes.

### Wrapping cards and sideways scrolling

Once a rendered row measures differently from its one-line estimate (wrapping cards or taller `renderItem` output), rendered rows also render cells that contain cards in off-screen columns (empty cells stay skipped).

- Scrolling 5,000 px sideways at 17,280 wrapping cells changed no on-screen row height, and total height matches the non-virtualized table at 58,583 px (previously ~39,000 px from visible columns only).
- Scroll step for wrapping cards increases from ~13 ms to ~23 ms (17,280 cells, 700 px steps). One-line cards never trigger this mode and pay no cost.

### Find in page (`Ctrl+F` / `Cmd+F`)

Text from unrendered rows and columns sits in `hidden="until-found"` elements laid out with `subgrid`. They carry no layout cost while hidden; when browser find matches, the browser reveals and scrolls to the match, then virtualization renders the real row and hides the placeholder text again.

- Searchable text comes from `getItemText` (default `item.title` or `id`) and time labels. Return any custom `renderItem` text from `getItemText` if you want it searchable.
- Added in a deferred background render (`useDeferredValue`) so first paint stays fast (+15–25 ms when adding an item at 17,280 cells). Disable with `findInPage={false}`.
- Verified in headless Chromium by reproducing `beforematch` → reveal → scroll for both one-line and wrapping cards. Please test the native find bar once in the demo.
- Supported in Chromium browsers (Chrome, Edge) and recent Firefox; other browsers treat it as plain `hidden`.

### Remaining limits

1. Dragging the scrollbar far into a never-rendered region lands on ratio-estimated rows, so the landing time can be slightly off (content does not jump once landed).
2. Printing and screen-reader browsing of off-screen content are limited to the rendered range (`aria-rowcount`, `aria-rowindex`, and `aria-colindex` still expose the full table size). Use `virtualize={false}` when full DOM matters.
3. A focused card scrolled out of the window is unmounted.

## Detailed benchmark

Environment: Chromium 158 (headless, vsync off), Intel Xeon 2.1 GHz × 4, Linux container. Absolute values depend on hardware; compare ratios. Full numbers: [`apps/bench/results/latest.json`](../apps/bench/results/latest.json). Code: [`apps/bench`](../apps/bench).

### Renderers compared

All renderers share the same `computeLayout`, cell/card markup, and default theme CSS. `grid` and `abs` produce pixel-identical row heights and total height.

| Renderer            | Description                                                                                                                                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `grid`              | The current `ElasticTimetable` component, unchanged                                                                                                                                                                                  |
| `abs`               | JS absolute positioning: renders every cell `position: absolute`, reads all `offsetHeight` values in one pass, writes top/left/width/height directly (no second React render, no ResizeObserver delay — best case for this approach) |
| `grid-cv`           | `grid` with `content-visibility: auto` on every cell                                                                                                                                                                                 |
| `grid-band`         | Omits empty cells; one band element per row draws borders and minimum height                                                                                                                                                         |
| `grid-virtual`      | Renders only rows near the viewport (4 rows overscan); off-screen rows keep grid tracks sized in px from `lines`                                                                                                                     |
| `grid-virtual-band` | `grid-virtual` + `grid-band`                                                                                                                                                                                                         |
| `grid-virtual-2d`   | `grid-virtual-band` + only columns near the viewport                                                                                                                                                                                 |

### Scenarios

- **Sizes**: S 48×10 (480 cells), M 144×20 (2,880), L 144×50 (7,200), XL 288×60 (17,280). About one item per three cells, 1–9 rows long, 1–4 lines per row.
- **Content**: `fixed` = single-line cards (default theme); `long` = 1–14 word wrapping titles (variable row heights).
- **Metrics** (React production build, median of 5 runs in fresh pages):
  - Initial render: `root.render` until next painted frame
  - Resize: table width change causing re-layout (median of 4)
  - Add item: re-render with one more item (median of 3)
  - Scroll step: mean frame time across 15 scroll steps of 700 px

### CSS Grid vs JS absolute positioning (ms; parentheses: abs ÷ grid)

| Content | Size (cells) | Initial grid / abs   | Resize grid / abs  | Add item grid / abs |
| ------- | ------------ | -------------------- | ------------------ | ------------------- |
| fixed   | S (480)      | 51.6 / 65.4 (×1.3)   | 7.3 / 26.0 (×3.6)  | 7.9 / 27.5 (×3.5)   |
| fixed   | M (2,880)    | 198 / 263 (×1.3)     | 37.8 / 175 (×4.6)  | 32.4 / 158 (×4.9)   |
| fixed   | L (7,200)    | 455 / 584 (×1.3)     | 81.9 / 349 (×4.3)  | 72.0 / 358 (×5.0)   |
| fixed   | XL (17,280)  | 1,009 / 1,309 (×1.3) | 214 / 834 (×3.9)   | 209 / 889 (×4.2)    |
| long    | S (480)      | 61.7 / 70.3 (×1.1)   | 10.4 / 28.6 (×2.7) | 10.7 / 31.1 (×2.9)  |
| long    | M (2,880)    | 217 / 286 (×1.3)     | 42.0 / 147 (×3.5)  | 42.0 / 162 (×3.8)   |
| long    | L (7,200)    | 515 / 633 (×1.2)     | 116 / 352 (×3.0)   | 71.7 / 350 (×4.9)   |
| long    | XL (17,280)  | 1,118 / 1,408 (×1.3) | 283 / 896 (×3.2)   | 184 / 868 (×4.7)    |

The JS approach forces at least two layout passes: a synchronous layout to read cell heights, then another after writing coordinates. On resize it must clear, read, and rewrite every cell's style. CSS Grid sizes rows and places pieces in one pass, and adding an item updates only affected cells. Scrolling is equal because layout is already finished.

### Getting past the DOM size limit (XL, 17,280 cells, ms)

Single-line cards (`fixed`):

| Renderer          | DOM nodes | Initial | Resize | Add item | Scroll step |
| ----------------- | --------: | ------: | -----: | -------: | ----------: |
| grid              |    34,571 |   1,009 |    214 |      209 |        18.5 |
| abs               |    34,282 |   1,309 |    834 |      889 |        21.5 |
| grid-cv           |    34,571 |   1,025 |    199 |      214 |         155 |
| grid-band         |    22,467 |     681 |    135 |      120 |        14.0 |
| grid-virtual      |     2,157 |     184 |   13.6 |     20.7 |        41.6 |
| grid-virtual-band |     1,461 |     131 |   10.1 |     16.3 |        28.1 |
| grid-virtual-2d   |       280 |    71.4 |    5.8 |     18.0 |        11.0 |

Wrapping cards (`long`):

| Renderer          | DOM nodes | Initial | Resize | Add item | Scroll step |
| ----------------- | --------: | ------: | -----: | -------: | ----------: |
| grid              |    34,588 |   1,118 |    283 |      184 |        16.2 |
| abs               |    34,299 |   1,408 |    896 |      868 |        18.8 |
| grid-cv           |    34,588 |     950 |    229 |      190 |         138 |
| grid-band         |    22,476 |     761 |    193 |      106 |        12.1 |
| grid-virtual      |     1,953 |     205 |   15.8 |     19.5 |        86.7 |
| grid-virtual-band |     1,274 |     148 |   13.8 |     14.7 |        64.0 |
| grid-virtual-2d   |       283 |    73.5 |    6.2 |     14.7 |        12.9 |

M and L show the same trend (see the JSON).

### Analysis

- **`content-visibility: auto` (not recommended):** Most cost here is grid placement of cell elements, not cell contents, so initial render barely changes (~15% better for `long`) while scroll steps jump from 18 ms to 155 ms. It cannot be placed on `display: contents` rows, making every cell an observed target. (`--et-lines` `min-height` preserves single-line heights, while wrapping cells stay too short until shown.)
- **Omitting empty cells (`grid-band`, situational):** Keeps only card cells (DOM −35%, initial render −33%, resize −32 to −37%). However, `onCellClick` still needs empty-cell buttons, `role="cell"` removal requires `aria-colindex` on remaining cells, and background lines assume equal column widths.
- **Row virtualization (`grid-virtual`):** Computes off-screen track heights from `lines × line height + gaps + padding` (pixel-exact 6,164 px total height for one-line cards). Initial render (1,009 → 184 ms) and resize (214 → 14 ms) drop sharply, but 60 columns mean scrolling creates 60 new cells per row (42 ms, `long` 87 ms).
- **2D virtualization (`grid-virtual-2d`, shipped):** Reads only scroll position and container size to render nearby columns (no cell measurement). DOM pins near 280 nodes with 71 ms initial render, 6 ms resize, and 11 ms scroll step at 17,280 cells. Prototype trade-offs (wrapping estimate `long`: 13,603 px real vs 7,405 px computed, row height changes on horizontal scroll, Ctrl+F limits) are addressed in the library via ratio scaling, off-screen card cell rendering, and `hidden="until-found"`.

### Recommendations

1. Keep CSS Grid as the default renderer.
2. Use the built-in 2D virtualization (`virtualize="auto"`, 1,500 cells) for large tables.
3. Consider omitting empty cells as an option when `onCellClick` is absent.
4. Do not use `content-visibility: auto`.
5. Remaining add-item time after virtualization (~15–20 ms) includes ~4 ms in core `computeLayout` (5,760 items); the rest is rebuilding cell maps in React.

## Running it

```bash
pnpm install
pnpm --filter bench bench          # full run (about 10 minutes)
pnpm --filter bench bench:quick    # S and M only, 2 runs
# subsets: after a build, in apps/bench
node scripts/run.mjs --only=grid,abs --sizes=M,L --content=long --runs=3
# threshold sweep (lib-virtual = the real ElasticTimetable with virtualize on)
node scripts/run.mjs --only=grid,lib-virtual --sizes=S,T960,T1440,T1920,M,L,XL --out=threshold.json
```

If Playwright's Chromium is missing, point `CHROMIUM_PATH` at a Chrome/Chromium binary. Results write to `apps/bench/results/latest.json` and print a Markdown table. With `pnpm --filter bench dev`, open e.g. `?show=grid-virtual-2d&rows=288&cols=60&long=1` to inspect each renderer.

Limits of the method: one browser (headless Chromium) on a VM CPU, and scrolling measured via `scrollTop` + next frame rather than real user scroll events. Safari, Firefox, and real laptops or phones will give different absolute numbers.

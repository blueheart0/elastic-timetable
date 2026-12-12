# Rendering performance: CSS Grid placement benchmark

[한국어](./performance.ko.md)

elastic-timetable places pieces with CSS. The core computes only row, column and line indices; the React renderer
passes them on as `grid-row` / `grid-column` and CSS variables (`--et-lines`, `--et-bar-lane`) and never measures the
DOM. This page checks with numbers whether that choice is actually fast, and how to keep the DOM size from becoming the
bottleneck past a few thousand cells without giving up the grid.

## Summary

> **Shipped**: based on these measurements, `ElasticTimetable` now virtualizes rows and columns. It turns on by itself
> from 1,500 body cells (`virtualize="auto"`), and `virtualize` forces it on or off. See
> [Virtualization in the library](#virtualization-in-the-library-virtualize).

- **CSS Grid beats JS absolute positioning at every size and in every scenario.** Initial render is 1.1–1.3× faster;
  anything that needs re-layout (resize, adding an item) is 3–5× faster. The JS version is built in its most favourable form.
- Both slow down in proportion to the number of DOM nodes (about 1 s initial render at 17,280 cells). The bottleneck is
  the node count, not the placement method.
- **Virtualizing rows and columns keeps grid placement and pins the DOM at about 300 nodes regardless of size.** At
  17,280 cells: initial render 1,009 ms → 71 ms, resize 214 ms → 6 ms, one scroll step about 11 ms. Off-screen row heights
  are computed from the `lines` the core already knows, not measured.
- `content-visibility: auto` does not fit this structure: almost no gain on initial render and scrolling became over 8× slower.
- Not rendering empty cells (one band element per row draws the borders) cuts the DOM by about 35% and initial render
  and resize by about 30%.

## Renderers compared

All renderers use the same core layout (`computeLayout`), the same cell/card markup and the default theme CSS. The code
is in [`apps/bench`](../apps/bench).

| Renderer            | Description                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `grid`              | The current `ElasticTimetable` component, unchanged                                                                                                                                                                                                                                                                                                                              |
| `abs`               | JS absolute positioning. Renders every cell `position: absolute`, reads all cell heights with `offsetHeight` in one pass, takes the tallest per row and writes top/left/width/height straight to the DOM. No second React render, one read pass and one write pass, and on resize it is called directly instead of waiting for a ResizeObserver: the best case for this approach |
| `grid-cv`           | `grid` with `content-visibility: auto` on every cell                                                                                                                                                                                                                                                                                                                             |
| `grid-band`         | Empty cells are not rendered; one band element per row, spanning all columns, draws the row borders and minimum height                                                                                                                                                                                                                                                           |
| `grid-virtual`      | Only rows near the viewport are rendered (4 rows overscan). Off-screen rows keep their own grid track, sized in px computed from `lines`                                                                                                                                                                                                                                         |
| `grid-virtual-band` | `grid-virtual` + `grid-band`                                                                                                                                                                                                                                                                                                                                                     |
| `grid-virtual-2d`   | `grid-virtual-band` + only the columns near the viewport                                                                                                                                                                                                                                                                                                                         |

`grid` and `abs` were checked to produce pixel-identical row heights and total height on the same data.

## Scenarios

- **Sizes**: S 48 rows × 10 columns (480 cells), M 144×20 (2,880), L 144×50 (7,200), XL 288×60 (17,280). About one item
  per three cells, 1–9 rows long, giving 1–4 lines per row.
- **Content**: `fixed` = single-line cards (default theme); `long` = titles of 1–14 words, so cards wrap and rows get
  different heights (variable-height cells).
- **Metrics**
  - Initial render: from `root.render` until the next frame is painted
  - Resize: change the table width so column widths (and wrapping, and row heights) change. Median of 4
  - Add item: re-render with one more item. Median of 3
  - Scroll step: mean frame time of 15 scroll steps of 700 px
- Median of 5 runs, each in a fresh page. React production build.

## Results

Environment: Chromium 158 (headless, vsync off), Intel Xeon 2.1 GHz × 4, Linux container. Absolute numbers depend on
the machine; compare ratios. Full numbers: [`apps/bench/results/latest.json`](../apps/bench/results/latest.json).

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

Why:

- The JS approach lays out at least twice: the browser must lay out once before cell heights can be read (forced
  synchronous layout), and again after the coordinates are written. With grid, the browser sizes rows and places
  pieces in one layout pass.
- The gap widens on re-layout. To re-measure, the JS approach must clear every cell's fixed height, read, and write again,
  touching the style of every cell. Grid just re-lays out; adding an item only changes the affected cells.
- Scrolling is the same for both: layout is already done.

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

## Analysis

### content-visibility: auto — not recommended

It skips rendering the **contents** of off-screen elements. Here most of the cost is placing the cell elements
themselves in the grid; each cell holds only a few cards. So initial render barely changes (about 15% better for
`long`), while every scroll step has to render the contents of thousands of newly visible cells in that frame: a step
went from 18 ms to 155 ms. It also cannot go on the `display: contents` row elements, so every cell becomes an observed
target. (The `min-height` from `--et-lines` still applies under size containment, so off-screen single-line cells keep
their exact height; wrapping cells are too short until first shown.)

### Omitting empty cells (band) — useful under conditions

A band element per row draws the horizontal border and the minimum height, and a repeating background draws the column
lines. Only cells with cards remain, so the sparser the data the bigger the win (here: DOM −35%, initial render −33%,
resize −32 to −37%). Costs:

- With `onCellClick`, every empty cell needs a button; without measuring, the only way to get empty-cell clicks is an
  element per cell. So this fits only when `onCellClick` is not set.
- Empty cells lose `role="cell"`; `aria-colindex` on the remaining cells is needed to keep the table structure.
- The column lines assume equal column widths (today's `minmax(min, 1fr)`).

### Row virtualization — big win, not enough with many columns

Only rows near the viewport are rendered. Off-screen rows keep their own grid track but with a fixed px size computed
as `lines × line height + gaps + padding`, not measured. This works because the core already knows `lines` for each row;
for single-line cards the result is pixel-exact (same 6,164 px total height). Rows keep their track numbers, so scrolling
does not re-render rows already on screen.

Initial render and resize drop sharply (1,009 → 184 ms, 214 → 14 ms), but with 60 columns every row that scrolls in
brings 60 new cells, and a scroll step got slower: 42 ms (87 ms for `long`).

### Rows + columns (2d) — most effective

Columns have equal widths, so their positions follow from the table width. Only the scroll position and the scroll
container's size are read (no cell is measured), and only columns near the viewport are rendered. The DOM stays at
about 280 nodes whatever the size; at 17,280 cells: initial render 71 ms, resize 6 ms, scroll step 11 ms.

Costs and limits:

1. **Off-screen row heights are computed.** Exact for single-line cards; with wrapping cards they come out too small and
   the scrollbar is wrong (`long`: 13,603 px real vs 7,405 px computed). Rows on screen always render at their real
   height. Making wrapping cards exact needs a fixed line count per card (`line-clamp`) or an API for expected lines per row.
2. **Column virtualization + wrapping cards**: a row's height comes only from the visible columns' cards, so it can change
   on horizontal scroll. Not an issue for single-line cards, where `lines` covers all columns.
3. Find in page, printing and screen-reader browsing are limited to the rendered range. `aria-rowcount` /
   `aria-rowindex` are kept.
4. It reads the scroll position (`scrollTop` / `scrollLeft`) and the scroll container's size. No cell or card is
   measured, so this keeps the "place with CSS, no DOM measurement" rule, but the table has to know its scroll container.

## Recommendations

1. **Keep CSS Grid as the default renderer.** The numbers back the decision.
2. Add **row + column virtualization** to `ElasticTimetable` for large tables. → Shipped (next section).
3. Consider **omitting empty cells** as an option when `onCellClick` is not set. Combined with virtualization it cuts the DOM further.
4. Do not use `content-visibility`.
5. After virtualization, adding an item still takes about 15–20 ms. Core `computeLayout` accounts for about 4 ms of that
   (5,760 items), so it is not the bottleneck; the rest is rebuilding the cell maps in React.

## Virtualization in the library (`virtualize`)

The `grid-virtual-2d` prototype above is now part of `ElasticTimetable`.

```tsx
<ElasticTimetable virtualize="auto" virtualizeThreshold={1500} … />  // defaults
<ElasticTimetable virtualize … />          // always on
<ElasticTimetable virtualize={false} … />  // always off
```

### How it works

- CSS Grid still places everything; virtualization only decides **which rows and columns are rendered**. Rows that are
  not rendered keep their own grid track, so a rendered row's `grid-row` never changes while scrolling and rows already
  on screen are not re-rendered.
- A track for a row that is not rendered starts as a `calc()` from its `lines` and the theme variables. For one-line
  cards that equals the real height, so the table looks pixel-identical with virtualization on or off (checked at
  17,280 cells by comparing the cells on screen at five scroll positions; total height 20,186 px in both).
- **Scrollbar correction**: rendered rows size to their content, so the height of each rendered row is read once
  (through its time label) and cached.
  - Cached rows keep their real height as a track after they leave the window.
  - Rows never rendered get their estimate scaled by the average measured ÷ estimated ratio, so even with many
    wrapping cards the scrollbar gets close to the real size within a few screens.
  - Scroll anchoring of its own (`overflow-anchor: none` keeps the browser's from adding to it): after every commit it
    takes a row in the viewport that was already rendered (so it is what was on screen), compares its position with
    the last commit, and shifts the scroll position by the difference before paint. That covers both a correction of
    rows above the viewport and rows rendered for the first time just above the view while scrolling up (their
    estimate becomes the real height). Positions of rendered rows are read from the DOM, since summing hundreds of
    fractional tracks drifts by about 1 px from what the browser lays out. Scrolling 17,280 cells of wrapping cards to
    the end in 300 px steps and checking the position of an on-screen row after every step gave 0 jumps, both in an
    inner scroll container and with page scrolling; `useVirtualWindow.browser.test.tsx` checks scrolling down, up over
    measured rows and up into rows never rendered, within 1 px.
  - On window resize wrapping may change, so the cache is cleared and rows are measured again. When the data changes,
    cached heights are kept only for rows whose `lines` did not change.
- What it reads: the scroll position, the boxes of the table and its scroll containers, the header height, the height of
  each rendered row (once), and the theme sizes (once, from one hidden element). It never computes coordinates to move
  elements.
- No scroll container needs to be passed: it works out where the table is visible whichever ancestor scrolls
  (including the page).

### Automatic threshold (1,500 cells)

Initial render (ms, median of 5) with 20 columns and a growing number of rows:

|  Cells | One-line cards: off / on | Wrapping cards: off / on |
| -----: | ------------------------ | ------------------------ |
|    480 | 48.5 / 66.1              | 66.1 / 71.9              |
|    960 | 85.4 / 78.5              | 94.9 / 85.4              |
|  1,440 | 113 / 75.6               | 127 / 97.9               |
|  1,920 | 131 / 70.0               | 161 / 89.2               |
|  2,880 | 178 / 75.8               | 219 / 87.4               |
|  7,200 | 431 / 88.2               | 517 / 99.8               |
| 17,280 | 1,001 / 96.7             | 1,216 / 142              |

Below 1,000 cells virtualization gains nothing or is slower; around 1,000 it gains about 10%; from 1,440 it gains
25–35%, and the gap keeps growing. Since virtualization has costs (find in page, for example), the default threshold is
**1,500 cells**, where the gain is clear. With it on, 17,280 cells give about 300–360 DOM nodes, 5 ms resize, 16–18 ms
to add an item and 12–13 ms per scroll step. Raw data: [`apps/bench/results/threshold.json`](../apps/bench/results/threshold.json).

### Wrapping cards and sideways scrolling

With column virtualization the cards of off-screen columns did not count toward a row's height, so with wrapping cards
row heights changed on horizontal scroll. Now, once a rendered row measures differently from its one-line estimate
(cards wrap, or `renderItem` draws something taller), **rendered rows also render the cells with cards in off-screen
columns** (empty cells are still skipped). Rows are then as tall as in the full table and do not change sideways.

- Checked: with 17,280 cells of wrapping cards, scrolling 5,000 px sideways changed no on-screen row height. After
  scrolling to the end the total height is 58,583 px, the same as without virtualization (before: about 39,000 px,
  from the visible columns only).
- Cost: with wrapping cards a scroll step goes from about 13 ms to 23 ms (17,280 cells, 700 px steps). With one-line
  cards this mode never turns on, so there is no cost.

### Find in page (Ctrl+F / Cmd+F)

The text of rows and columns that are not rendered is added in `hidden="until-found"` elements. They stay hidden at
no layout cost until the browser's find matches text inside; the browser then reveals the element and scrolls to it.
The text sits in one element per row, laid out as a subgrid so each text is in its column, so the browser scrolls to
the right place both vertically and horizontally. Virtualization then renders the real row there and hides the text
again.

- Searchable: the item text (`getItemText`, default `item.title` or the id) and the time labels. Other content drawn
  by `renderItem` is only searchable in rendered rows; return the text you want found from `getItemText`.
- So it never delays the first paint, the text is added in a background render (`useDeferredValue`) right after mount.
  At 17,280 cells adding an item takes about 15–25 ms longer. `findInPage={false}` turns it off.
- Checked: headless Chromium cannot open the find bar, so the browser's steps were reproduced (`beforematch` → reveal →
  scroll to the text). For one-line and wrapping cards, the real card of a far-away item ended up rendered on screen
  and the hidden text was hidden again. Please try the real find bar once in the demo.
- Support: `hidden="until-found"` works in Chromium browsers (Chrome, Edge) and recent Firefox. Elsewhere it behaves
  like plain `hidden`, so off-screen content is not found (as before).

### Remaining limits

1. Dragging the scrollbar far into a region never rendered lands on rows whose sizes are still estimates (scaled by the
   ratio), so the landing time can be slightly off. Once there, the content does not jump.
2. Printing and screen-reader browsing of off-screen content are limited to the rendered range. `aria-rowcount`,
   `aria-rowindex` and `aria-colindex` still announce the full table. Use `virtualize={false}` where that matters.
3. A focused card that scrolls out of the window is removed.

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

If Playwright's Chromium is not installed, point `CHROMIUM_PATH` at a Chrome/Chromium binary. Results are written to
`apps/bench/results/latest.json` and a Markdown table is printed. With `pnpm --filter bench dev`, open e.g.
`?show=grid-virtual-2d&rows=288&cols=60&long=1` to look at any renderer.

Limits of the method: one browser (headless Chromium) on a VM CPU. Safari, Firefox and real laptops or phones will give
different absolute numbers. Scrolling is measured by setting `scrollTop` and waiting for the next frame, not with real
user scroll events.

# Customizing styles

[한국어](./customizing.ko.md)

Customization follows three levels, from safest to most specific. Start with the earliest level that solves your case.

| Level                   | What you change                                   | How                                                                                |
| ----------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 1. Theme variables      | Colors, sizes, fonts, corners, shadows, dark mode | `--et-*` custom properties ([Theming and dark mode](./theming.md))                 |
| 2. Element selectors    | Styling beyond the variables                      | CSS targeting the public classes and `data-*` attributes below                     |
| 3. Class & render props | Per-item/cell classes and inner markup            | `itemClassName`, `cellClassName`, `renderItem`, `renderTime`, `renderColumnHeader` |

## Loading the CSS

The stylesheet is plain CSS with no runtime. Import it once, before your own CSS. Importing the same paths from `-vue`, `-svelte`, or the core package (`@blueheart0/elastic-timetable`) loads the exact same stylesheet.

```ts
// Bundlers (Vite, webpack, Next.js, etc.)
import "@blueheart0/elastic-timetable-react/styles.css";
import "@blueheart0/elastic-timetable-react/themes/astryx-neutral.css"; // optional preset
import "./my-timetable.css"; // your variables and overrides
```

```css
/* Or from CSS */
@import "@blueheart0/elastic-timetable-react/styles.css";
@import "@blueheart0/elastic-timetable-react/themes/astryx-neutral.css";
```

Linking `dist/` files via `<link rel="stylesheet">` works identically. Because it is plain CSS, SSR HTML renders with the right styles and color scheme on first paint—no theme flash.

## Styling props

| Prop                 | Purpose                                                                 |
| -------------------- | ----------------------------------------------------------------------- |
| `className`          | Extra classes on root `.et` (theme classes, `et--dark`, custom classes) |
| `style`              | Inline styles on root (e.g. `{ "--et-line-height": "1.5rem" }`)         |
| `itemClassName`      | Extra class applied to both cards and duration bars of an item          |
| `cellClassName`      | Extra class applied to body cells (e.g. break or closed hours)          |
| `renderItem`         | Custom card content (default: `item.title`)                             |
| `renderTime`         | Custom time-axis label (default: `HH:mm`)                               |
| `renderColumnHeader` | Custom column header content (default: `cell.label`)                    |
| `renderColumnFooter` | Sticky summary footer cell per leaf column (`columnFooterLabel` header) |

## Public selectors and attributes

The class names and `data-*` attributes below are part of the public API and remain stable until a major version.

![Public CSS selectors and data-* attribute map](./images/customizing-selectors-en.svg)

### Structural selectors

| Selector                                                             | Element                                                                                                                                                                                                          |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.et`                                                                | Root grid table; also carries `.et--start` / `.et--repeat` and `.et--virtual`                                                                                                                                    |
| `.et--light`, `.et--dark`                                            | Explicit light / dark color scheme                                                                                                                                                                               |
| `.et-corner`                                                         | Top-left corner header above the time column                                                                                                                                                                     |
| `.et-header`                                                         | Column header (`.et-header--leaf` or nested `.et-header--group`)                                                                                                                                                 |
| `.et-header--clickable`, `.et-header-button`                         | Header cell and button when `onHeaderClick` is provided                                                                                                                                                          |
| `.et-header-badge`                                                   | Default `+N` hidden duration bars badge on leaf headers (`maxBarLanes`)                                                                                                                                          |
| `.et-time`                                                           | Left-column time label (`.et-time--now` on the current row)                                                                                                                                                      |
| `.et-cell`                                                           | Body cell (`.et-cell--now` on the current row, `.et-cell--disabled` when disabled)                                                                                                                               |
| `.et-cell-hit`                                                       | Empty-cell click target behind cards when `onCellClick` or `onCellDoubleClick` is set                                                                                                                            |
| `.et-card-list`, `.et-card-item`                                     | Stacked card `role="list"` container and `role="listitem"` wrapper (`aria-posinset` / `aria-setsize`)                                                                                                            |
| `.et-card`                                                           | Item card (`<button>` when interactive)                                                                                                                                                                          |
| `.et-card--linked`, `.et-card--active`                               | Hover/focus linked highlight and controlled `activeItemId` highlight on cards                                                                                                                                    |
| `.et-card--selected`, `[data-selected]`                              | Selected card state from `selectedIds` (`aria-pressed` on interactive `<button>` cards)                                                                                                                          |
| `.et-card--continues`, `.et-card--continued`                         | In `mode="repeat"`: continues into the next row / from the previous row                                                                                                                                          |
| `.et-bar`, `.et-bar--linked`, `.et-bar--active`, `.et-bar--selected` | Duration bar (`mode="start"`, multi-row items) and linked/active/selected highlights                                                                                                                             |
| `.et-card-buffer--before`, `.et-card-buffer--after`                  | Absolutely positioned buffer bars at the top/bottom of cards; height `0.25rem`, rendered when `bufferBefore`/`bufferAfter` are set on items                                                                      |
| `.et--snap-columns`                                                  | Snap preset: adds `scroll-snap-align: start` to headers/cells/pinned cells/footer cells; enables `overflow-x: auto` + `scroll-snap-type: x mandatory`                                                            |
| `.et--compact-mobile`                                                | Compact mobile preset: reduces `--_et-time-width` to 3.25rem, `--_et-column-min-width` to 7.5rem, `--_et-cell-padding` to 4px, `--_et-font-size` to 0.8125rem; tighter touch targets for collapse/handle buttons |

### Editing, drag, and selection selectors

| Selector                                                                                                 | Element / state                                                             |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `.et--editable`, `.et--dragging`, `.et--selecting`, `.et--external-dragging`                             | Table states: editing enabled, dragging, range selecting, external drag     |
| `.et--resize`, `.et--resize-start`, `.et--resize-end`                                                    | Table states: resizing (overall and active edge)                            |
| `.et--drop-refused`                                                                                      | Table state: current drop target is refused                                 |
| `.et-card--dragging`, `.et-card--armed`                                                                  | Dragged card and touch long-press armed card                                |
| `.et-card--resize-both`                                                                                  | Card exposing both start and end resize handles                             |
| `.et-resize-handle`, `--start`, `--end`                                                                  | Resize handles and edge modifiers (`.et-resize-handle--start` / `--end`)    |
| `.et-drop`, `.et-drop--refused`, `.et-drop--continued`                                                   | Move/resize/external drop preview, refused state, after-midnight carry-over |
| `.et-drop-label`, `.et-drop-reason`                                                                      | Preview time label and refusal reason text                                  |
| `.et-drop-line`, `.et-drop-line--refused`, `.et-drop-line-label`                                         | Same-cell reorder insertion line, refused state, and reason label           |
| `.et-select`, `.et-select--refused`, `.et-select-label`                                                  | Range selection (`onRangeSelect`) preview, refused state, and label         |
| `.et-pinned-label`, `.et-pinned-cell`, `.et-pinned-card`                                                 | Sticky pinned top band row header, leaf cells, and item cards               |
| `.et-pinned-cell--drop`, `.et-pinned-cell--drop-refused`, `.et-pinned-drop-label`                        | Pinned top drop highlight, refusal state, and refusal reason label          |
| `.et-bg-range`, `.et-bg-range--business`, `--break`, `--blocked`, `--custom`                             | Declarative background time bands and kind modifiers (`aria-hidden="true"`) |
| `.et-bg-range-label`                                                                                     | Label rendered inside a declarative background range band                   |
| `.et-time--collapsed`, `.et-collapsed-cell`, `.et-collapsed-toggle`                                      | Collapsed empty/non-working summary row time label, cell, and toggle button |
| `.et-now-line`                                                                                           | Proportional current-time indicator line (`nowIndicator="line"`)            |
| `.et-col--pinned-start`, `.et-col--pinned-end`, `.et-col--pinned-start-edge`, `.et-col--pinned-end-edge` | Pinned column regions and boundary shadow classes (mirrored in RTL)         |
| `.et-header--pinned-*`, `.et-pinned-cell--pinned-*`, `.et-cell--pinned-*`, `.et-bar--pinned-*`           | Sticky pinned column headers, pinned-top cells, body cells, and bars        |
| `.et-row--footer`, `.et-footer-label`, `.et-footer-cell`, `.et-footer-cell--pinned-*`                    | Sticky column summary footer row, row header, and leaf cells                |
| `.et--col-resizing`, `.et--col-reordering`                                                               | Table states: column width resize or column header reorder active           |
| `.et-header--reorderable`, `.et-header--dragging`                                                        | Reorderable leaf column header and actively dragged column header           |
| `.et-col-resize-handle`                                                                                  | Leaf column trailing resize handle (`role="separator"`)                     |
| `.et-col-drop-line`, `.et-col-drop-line--start`, `--end`, `--refused`                                    | Column reorder insertion indicator line and refused state                   |

### Data and accessibility attributes

| Attribute                           | Placement                                                                         |
| ----------------------------------- | --------------------------------------------------------------------------------- |
| `[data-column="<id>"]`              | Column id on headers and body cells                                               |
| `[data-row="<index>"]`              | Row index on time labels and body cells                                           |
| `[data-item="<id>"]`                | Item id on cards and duration bars                                                |
| `[data-pinned-column="<id>"]`       | Column id on pinned top cells                                                     |
| `[data-pinned-item="<id>"]`         | Item id on pinned top cards (isolated from body `[data-item]`)                    |
| `[data-range-kind="<kind>"]`        | Background range kind (`business`, `break`, `blocked`, `custom`)                  |
| `[data-range-id="<id>"]`            | Optional background range `id`                                                    |
| `[data-collapsed-range="<s:e>"]`    | Collapsed row index range key (`rowStart:rowEnd`) on summary cell                 |
| `[data-now-row="<index>"]`          | Row index carrying `.et-now-line`                                                 |
| `[data-disabled]`                   | Cells disabled by `isCellDisabled` (paired with `aria-disabled="true"`)           |
| `[data-pinned="start"\|"end"]`      | Pin side on pinned headers, pinned-top cells, body cells, and footers             |
| `[data-footer-column="<id>"]`       | Leaf column id on `.et-footer-cell`                                               |
| `[data-et-col-resize="<id>"]`       | Leaf column id on `.et-col-resize-handle`                                         |
| `[data-et-col-reorder="<id>"]`      | Leaf column id on reorderable leaf `.et-header`                                   |
| `[aria-current="time"]`             | Time label and body cells of the current row                                      |
| `[aria-posinset]`, `[aria-setsize]` | 1-based card index and total stacked cards on `.et-card-item` (`role="listitem"`) |

Internal names (`.et-row`, `.et-gap`, `.et-probe`, `.et-find`, `.et-sr-only`, `--_et-*`) may change in any version—do not target them.

## Override guidelines

The default stylesheet uses single-class selectors. Scoping rules under one wrapper class overrides them regardless of import order.

```css
/* <div class="my-schedule"><ElasticTimetable … /></div> */
.my-schedule .et-header {
  text-align: start;
  text-transform: none;
}

.my-schedule .et-card[data-item="42"] {
  background: #fff3bf;
  border-color: #fab005;
}
```

Because `--et-*` variables are read once on `.et`, setting `--et-card-bg` on an individual card has no effect. Set `background`, `border-color`, or `color` directly to style one card or column.

- **Change sizes via variables only:** Avoid adding `padding`, `border-width`, or `height` directly on cards/cells; adjust `--et-line-height` and `--et-cell-padding` so virtualized measurements stay accurate.
- **Never override layout variables:** Do not set `--et-lines`, `--et-bar-lanes`, or `--et-bar-lane`.
- **Keep focus visible:** When customizing `outline` on `.et-card` or `.et-cell-hit`, provide a visible `:focus-visible` indicator.
- **Safe decorative properties:** `box-shadow`, `background-image`, `border-color`, `border-style`, `font-*`, `letter-spacing`, and `text-transform` do not affect layout geometry.

## Recipes

![Per-kind card colors (kind-meeting, kind-consult), Room 3 highlight, and dashed repeat edges](./images/customizing-recipes-en.png)

Preview live in Storybook under **Theming → Style recipes**.

```tsx
const kindClass = (item) => `kind-${item.kind}`; // define outside the component for stability
<ElasticTimetable itemClassName={kindClass} … />;
```

```css
/* 1. Per-kind card and duration bar colors */
.my-schedule .et-card.kind-meeting {
  background: light-dark(#e7f5ff, #10304a);
  border-color: light-dark(#74c0fc, #1c7ed6);
  color: light-dark(#0b3d66, #d0ebff);
}
.my-schedule .et-bar.kind-meeting {
  background: light-dark(#1c7ed6, #4dabf7);
}

/* 2. Highlight one column */
.my-schedule .et-header[data-column="room-3"] {
  box-shadow: inset 0 -2px 0 #7048e8;
}
.my-schedule .et-cell[data-column="room-3"] {
  background: #f3f0ff;
}

/* 3. Dashed continuation edges in mode="repeat" */
.my-schedule .et-card--continues {
  border-bottom-style: dashed;
  border-end-start-radius: 0;
  border-end-end-radius: 0;
}
.my-schedule .et-card--continued {
  border-top-style: dashed;
  border-start-start-radius: 0;
  border-start-end-radius: 0;
}
```

### Motion speed

```css
/* Slower, calmer motion */
.my-schedule {
  --et-motion-duration: 240ms;
  --et-motion-fast: 160ms;
  --et-motion-enter-duration: 320ms;
}

/* No motion */
.my-schedule.no-motion {
  --et-motion-duration: 0ms;
  --et-motion-fast: 0ms;
  --et-motion-enter-duration: 0ms;
}
```

You do not need this for users who prefer reduced motion: movement and scaling are already limited to `prefers-reduced-motion: no-preference`. See [Motion](./theming.md#motion) for all motion variables, including easing.

## `@layer` and Tailwind

The stylesheet is unlayered, and unlayered CSS always beats layered rules regardless of specificity. In projects using `@layer` (such as Tailwind v4 `@layer utilities`), import the stylesheet into a layer declared before yours.

```css
@layer elastic-timetable, base, components, utilities;
@import "@blueheart0/elastic-timetable-react/styles.css" layer(elastic-timetable);
```

Custom properties are unaffected by cascade layers, so Tailwind arbitrary properties work out of the box.

```tsx
<ElasticTimetable className="[--et-card-bg:var(--color-amber-100)] [--et-line-height:1.5rem]" … />
```

## CSS Modules and CSS-in-JS

Because `--et-*` variables inherit normally, setting them inside a module class or styled component reaches the table. Wrap element selectors in `:global(...)` inside CSS Modules.

```css
/* Schedule.module.css */
.schedule {
  --et-card-bg: #fff3bf;
}
.schedule :global(.et-card--continues) {
  border-bottom-style: dashed;
}
```

```tsx
const Schedule = styled.div`
  --et-card-bg: #fff3bf;
  .et-header {
    text-align: start;
  }
`;
```

## Windows High Contrast

Under `forced-colors: active`, the browser replaces colors with system colors and drops shadows. The stylesheet adds explicit borders on cards, bars, and the `now` row to preserve clarity. Under `@media (prefers-contrast: more)`, dividers, card borders, and 3px focus rings are strengthened. Focused cells and cards also receive automatic sticky-aware `scroll-margin` so they stay clear of sticky headers, pinned columns, and footers (WCAG 2.2 Focus Not Obscured). Pair color cues with text, icons, or shape.

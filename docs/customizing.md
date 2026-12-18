# Customizing styles

[한국어](./customizing.ko.md)

There are three levels, from the safest to the most specific. Use the first one that does the job:

| Level                     | What you change                                     | How                                                               |
| ------------------------- | --------------------------------------------------- | ----------------------------------------------------------------- |
| 1. Theme variables        | Colors, sizes, fonts, corners, shadows, dark mode   | `--et-*` custom properties ([theming.md](./theming.md))           |
| 2. Selectors on the parts | Anything the variables don't cover                  | Your CSS on the stable class names and data attributes below      |
| 3. Props                  | Classes per item, content of cards, labels, headers | `itemClassName`, `renderItem`, `renderTime`, `renderColumnHeader` |

## Loading the CSS

The stylesheet is plain CSS with no runtime. Load it once, before your own CSS:

```ts
// In JavaScript (Vite, webpack, Next.js and other bundlers):
import "@blueheart0/elastic-timetable-react/styles.css";
import "@blueheart0/elastic-timetable-react/themes/astryx-neutral.css"; // optional: a ready-made theme
import "./my-timetable.css"; // your variables and overrides
```

```css
/* Or from CSS: */
@import "@blueheart0/elastic-timetable-react/styles.css";
@import "@blueheart0/elastic-timetable-react/themes/astryx-neutral.css";
```

A `<link rel="stylesheet">` to the files in `dist/` works the same. Because it is plain CSS, server-rendered HTML is
styled on first paint, and the color scheme is chosen by CSS, so there is no flash of the wrong theme.

## Props on the table

| Prop                 | Use                                                                          |
| -------------------- | ---------------------------------------------------------------------------- |
| `className`          | Extra classes on the root `.et` element: a theme class, `et--dark`, your own |
| `style`              | Inline styles on the root, e.g. `{ "--et-line-height": "1.5rem" }`           |
| `itemClassName`      | Extra classes on an item's cards and duration bar, e.g. its category         |
| `cellClassName`      | Extra classes on a body cell, e.g. break or unavailable hours                |
| `renderItem`         | A card's content. Default: the item's `title`                                |
| `renderTime`         | A time label's content. Default: `HH:MM`                                     |
| `renderColumnHeader` | A column header's content. Default: the column's `label`                     |

## The parts

These class names and data attributes are part of the public interface; they don't change without a major version.

| Selector                                                                                                                                    | Element                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `.et`                                                                                                                                       | The table (grid). Also `.et--start` / `.et--repeat` (mode), `.et--virtual`                                                              |
| `.et--light`, `.et--dark`                                                                                                                   | Fixed color scheme                                                                                                                      |
| `.et-corner`                                                                                                                                | Top-left corner above the time column                                                                                                   |
| `.et-header`                                                                                                                                | A column header; `.et-header--leaf` or `.et-header--group` (nested columns)                                                             |
| `.et-time`                                                                                                                                  | A time label in the left column; `.et-time--now` for the current time                                                                   |
| `.et-cell`                                                                                                                                  | A body cell; `.et-cell--now` in the row containing `now`, `.et-cell--disabled` when `isCellDisabled` returns `true`                     |
| `.et-card`                                                                                                                                  | An item's card (a `<button>` when `onItemClick` is set)                                                                                 |
| `.et-card--continues`, `.et-card--continued`                                                                                                | In `mode="repeat"`: the card continues in the next row / from the row above                                                             |
| `.et-bar`                                                                                                                                   | A duration bar (`mode="start"`, items covering several rows)                                                                            |
| `.et-drop`, `.et-drop--refused`, `.et-drop--continued`, `.et-drop-label`, `.et-drop-reason`                                                 | Drop preview while moving / resizing / external drop, refused drop, after-midnight continuation, preview label, and refusal reason text |
| `.et-select`, `.et-select--refused`, `.et-select-label`                                                                                     | Time-range selection preview (`onRangeSelect`), refused selection, and selection time / reason label                                    |
| `.et-card--dragging`, `.et-card--armed`, `.et-card--resize-both`, `.et-resize-handle`, `.et-resize-handle--start`, `.et-resize-handle--end` | The card being dragged, touch long-press armed card, card with both handles, and resize handle (`--start` / `--end`)                    |
| `.et--editable`, `.et--dragging`, `.et--resize`, `.et--resize-start`, `.et--resize-end`, `.et--selecting`, `.et--drop-refused`              | On the table: when editing is enabled, dragging, resizing (with edge), selecting a range, and when the target is refused                |
| `.et-cell-hit`                                                                                                                              | The clickable area behind the cards when `onCellClick` is set                                                                           |
| `[data-column="<id>"]`                                                                                                                      | On headers and body cells: the column id                                                                                                |
| `[data-row="<index>"]`                                                                                                                      | On time labels and body cells: the row index                                                                                            |
| `[data-item="<id>"]`                                                                                                                        | On cards and bars: the item id                                                                                                          |
| `[data-disabled]`                                                                                                                           | On body cells disabled by `isCellDisabled` (`aria-disabled="true"` is placed on the button or cell)                                     |
| `[aria-current="time"]`                                                                                                                     | On the time label and cells of the current row                                                                                          |

Internal names (`.et-row`, `.et-gap`, `.et-probe`, `.et-find`, `.et-sr-only`, `--_et-*`) may change in any version.

## Overriding with selectors

The stylesheet uses single-class selectors, so put your rules under one more class and they win whatever the load
order:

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

The variables are read once on `.et`, so setting `--et-card-bg` on a single card does nothing. To style one card or
one column, set the property itself (`background`, `border-color`, `color`), as above.

### Rules that keep the table working

- **Sizes only through variables.** Don't add padding, borders or heights to cards and cells; change
  `--et-line-height`, `--et-cell-padding` and the other size variables. Virtualized tables measure these.
- **Never set** `--et-lines`, `--et-bar-lanes` or `--et-bar-lane`: the renderer places pieces with them.
- **Keep focus visible.** If you change `outline` on `.et-card` or `.et-cell-hit`, give `:focus-visible` a visible
  replacement.
- Decoration that takes no space is fine: `box-shadow`, `background-image`, `border-color`, `border-style`,
  `font-*`, `letter-spacing`, `text-transform`.

## Recipes

Live in Storybook under **Theming → Style recipes**:

```tsx
const kindClass = (item) => `kind-${item.kind}`; // stable: defined once, outside the component
<ElasticTimetable itemClassName={kindClass} … />
```

```css
/* A color per kind of item: itemClassName puts the class on its cards and duration bar. */
.my-schedule .et-card.kind-meeting {
  background: light-dark(#e7f5ff, #10304a);
  border-color: light-dark(#74c0fc, #1c7ed6);
  color: light-dark(#0b3d66, #d0ebff);
}
.my-schedule .et-bar.kind-meeting {
  background: light-dark(#1c7ed6, #4dabf7);
}
```

```css
/* One column set apart: headers and cells share data-column. */
.my-schedule .et-header[data-column="room-3"] {
  box-shadow: inset 0 -2px 0 #7048e8;
}
.my-schedule .et-cell[data-column="room-3"] {
  background: #f3f0ff;
}

/* mode="repeat": open, dashed edges where an item continues. */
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

## With cascade layers and Tailwind

The stylesheet is **not** in a cascade layer. Unlayered rules beat every layered rule, whatever the specificity, so
if your own CSS lives in `@layer` (Tailwind v4 puts utilities in `@layer utilities`), import the table into a layer
of its own, before yours:

```css
@layer elastic-timetable, base, components, utilities;
@import "@blueheart0/elastic-timetable-react/styles.css" layer(elastic-timetable);
```

Variables are not affected by layers (the stylesheet only reads them), so `--et-*` values work either way.

Tailwind can set variables with arbitrary properties, on the table or a parent:

```tsx
<ElasticTimetable className="[--et-card-bg:var(--color-amber-100)] [--et-line-height:1.5rem]" … />
```

## With CSS Modules and CSS-in-JS

Custom properties are global, so variables set from a module class or a styled component reach the table. Selectors on
the table's parts need `:global` in CSS Modules:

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
  .et-header { text-align: start; }
`;
```

## Windows High Contrast

In `forced-colors: active` the browser replaces colors and drops shadows. The stylesheet then draws real borders on
cards, bars and the current row in system colors. Keep information in shape or text, not in color alone.

# Theming and dark mode

[한국어](./theming.ko.md)

The default stylesheet (`@elastic-timetable/react/styles.css`) is plain CSS. Its public interface is a set of
`--et-*` custom properties and one color-scheme switch. No JavaScript is involved: changing a value restyles the
table, including its row heights.

```css
@import "@elastic-timetable/react/styles.css";

/* Anywhere above the table: :root, your app's theme wrapper, or .et itself. */
.my-schedule {
  --et-line-height: 1.5rem;
  --et-card-bg: #fff3bf;
  --et-bar: #f59f00;
}
```

## Where to set a variable

Set a variable on `.et`, on **any parent element** (`:root`, a theme wrapper, a page section), or in the
component's `style` prop. The nearest value wins, like any inherited CSS property; a value on the table (for example
in `style`) beats one on a parent.

The stylesheet never declares the public names itself. It reads each one with a default, for example
`var(--et-card-bg, #e8f0fe)`, and keeps the result in a private `--_et-*` variable. So a value you set on a parent is
never hidden by a default on `.et`. Treat the `--_et-*` names as internal: they may change between versions.

## Dark mode

| What you want                      | How                                                                     |
| ---------------------------------- | ----------------------------------------------------------------------- |
| Follow the OS setting (default)    | nothing (`--et-color-scheme` defaults to `light dark`)                  |
| Always light / always dark         | class `et--light` / `et--dark` on the table (`className` prop)          |
| Follow your app's own theme switch | `--et-color-scheme: light` or `dark` on the element your switch changes |

```css
/* An app with its own toggle, e.g. <html data-theme="dark">. */
:root {
  --et-color-scheme: light;
}
[data-theme="dark"] {
  --et-color-scheme: dark;
}
```

`--et-color-scheme` becomes the table's CSS `color-scheme`, and every default color is a
[`light-dark()`](https://developer.mozilla.org/docs/Web/CSS/color_value/light-dark) pair. Browsers without
`light-dark()` (before Chrome 123, Firefox 120, Safari 17.5) show the light colors.

A color you set applies to **both** schemes. For a different value per scheme, write `light-dark()` yourself:

```css
.my-schedule {
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-card-fg: light-dark(#5c3c00, #ffe8a3);
}
```

Or scope your values to one scheme with your own selector, e.g. `.my-schedule .et--dark { … }`.

## Variables

### Sizes

| Variable                  | Default     | What                                  |
| ------------------------- | ----------- | ------------------------------------- |
| `--et-line-height`        | `1.75rem`   | Height of one line (one stacked card) |
| `--et-line-gap`           | `2px`       | Space between stacked cards           |
| `--et-cell-padding`       | `2px`       | Padding inside a body cell            |
| `--et-column-min-width`   | `9rem`      | Minimum width of a leaf column        |
| `--et-time-width`         | `4.5rem`    | Width of the time column              |
| `--et-bar-width`          | `4px`       | Width of a duration bar               |
| `--et-bar-gap`            | `3px`       | Space between duration bars           |
| `--et-card-radius`        | `4px`       | Corner radius of a card               |
| `--et-font`               | inherited   | `font-family` of the table            |
| `--et-font-size`          | `0.8125rem` | Font size inside the table            |
| `--et-header-font-weight` | `600`       | Font weight of column headers         |

A row is `lines × --et-line-height` plus gaps and padding, all in CSS. Virtualized tables read these sizes back
from a hidden probe element and follow changes after a resize.

### Colors

| Variable           | Light              | Dark      | What                                   |
| ------------------ | ------------------ | --------- | -------------------------------------- |
| `--et-bg`          | `#ffffff`          | `#0d1117` | Table background                       |
| `--et-fg`          | `#1f2328`          | `#e6edf3` | Text                                   |
| `--et-muted`       | `#6a737d`          | `#8b949e` | Time labels                            |
| `--et-border`      | `#e1e4e8`          | `#30363d` | Grid lines                             |
| `--et-header-bg`   | `#f6f8fa`          | `#161b22` | Header and time column background      |
| `--et-header-fg`   | `--et-fg`          | `--et-fg` | Column header text                     |
| `--et-card-bg`     | `#e8f0fe`          | `#1c2d4a` | Card background                        |
| `--et-card-fg`     | `#1a3a6b`          | `#cfe0ff` | Card text                              |
| `--et-card-border` | `#b6cdf7`          | `#2f4f86` | Card border                            |
| `--et-bar`         | `#4f86ec`          | `#6ea2ff` | Duration bar                           |
| `--et-now`         | `#fff4e5`          | `#2b2111` | Background of the row containing `now` |
| `--et-now-accent`  | `#cf7300`          | `#f08c00` | Accent line of the `now` row           |
| `--et-now-fg`      | `#a35200`          | `#f08c00` | Text of the current time label         |
| `--et-focus`       | `#0969da`          | `#4493f8` | Focus outline                          |
| `--et-hover`       | `--et-focus` at 6% | same      | Hover on a clickable empty cell        |

Both default palettes pass the axe colour-contrast check (tested in `theme.browser.test.tsx` and
`a11y.browser.test.tsx`). If you change text or background colors, keep text at 4.5:1 or more.

### Color scheme

| Variable            | Default      | What                                                                                                  |
| ------------------- | ------------ | ----------------------------------------------------------------------------------------------------- |
| `--et-color-scheme` | `light dark` | `light`, `dark`, or `light dark` (follow the OS). Classes `et--light`, `et--dark` set it on the table |

## Example themes

Three opt-in themes ship with the package, built only on this interface. Each works in light and dark and with every
color-scheme setting above; none changes sizes or placement.

```css
@import "@elastic-timetable/react/styles.css";
@import "@elastic-timetable/react/themes/ledger.css"; /* or themes/riso.css, themes/cyanotype.css */
```

Add the class to the table (`className="et-theme-ledger"`) or to any parent, e.g. `<body class="et-theme-riso">`.

| Class                | Look                                                                                                                                                                                                        |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `et-theme-ledger`    | A paper appointment book: ledger-green rules, bottle-green ink stroke on cards, serif hours, a yellow highlighter across the current time. Dark: green-black board, chalk-mint ink                          |
| `et-theme-riso`      | A risograph-printed studio schedule: fluorescent pink rounded cards overprinted in blue a hair off-register (a shadow, so no size change), cool paper. Dark: the same inks on deep navy                     |
| `et-theme-cyanotype` | A sun-printed blueprint: a Prussian-blue band for headers and hours, white cards on pale blueprint paper, the current time in sunlight yellow. Dark: the whole sheet in Prussian blue, the same yellow mark |

All three pass the axe colour-contrast check in light and dark, and keep the current-time accent, focus ring and duration bars at 3:1 or more (also on the `now` row), with cards distinct from the `now` row (`theme.browser.test.tsx`). Override any of their
variables the usual way. They are also a starting point for your own theme: copy one file and change the values.

## Not theme: placement variables

Placement is CSS Grid (see [performance.md](./performance.md)). The renderer sets these on each cell and bar; they
are part of the layout, not the theme, and must not be set by hand:

| Variable         | Set on       | What                                       |
| ---------------- | ------------ | ------------------------------------------ |
| `--et-lines`     | body cell    | Lines in the row (row height in cards)     |
| `--et-bar-lanes` | body cell    | Duration bar lanes, to leave room for bars |
| `--et-bar-lane`  | duration bar | Which lane the bar is in                   |

Windows High Contrast (`forced-colors: active`) ignores the theme colors and uses system colors with real
borders for cards, bars and the current row.

## Storybook

`pnpm storybook` → **Theming** collects everything on this page with live examples:

- **Overview**: where to set variables, what to change and what not to
- **Variables**: every variable with its light and dark default
- **Dark mode**: the three ways to choose the color scheme, and `light-dark()` palettes
- **Themes**: the three example themes and a template for your own
- **Variable controls**: every variable as a live control
- **Example themes**: each theme in light and dark side by side

The toolbar's **Color scheme** (System / Light / Dark) and **Theme** (Default / Ledger / Riso / Cyanotype) buttons
apply to every story, like an app setting them on the page root.

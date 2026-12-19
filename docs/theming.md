# Theming and dark mode

[한국어](./theming.ko.md)

The default stylesheet (`@blueheart0/elastic-timetable-react/styles.css`) is plain CSS. Its public interface is a set of
`--et-*` custom properties and one color-scheme switch. No JavaScript is involved: changing a value restyles the
table, including its row heights.

```css
@import "@blueheart0/elastic-timetable-react/styles.css";

/* Anywhere above the table: :root, your app's theme wrapper, or .et itself. */
.my-schedule {
  --et-line-height: 1.5rem;
  --et-card-bg: #fff3bf;
  --et-bar: #f59f00;
}
```

Beyond the variables (styling single parts, render functions, cascade layers, Tailwind, CSS Modules), see
[customizing.md](./customizing.md).

## Where to set a variable

Set a variable on `.et`, on any parent element (`:root`, a theme wrapper, a page section), or in the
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

A color you set applies to both schemes. For a different value per scheme, write `light-dark()` yourself:

```css
.my-schedule {
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-card-fg: light-dark(#5c3c00, #ffe8a3);
}
```

Or scope your values to one scheme with your own selector, e.g. `.my-schedule .et--dark { … }`.

![Default light (.et--light) and dark (.et--dark) palettes side by side](./images/theming-light-dark-en.png)

## Variables

![Map of key --et-* CSS variables on the timetable](./images/theming-anatomy-en.svg)

### Sizes, shape and type

| Variable                  | Default     | What                                                                         |
| ------------------------- | ----------- | ---------------------------------------------------------------------------- |
| `--et-line-height`        | `1.75rem`   | Height of one line (one stacked card)                                        |
| `--et-line-gap`           | `2px`       | Space between stacked cards                                                  |
| `--et-cell-padding`       | `2px`       | Padding inside a body cell                                                   |
| `--et-column-min-width`   | `9rem`      | Minimum width of a leaf column                                               |
| `--et-time-width`         | `4.5rem`    | Width of the time column                                                     |
| `--et-bar-width`          | `4px`       | Width of a duration bar                                                      |
| `--et-bar-gap`            | `3px`       | Space between duration bars                                                  |
| `--et-card-radius`        | `4px`       | Corner radius of a card                                                      |
| `--et-font`               | inherited   | `font-family` of the table                                                   |
| `--et-font-size`          | `0.8125rem` | Font size inside the table                                                   |
| `--et-header-font-weight` | `600`       | Font weight of column headers                                                |
| `--et-header-align`       | `center`    | `text-align` of column headers                                               |
| `--et-card-font-weight`   | inherited   | Font weight of card text                                                     |
| `--et-card-shadow`        | `none`      | `box-shadow` of a card: elevation or an inset accent stripe (takes no space) |

A row is `lines × --et-line-height` plus gaps and padding, all in CSS. Virtualized tables read these sizes back
from a hidden probe element and follow changes after a resize.

### Colors

| Variable                 | Light              | Dark      | What                                                                                    |
| ------------------------ | ------------------ | --------- | --------------------------------------------------------------------------------------- |
| `--et-bg`                | `#ffffff`          | `#0d1117` | Table background                                                                        |
| `--et-fg`                | `#1f2328`          | `#e6edf3` | Text                                                                                    |
| `--et-muted`             | `#6a737d`          | `#8b949e` | Time labels                                                                             |
| `--et-border`            | `#e1e4e8`          | `#30363d` | Grid lines                                                                              |
| `--et-header-bg`         | `#f6f8fa`          | `#161b22` | Header and time column background                                                       |
| `--et-header-fg`         | `--et-fg`          | `--et-fg` | Column header text                                                                      |
| `--et-card-bg`           | `#e8f0fe`          | `#1c2d4a` | Card background                                                                         |
| `--et-card-fg`           | `#1a3a6b`          | `#cfe0ff` | Card text                                                                               |
| `--et-card-border`       | `#b6cdf7`          | `#2f4f86` | Card border                                                                             |
| `--et-bar`               | `#4f86ec`          | `#6ea2ff` | Duration bar                                                                            |
| `--et-now`               | `#fff4e5`          | `#2b2111` | Background of the row containing `now`                                                  |
| `--et-now-accent`        | `#cf7300`          | `#f08c00` | Accent line of the `now` row                                                            |
| `--et-now-fg`            | `#a35200`          | `#f08c00` | Text of the current time label                                                          |
| `--et-focus`             | `#0969da`          | `#4493f8` | Focus outline                                                                           |
| `--et-hover`             | `--et-focus` at 6% | same      | Hover on a clickable empty cell                                                         |
| `--et-disabled-bg`       | `--et-fg` at 5%    | same      | Background of a cell disabled by `isCellDisabled`                                       |
| `--et-drop`              | `--et-focus`       | same      | Border of the drop preview                                                              |
| `--et-drop-bg`           | `--et-drop` at 14% | same      | Fill of the drop preview                                                                |
| `--et-drop-refused`      | `#cf222e`          | `#ff7b72` | Preview of a target `canDropItem` refuses                                               |
| `--et-drag-opacity`      | `0.45`             | same      | Opacity of the card being dragged                                                       |
| `--et-handle-size`       | `6px`              | same      | Height of the resize handle                                                             |
| `--et-handle-touch-size` | `16px`             | same      | Height of the handle on touch screens (`pointer: coarse`), up to 40% of the card height |

Both default palettes pass the axe colour-contrast check (tested in `theme.browser.test.tsx` and
`a11y.browser.test.tsx`). If you change text or background colors, keep text at 4.5:1 or more.

### Color scheme

| Variable            | Default      | What                                                                                                  |
| ------------------- | ------------ | ----------------------------------------------------------------------------------------------------- |
| `--et-color-scheme` | `light dark` | `light`, `dark`, or `light dark` (follow the OS). Classes `et--light`, `et--dark` set it on the table |

## Astryx themes

The package ships themes taken from [Astryx](https://github.com/facebook/astryx), Meta's open-source design system
(MIT). They change colors, fonts, corners, card treatment and line height; column widths and placement stay the same.

![The same timetable rendered in Astryx Neutral, Matcha, and Y2K presets](./images/themes.png)

### In an Astryx app: the bridge

```css
@import "@blueheart0/elastic-timetable-react/styles.css";
@import "@blueheart0/elastic-timetable-react/themes/astryx.css";
```

Put `et-theme-astryx` on the table or on any parent inside `data-astryx-theme`. Each `--et-*` variable then reads
the Astryx token that Astryx's own Table, Calendar and Card use for the same job, so the table follows the app's
theme and its light/dark switch:

| Timetable variable               | Astryx token                                        | Where Astryx itself uses it                        |
| -------------------------------- | --------------------------------------------------- | -------------------------------------------------- |
| `--et-bg`, `--et-header-bg`      | `--color-background-card`                           | Card surface (Table headers have no fill)          |
| `--et-fg`, `--et-card-fg`        | `--color-text-primary`                              | Body text                                          |
| `--et-muted`, `--et-header-fg`   | `--color-text-secondary`                            | Table header text                                  |
| `--et-header-font-weight`        | `--font-weight-semibold`                            | Table header text                                  |
| `--et-header-align`              | `start`                                             | Table header text                                  |
| `--et-card-font-weight`          | `--text-label-weight`                               | Labels                                             |
| `--et-line-height`               | `--size-element-sm`                                 | Small control height (Matcha 36px, Y2K 32px)       |
| `--et-border`                    | `--color-border`                                    | Table cell dividers                                |
| `--et-card-bg`                   | `--color-accent-muted`                              | Calendar range, selected Table row                 |
| `--et-card-border`               | `--color-border-emphasized`                         | Calendar "today" ring                              |
| `--et-card-radius`               | `--radius-inner`                                    | Corners inside cards                               |
| `--et-bar`                       | `--color-accent`                                    | Calendar selected day                              |
| `--et-focus`                     | `--color-accent`                                    | Focus ring (`--focus-outline-color` in components) |
| `--et-hover`                     | `--color-overlay-hover`                             | Table row hover                                    |
| `--et-now`                       | `--color-warning` 14 % on `--color-background-card` | (current-time row)                                 |
| `--et-now-fg`, `--et-now-accent` | `--color-text-warning`                              | Warning text                                       |
| `--et-font`                      | `--font-family-body`                                | Body font                                          |

The table takes its color scheme from the page, like the rest of the Astryx app; `et--light` / `et--dark` on the
table still win. Outside an Astryx theme the tokens are missing and the defaults apply.

### Without Astryx: presets

```css
@import "@blueheart0/elastic-timetable-react/themes/astryx-neutral.css"; /* or astryx-matcha.css, astryx-y2k.css */
```

Each preset takes the bridge's values from one Astryx theme and adds that theme's own card and header treatment,
also written in its tokens, so they differ in shape and type as well as color:

| Class                     | Astryx theme | Cards                                                                    | Headers                   | Line |
| ------------------------- | ------------ | ------------------------------------------------------------------------ | ------------------------- | ---- |
| `et-theme-astryx-neutral` | Neutral      | Filled grey wash, no outline, 6px corners (Astryx's default Card)        | Figtree, grey, no fill    | 28px |
| `et-theme-astryx-matcha`  | Matcha       | White, raised on `--shadow-low`, 12px corners (Matcha rounds everything) | Olive, no fill            | 36px |
| `et-theme-astryx-y2k`     | Y2K          | White, square, dark 1px outline, 3px accent stripe (Y2K has no rounding) | Dark ink on a filled band | 32px |

Colors: Neutral is white and grey with a near-black accent (dark: charcoal); Matcha is olive on white (dark:
green-black and sage); Y2K is dark-brown ink and hard grid lines on paper (dark: navy).

The values are what the bridge plus that treatment compute inside the Astryx theme, written down as plain light/dark values. They are
generated from the `@astryxdesign/theme-*` packages by `node scripts/build-astryx-themes.mjs`; CI runs it with
`--check` and fails if a preset is out of date. Fonts are named, not bundled: load them yourself or the system
font is used.

All bridge and preset combinations pass the axe colour-contrast check in light and dark, and keep the current-time
accent, focus ring and duration bars at 3:1 or more (also on the `now` row), with cards distinct from the `now` row
(`theme.browser.test.tsx`). Override any of their variables the usual way.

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
- **Themes**: the Astryx bridge and presets, with the token mapping, and a template for your own
- **Customizing styles**: the parts you can target, overriding with selectors, layers, Tailwind, CSS Modules
- **Variable controls**: every variable as a live control
- **Style recipes**: category colors, a highlighted column, continued items
- **Astryx themes**: the bridge inside real Astryx themes and each preset, light and dark side by side

The toolbar's **Color scheme** (System / Light / Dark) and **Theme** (Default / Astryx Neutral / Matcha / Y2K) buttons
apply to every story, like an app setting them on the page root.

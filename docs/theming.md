# Theming and dark mode

[한국어](./theming.ko.md)

The default stylesheet (`styles.css`) is plain CSS with no runtime, shared identically across `@blueheart0/elastic-timetable`, `@blueheart0/elastic-timetable-react`, `@blueheart0/elastic-timetable-vue`, `@blueheart0/elastic-timetable-svelte`, and `@blueheart0/elastic-timetable-wc`. Its public interface consists of `--et-*` custom properties and one color-scheme switch (`--et-color-scheme`), so changing values immediately restyles the table—including row heights.

```css
@import "@blueheart0/elastic-timetable-react/styles.css";

.my-schedule {
  --et-line-height: 1.5rem;
  --et-card-bg: #fff3bf;
  --et-bar: #f59f00;
}
```

For element selectors, render functions, `@layer`, Tailwind, and CSS Modules, see [Customizing styles](./customizing.md).

## Interactive theme builder

The documentation site has an [interactive `--et-*` theme builder](https://blueheart0.github.io/elastic-timetable/theme-builder). Start from the Default, Astryx Neutral, Astryx Matcha, or Astryx Y2K preset, adjust colors, corners, font size, spacing, and motion durations in light and dark, check the result on a live timetable, and copy either the changed variables or all of the builder's tokens as a CSS block.

## Where to set variables

| Scope                       | Example                                     | Best for                   |
| --------------------------- | ------------------------------------------- | -------------------------- |
| Ancestor (`:root`, wrapper) | `.my-schedule { --et-card-bg: #fff3bf }`    | App- or page-wide styling  |
| Table `className`           | `<ElasticTimetable className="dense" />`    | Styling a single timetable |
| `style` prop                | `style={{ "--et-line-height": "1.25rem" }}` | Runtime-computed values    |

Standard CSS inheritance applies: the closest value wins. The stylesheet never declares public variable names directly; it reads them with fallbacks (such as `var(--et-card-bg, #e8f0fe)`) into internal `--_et-*` variables so ancestor overrides are never shadowed. Treat `--_et-*` names as internal and unstable.

## Dark mode

| Desired behavior            | Configuration                                                   |
| --------------------------- | --------------------------------------------------------------- |
| Follow OS setting (default) | No config needed (`--et-color-scheme` defaults to `light dark`) |
| Always light / always dark  | Add `et--light` or `et--dark` to table `className`              |
| Follow app theme toggle     | Set `--et-color-scheme: light` or `dark` on the toggled element |

```css
/* Example app toggle (<html data-theme="dark">) */
:root {
  --et-color-scheme: light;
}
[data-theme="dark"] {
  --et-color-scheme: dark;
}
```

`--et-color-scheme` maps to CSS `color-scheme`, and every default color uses a [`light-dark()`](https://developer.mozilla.org/docs/Web/CSS/color_value/light-dark) pair. Browsers without `light-dark()` (before Chrome 123, Firefox 120, Safari 17.5) fall back to the light palette.

A single custom color applies to both schemes. Use `light-dark()` or scope rules under `.my-schedule .et--dark { … }` to vary values per scheme.

```css
.my-schedule {
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-card-fg: light-dark(#5c3c00, #ffe8a3);
}
```

![Default light (.et--light) and dark (.et--dark) palettes side by side](./images/theming-light-dark-en.png)

## CSS variable reference

![Map of key --et-* CSS variables on the timetable](./images/theming-anatomy-en.svg)

### Sizes, shape, and typography

| Variable                  | Default     | Description                                          |
| ------------------------- | ----------- | ---------------------------------------------------- |
| `--et-line-height`        | `1.75rem`   | Height of one line (one stacked card)                |
| `--et-line-gap`           | `2px`       | Gap between stacked cards                            |
| `--et-cell-padding`       | `2px`       | Inner padding of a body cell                         |
| `--et-column-min-width`   | `9rem`      | Minimum width of a leaf column                       |
| `--et-time-width`         | `4.5rem`    | Width of the time column                             |
| `--et-bar-width`          | `4px`       | Width of a duration bar                              |
| `--et-bar-gap`            | `3px`       | Gap between duration bars                            |
| `--et-card-radius`        | `4px`       | Corner radius of a card                              |
| `--et-font`               | inherited   | `font-family` of the table                           |
| `--et-font-size`          | `0.8125rem` | Font size inside the table                           |
| `--et-header-font-weight` | `600`       | Font weight of column headers                        |
| `--et-header-align`       | `center`    | `text-align` of column headers                       |
| `--et-card-font-weight`   | inherited   | Font weight of card text                             |
| `--et-card-shadow`        | `none`      | Card `box-shadow` (elevation or inset accent stripe) |

Row heights equal `lines × --et-line-height` plus gaps and padding, computed directly in CSS. Virtualized tables read these sizes from a hidden probe element and re-measure on resize.

### Colors

| Variable                     | Light                            | Dark      | Description                                                         |
| ---------------------------- | -------------------------------- | --------- | ------------------------------------------------------------------- |
| `--et-bg`                    | `#ffffff`                        | `#0d1117` | Table background                                                    |
| `--et-fg`                    | `#1f2328`                        | `#e6edf3` | Primary text                                                        |
| `--et-muted`                 | `#6a737d`                        | `#8b949e` | Time labels                                                         |
| `--et-border`                | `#e1e4e8`                        | `#30363d` | Grid lines                                                          |
| `--et-header-bg`             | `#f6f8fa`                        | `#161b22` | Header and time column background                                   |
| `--et-header-fg`             | `--et-fg`                        | `--et-fg` | Column header text                                                  |
| `--et-card-bg`               | `#e8f0fe`                        | `#1c2d4a` | Card background                                                     |
| `--et-card-fg`               | `#1a3a6b`                        | `#cfe0ff` | Card text                                                           |
| `--et-card-border`           | `#b6cdf7`                        | `#2f4f86` | Card border                                                         |
| `--et-bar`                   | `#4f86ec`                        | `#6ea2ff` | Duration bar                                                        |
| `--et-now`                   | `#fff4e5`                        | `#2b2111` | Background of the `now` row                                         |
| `--et-now-accent`            | `#cf7300`                        | `#f08c00` | Accent line of the `now` row                                        |
| `--et-now-fg`                | `#a35200`                        | `#f08c00` | Current time label text                                             |
| `--et-focus`                 | `#0969da`                        | `#4493f8` | Focus outline                                                       |
| `--et-active-border`         | `--et-focus`                     | same      | Border and bar accent for hovered/focused/active items              |
| `--et-active-bg`             | `--et-focus` 14%                 | same      | Card background mix for controlled `activeItemId` items             |
| `--et-selected-border`       | `--et-focus`                     | same      | Border, ring, and bar accent for `selectedIds` multi-selected items |
| `--et-selected-bg`           | `--et-focus` 18%                 | same      | Card background mix for `selectedIds` multi-selected items          |
| `--et-hover`                 | `--et-focus` at 6%               | same      | Hover tint on clickable empty cells                                 |
| `--et-disabled-bg`           | `--et-fg` at 5%                  | same      | Background of cells disabled by `isCellDisabled`                    |
| `--et-drop`                  | `--et-focus`                     | same      | Drop preview border                                                 |
| `--et-drop-bg`               | `--et-drop` at 14%               | same      | Drop preview fill                                                   |
| `--et-drop-refused`          | `#cf222e`                        | `#ff7b72` | Preview when `canDropItem` refuses a target                         |
| `--et-drag-opacity`          | `0.45`                           | same      | Opacity of the dragged card                                         |
| `--et-handle-size`           | `6px`                            | same      | Resize handle height                                                |
| `--et-handle-touch-size`     | `16px`                           | same      | Touch (`pointer: coarse`) handle height (up to 40% of card height)  |
| `--et-pinned-top-bg`         | `--et-header-bg`                 | same      | Background of the sticky pinned top band                            |
| `--et-pinned-top-border`     | `--et-border`                    | same      | Bottom divider border of the sticky pinned top band                 |
| `--et-pinned-top-max-height` | `8rem`                           | same      | Maximum scrollable height per pinned top cell                       |
| `--et-range-business-bg`     | `--et-focus` at 5%               | same      | Background tint for `kind: "business"` ranges                       |
| `--et-range-break-bg`        | `--et-now-accent` at 9%          | same      | Background tint for `kind: "break"` ranges                          |
| `--et-range-blocked-bg`      | striped `--et-fg` at 6%          | same      | Diagonal hatched background for `kind: "blocked"` ranges            |
| `--et-range-custom-bg`       | `--et-fg` at 5%                  | same      | Background tint for `kind: "custom"` ranges                         |
| `--et-range-label-fg`        | `--et-fg` 78% / `--et-bg`        | same      | Label text color inside `.et-bg-range` bands                        |
| `--et-collapsed-bg`          | `--et-header-bg`                 | same      | Background of collapsed empty/non-working summary rows              |
| `--et-collapsed-fg`          | `--et-fg` 80% / `--et-header-bg` | same      | Text color on collapsed range toggle buttons                        |
| `--et-now-line`              | `--et-now-accent`                | same      | Line and dot color for `nowIndicator="line"`                        |
| `--et-pinned-col-bg`         | `--et-bg`                        | same      | Sticky background for pinned column body cells                      |
| `--et-pinned-col-shadow`     | `--et-fg` 12%                    | same      | Edge shadow color at pinned start/end boundaries                    |
| `--et-footer-bg`             | `--et-header-bg`                 | same      | Background of sticky summary footer row (`.et-row--footer`)         |
| `--et-footer-fg`             | `--et-header-fg`                 | same      | Text color of sticky summary footer row                             |
| `--et-footer-border`         | `--et-border`                    | same      | Top divider border color for sticky summary footer row              |

Both default palettes pass axe color-contrast checks (`theme.browser.test.tsx`, `a11y.browser.test.tsx`). When overriding colors, keep text contrast at 4.5:1 or higher.

### Motion

| Variable                     | Default                             | Description                                                                                                                                         |
| ---------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--et-motion-duration`       | `160ms`                             | Transitions of cards, duration bars, and state changes                                                                                              |
| `--et-motion-fast`           | `110ms`                             | Transitions of cells, headers, resize handles, and drop feedback                                                                                    |
| `--et-motion-enter-duration` | `220ms`                             | Enter motion of non-virtualized cards (`@starting-style`) and drop previews                                                                         |
| `--et-motion-easing`         | `cubic-bezier(0.2, 0, 0, 1)`        | Standard transition easing                                                                                                                          |
| `--et-motion-spring`         | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Spring easing for card pickup and duration bar emphasis. Browsers with `linear()` support get a subtle physical spring `linear(…)` curve by default |

### Buffer and collapsible CSS variables (internal)

These internal `--_et-*` variables control secondary rendering features; they are not set directly by users but are part of the stylesheet's variable system.

| Variable              | Default                                                       | Description                                            |
| --------------------- | ------------------------------------------------------------- | ------------------------------------------------------ |
| `--_et-buffer-bg`     | `color-mix(in srgb, var(--_et-fg) 8%, transparent)`           | Background of buffer indicators on cards and bars      |
| `--_et-buffer-border` | `color-mix(in srgb, var(--_et-fg) 22%, transparent)`          | Border color of buffer indicators on cards and bars    |
| `--_et-collapsed-bg`  | `var(--_et-header-bg)`                                        | Background of collapsed empty/non-working summary rows |
| `--_et-collapsed-fg`  | `color-mix(in srgb, var(--_et-fg) 80%, var(--_et-header-bg))` | Text color on collapsed range toggle buttons           |

#### Motion and `prefers-reduced-motion`

- Non-motion feedback (color, border, shadow) applies by default.
- Movement, scaling, `@starting-style` enter motion, and the refusal shake run only under `@media (prefers-reduced-motion: no-preference)`. With reduced motion, elements show their static final state.
- Virtualized tables (`.et--virtual`) skip the card enter motion to avoid flicker while scrolling.
- `@media print` disables all transitions and animations.

To turn motion off right away, set the three durations to zero.

```css
.my-schedule {
  --et-motion-duration: 0ms;
  --et-motion-fast: 0ms;
  --et-motion-enter-duration: 0ms;
}
```

### Color scheme

| Variable            | Default      | Description                                                                                  |
| ------------------- | ------------ | -------------------------------------------------------------------------------------------- |
| `--et-color-scheme` | `light dark` | `light`, `dark`, or `light dark` (follow OS). `.et--light` / `.et--dark` also set this value |

### Responsive presets

The following CSS classes are applied by the library based on the `responsive` prop:

| Class                 | Effect                                                                                                                                                                                                                                                                                              |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.et--snap-columns`   | Enables horizontal column scroll-snap (`scroll-snap-align: start`) on headers, cells, pinned cells, and footer cells. Combined with `.et-snap-scroller` (`overflow-x: auto; scroll-snap-type: x mandatory`) for horizontal scrolling with snap.                                                     |
| `.et--compact-mobile` | Tightens spacing on narrow/mobile viewports (`max-width: 640px`). Reduces `--_et-time-width` to `3.25rem`, `--_et-column-min-width` to `7.5rem`, `--_et-cell-padding` to `4px`, and `--_et-font-size` to `0.8125rem`. Also increases minimum touch target sizes for collapse/toggle/resize handles. |

## Built-in Astryx themes

The package ships themes derived from Meta's open-source [Astryx](https://github.com/facebook/astryx) design system (MIT). They change colors, fonts, corners, card styling, and line heights without altering column widths or placement rules.

![The same timetable rendered in Astryx Neutral, Matcha, and Y2K presets](./images/themes.png)

### Standalone presets (without Astryx)

```css
@import "@blueheart0/elastic-timetable-react/styles.css";
@import "@blueheart0/elastic-timetable-react/themes/astryx-neutral.css"; /* or astryx-matcha.css, astryx-y2k.css */
```

Apply the class below on the table or an ancestor to get light/dark colors and card styling without installing Astryx.

| Class                     | Theme   | Card style                                            | Headers                 | Line height |
| ------------------------- | ------- | ----------------------------------------------------- | ----------------------- | ----------- |
| `et-theme-astryx-neutral` | Neutral | Borderless filled wash, 6px radius                    | Figtree, muted, no fill | `28px`      |
| `et-theme-astryx-matcha`  | Matcha  | Raised white card (`--shadow-low`), 12px radius       | Olive ink, no fill      | `36px`      |
| `et-theme-astryx-y2k`     | Y2K     | Square white card, 1px dark border, 3px accent stripe | Dark ink on filled band | `32px`      |

- Palettes: Neutral (white/grey; dark: charcoal), Matcha (olive; dark: green-black & sage), Y2K (dark-brown ink on paper; dark: navy).
- Presets are generated from `@astryxdesign/theme-*` via `node scripts/build-astryx-themes.mjs`; CI verifies them with `--check`.
- Font families are referenced by name only (not bundled); load them yourself or fall back to system fonts.

### Astryx app bridge (`et-theme-astryx`)

```css
@import "@blueheart0/elastic-timetable-react/styles.css";
@import "@blueheart0/elastic-timetable-react/themes/astryx.css";
```

Inside a `data-astryx-theme` container, adding `et-theme-astryx` reads live Astryx tokens so the table follows the active theme and light/dark toggle. Explicit `.et--light` / `.et--dark` classes still take precedence; outside Astryx, default values apply.

| Timetable variable               | Astryx token                                       | Where Astryx uses it                         |
| -------------------------------- | -------------------------------------------------- | -------------------------------------------- |
| `--et-bg`, `--et-header-bg`      | `--color-background-card`                          | Card surface (Table headers have no fill)    |
| `--et-fg`, `--et-card-fg`        | `--color-text-primary`                             | Body text                                    |
| `--et-muted`, `--et-header-fg`   | `--color-text-secondary`                           | Table header text                            |
| `--et-header-font-weight`        | `--font-weight-semibold`                           | Table header text                            |
| `--et-header-align`              | `start`                                            | Table header alignment                       |
| `--et-card-font-weight`          | `--text-label-weight`                              | Label weight                                 |
| `--et-line-height`               | `--size-element-sm`                                | Small control height (Matcha 36px, Y2K 32px) |
| `--et-border`                    | `--color-border`                                   | Table cell dividers                          |
| `--et-card-bg`                   | `--color-accent-muted`                             | Calendar range, selected Table row           |
| `--et-card-border`               | `--color-border-emphasized`                        | Calendar today ring                          |
| `--et-card-radius`               | `--radius-inner`                                   | Inner card corners                           |
| `--et-bar`                       | `--color-accent`                                   | Calendar selected day                        |
| `--et-focus`                     | `--color-accent`                                   | Focus ring (`--focus-outline-color`)         |
| `--et-hover`                     | `--color-overlay-hover`                            | Table row hover                              |
| `--et-now`                       | `--color-warning` 14% on `--color-background-card` | Current-time row background                  |
| `--et-now-fg`, `--et-now-accent` | `--color-text-warning`                             | Warning text                                 |
| `--et-font`                      | `--font-family-body`                               | Body font                                    |

All bridge and preset themes pass light/dark axe contrast checks (4.5:1+ text contrast) and maintain 3:1+ contrast for the current-time accent, focus ring, and duration bars even on the `now` row (`theme.browser.test.tsx`).

## Layout-only variables (do not override)

The renderer sets these values per cell and bar to drive CSS Grid placement. Do not override them manually.

| Variable         | Set on       | Role                                          |
| ---------------- | ------------ | --------------------------------------------- |
| `--et-lines`     | Body cell    | Lines in the row (row height in cards)        |
| `--et-bar-lanes` | Body cell    | Duration bar lane count (reserves lane space) |
| `--et-bar-lane`  | Duration bar | Lane index assigned to the bar                |

In Windows High Contrast (`forced-colors: active`), theme colors are replaced by system colors with explicit borders on cards, bars, and the `now` row; multi-row dashed continuation borders, armed/selected states, and reorderable header focus rings are also preserved. Under `@media (prefers-contrast: more)`, the stylesheet strengthens dividers, card borders, and 3px focus rings while respecting explicit `--et-*` overrides. Explore all live variable controls and preset comparisons under **Theming** in the [Storybook guide](./storybook.md).

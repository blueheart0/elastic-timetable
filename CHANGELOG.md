# Changelog

[한국어](./CHANGELOG.ko.md)

All notable changes to `@elastic-timetable/core` and `@elastic-timetable/react` are recorded here. The two packages
are released together and always share the same version.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). While the version is 0.x, a minor version (0.**x**.0) may contain breaking
changes; they are listed under **Breaking**.

## [Unreleased]

## [0.1.0] - unreleased

First public release.

### Added

#### `@elastic-timetable/core`

- `computeLayout(items, columns, options)`: rows with a fixed step that grow to the busiest cell; all columns of a row
  grow together. Returns `rows`, `placements` (cards and duration bars) and `skipped` items with a reason.
- Stacking order inside a cell: `order`, then input order.
- Two modes for items that cover several rows: `"start"` (one card plus a duration bar) and `"repeat"` (the card in
  every row it covers).
- Nested columns (e.g. days × rooms) with multi-level header cells (`flattenColumns`).
- Overnight items continue in the next day's column (`nextDayColumns`, `nextDayColumn` option); a string time axis
  may cross midnight.
- Time input as minutes, `"HH:mm"`, ISO strings, `Date` or `Temporal` objects (`toMinutes`, `formatMinutes`).
- Input validation: malformed times, duplicate item ids and non-finite `order` throw a descriptive error.
- No dependencies, ESM only, TypeScript types and source maps included.

#### `@elastic-timetable/react`

- `<ElasticTimetable>` component (React 19) that places cards with CSS Grid, plus `styles.css` with `--et-*` custom
  properties and light/dark themes.
- Theme interface ([docs/theming.md](./docs/theming.md)): public `--et-*` custom properties that can be set on `.et`
  or any parent, and dark mode that follows the OS by default or is chosen with the classes `et--light` / `et--dark`
  or `--et-color-scheme` on a parent. Default colors are `light-dark()` pairs; both palettes pass axe colour contrast.
- Three opt-in example themes, `themes/ledger.css`, `themes/riso.css` and `themes/cyanotype.css` (classes
  `et-theme-ledger`, `et-theme-riso`, `et-theme-cyanotype`), each in light and dark.
- `--et-header-fg` for column header text.
- `now` row highlight (`aria-current="time"`), `renderItem`, `renderTime`, `renderColumnHeader`.
- Accessibility: table semantics; with `onItemClick` / `onCellClick` a `role="grid"` with a single Tab stop, arrow
  keys, Home/End, Ctrl+Home/End and Page Up/Down; named cell buttons (`getCellLabel`); time ranges for screen readers;
  group headers spanning their columns. Checked with axe-core in a real browser.
- Virtualization of rows and columns for large tables (`virtualize`, automatic from 1,500 body cells), still placed
  by CSS Grid, with the scrollbar corrected from measured row heights.
- Find in page (Ctrl+F) keeps finding items that are not rendered (`findInPage`, `getItemText`).

[Unreleased]: https://github.com/blueheart0/elastic-timetable/commits/main
[0.1.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.1.0

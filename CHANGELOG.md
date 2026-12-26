# Changelog

[한국어](./CHANGELOG.ko.md)

All notable changes to `@blueheart0/elastic-timetable`, `@blueheart0/elastic-timetable-react`,
`@blueheart0/elastic-timetable-vue`, `@blueheart0/elastic-timetable-svelte`, and `@blueheart0/elastic-timetable-wc` are recorded here. All five packages
are released together and always share the same version.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). While the version is 0.x, a minor version (0.**x**.0) may contain breaking
changes; they are listed under **Breaking**.

## [Unreleased]

## [0.8.1] - 2026-12-26

### Changed

- `@blueheart0/elastic-timetable-svelte` now requires Svelte `^5.20.0` (it uses `$props.id()`).
- `exportToCsv` sanitizes spreadsheet formulas in strings by default (`sanitizeFormulas`, default `true`); negative numbers are preserved.

### Added

- Export options: `sanitizeFormulas` (CSV), `axisStart` / `axisEnd` (overnight normalization), and `getUid` (ICS).
- `nextDayColumn` for overnight carry-over in `findAvailableSlots` and `findOverlappingItems`.
- Web Component: the five pinned-top APIs (`pinnedTopItemClassName`, `getPinnedTopItemText`, `onPinnedTopItemClick`, `onPinnedTopItemDoubleClick`, `onPinnedTopCellClick`) and the `et-pinned-top-item-click`, `et-pinned-top-item-double-click`, and `et-pinned-top-cell-click` events.
- `packages/wc/README.ko.md`.

### Fixed

- **Collapsed groups:** vertical moves keep the child column; drops and range selection into the collapsed summary column are refused; drop guards receive `collapsedGroupIds`; child pinned-top items and blocked ranges are preserved; `collapsedGroupIds` entries for groups without `collapsible: true` are ignored.
- **Editing and layout:** an active edit is re-validated when the layout changes; `maxBarLanes: 0` keeps occupied rows out of collapsed empty ranges; non-finite layout options and more than 100,000 rows throw `RangeError`; fixed a duplicate `pointerdown` listener leak in column editing; column widths are sanitized before they reach CSS; fixed history `reset` inside `batch`; 24-hour item moves keep their duration.
- **Availability:** `findAvailableSlots` and `findOverlappingItems` account for overnight carry-over and count concurrent (not cumulative) overlaps with a sweep line; overnight blocked ranges are handled the same way as background ranges.
- **Export:** zero-duration items export as `duration=0` (CSV) and without `DTEND` (ICS); ICS output strips control characters and folds lines at 75 UTF-8 octets (RFC 5545).
- **Adapters:** the Web Component recovers from an exception during the first render and matches the others for `getItemText` display and the `.et-bar--group-linked` class; React, Vue, and Svelte honor the `parseTime` prop; Svelte sanitizes CSS widths.
- **Accessibility (all four adapters):** focus is restored after expanding a collapsed range, range selection is announced in a live region, buffers are described to screen readers, and pinned-top cards take part in `groupId` highlighting.
- **CSS:** the collapse chevron mirrors in RTL, its rotation respects `prefers-reduced-motion`, and column resize handles are larger on coarse pointers.
- **Tooling and CI:** `check:packages` verifies `README.ko.md`; `check-release --notes` stops when checks fail; CI and Release smoke-test `./export.js` in plain Node ESM; the Release workflow also runs `test:coverage`, `test:bdd`, and the Astryx theme sync check.

## [0.8.0] - 2026-12-26

### Added

- Prep & cleanup buffers (`TimetableItem.bufferBefore`, `TimetableItem.bufferAfter`) rendered as visual buffer indicators (`.et-buffer--before`, `.et-buffer--after`) across React, Vue, Svelte, and Web Component.
- Linked booking highlights (`TimetableItem.groupId`, `PinnedTopItem.groupId`): hovering or activating an item highlights all sibling bookings sharing the same `groupId` (`data-group-linked`, `.et-card--group-linked`, `.et-bar--group-linked`) across columns, rows, and pinned-top cards.
- Collapsible column groups (`ColumnDef.collapsible`, `collapsedGroupIds`, `defaultCollapsedGroupIds`, `onCollapsedGroupIdsChange`, WC `collapsed-group-ids` / `default-collapsed-group-ids` attributes and `et-collapsed-group-ids-change` event) with accessible `.et-header-collapse-btn` buttons (`aria-expanded`) and localized i18n labels.
- Mobile responsive display presets (`responsive?: "none" | "snap" | "compact"`, `.et--snap-columns`, `.et--compact-mobile`) with horizontal column scroll-snap and tighter spacing / larger touch targets on narrow viewports.
- Availability search utility `findAvailableSlots` (with `FindAvailableSlotsOptions`, `AvailableSlot`) exported from core and all four framework adapters.
- Zero-dependency calendar export subpath `@blueheart0/elastic-timetable/export` providing `exportToIcs` (RFC 5545 iCalendar) and `exportToCsv` (RFC 4180 CSV).
- SSR integration guides for Next.js App Router, Nuxt 3, SvelteKit, Astro, and Web Components (`docs/frameworks.{md,ko.md}`), Storybook `Docs/Accessibility` (`Accessibility.mdx`), and `BookingFeatures` stories.

## [0.7.2] - 2026-12-26

### Added

- Sticky-aware focus `scroll-margin` (`--_et-focus-scroll-{top,start,end,bottom}`) so keyboard focus stays clear of sticky headers, pinned-top rows, time/pinned columns, and footers (WCAG 2.2 SC 2.4.11).
- `@media (prefers-contrast: more)` support strengthening dividers, card borders, and 3px focus rings (respecting `--et-*` overrides), plus expanded `@media (forced-colors: active)` coverage (continuation dashed borders, armed cards, selected bars, column resize handles, reorderable headers).
- `:focus-visible` outline for `.et-header--reorderable` headers (WCAG 2.2 SC 2.4.7).
- ARIA parity across all four adapters (React, Vue, Svelte, Web Component): `aria-valuemin` (honoring `minWidth`) and `aria-valuemax` on column resize `role="separator"` handles, and `aria-describedby` with non-empty drag instructions on draggable `pinnedTopItems` cards.

## [0.7.1] - 2026-12-25

### Added

- CSS micro-interactions for cards, duration bars, cells, headers, resize handles, and drop feedback, tunable through `--et-motion-duration`, `--et-motion-fast`, `--et-motion-enter-duration`, `--et-motion-easing`, and `--et-motion-spring`. Movement, scaling, enter motion, and the refusal shake run only with `prefers-reduced-motion: no-preference`; virtualized tables (`.et--virtual`) skip the card enter motion; `@media print` disables all transitions and animations. The theme builder has sliders for the transition and enter durations.

## [0.7.0] - 2026-12-24

### Added

- Korean / English switching in the Vue 3 and Svelte 5 demo apps.
- Interactive `--et-*` theme builder on the documentation site (`/theme-builder`, `/ko/theme-builder`): presets, light/dark editing, a live timetable preview, and copyable CSS.
- Undo / redo history for controlled schedules: `createScheduleHistory` (`push`, `replace`, `undo`, `redo`, `batch`, `clear`, `reset`, `getSnapshot`, `subscribe`; options `limit`, `isEqual`, `clone`), `historyKeyAction`, and `applyItemChange`, exported by the core and the React, Vue, and Svelte packages, with Storybook `E12ScheduleHistory` and behavior rule `V18`.
- Web Component package `@blueheart0/elastic-timetable-wc` with no third-party runtime dependencies: `defineElasticTimetableElement`, `ELASTIC_TIMETABLE_TAG`, and `ElasticTimetableElement` (Light DOM rendering, HTML attributes, JS properties, callback properties plus bubbling and composed `et-*` `CustomEvent`s, `string | Node | null` renderers, and `ElasticTimetableHandle` methods), with re-exported core types and utilities, `styles.css`, and `themes/astryx*.css`.

## [0.6.0] - 2026-12-24

### Added

- Multi-selection and batch drag move (`selectedIds`, `onSelectionChange`, `onItemsMove`, `canDropItems`) plus overlap detection and batch helpers (`findOverlappingItems`, `normalizeSelectedIds`, `orderedItemIds`, `computeNextSelection`, `collectBatchMembers`, `clampBatchTarget`, `buildBatchMove`, `applyItemsMove`, `computeGuardedCanDropBatch`) across React 19, Vue 3.5+, and Svelte 5, with `--et-selected-border` / `--et-selected-bg`, `.et-card--selected` / `.et-bar--selected` / `[data-selected]`, `aria-multiselectable` / `aria-pressed`, Storybook `E11MultiSelectAndBatchMove`, and behavior rule `V13`.
- Sticky pinned columns (`ColumnPin`, `ColumnDef.pinned?: "start" | "end"`, `computePinnedColumnEdges`, `computePinnedOffsets`, `observeStickyColumns`, `pinnedColumnClassNames`, `stickyBottomHeight`), sticky column summary footer (`renderColumnFooter` / `#column-footer` / `columnFooter` snippet, `columnFooterLabel`, `.et-row--footer`), and `ColumnHeaderMeta` statistics (`totalMinutes`, `occupancy`) across React 19, Vue 3.5+, and Svelte 5, with `--et-pinned-col-bg` / `--et-pinned-col-shadow` / `--et-footer-bg` / `--et-footer-fg` / `--et-footer-border`, Storybook `C6PinnedAndFooter`, and behavior rules `C6` / `V14`.
- Interactive leaf column width drag/keyboard resize (`resizableColumns`, `onColumnResize`, `ColumnResizeEvent`, `applyColumnResize`, `clampColumnWidth`, `computeResizedWidth`, `.et-col-resize-handle`) and sibling leaf column drag/keyboard reorder (`onColumnReorder`, `canReorderColumn`, `ColumnReorderEvent`, `applyColumnReorder`, `findReorderableSiblings`, `computeColumnReorderTarget`, `buildColumnReorder`, `resolveColumnDropResult`, `createColumnEditController`, `.et-col-drop-line--start`/`--end`/`--refused`) across React 19, Vue 3.5+ (`@column-resize`, `@column-reorder`), and Svelte 5, with RTL support, pin/group boundaries, Storybook `C7ResizableAndReorderable`, and behavior rule `V15`.
- Fine-grained card list accessibility (`role="list"` / `role="listitem"` with 1-based `aria-posinset` and `aria-setsize` on stacked body and pinned-top cards via `.et-card-list` / `.et-card-item`) and built-in i18n message presets (`TimetableMessages`, `PinnedAnnouncement`, `enMessages`, `koMessages`, `jaMessages`, `resolveMessages`, `messages` prop with explicit prop precedence) across React 19, Vue 3.5+, and Svelte 5, with Storybook `V16A11yAndMessages` and behavior rule `V16`.
- Added the `timeAdapter` prop and the Arabic message preset `arMessages` across React 19, Vue 3.5+, and Svelte 5. The same adapter handles time parsing, axis and accessibility labels, edit previews, and keyboard announcements. Includes `TimeAdapter`, `resolveTimeAdapter`, `defaultTimeAdapter`, and a dependency-free `Intl.DateTimeFormat` adapter (`createIntlTimeAdapter`), with Storybook `V17TimeAdapterAndArabicRtl` and behavior rule `V17`.

## [0.5.0] - 2026-12-20

### Added

- Same-cell card `order` drag and keyboard reordering (`onItemReorder`, `canReorderItem`, `ItemReorderEvent`, `applyItemReorder`) with `.et-drop-line` insertion indicators across React 19, Vue 3.5+ (`@item-reorder`), and Svelte 5, `Alt+ArrowUp`/`Alt+ArrowDown` shortcuts, reorder-only pickup mode, Storybook `E9SameCellReorder`, and behavior rule `V9`.
- Card ↔ duration bar / overnight carry-over hover & focus highlight sync (`activeItemId`, `.et-card--linked`, `.et-card--active`, `.et-bar--linked`, `.et-bar--active`, `--et-active-border`, `--et-active-bg`), `ColumnHeaderMeta` (`{ barLanes, hiddenBars, itemCount }`) + default `+N` `.et-header-badge` for capped bars, and `onItemDoubleClick`, `onCellDoubleClick`, `onHeaderClick`, and `onItemHover` across React 19, Vue 3.5+, and Svelte 5 (behavior rule `V10`, Storybook `V10LinkedHighlightAndCallbacks`).
- Sticky pinned top all-day / unscheduled queue band (`pinnedTopItems`, `pinnedTopLabel`, `pinnedTopDropDuration`, `renderPinnedTopItem` / `#pinned-top-item` / `pinnedTopItem` snippet, `groupPinnedTopItems`, `resolvePinnedTopDuration`, `applyPinnedTopMove`) with bidirectional pointer and keyboard drag between timed body slots and the pinned band (`onItemMoveToPinnedTop`, `onPinnedTopItemSchedule`, `onPinnedTopItemMove`, refusal guards), `--et-pinned-top-bg` / `--et-pinned-top-border` / `--et-pinned-top-max-height` CSS variables, Storybook `E10PinnedTopBand`, and behavior rule `V11` across React 19, Vue 3.5+, and Svelte 5.
- Declarative `backgroundRanges` (`business`/`break`/`blocked`/`custom` labeled bands with automatic cell disabling and `reason` propagation across clicks, drag/resize, range select, external drops, and pinned scheduling), optional `collapseEmptyRanges` + full-width `collapsible` summary rows (`renderCollapsedRange` / `#collapsed-range` / `collapsedRange` snippet, `onCollapsedRangeToggle`, `0px` hidden tracks preserving `layout.rows` indices, keyboard skipping, `scrollToTime` mapping), and `nowIndicator: "row" | "line"` with 8 new `--et-*` CSS variables, Storybook `V12BackgroundRangesCollapsedAndNowLine`, and behavior rule `V12` across React 19, Vue 3.5+, and Svelte 5.

### Changed

- Updated `docs/comparison.md` and `docs/comparison.ko.md` with measured `v0.4.0` package sizes and late-2026 calendar library comparisons (FullCalendar v7.1 pure React/`temporal-polyfill`, Bryntum Calendar 8.0, Syncfusion 35 pure React).

### Fixed

- Accumulated `barLanes` and `hiddenBars` with `Map` and materialized them via `Object.fromEntries` in `computeLayout` so column IDs like `__proto__`, `constructor`, and `toString` never collide with prototype properties or pollute `Object.prototype`.
- Fixed `.github/workflows/release.yml` publish step name expression so actual releases no longer display `(dry run)`.

## [0.4.0] - 2026-12-19

### Added

- `@blueheart0/elastic-timetable-vue` (Vue `^3.5.0`): full feature-parity adapter with scoped slots (`#item`, `#time`, `#column-header`), event callback props (`@item-move`, `@item-resize`, `@range-select`, `@external-drop`), `useTemplateRef` handle (`focusItem`, `scrollToTime`, `scrollToNow`, `scrollToColumn`), 2D virtualization, find in page, RTL, dark mode, Astryx themes, SSR tests, and Chromium `axe-core` tests.
- `@blueheart0/elastic-timetable-svelte` (Svelte `^5.0.0`, Runes & Snippets): full feature-parity adapter with `{#snippet item}`, `{#snippet time}`, `{#snippet columnHeader}`, callback props, `bind:this` handle, pure-JS compiled `.svelte` distribution verified against both client and server compilers, SSR tests, and Chromium `axe-core` tests.
- `@blueheart0/elastic-timetable/dom` subpath export exposing framework-agnostic interaction controllers (`createItemEditController`, `createRangeSelectController`, `createVirtualWindowController`), scroll/sticky-header utilities, external drag resolution, and pure view model helpers (`view.ts`).
- Stylesheet and Astryx theme exports (`./styles.css`, `./themes/astryx*.css`) directly from `@blueheart0/elastic-timetable` as the single source of truth shared across React, Vue, and Svelte packages.
- Interactive demo apps (`apps/demo-vue`, `apps/demo-svelte`) published under `/demos/vue/` and `/demos/svelte/` on GitHub Pages, plus `docs/frameworks.md` / `docs/frameworks.ko.md` and framework switcher tabs on the landing page.

### Changed

- Moved `drag.ts`, `keyboard.ts`, `virtual.ts`, `interaction-logic.feature`, `styles.css`, and `themes/astryx*.css` from `packages/react` into `packages/core` while preserving full backwards compatibility for `@blueheart0/elastic-timetable-react` exports and CSS paths.
- Extended `scripts/check-release.mjs`, `scripts/check-packages.mjs`, `ci.yml`, `release.yml`, `pages.yml`, and `stryker.config.mjs` to validate, build, and publish all four packages together.

### Fixed

- Preserved pending keyboard-drop focus restoration when native `focusout` fires with `relatedTarget === null` during card unmount/remount in Vue and Svelte.

## [0.3.0] - 2026-12-18

### Added

- `maxBarLanes` option on `computeLayout` and `<ElasticTimetable>` (`"start"` mode) to cap parallel duration-bar lanes per column and report omitted bars in `TimetableLayout.hiddenBars`.
- `cellClassName` and `isCellDisabled` props on `<ElasticTimetable>` (`.et-cell--disabled`, `[data-disabled]`, `aria-disabled="true"`, `--et-disabled-bg`, click suppression, and drop/resize target refusal while preserving `role="grid"` arrow navigation).
- Imperative scroll helpers on `ElasticTimetableHandle` (`scrollToTime`, `scrollToNow`, `scrollToColumn`) with `ScrollToOptions` supporting both plain and virtualized tables.
- Framework comparison & headless core guide (`docs/comparison*.md`), `apps/site/public/llms.txt`, client-side documentation search and prev/next navigation, plus Storybook `M4BarLaneCap`, `E7DisabledCells`, `VirtualizedEditing`, and `Showcases` (`ClinicReception`, `MobileTouch`) stories.
- `resizeEdges` prop (`"end" | "start" | "both"`) and core `resizeSpan(..., { edge })` with `.et-resize-handle--start`/`--end`, `Alt+Shift+Space` keyboard start-edge resize, and `.et-card--resize-both` touch target balancing.
- String refusal reasons (`DropResult = boolean | string`) on `canDropItem`, `canSelectRange`, and `canDropExternal`, displayed inside `.et-drop-reason` and read in live screen-reader announcements (`DragMessage.reason`).
- Empty-area range selection (`onRangeSelect`, `canSelectRange`, `RangeSelectEvent`) supporting pointer drag and keyboard `Shift+ArrowUp`/`ArrowDown` + `Enter`/`Space` without triggering `onCellClick`.
- HTML5 external drag-and-drop support (`onExternalDrop`, `canDropExternal`, `externalDropDuration`, `ExternalDropEvent`) with live grid drop previews.
- Per-column `width` and `minWidth` on `ColumnDef`/`LeafColumn`, propagated to CSS Grid tracks, `--_et-table-min-width`, and variable-width 2D virtualization offsets.
- RTL (`dir="rtl"`) layout, flipped keyboard navigation (`ArrowLeft`/`ArrowRight`), RTL viewport/scroll handling (`scrollToColumn`), and `@media print` styling.
- Storybook `E8AdvancedEditing` and `C5ColumnWidths` stories plus updated API, behavior (`C5`, `V8`), and selector docs.

### Changed

- Logical CSS properties (`border-inline-*`, `border-block-*`, `inset-inline-*`, `padding-inline-start`, `margin-inline-start`, `text-align: start/end`) across `styles.css` for seamless LTR/RTL switching.
- Storybook guides (`Introduction`, `GettingStarted`, `SpecialCases`), props (`ref`), and the `Playground` story now match published `0.2.x` packages and enable interactive drag-to-move, resize, and click actions.
- Synchronized public CSS selector, theming token (`--et-disabled-bg`), behavior (`M4`, `V7`), and API recipe docs (`docs/*.md`, `docs/*.ko.md`, Storybook MDX), and updated landing page feature cards and demo hints.

### Fixed

- Multi-level nested column sticky headers now offset each header row by the cumulative height of upper header rows so they no longer overlap when scrolling vertically.
- `.et` now keeps a CSS `min-width` covering all columns so horizontally sticky `.et-corner` and `.et-time` stay pinned across horizontal scrolling in wide tables.
- Fixed landing page `.hero-new` highlight selector from `.et-item` to `.et-card`.

## [0.2.1] - 2026-12-17

### Changed

- Letting go of a dragged item outside the body of the table now cancels the drag (it used to drop on the last cell the pointer crossed), and the preview disappears while the pointer is outside.
- A move that would cut the item's end off (past the axis end, with no next-day column to show the rest) is refused like a `canDropItem` refusal, so the reported end always matches what is drawn.
- While resizing, the preview's time label sits at the bottom so it no longer overlaps the card's title.
- On touch screens (`pointer: coarse`) the resize handle is taller (`--et-handle-touch-size`, 16px, capped at 40% of the card height so the center stays free to tap, scroll, or move); the visible line is unchanged.

### Fixed

- Touch: dragging the resize handle ended right after it started, so the length could not be changed with a finger.
- Touch: holding a card to arm it without `onItemContextMenu` no longer fires `onItemClick` on release, consecutive touches keep native context menus suppressed, a second finger cancels a pending long press, and coarse resize handles no longer cover the card's vertical center.
- Keyboard moving & resizing: the drop preview now scrolls into view clear of sticky headers and time labels, boundary presses no longer drift past limits in `"repeat"` mode or during resize, locked cards announce unavailable moves properly, dropping back in place announces no change, and clicking another card cancels the keyboard drag.
- Overnight items: the drop preview label stays on the grabbed day segment, and `carriedOver` cards keep focus after keyboard resizing and work with `focusItem`.
- Pointer & scrolling: horizontal-only scroll containers now auto-scroll near edges, edge auto-scroll stops cleanly at scroll limits, drop preview labels meet 4.5:1 contrast, custom `data-row` attributes inside `renderItem` no longer break hit testing, and drags cancel cleanly on window blur, mid-drag item/handler changes, or releasing outside the table without a prior move outside.

## [0.2.0] - 2026-12-16

### Added

- `@blueheart0/elastic-timetable`: `itemSpan`, `moveSpan`, `resizeSpan` and `toItemTimes`, pure functions that turn a
  drop target (rows and a column) into the new `column`, `start` and `end` of an item. They keep the special cases:
  overnight items, the part carried into the next day's column, and axes that run past midnight.
- `@blueheart0/elastic-timetable-react`: move items by dragging a card (`onItemMove`) and resize them with a handle at
  the bottom of the last card (`onItemResize`). The table does not change `items`: it reports the new values and you
  write them back. `canDropItem` refuses targets, `canDragItem` locks items. The preview is placed by CSS Grid like
  the duration bars, and works in virtualized tables (the dragged card stays rendered, the table scrolls near its edge).
- Keyboard: Space picks an item up, arrow keys move it, Enter drops it, Escape cancels; Shift+Space resizes. Steps are
  announced in a live region (`getDragMessage` to translate).
- Times can be dayjs / Moment objects (read in their own time zone) as well as `Date`, strings, numbers and Temporal / Luxon objects. `minutesToDate(day, minutes)` and `splitMinutes(minutes)` turn a move or resize result back into a `Date` or `{ hour, minute }`.
- Touch: holding a card for 0.4 s picks it up to move it, or opens `onItemContextMenu` when released in place.
- `ref` with `focusItem(id)` to return focus to an item's card (for example after closing a modal).
- `onItemContextMenu` (right click, ContextMenu key, Shift+F10) and a third argument of `onItemClick` with the card to
  anchor a menu or modal to and the pointer position.

### Changed

- With `onItemMove` or `onItemResize`, Space picks an item up instead of clicking it (Enter still clicks). Tables
  without these props behave as before.

## [0.1.0] - 2026-12-15

First public release.

### Added

#### `@blueheart0/elastic-timetable`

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

#### `@blueheart0/elastic-timetable-react`

- `<ElasticTimetable>` component (React 19) that places cards with CSS Grid, plus `styles.css` with `--et-*` custom
  properties and light/dark themes.
- Theme interface ([docs/theming.md](./docs/theming.md)): public `--et-*` custom properties that can be set on `.et`
  or any parent, and dark mode that follows the OS by default or is chosen with the classes `et--light` / `et--dark`
  or `--et-color-scheme` on a parent. Default colors are `light-dark()` pairs; both palettes pass axe colour contrast.
- Opt-in themes from Astryx (MIT): `themes/astryx.css` (class `et-theme-astryx`) maps every `--et-*` variable to
  the live Astryx token, and `themes/astryx-neutral.css`, `themes/astryx-y2k.css`, `themes/astryx-matcha.css`
  are presets generated from the Astryx theme packages, each in light and dark.
- `--et-header-fg` for column header text.
- `--et-header-align`, `--et-card-font-weight` and `--et-card-shadow` (elevation or an inset accent stripe; takes no space).
- `itemClassName` prop: extra class names on an item's cards and duration bar (e.g. its category).
- Styling guide (`docs/customizing.md`): the stable class names and data attributes, overriding with selectors, cascade layers, Tailwind, CSS Modules; Storybook "Customizing styles" and "Style recipes".
- `now` row highlight (`aria-current="time"`), `renderItem`, `renderTime`, `renderColumnHeader`.
- Accessibility: table semantics; with `onItemClick` / `onCellClick` a `role="grid"` with a single Tab stop, arrow
  keys, Home/End, Ctrl+Home/End and Page Up/Down; named cell buttons (`getCellLabel`); time ranges for screen readers;
  group headers spanning their columns. Checked with axe-core in a real browser.
- Virtualization of rows and columns for large tables (`virtualize`, automatic from 1,500 body cells), still placed
  by CSS Grid, with the scrollbar corrected from measured row heights.
- Find in page (Ctrl+F) keeps finding items that are not rendered (`findInPage`, `getItemText`).

[Unreleased]: https://github.com/blueheart0/elastic-timetable/compare/v0.8.1...HEAD
[0.8.1]: https://github.com/blueheart0/elastic-timetable/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.8.0
[0.7.2]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.7.2
[0.7.1]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.7.1
[0.7.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.7.0
[0.6.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.6.0
[0.5.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.5.0
[0.4.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.4.0
[0.3.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.3.0
[0.2.1]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.2.1
[0.2.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.2.0
[0.1.0]: https://github.com/blueheart0/elastic-timetable/releases/tag/v0.1.0

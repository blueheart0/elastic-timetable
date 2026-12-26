# elastic-timetable

[![npm](https://img.shields.io/npm/v/@blueheart0/elastic-timetable-react?label=npm)](https://www.npmjs.com/package/@blueheart0/elastic-timetable-react)
[![CI](https://github.com/blueheart0/elastic-timetable/actions/workflows/ci.yml/badge.svg)](https://github.com/blueheart0/elastic-timetable/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

A **React 19 · Vue 3.5+ · Svelte 5** timetable for booking screens where many short appointments land on the same rooms at the same time. Rows use a fixed time step; when several bookings fall into one row, that row grows in every column and cards stack in order instead of squeezing side by side or overlapping.

**v0.8.1** — Fixes for collapsed groups, availability search, export safety, and accessibility; Svelte now requires `^5.20.0` ([changelog](./CHANGELOG.md)).

**v0.8.0** — Buffer before/after padding, groupId-linked highlighting, collapsible column groups, responsive snap/compact presets, `findAvailableSlots`, ICS/CSV export.

**[Website and React demo](https://blueheart0.github.io/elastic-timetable/)** ·
[Vue 3 demo](https://blueheart0.github.io/elastic-timetable/demos/vue/) ·
[Svelte 5 demo](https://blueheart0.github.io/elastic-timetable/demos/svelte/) ·
[Docs](https://blueheart0.github.io/elastic-timetable/docs/api) ·
[Storybook](https://blueheart0.github.io/elastic-timetable/storybook/) ·
[한국어](./README.ko.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/timetable-dark.png">
  <img alt="A timetable with three rooms. Studio A has three bookings at 09:00, so the 09:00 row is three lines tall in all three rooms; long bookings show a bar beside the rows they cover." src="./docs/images/timetable-light.png">
</picture>

Studio A has three bookings at 09:00, so the 09:00 row expands to three lines across every room and keeps timestamps aligned. A traditional calendar would split those three bookings into narrow columns.

> **Status:** early development (v0.x). The API may change. Changes are recorded in [CHANGELOG.md](./CHANGELOG.md).

## Quick start

```bash
npm install @blueheart0/elastic-timetable-react   # React 19
npm install @blueheart0/elastic-timetable-vue     # Vue 3.5+
npm install @blueheart0/elastic-timetable-svelte  # Svelte 5
npm install @blueheart0/elastic-timetable-wc      # Web Component
```

```tsx
import { ElasticTimetable } from "@blueheart0/elastic-timetable-react";
import "@blueheart0/elastic-timetable-react/styles.css";

const columns = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];

const items = [
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2 },
  { id: "3", column: "b", start: "09:10", end: "09:20", title: "Lee · Review" },
];

export function Schedule() {
  return <ElasticTimetable items={items} columns={columns} start="09:00" end="18:00" step={10} />;
}
```

ESM only, with bundled TypeScript types. See the [Framework guide](./docs/frameworks.md) for Vue 3.5+ and Svelte 5 examples, and the [React component API](./docs/api.md) for full props, keyboard and screen-reader behavior, and large-table virtualization.

### Web Component

For plain HTML/TypeScript, or other frameworks such as Angular and Solid, use the `<elastic-timetable>` custom element from `@blueheart0/elastic-timetable-wc`. Pass the time axis as HTML attributes and data as JS properties. See the [Framework guide](./docs/frameworks.md#web-component) for details.

```html
<elastic-timetable start="09:00" end="18:00" step="10"></elastic-timetable>
```

```ts
import { defineElasticTimetableElement, type ElasticTimetableElement } from "@blueheart0/elastic-timetable-wc";
import "@blueheart0/elastic-timetable-wc/styles.css";

defineElasticTimetableElement();

const table = document.querySelector<ElasticTimetableElement>("elastic-timetable")!;
table.columns = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];
table.items = [
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2 },
];
```

## Key features

Built for front-desk scheduling screens at clinics, studios, and salons. Every rule carries an ID (`R1`–`V12`) in the [layout behavior specification](./docs/behavior.md) paired with tests and Storybook stories.

- **Elastic row height:** Busy rows grow across every column so empty rooms stay aligned horizontally.
- **Full-width stacking:** Cards in the same cell stack by `order` (then input order) without narrowing or overlapping.
- **Row snapping and multi-row modes:** `09:07` snaps to `09:00`, endings at `09:10` do not occupy `09:10`, and long items render as `"start"` (card + `maxBarLanes`-capped bar) or `"repeat"` (card in every covered row).
- **Nested columns, widths, and past-midnight axes:** Nest days × rooms, set leaf `width`/`minWidth`, run axes like `22:00–02:00`, and carry overnight items into the next day's column.
- **Editing and booking UX (v0.3.0–v0.5.0):** Pointer, touch long-press, and keyboard move (`onItemMove`), start/end edge resize (`onItemResize`, `resizeEdges`), same-cell `order` drag/keyboard reorder (`onItemReorder`), linked card↔bar highlight (`activeItemId`) and fine-grained callbacks, sticky pinned top band (`pinnedTopItems`) with bidirectional drag, declarative `backgroundRanges`, `collapseEmptyRanges`, `nowIndicator="line"`, refusal reasons (`.et-drop-reason`), `isCellDisabled`, empty-cell range selection (`onRangeSelect`), HTML5 external drops (`onExternalDrop`), and imperative `ref` scrolling.
- **Accessibility, RTL, print, and large tables:** `role="grid"` roving tabindex, `aria-current="time"`, `dir="rtl"` mirroring, `@media print` styling, `prefers-contrast: more`, `forced-colors`, and sticky-safe focus scrolling verified with `axe-core`, plus automatic 2D CSS Grid virtualization and `hidden="until-found"` `Ctrl+F` search from 1,500 cells upward.
- **Strict validation:** Malformed times, duplicate IDs, and `NaN` `order` throw instead of silently drawing bad schedules.
- **Time localization** — Use `timeAdapter` to customize time formatting and parsing and `arMessages` for Arabic labels and keyboard announcements in React, Vue, and Svelte. [API documentation](docs/api.md#time-formatting-and-timeadapter)

Times accept minutes, `"HH:mm"`, ISO strings, `Date`, `Temporal`, and dayjs/Moment objects.

- **Booking display and availability** — All four adapters support collapsible column groups, linked booking highlights, buffer indicators, mobile snap and compact presets, and `findAvailableSlots`.

## Themes

Styles are plain CSS configured through `--et-*` custom properties with light/dark mode support. Ships an [Astryx](https://github.com/facebook/astryx) bridge (`themes/astryx.css`) and three standalone presets (`neutral`, `matcha`, `y2k`).

<img alt="The same timetable in the Astryx Neutral, Matcha and Y2K themes." src="./docs/images/themes.png">

```css
.my-schedule {
  --et-line-height: 1.5rem;
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-bar: #f59f00;
}
```

See [Theming and dark mode](./docs/theming.md) for all variables and [Customizing styles](./docs/customizing.md) for selectors, `@layer`, Tailwind, and CSS Modules.

## Packages

| Package                                                     | What it is                                                          |
| ----------------------------------------------------------- | ------------------------------------------------------------------- |
| [`@blueheart0/elastic-timetable-react`](./packages/react)   | React 19 component and default styles (re-exports the core)         |
| [`@blueheart0/elastic-timetable-vue`](./packages/vue)       | Vue 3.5+ Composition API component & scoped slots (re-exports core) |
| [`@blueheart0/elastic-timetable-svelte`](./packages/svelte) | Svelte 5 Runes & Snippets component and styles (re-exports core)    |
| [`@blueheart0/elastic-timetable-wc`](./packages/wc)         | `<elastic-timetable>` custom element and styles (re-exports core)   |
| [`@blueheart0/elastic-timetable`](./packages/core)          | Framework-free layout engine, DOM controllers, and shared CSS       |

All five packages are versioned and released together on npm: [react](https://www.npmjs.com/package/@blueheart0/elastic-timetable-react), [vue](https://www.npmjs.com/package/@blueheart0/elastic-timetable-vue), [svelte](https://www.npmjs.com/package/@blueheart0/elastic-timetable-svelte), [wc](https://www.npmjs.com/package/@blueheart0/elastic-timetable-wc), [core](https://www.npmjs.com/package/@blueheart0/elastic-timetable). Try the live demos for [React / landing](https://blueheart0.github.io/elastic-timetable/), [Vue 3](https://blueheart0.github.io/elastic-timetable/demos/vue/), and [Svelte 5](https://blueheart0.github.io/elastic-timetable/demos/svelte/). React 18 or plain DOM/Canvas apps can use the core and `./dom` controllers directly ([Framework guide](./docs/frameworks.md)).

## Documentation

| Page                                                 | Covers                                                           |
| ---------------------------------------------------- | ---------------------------------------------------------------- |
| [React component API](./docs/api.md)                 | Props, keyboard & a11y, move & resize, core API                  |
| [Framework guide](./docs/frameworks.md)              | React · Vue · Svelte · Web Component guide                       |
| [Layout behavior specification](./docs/behavior.md)  | Numbered layout rules (`R1`–`V12`) backed by tests and stories   |
| [Theming and dark mode](./docs/theming.md)           | `--et-*` CSS variables, light/dark mode, Astryx themes           |
| [Customizing styles](./docs/customizing.md)          | Public selectors, style recipes, `@layer`, Tailwind, CSS Modules |
| [Rendering performance](./docs/performance.md)       | CSS Grid benchmarks, 2D virtualization, and `Ctrl+F`             |
| [Comparing calendar libraries](./docs/comparison.md) | Calendar library comparison and framework guide                  |
| [Storybook](./docs/storybook.md)                     | Rule & showcase stories plus CI browser verification             |
| [Releasing](./docs/releasing.md)                     | 5-package npm release flow and GitHub Pages deploy               |

Website: [blueheart0.github.io/elastic-timetable](https://blueheart0.github.io/elastic-timetable/)

## Development

Requires Node 22+ and `pnpm`.

```bash
pnpm install
pnpm dev                # React demo app with hot reload of library sources
pnpm dev:vue            # Vue 3 demo app
pnpm dev:svelte         # Svelte 5 demo app
pnpm storybook          # rule, showcase, and large-table stories
pnpm --filter site dev  # website (landing page and docs)
pnpm test               # unit tests (Vitest) + browser tests (Playwright Chromium)
pnpm test:bdd           # vitest-cucumber BDD suite
pnpm test:coverage      # tests with coverage thresholds (vitest.config.ts)
pnpm test:mutation      # Stryker mutation tests
pnpm typecheck
pnpm lint               # Biome check
pnpm docs:media         # regenerate PNG/GIF/SVG documentation assets
pnpm build              # build packages
pnpm check:packages     # publint and are-the-types-wrong on packed tarballs
pnpm check:release      # verify synced package versions and CHANGELOG entries
```

CI also runs real-browser Storybook checks (every story renders, virtualization, find in page) and Stryker mutation testing.

## Roadmap

- [x] Layout engine with elastic rows, stacking order, and two span modes
- [x] React, Vue, and Svelte renderers with nested columns, now-row highlight, accessible clicks, and `role="grid"` navigation
- [x] Bilingual documentation site with visual diagrams and captures
- [x] npm releases (`0.1.0`, `0.2.0`, `0.2.1`, `0.3.0`, `0.4.0`; `0.5.0` ready for release)
- [x] Pointer, touch, and keyboard move, 2-edge resize, refusal reasons, range selection, external drop
- [x] Duration-bar lane cap (`maxBarLanes`), RTL, and print styles
- [x] Official Vue 3.5+ (`@blueheart0/elastic-timetable-vue`) and Svelte 5 (`@blueheart0/elastic-timetable-svelte`) packages and demos
- [x] Same-cell `order` reordering, linked highlight & header badges, sticky `pinnedTopItems` band, `backgroundRanges`, `collapseEmptyRanges`, and `nowIndicator="line"`

## License

[MIT](./LICENSE)

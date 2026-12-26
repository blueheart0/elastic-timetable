# Comparing calendar libraries

[한국어](./comparison.ko.md)

Most calendar libraries keep a fixed time axis and split concurrent events into narrow side-by-side columns or hide them behind a `+more` popover. `elastic-timetable` expands row heights so concurrent bookings stack at full width for high-density booking boards.

![Comparison between a fixed-axis calendar (narrow splits / hidden cards) and elastic-timetable (expanded rows / full-width stack)](./images/comparison-elastic-vs-fixed-en.svg)

## When to choose elastic-timetable

| Use case                                    | Fit                 | Why                                                                                                          |
| ------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------ |
| Clinics, salons, studios, consultation bays | Strong fit          | Full-width stacked cards in `order`; shared row heights align times across rooms                             |
| High-density day / multi-day × room boards  | Strong fit          | 2D virtualization keeps ~300 DOM nodes at 12,000+ cells while preserving `Ctrl+F`; gzip-compressed CSS ~15KB |
| Accessible keyboard & touch dispatch boards | Strong fit          | `role="grid"`, roving tabindex, keyboard editing, live announcements, RTL, print, `axe-core`                 |
| Month view, `RRULE` recurrence, timezone UI | Use another library | Outside scope; prefer FullCalendar, Schedule-X, or `@event-calendar/core`                                    |
| Gantt dependencies & resource leveling      | Use another library | Prefer a Gantt planner such as Bryntum, DayPilot Pro, or DHTMLX                                              |

> **v0.8.0 features:** Buffer before/after padding, `groupId`-linked card highlighting, collapsible column groups, responsive `snap`/`compact` presets, `findAvailableSlots` API, and ICS/CSV export.

## Feature and license comparison

| Library                              | Resources               | Overlap                         | Drag / resize                       | Large / Find               | License / size                                                             |
| ------------------------------------ | ----------------------- | ------------------------------- | ----------------------------------- | -------------------------- | -------------------------------------------------------------------------- |
| `elastic-timetable`                  | MIT (nested, widths)    | Shared rows by `order`          | MIT (move, 2-edge, reorder, pinned) | 2D virtual + `until-found` | MIT (core 31.4KB, React 16.6KB, Vue 16.4KB, Svelte 14.9KB, WC 17.3KB gzip) |
| FullCalendar v7.1                    | Premium                 | Fixed axis; split / `+more`     | Standard MIT / Resource Premium     | Scroll only (no find)      | MIT (pure React / `temporal-polyfill`) / from $480/yr                      |
| Schedule-X v4                        | Premium (`Resource`)    | Fixed axis; split narrower      | Premium (since v4)                  | Infinite scroll (Premium)  | MIT / €479/yr (€999 lifetime)                                              |
| `react-big-calendar`                 | MIT (`resources`)       | Fixed axis; split narrower      | MIT (`withDragAndDrop`)             | None                       | MIT (localizer + SASS)                                                     |
| MUI X Scheduler v9                   | Premium extensions      | Fixed axis; split narrower      | Community MIT                       | Lazy DataSource (Premium)  | MIT / $599/dev/yr (beta)                                                   |
| `@event-calendar/core`               | MIT (`Resource`)        | Fixed axis; split narrower      | MIT (`Interaction`)                 | Lightweight CSS Grid       | MIT (~39KB Brotli)                                                         |
| Bryntum 8 / DayPilot / Syncfusion 35 | Commercial (Lite: ASL2) | Fixed axis (select auto height) | Rich (queues, dual, validation)     | Paid tiers                 | Commercial (Bryntum 8.0, Syncfusion 35 pure React)                         |

> Measured v0.8.0 unminified `tsc` output (gzip): `@blueheart0/elastic-timetable` `130.6 KB` raw / `31.4 KB` gzip (`260.3 KB` raw / `54.7 KB` gzip including `./dom` and `./export`; `./export` alone `6.2 KB` raw / `1.9 KB` gzip), `styles.css` `42.7 KB` raw / `8.2 KB` gzip, `@blueheart0/elastic-timetable-react` `86.7 KB` raw / `16.6 KB` gzip, `@blueheart0/elastic-timetable-vue` `99.2 KB` raw / `16.4 KB` gzip, `@blueheart0/elastic-timetable-svelte` `74.7 KB` raw / `14.9 KB` gzip, and `@blueheart0/elastic-timetable-wc` `76.5 KB` raw / `17.3 KB` gzip. App bundlers tree-shake and minify them further. All five packages ship with zero external runtime dependencies and identical features (`maxBarLanes`, refusal reasons, `isCellDisabled`, same-cell reorder, linked highlight & `groupId` booking groups, prep/cleanup buffers, collapsible column groups, mobile `responsive` presets, `findAvailableSlots`, `./export` ICS/CSV, sticky `pinnedTopItems` band, `backgroundRanges`, `collapseEmptyRanges`, `nowIndicator="line"`, multi-select & batch drag, pinned columns/footer, column resize/reorder, i18n presets & `timeAdapter` DI, `createScheduleHistory`, CSS motion tokens, imperative scrolling, RTL, and print styles).

## Supported frameworks and direct core usage

- **React 19 (`^19.0.0`):** `@blueheart0/elastic-timetable-react` — regular `ref` prop on generic `<ElasticTimetable<T>>` and two-argument `useDeferredValue`.
- **Vue 3.5+ (`^3.5.0`):** `@blueheart0/elastic-timetable-vue` — Composition API with typed scoped slots.
- **Svelte 5 (`^5.20.0`):** `@blueheart0/elastic-timetable-svelte` — Runes (`$props`, `$state.raw`) and Snippets.
- **Web Components:** `@blueheart0/elastic-timetable-wc` — framework-agnostic Light DOM `<elastic-timetable>` custom element.

See the [framework guide](./frameworks.md) for install commands and side-by-side examples. On React 18, Angular, Solid, or plain DOM/Canvas, use [`@blueheart0/elastic-timetable`](https://www.npmjs.com/package/@blueheart0/elastic-timetable) directly (`computeLayout`, `./dom`, `./styles.css`). See [Using the core directly](./api.md#using-the-core-directly).

## Browser support

| Feature                               | Chromium | Firefox | Safari              | Fallback                                    |
| ------------------------------------- | -------- | ------- | ------------------- | ------------------------------------------- |
| CSS Grid & subgrid                    | Yes      | Yes     | Yes                 | Standard CSS Grid tracks                    |
| `light-dark()` & `color-mix()`        | Yes      | Yes     | Yes (17.5+)         | Static light hex defaults declared first    |
| `hidden="until-found"` (`findInPage`) | Yes      | Recent  | Treated as `hidden` | Off-screen text skipped by browser find     |
| `ResizeObserver`                      | Yes      | Yes     | Yes                 | Initial measurement runs before first paint |

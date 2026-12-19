# Comparing elastic-timetable with other calendar libraries

[한국어](./comparison.ko.md)

Most calendar libraries assume a **fixed time scale** where concurrent events split into narrower side-by-side columns or hide behind a `+more` popover. `elastic-timetable` takes the opposite approach for booking boards where many short reservations pile up on the same resource at the same time.

![Comparison between a fixed-axis calendar (narrow splits / hidden cards) and elastic-timetable (expanded rows / full-width stack)](./images/comparison-elastic-vs-fixed-en.svg)

## When to choose elastic-timetable

| Use case                                    | Fit                     | Why                                                                                          |
| ------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------- |
| Clinics, salons, studios, consultation bays | **Strong fit**          | Full-width stacked cards in `order`; shared row heights align times across rooms             |
| High-density day / multi-day × room boards  | **Strong fit**          | 2D virtualization keeps ~300 DOM nodes at 12,000+ cells while preserving `Ctrl+F`            |
| Accessible keyboard & touch dispatch boards | **Strong fit**          | `role="grid"`, roving tabindex, keyboard editing, live announcements, RTL, print, `axe-core` |
| Month view, `RRULE` recurrence, timezone UI | **Use another library** | Outside scope; use FullCalendar, Schedule-X, or `@event-calendar/core` instead               |
| Gantt dependencies & resource leveling      | **Use another library** | Use a Gantt planner such as Bryntum, DayPilot Pro, or DHTMLX                                 |

## Feature & license comparison

| Library                    | Resources              | Overlap                         | Drag / resize                       | Large / Find               | License / size                     |
| -------------------------- | ---------------------- | ------------------------------- | ----------------------------------- | -------------------------- | ---------------------------------- |
| **elastic-timetable**      | MIT (nested, widths)   | Shared rows by `order`          | MIT (move, 2-edge, range, external) | 2D virtual + `until-found` | **MIT** (core 5.9KB, React 21.3KB) |
| **FullCalendar** v6/v7     | Premium                | Fixed axis; split / `+more`     | Standard MIT / Resource Premium     | Scroll only (no find)      | MIT / from $480/yr                 |
| **Schedule-X** v4          | Premium (`Resource`)   | Fixed axis; split narrower      | Premium (since v4)                  | Infinite scroll (Premium)  | MIT / €479/yr (€999 lifetime)      |
| **react-big-calendar**     | MIT (`resources`)      | Fixed axis; split narrower      | MIT (`withDragAndDrop`)             | None                       | MIT (localizer + SASS)             |
| **MUI X Scheduler** v9     | Premium extensions     | Fixed axis; split narrower      | Community MIT                       | Lazy DataSource (Premium)  | MIT / $599/dev/yr (beta)           |
| **`@event-calendar/core`** | MIT (`Resource`)       | Fixed axis; split narrower      | MIT (`Interaction`)                 | Lightweight CSS Grid       | MIT (~39KB Brotli)                 |
| **DayPilot / Bryntum**     | Commercial (Lite:ASL2) | Fixed axis (select auto height) | Rich (queues, dual, validation)     | Paid tiers                 | Commercial per-dev/project         |

> Bundle sizes for `@blueheart0/elastic-timetable` (`19.2 KB` raw / `5.9 KB` gzip) and `@blueheart0/elastic-timetable-react` (`80.6 KB` raw / `21.3 KB` gzip + `styles.css` `4.0 KB` gzip) are unminified `tsc` output; app bundlers minify further. Zero runtime dependencies. v0.3.0 also includes `maxBarLanes`, refusal reasons, `isCellDisabled`, imperative scrolling, RTL, and print styles.

## React 19, React 18, and other frameworks

`@blueheart0/elastic-timetable-react` requires **React 19** (`^19.0.0`) for two features: regular `ref` props on generic `<ElasticTimetable<T>>`, and `useDeferredValue(value, initialValue)` to schedule `findInPage` placeholders without blocking first paint.

On **React 18, Vue, Svelte, or plain DOM/Canvas**, use [`@blueheart0/elastic-timetable`](https://www.npmjs.com/package/@blueheart0/elastic-timetable) directly (`computeLayout`, `flattenColumns`, `toMinutes`, `formatMinutes`). See [Using the core directly](./api.md#using-the-core-directly).

## Browser support

| Feature                               | Chromium | Firefox | Safari              | Fallback                                    |
| ------------------------------------- | -------- | ------- | ------------------- | ------------------------------------------- |
| CSS Grid & subgrid                    | Yes      | Yes     | Yes                 | Standard CSS Grid tracks                    |
| `light-dark()` & `color-mix()`        | Yes      | Yes     | Yes (17.5+)         | Static light hex defaults declared first    |
| `hidden="until-found"` (`findInPage`) | Yes      | Recent  | Treated as `hidden` | Off-screen text skipped by browser find     |
| `ResizeObserver`                      | Yes      | Yes     | Yes                 | Initial measurement runs before first paint |

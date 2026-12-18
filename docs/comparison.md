# Comparing elastic-timetable with other calendar libraries

[한국어](./comparison.ko.md)

Most calendar libraries assume a **fixed time scale** where concurrent events are split into narrower side-by-side columns (or hidden behind a `+more` popover). `elastic-timetable` takes the opposite approach for booking boards where many short reservations pile up on the same resource at the same time.

## When to choose elastic-timetable

| Use case                                                            | Fit                     | Why                                                                                                                                                  |
| ------------------------------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clinics, salons, studios, consultation & repair bays                | **Strong fit**          | Every concurrent booking stays full width and stacked in registration `order`; rows stretch together across rooms so times stay horizontally aligned |
| High-density day / multi-day × room reception boards                | **Strong fit**          | 2D virtualization keeps ~300 DOM nodes at 12,000+ cells while preserving `Ctrl+F` (`findInPage`)                                                     |
| Accessible keyboard & touch dispatch boards                         | **Strong fit**          | Built-in `role="grid"` roving tabindex, keyboard move/resize, live-region announcements, and `axe-core` coverage                                     |
| Monthly calendar overview, RRULE recurrence, timezone conversion UI | **Use another library** | No month view, built-in recurrence engine, or timezone conversion UI; pair with FullCalendar, Schedule-X, or `@event-calendar/core` instead          |
| Project Gantt dependencies & resource leveling                      | **Use another library** | Use a Gantt/resource planner such as Bryntum, DayPilot Pro, or DHTMLX                                                                                |

## Feature & license comparison

| Library                             | Resource columns                             | Concurrent events in a slot                              | Drag / resize                                 | Large tables & `Ctrl+F`                                       | License & bundle                                                  |
| ----------------------------------- | -------------------------------------------- | -------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------- |
| **elastic-timetable**               | MIT (multi-level nested headers)             | Rows stretch together; cards stack full width by `order` | MIT (pointer, touch long-press, keyboard)     | 2D CSS Grid virtualization + `hidden="until-found"`           | **MIT** (core 5.9 KB gzip unminified, React 21.3 KB + CSS 4.0 KB) |
| **FullCalendar** (v6/v7)            | Premium (`resource-timegrid` / `timeline`)   | Fixed axis; split narrower + `+more` popover             | Standard MIT; Resource views Premium          | Scrollable container (no built-in `Ctrl+F` off-screen bridge) | Standard MIT / Premium from $480/yr                               |
| **Schedule-X** (v4)                 | Premium (`Resource Scheduler`)               | Fixed axis; split narrower                               | Premium (moved out of free tier in v4)        | Infinite scroll in Premium                                    | Core MIT / Premium €479/yr or €999 lifetime                       |
| **react-big-calendar**              | MIT (`resources`)                            | Fixed axis; split narrower                               | MIT (`withDragAndDrop` HOC setup)             | No virtualization                                             | MIT (external localizer + SASS setup)                             |
| **MUI X Scheduler** (v9 beta)       | Timeline/Resource extensions Premium         | Fixed axis; split narrower                               | Community MIT                                 | Lazy-load DataSource in Premium                               | MIT / Premium $599/dev/yr (beta)                                  |
| **`@event-calendar/core`**          | MIT (`ResourceTimeGrid` / `Timeline`)        | Fixed axis; split narrower                               | MIT (`Interaction`)                           | Minimal DOM via CSS Grid                                      | MIT (~39 KB Brotli standalone)                                    |
| **DayPilot / Bryntum / Mobiscroll** | Commercial Pro (DayPilot Lite is Apache-2.0) | Fixed axis (select timelines offer auto row height)      | Rich (queues, dual resize, custom validation) | Paid tiers                                                    | Paid per-dev / per-project (or Lite subset)                       |

> Bundle sizes for `@blueheart0/elastic-timetable` (`19.2 KB` raw / `5.9 KB` gzip) and `@blueheart0/elastic-timetable-react` (`80.6 KB` raw / `21.3 KB` gzip + `styles.css` `4.0 KB` gzip) are unminified `tsc` output; application bundlers minify them further. Both packages ship with zero runtime dependencies.

## React 19, React 18, and other frameworks

`@blueheart0/elastic-timetable-react` requires **React 19** (`^19.0.0`) because it relies on React 19 features (`ref` as a regular prop on generic `<ElasticTimetable<T>>`, and `useDeferredValue(value, initialValue)` to schedule `findInPage` placeholders without delaying first paint).

If your app runs **React 18, Vue, Svelte, or plain DOM/Canvas**, use the framework-free layout engine [`@blueheart0/elastic-timetable`](https://www.npmjs.com/package/@blueheart0/elastic-timetable) directly (`computeLayout`, `flattenColumns`, `toMinutes`, `formatMinutes`). See [Using the core directly](./api.md#using-the-core-directly).

## Browser support

| Feature                                                    | Modern Chromium (Chrome/Edge) | Firefox         | Safari / WebKit     | Fallback when unsupported                                                                                      |
| ---------------------------------------------------------- | ----------------------------- | --------------- | ------------------- | -------------------------------------------------------------------------------------------------------------- |
| CSS Grid & subgrid layout                                  | Supported                     | Supported       | Supported           | Core layout uses standard CSS Grid tracks                                                                      |
| `light-dark()` & `color-mix()` colors                      | Supported                     | Supported       | Supported (17.5+)   | `styles.css` declares static light hex defaults first inside `.et` before `@supports (color: light-dark(...))` |
| `hidden="until-found"` (`findInPage`)                      | Supported                     | Recent versions | Treated as `hidden` | Table works normally; off-screen text is simply omitted from browser find                                      |
| `ResizeObserver` (virtualization & stacked sticky headers) | Supported                     | Supported       | Supported           | Initial layout measurements still run synchronously before paint                                               |

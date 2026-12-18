# elastic-timetable

[![npm](https://img.shields.io/npm/v/@blueheart0/elastic-timetable-react?label=npm)](https://www.npmjs.com/package/@blueheart0/elastic-timetable-react)
[![CI](https://github.com/blueheart0/elastic-timetable/actions/workflows/ci.yml/badge.svg)](https://github.com/blueheart0/elastic-timetable/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

A React timetable for booking screens where many short appointments land on the same rooms at the same minutes.
Rows have a fixed time step. When several bookings fall into one row, that row gets taller in every column and the
bookings stack in order, so cards are never squeezed side by side or hidden behind each other.

**[Website and live demo](https://blueheart0.github.io/elastic-timetable/)** ·
[Docs](https://blueheart0.github.io/elastic-timetable/docs/api) ·
[Storybook](https://blueheart0.github.io/elastic-timetable/storybook/) ·
[한국어](./README.ko.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/timetable-dark.png">
  <img alt="A timetable with three rooms. Studio A has three bookings at 09:00, so the 09:00 row is three lines tall in all three rooms; long bookings show a bar beside the rows they cover." src="./docs/images/timetable-light.png">
</picture>

Studio A has three bookings at 09:00, so the 09:00 row is three lines tall in every room and the times still line
up. A calendar would split those three bookings into narrow columns.

> **Status:** early development (v0.x). The API may change. Changes are recorded in [CHANGELOG.md](./CHANGELOG.md).

## Quick start

```bash
npm install @blueheart0/elastic-timetable-react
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

Requires React 19. ESM only, with TypeScript types. The [React component API](./docs/api.md) page lists every prop
and covers keyboard use and large tables.

## What it handles

The library comes from front-desk screens at clinics, studios and salons. These are the cases it handles that a
calendar does not. Each one is a numbered rule in the [layout behavior specification](./docs/behavior.md), with tests
and a story.

- A busy row grows in every column, so an empty room still lines up with a busy one.
- Cards in a cell follow `order` (registration order, say), then input order.
- Bookings snap to rows: 09:07 goes in the 09:00 row, and a booking that ends at 09:10 stays out of the 09:10 row.
- A booking that covers several rows shows one card and a bar beside those rows (`mode="start"`), or a card in each
  row (`mode="repeat"`).
- The axis can run past midnight, from 22:00 to 02:00 for example. A booking that crosses midnight continues in the
  next day's column.
- Columns can nest, such as days and then rooms, with a header row for each level.
- Malformed times, duplicate ids and a `NaN` order throw instead of drawing a wrong schedule.
- A week of 5-minute rows (over 12,000 cells) renders only the part near the viewport. Placement is still CSS Grid,
  and Ctrl+F still finds bookings that are not rendered.

The table uses table semantics and real buttons, moves focus with the arrow keys and gives screen readers each
card's time range. It is checked with axe-core in a real browser. Times can be minutes, `"HH:mm"`, ISO strings,
`Date` or `Temporal`.

## Themes

Styles are plain CSS that you change with `--et-*` custom properties, in light and dark. The package ships three
themes from [Astryx](https://github.com/facebook/astryx). In an Astryx app, `themes/astryx.css` reads the app's own
tokens instead.

<img alt="The same timetable in the Astryx Neutral, Matcha and Y2K themes." src="./docs/images/themes.png">

```css
.my-schedule {
  --et-line-height: 1.5rem;
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-bar: #f59f00;
}
```

[Theming and dark mode](./docs/theming.md) lists every variable. [Customizing styles](./docs/customizing.md) covers
styling single parts, cascade layers, Tailwind and CSS Modules.

## Packages

| Package                                                   | What it is                                               |
| --------------------------------------------------------- | -------------------------------------------------------- |
| [`@blueheart0/elastic-timetable-react`](./packages/react) | React component and default styles (re-exports the core) |
| [`@blueheart0/elastic-timetable`](./packages/core)        | Layout engine with no framework and no dependencies      |

Both packages are on npm: [react](https://www.npmjs.com/package/@blueheart0/elastic-timetable-react) and [core](https://www.npmjs.com/package/@blueheart0/elastic-timetable). They always share one version.

The core only computes row heights and placements, so you can draw them with the DOM, a canvas or another
framework ([Using the core directly](./docs/api.md#using-the-core-directly)).

## Documentation

| Page                                                 | What it covers                                                        |
| ---------------------------------------------------- | --------------------------------------------------------------------- |
| [React component API](./docs/api.md)                 | All props, keyboard and screen readers, large tables, the core API    |
| [Layout behavior specification](./docs/behavior.md)  | The exact layout rules, each with an id that its tests carry          |
| [Theming and dark mode](./docs/theming.md)           | `--et-*` variables, dark mode, Astryx themes                          |
| [Customizing styles](./docs/customizing.md)          | Single parts, render functions, cascade layers, Tailwind, CSS Modules |
| [Rendering performance](./docs/performance.md)       | Why placement is CSS Grid (measured), virtualization limits           |
| [Comparing calendar libraries](./docs/comparison.md) | Head-to-head comparison and React 18 / Vue / Vanilla core guidance    |
| [Storybook](./docs/storybook.md)                     | Stories for every rule and the real-browser checks in CI              |
| [Releasing](./docs/releasing.md)                     | How a version is published to npm                                     |

The same pages, in English and Korean, are on the [website](https://blueheart0.github.io/elastic-timetable/).

## Development

Requires Node 22+ and pnpm.

```bash
pnpm install
pnpm dev                # demo app with hot reload of the library sources
pnpm storybook          # every layout rule and large-table case as a story
pnpm --filter site dev  # the website (landing page and docs)
pnpm test               # unit tests (Vitest) and browser tests (Chromium via Playwright)
pnpm test:coverage      # the same with coverage (minimums in vitest.config.ts)
pnpm typecheck
pnpm lint               # Biome
pnpm build              # build the packages
pnpm check:packages     # after build: pack and check with publint and are-the-types-wrong
pnpm check:release      # both packages have the same version and a changelog section for it
```

CI also runs the Storybook in a real browser (every story renders, virtualization, find in page).

## Roadmap

- [x] Layout engine with elastic rows, stacking order and two span modes
- [x] React renderer with nested columns, now-row highlight, accessible clicks
- [x] Keyboard navigation (arrow keys, `role="grid"`)
- [x] Documentation site
- [x] npm release (0.1.0, 0.2.0, 0.2.1, 0.3.0)
- [x] Drag to move items between rows and columns, resize by rows (pointer and keyboard)
- [x] Limiting duration-bar lanes in very busy columns

## License

[MIT](./LICENSE)

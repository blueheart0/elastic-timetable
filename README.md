# elastic-timetable

[![npm](https://img.shields.io/npm/v/@blueheart0/elastic-timetable-react?label=npm)](https://www.npmjs.com/package/@blueheart0/elastic-timetable-react)
[![CI](https://github.com/blueheart0/elastic-timetable/actions/workflows/ci.yml/badge.svg)](https://github.com/blueheart0/elastic-timetable/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

A React timetable for **dense, multi-resource booking screens**. Time rows have a fixed step, and when several
bookings fall into the same row, **the row grows**, in every column at once, and stacks them in order. Cards are
never squeezed side by side or hidden behind each other.

**[Website and live demo](https://blueheart0.github.io/elastic-timetable/)** ·
[Docs](https://blueheart0.github.io/elastic-timetable/docs/api) ·
[Storybook](https://blueheart0.github.io/elastic-timetable/storybook/) ·
[한국어](./README.ko.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/timetable-dark.png">
  <img alt="A timetable with three rooms. Studio A has three bookings at 09:00, so the 09:00 row is three lines tall in all three rooms; long bookings show a bar beside the rows they cover." src="./docs/images/timetable-light.png">
</picture>

Studio A has three bookings at 09:00, so the 09:00 row is three lines tall in every room and the times stay aligned.
A calendar would split those three bookings into narrow side-by-side columns instead.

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

Requires React 19. ESM only, with TypeScript types. Every prop, keyboard use and large tables:
[React component API](./docs/api.md).

## Made for booking screens, not calendars

elastic-timetable comes from front-desk screens of clinics, studios and salons, where many short appointments pile
up on the same rooms at the same minutes. It handles these cases, each a numbered rule in
[docs/behavior.md](./docs/behavior.md) with tests and a story:

- **Busy rows grow in every column.** An empty room still lines up with a busy one.
- **The order inside a cell is yours.** Cards follow `order` (such as registration order), then input order.
- **Items snap to rows.** 09:07 sits in the 09:00 row; an end time of 09:10 does not touch the 09:10 row.
- **Long items** show one card and a bar over the rows they cover (`mode="start"`), or a card in every row
  (`mode="repeat"`).
- **Overnight bookings.** An axis can run from 22:00 to 02:00, and a booking that crosses midnight continues in the
  next day's column.
- **Days × rooms.** Columns nest, with a multi-level header.
- **Bad data fails loudly.** Malformed times, duplicate ids and a `NaN` order throw.
- **Large tables.** A week of 5-minute rows (over 12,000 cells) renders only near the viewport, still placed by CSS
  Grid, and Ctrl+F still finds bookings that are not rendered.

It is also accessible by default (table semantics, real buttons, arrow-key navigation, screen-reader time ranges,
checked with axe-core in a real browser), and its time input takes minutes, `"HH:mm"`, ISO strings, `Date` or
`Temporal`.

## Themes

Plain CSS with `--et-*` custom properties, light and dark. Three themes from [Astryx](https://github.com/facebook/astryx)
ship with the package, and `themes/astryx.css` follows an Astryx app's own tokens.

<img alt="The same timetable in the Astryx Neutral, Matcha and Y2K themes." src="./docs/images/themes.png">

```css
.my-schedule {
  --et-line-height: 1.5rem;
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-bar: #f59f00;
}
```

Every variable: [Theming and dark mode](./docs/theming.md). Styling single parts, cascade layers, Tailwind and CSS
Modules: [Customizing styles](./docs/customizing.md).

## Packages

| Package                                                   | What it is                                                          |
| --------------------------------------------------------- | ------------------------------------------------------------------- |
| [`@blueheart0/elastic-timetable-react`](./packages/react) | React component and default styles (re-exports the core)            |
| [`@blueheart0/elastic-timetable`](./packages/core)        | Framework-free, dependency-free layout engine: items → rows, places |

The core computes row heights and placements only, so it can be rendered with anything:
[Using the core directly](./docs/api.md#using-the-core-directly).

## Documentation

| Page                                                | What it covers                                                        |
| --------------------------------------------------- | --------------------------------------------------------------------- |
| [React component API](./docs/api.md)                | All props, keyboard and screen readers, large tables, the core API    |
| [Layout behavior specification](./docs/behavior.md) | The exact layout rules, each with an id that its tests carry          |
| [Theming and dark mode](./docs/theming.md)          | `--et-*` variables, dark mode, Astryx themes                          |
| [Customizing styles](./docs/customizing.md)         | Single parts, render functions, cascade layers, Tailwind, CSS Modules |
| [Rendering performance](./docs/performance.md)      | Why placement is CSS Grid (measured), virtualization limits           |
| [Storybook](./docs/storybook.md)                    | Stories for every rule and the real-browser checks in CI              |
| [Releasing](./docs/releasing.md)                    | How a version is published to npm                                     |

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
- [ ] npm release
- [ ] Drag to move items between rows and columns, resize by rows
- [ ] Limiting duration-bar lanes in very busy columns

## License

[MIT](./LICENSE)

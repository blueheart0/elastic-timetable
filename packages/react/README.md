# @blueheart0/elastic-timetable-react

[Website and live demo](https://blueheart0.github.io/elastic-timetable/) · [Docs](https://blueheart0.github.io/elastic-timetable/docs/api) · [Storybook](https://blueheart0.github.io/elastic-timetable/storybook/) · [한국어](https://github.com/blueheart0/elastic-timetable/blob/main/packages/react/README.ko.md)

A React timetable for booking screens where many short appointments land on the same rooms at the same minutes. Rows have a fixed time step. When several items fall into one row, that row gets taller in every column and the items stack in order, so cards are never squeezed side by side or hidden behind each other.

![A timetable with three rooms: Studio A has three bookings at 09:00, so the 09:00 row is three lines tall in every room.](https://raw.githubusercontent.com/blueheart0/elastic-timetable/main/docs/images/timetable-light.png)

Built on [`@blueheart0/elastic-timetable`](https://www.npmjs.com/package/@blueheart0/elastic-timetable) (re-exported from this package). Placement uses CSS Grid.

> **Status:** early development (v0.x). The API may change.

## Install

```bash
npm install @blueheart0/elastic-timetable-react
```

Requires React 19 (`react` and `react-dom` are peer dependencies). ESM only. Ships TypeScript types.

## Usage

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
  return (
    <ElasticTimetable
      items={items}
      columns={columns}
      start="09:00"
      end="18:00"
      step={10}
      mode="start"
      now={new Date()}
      onItemClick={(item) => console.log(item)}
      onCellClick={({ column, start }) => console.log(column, start)}
      renderItem={({ item }) => <strong>{item.title}</strong>}
    />
  );
}
```

Nested columns (e.g. days × rooms) use `children`, and items use leaf ids:

```ts
const columns = [
  {
    id: "mon",
    label: "Mon",
    children: [
      { id: "mon/a", label: "Room A" },
      { id: "mon/b", label: "Room B" },
    ],
  },
  { id: "tue", label: "Tue", children: [{ id: "tue/a", label: "Room A" }] },
];
// items: { column: "mon/a", ... }
```

### Main props

| Prop                | Type                                    | Default                   |                                                               |
| ------------------- | --------------------------------------- | ------------------------- | ------------------------------------------------------------- |
| `items`             | `TimetableItem[]`                       | —                         | `{ id, column, start, end, order? }` plus any fields you need |
| `columns`           | `ColumnDef[]`                           | —                         | `{ id, label?, children? }`                                   |
| `start` / `end`     | `TimeInput`                             | —                         | Visible range (end is exclusive)                              |
| `step`              | `number`                                | —                         | Row size in minutes                                           |
| `mode`              | `"start" \| "repeat"`                   | `"start"`                 | How items covering several rows are shown                     |
| `now`               | `TimeInput \| null`                     | —                         | Highlights the row containing this time                       |
| `renderItem`        | `({ item, placement }) => ReactNode`    | `item.title` or `item.id` | Card content                                                  |
| `itemClassName`     | `(item) => string \| undefined`         | —                         | Extra classes on an item's cards and duration bar             |
| `onItemClick`       | `(item, placement, info) => void`       | —                         | Makes cards buttons; `info`: `anchor`, `point`, `via`         |
| `onItemContextMenu` | `(item, placement, info) => void`       | —                         | Right click, ContextMenu key, Shift+F10                       |
| `onItemMove`        | `(event) => void`                       | —                         | Drag / keyboard move; you write the values back               |
| `onItemResize`      | `(event) => void`                       | —                         | Resize handle / Shift+Space                                   |
| `canDropItem`       | `(event) => boolean`                    | —                         | Refuse a target while dragging                                |
| `canDragItem`       | `(item, kind) => boolean`               | —                         | Lock an item                                                  |
| `onCellClick`       | `({ column, row, start, end }) => void` | —                         | Makes empty cell space a button                               |
| `getCellLabel`      | `(cell, column) => string`              | groups, label, `HH:mm`    | Accessible name of a cell button                              |
| `timeColumnLabel`   | `string`                                | `"Time"`                  | Screen-reader text of the top-left header                     |
| `aria-label`        | `string`                                | `"Timetable"`             | Accessible name of the table                                  |
| `virtualize`        | `"auto" \| boolean`                     | `"auto"`                  | Render only rows/columns near the viewport                    |

All props, keyboard use, large-table behavior (virtualization, find in page) and the core API: [React component API](https://blueheart0.github.io/elastic-timetable/docs/api).

### Theming

Plain CSS with `--et-*` custom properties, set on `.et` or any parent. Light and dark: follows the OS by default;
class `et--light` / `et--dark`, or `--et-color-scheme: light | dark` on a parent.

```css
.my-schedule {
  --et-line-height: 1.5rem;
  --et-column-min-width: 12rem;
  --et-card-bg: light-dark(#fff3bf, #3d2e00);
  --et-bar: #f59f00;
}
```

All variables: [Theming](https://blueheart0.github.io/elastic-timetable/docs/theming). Themes from
[Astryx](https://github.com/facebook/astryx): `@blueheart0/elastic-timetable-react/themes/astryx.css` (class `et-theme-astryx`,
follows an Astryx app's live tokens) and presets for apps without Astryx, `themes/astryx-neutral.css`,
`themes/astryx-y2k.css`, `themes/astryx-matcha.css` (classes `et-theme-astryx-neutral`, `-y2k`, `-matcha`).

## Links

- [Project README](https://github.com/blueheart0/elastic-timetable/blob/main/README.md) ([한국어](https://github.com/blueheart0/elastic-timetable/blob/main/README.ko.md))
- [Website and docs](https://blueheart0.github.io/elastic-timetable/) · [Storybook](https://blueheart0.github.io/elastic-timetable/storybook/)
- [Layout rules](https://blueheart0.github.io/elastic-timetable/docs/behavior) · [Performance](https://blueheart0.github.io/elastic-timetable/docs/performance)
- [Changelog](https://github.com/blueheart0/elastic-timetable/blob/main/CHANGELOG.md)
- [Repository and issues](https://github.com/blueheart0/elastic-timetable)

## License

MIT

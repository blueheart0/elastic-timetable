import type { ArgTypes } from "@storybook/react-vite";

/**
 * The props table of `<ElasticTimetable>`, written by hand: Storybook reads component types with the TypeScript 6
 * compiler API, which TypeScript 7 does not ship. Keep in sync with `ElasticTimetableProps` and the README.
 */
const timeInput = "number | string | Date | { hour, minute }";

export const timetableArgTypes = {
  items: {
    description:
      "Items to place. Each has `id`, `column` (a leaf column id), `start`, `end` and optional `order`, plus any fields your own `renderItem` needs (the default card shows `title`).",
    table: { category: "Data", type: { summary: "readonly TimetableItem[]" } },
    type: { name: "other", value: "TimetableItem[]", required: true },
    control: "object",
  },
  columns: {
    description:
      "Column definitions `{ id, label?, children? }`. Columns with `children` are groups (e.g. a date); items go into leaf columns.",
    table: { category: "Data", type: { summary: "readonly ColumnDef[]" } },
    type: { name: "other", value: "ColumnDef[]", required: true },
    control: "object",
  },
  start: {
    description:
      'Start of the visible axis (inclusive). `"HH:mm"`, minutes since 00:00, ISO strings, `Date`, or `{ hour, minute }` objects such as `Temporal.PlainTime`; only the time of day is used.',
    table: { category: "Time axis", type: { summary: timeInput } },
    type: { name: "other", value: "TimeInput", required: true },
    control: "text",
  },
  end: {
    description:
      'End of the visible axis (exclusive). An `end` before `start` runs past midnight (`"22:00"` → `"02:00"`).',
    table: { category: "Time axis", type: { summary: timeInput } },
    type: { name: "other", value: "TimeInput", required: true },
    control: "text",
  },
  step: {
    description: "Row size in minutes.",
    table: { category: "Time axis", type: { summary: "number" } },
    type: { name: "number", required: true },
    control: { type: "select" },
    options: [5, 10, 15, 20, 30, 60],
  },
  now: {
    description: "Highlights the row containing this time. `null` or omitted: no highlight.",
    type: { name: "other", value: "TimeInput | null" },
    table: { category: "Time axis", type: { summary: `${timeInput} | null` } },
    control: "text",
  },
  mode: {
    description:
      '`"start"`: one card where the item starts and a duration bar beside the rows it covers. `"repeat"`: the card repeats in every row it covers.',
    type: { name: "enum", value: ["start", "repeat"] },
    table: { category: "Layout", type: { summary: '"start" | "repeat"' }, defaultValue: { summary: '"start"' } },
    control: "inline-radio",
    options: ["start", "repeat"],
  },
  minLines: {
    description: "Minimum height of a row in lines. `0` lets empty rows collapse.",
    type: { name: "number" },
    table: { category: "Layout", type: { summary: "number" }, defaultValue: { summary: "1" } },
    control: { type: "number", min: 0, max: 4 },
  },
  nextDayColumn: {
    description:
      "Where the after-midnight part of an overnight item continues. Default: the column with the same position in the next top-level group (e.g. the same room on the next day). `false`: nowhere; a function picks the column id.",
    type: { name: "other", value: "function | false" },
    table: {
      category: "Layout",
      type: { summary: "false | ((columnId: string) => string | undefined)" },
      defaultValue: { summary: "same room, next day" },
    },
    control: false,
  },
  virtualize: {
    description:
      '`"auto"`: render only rows and columns near the visible area once the table has `virtualizeThreshold` body cells. `true` / `false`: always / never.',
    type: { name: "other", value: '"auto" | boolean' },
    table: {
      category: "Large tables",
      type: { summary: '"auto" | boolean' },
      defaultValue: { summary: '"auto"' },
    },
    control: "inline-radio",
    options: ["auto", true, false],
  },
  virtualizeThreshold: {
    description: 'Body cells (rows × leaf columns) from which `virtualize="auto"` turns on.',
    type: { name: "number" },
    table: { category: "Large tables", type: { summary: "number" }, defaultValue: { summary: "1500" } },
    control: { type: "number", min: 0, step: 100 },
  },
  findInPage: {
    description:
      'Keep find in page (Ctrl+F / Cmd+F) working for rows and columns a virtualized table does not render, by adding their text with `hidden="until-found"`.',
    type: { name: "boolean" },
    table: { category: "Large tables", type: { summary: "boolean" }, defaultValue: { summary: "true" } },
    control: "boolean",
  },
  getItemText: {
    description: 'Text that find in page searches for an item that is not rendered. Return `""` to leave it out.',
    type: { name: "function" },
    table: {
      category: "Large tables",
      type: { summary: "(item: T) => string" },
      defaultValue: { summary: "item.title or item.id" },
    },
    control: false,
  },
  renderItem: {
    description: "Card content.",
    type: { name: "function" },
    table: {
      category: "Rendering",
      type: { summary: "({ item, placement }) => ReactNode" },
      defaultValue: { summary: "item.title or item.id" },
    },
    control: false,
  },
  itemClassName: {
    description: "Extra class names on an item's cards and duration bar, e.g. a category.",
    type: { name: "function" },
    table: {
      category: "Rendering",
      type: { summary: "(item) => string | undefined" },
    },
    control: false,
  },
  renderTime: {
    description: "Time label of a row.",
    type: { name: "function" },
    table: {
      category: "Rendering",
      type: { summary: "(row: Row) => ReactNode" },
      defaultValue: { summary: '"HH:mm"' },
    },
    control: false,
  },
  renderColumnHeader: {
    description: "Header cell content.",
    type: { name: "function" },
    table: {
      category: "Rendering",
      type: { summary: "(cell: HeaderCell) => ReactNode" },
      defaultValue: { summary: "cell.label" },
    },
    control: false,
  },
  onItemClick: {
    description: "Makes cards buttons (keyboard reachable). Called with the item and its placement.",
    type: { name: "function" },
    table: { category: "Events", type: { summary: "(item: T, placement: CardPlacement) => void" } },
    control: false,
  },
  onCellClick: {
    description: "Makes the empty space of each cell a button. Called with `{ column, row, start, end }` (minutes).",
    type: { name: "function" },
    table: { category: "Events", type: { summary: "(cell: CellInfo) => void" } },
    control: false,
  },
  getCellLabel: {
    description:
      "Accessible name of a cell's button (with `onCellClick`). Defaults to the column's group labels, its label and the row's start time, e.g. `\"Mon, Room A, 09:00\"`.",
    type: { name: "function" },
    table: {
      category: "Accessibility",
      type: { summary: "(cell: CellInfo, column: LeafColumn) => string" },
      defaultValue: { summary: "groups, label, HH:mm" },
    },
    control: false,
  },
  timeColumnLabel: {
    description: "Screen-reader text of the empty top-left header above the time labels.",
    type: { name: "string" },
    table: { category: "Accessibility", type: { summary: "string" }, defaultValue: { summary: '"Time"' } },
    control: "text",
  },
  "aria-label": {
    description: "Accessible name of the table.",
    type: { name: "string" },
    table: { category: "Accessibility", type: { summary: "string" }, defaultValue: { summary: '"Timetable"' } },
    control: "text",
  },
  className: {
    description: "Extra class on the root element (`.et`).",
    type: { name: "string" },
    table: { category: "Element", type: { summary: "string" } },
    control: "text",
  },
  style: {
    description: "Inline style on the root element, e.g. `--et-*` custom properties.",
    type: { name: "object", value: {} },
    table: { category: "Element", type: { summary: "CSSProperties" } },
    control: "object",
  },
} satisfies ArgTypes;

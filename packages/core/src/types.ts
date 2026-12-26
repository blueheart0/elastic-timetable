/**
 * A point in time on the timetable's axis.
 *
 * - `number`: minutes since 00:00 (e.g. `570` = 09:30)
 * - `string`: `"HH:mm"`, `"HH:mm:ss"`, or an ISO date-time whose time part is used (`"2026-12-01T09:30"`)
 * - `Date`: its local wall-clock time is used
 * - `{ hour, minute }`: any object with these fields, e.g. `Temporal.PlainTime`,
 *   `Temporal.PlainDateTime`, `Temporal.ZonedDateTime` or a Luxon `DateTime`
 * - dayjs and Moment objects: `hour()` and `minute()` are methods there, and are read in the object's own time zone
 *   (date-fns works on `Date`)
 *
 * Only the time of day matters. Which date an item belongs to is decided by its column.
 */
export type TimeInput =
  | number
  | string
  | Date
  | { readonly hour: number; readonly minute: number; readonly second?: number }
  | { readonly hour: () => number; readonly minute: () => number; readonly second?: () => number };

/** Side of the table a column is pinned to during horizontal scroll. */
export type ColumnPin = "start" | "end";

/** A column definition. Columns with `children` are groups (e.g. a date) whose children are the real columns (e.g. rooms). */
export interface ColumnDef {
  readonly id: string;
  readonly label?: string;
  /** Optional CSS width or track size (numbers are treated as pixels). Ignored on group columns with `children`. */
  readonly width?: number | string;
  /** Optional minimum CSS width (numbers are treated as pixels). Ignored on group columns with `children`. */
  readonly minWidth?: number | string;
  /** Pins this column (or descendants when set on a group) to the inline start or end edge while scrolling horizontally. */
  readonly pinned?: ColumnPin;
  /** When set on a group column, allows collapsing the group into a single summary leaf column. */
  readonly collapsible?: boolean;
  readonly children?: readonly ColumnDef[];
}

/** An entry placed on the timetable. */
export interface TimetableItem {
  readonly id: string;
  /** Id of the leaf column this item belongs to. */
  readonly column: string;
  readonly start: TimeInput;
  /** An end before `start` means the item runs past midnight into the next day. */
  readonly end: TimeInput;
  /**
   * Stacking order inside a cell (lower comes first). Typically the registration order.
   * Items without `order` keep their input order and come after ordered items with the same value.
   */
  readonly order?: number;
  /** Reserved padding time in minutes before the item (positive finite numbers take effect). */
  readonly bufferBefore?: number;
  /** Reserved padding time in minutes after the item (positive finite numbers take effect). */
  readonly bufferAfter?: number;
  /** Optional linked reservation group id for multi-step highlighting across columns. */
  readonly groupId?: string;
}

/**
 * How an item that covers several rows is shown.
 *
 * - `"start"`: one card in the row where the item starts, plus a bar alongside the rows it covers
 * - `"repeat"`: a card in every row the item covers
 */
export type SpanMode = "start" | "repeat";

export type NextDayColumnOption = ((columnId: string) => string | undefined) | false;

export interface LayoutOptions {
  /** First time on the axis (inclusive). */
  readonly start: TimeInput;
  /** Last time on the axis (exclusive). */
  readonly end: TimeInput;
  /** Row size in minutes, e.g. `10`. */
  readonly step: number;
  /** Converts item and axis times to minutes since 00:00. Defaults to `toMinutes`. */
  readonly parseTime?: (input: TimeInput) => number;
  /** Defaults to `"start"`. */
  readonly mode?: SpanMode;
  /** Minimum number of lines per row, so empty rows keep a height. Defaults to `1`. */
  readonly minLines?: number;
  /**
   * Maximum number of duration bar lanes per column in `"start"` mode. Additional multi-row items still keep
   * their card at the start row without drawing a bar, and are counted in `layout.hiddenBars[columnId]`.
   * Omit or pass `Infinity` for no limit; `0` omits all bars.
   */
  readonly maxBarLanes?: number;
  /**
   * Where the after-midnight part of an overnight item continues. Return the id of the next day's
   * column for a column id, or `undefined` for none. Pass `false` to never carry items over.
   *
   * By default, when the outermost columns are groups (e.g. dates), a leaf continues in the leaf at
   * the same position inside the next group: room 2 of day 1 continues in room 2 of day 2.
   */
  readonly nextDayColumn?: NextDayColumnOption;
  /** Ids of group columns that should be flattened into a single collapsed summary leaf column. */
  readonly collapsedGroupIds?: readonly string[];
}

/** A leaf column after flattening nested definitions. */
export interface LeafColumn {
  readonly id: string;
  readonly label: string;
  /** Position among leaf columns, starting at 0. */
  readonly index: number;
  /** Ids of ancestor groups, outermost first. */
  readonly path: readonly string[];
  /** Labels of ancestor groups, outermost first (e.g. `["Mon 1 Dec"]` for a room under a date). */
  readonly pathLabels: readonly string[];
  /** Optional CSS width or track size (numbers are treated as pixels). */
  readonly width?: number | string;
  /** Optional minimum CSS width (numbers are treated as pixels). */
  readonly minWidth?: number | string;
  /** Sticky edge for horizontal scrolling, if pinned directly or inherited from an ancestor group. */
  readonly pinned?: ColumnPin;
  /** True when this leaf is the summary column of a collapsed group. */
  readonly isCollapsedGroup?: boolean;
  /** Leaf column ids hidden inside this collapsed group summary leaf. */
  readonly collapsedChildIds?: readonly string[];
}

/** A cell in the column header. Header rows are numbered from 0 (outermost group). */
export interface HeaderCell {
  readonly id: string;
  readonly label: string;
  readonly headerRow: number;
  readonly rowSpan: number;
  readonly columnStart: number;
  readonly columnSpan: number;
  readonly isLeaf: boolean;
  /** Sticky edge when this leaf (or every descendant leaf of this group) shares the same pin side. */
  readonly pinned?: ColumnPin;
  /** True when the group column can be collapsed. */
  readonly collapsible?: boolean;
  /** True when a collapsible group is currently collapsed into a summary leaf. */
  readonly collapsed?: boolean;
  /** Number of leaf columns hidden inside a collapsed group summary header. */
  readonly collapsedChildCount?: number;
}

export interface Row {
  readonly index: number;
  /** Minutes since 00:00 (inclusive). */
  readonly start: number;
  /** Minutes since 00:00 (exclusive). */
  readonly end: number;
  /** How many item lines this row needs, the same across all columns. */
  readonly lines: number;
}

interface PlacementBase {
  readonly itemId: string;
  /** Leaf column the placement is drawn in. Differs from the item's column for a carried-over part. */
  readonly column: string;
  readonly columnIndex: number;
  /** This is the after-midnight part of an overnight item, drawn in the next day's column. */
  readonly carriedOver: boolean;
  /** Padding time in minutes before the item (positive finite numbers only). */
  readonly bufferBefore?: number;
  /** Padding time in minutes after the item (positive finite numbers only). */
  readonly bufferAfter?: number;
  /** Number of rows covered by `bufferBefore`. */
  readonly bufferBeforeRows?: number;
  /** Number of rows covered by `bufferAfter`. */
  readonly bufferAfterRows?: number;
}

/** A card occupying one line of one cell. */
export interface CardPlacement extends PlacementBase {
  readonly kind: "card";
  readonly row: number;
  /** Line inside the cell, starting at 0 from the top. */
  readonly line: number;
  /** Number of rows the item covers on the axis. */
  readonly rowSpan: number;
  /** In `"repeat"` mode: whether this card is the first / last of its item. Always `true` in `"start"` mode. */
  readonly isFirst: boolean;
  readonly isLast: boolean;
  /** The item begins before / ends after the visible axis. */
  readonly clippedStart: boolean;
  readonly clippedEnd: boolean;
}

/** A vertical bar showing how long an item runs (`"start"` mode, items covering more than one row). */
export interface BarPlacement extends PlacementBase {
  readonly kind: "bar";
  readonly rowStart: number;
  /** Inclusive. */
  readonly rowEnd: number;
  /** Horizontal lane inside the column's bar area, starting at 0. */
  readonly lane: number;
}

export type Placement = CardPlacement | BarPlacement;

export interface TimetableLayout {
  readonly mode: SpanMode;
  readonly step: number;
  readonly rows: readonly Row[];
  readonly columns: readonly LeafColumn[];
  readonly header: readonly HeaderCell[];
  readonly headerRowCount: number;
  readonly placements: readonly Placement[];
  /** Number of bar lanes needed per column id (0 when the column has no bars). */
  readonly barLanes: Readonly<Record<string, number>>;
  /** Number of duration bars omitted per column id when `maxBarLanes` caps the lane count. */
  readonly hiddenBars: Readonly<Record<string, number>>;
  /** Items that were not placed, with the reason. */
  readonly skipped: readonly SkippedItem[];
}

/** Why an item was not placed: outside the visible axis, or its `column` is not a leaf column id. */
export type SkipReason = "out-of-range" | "unknown-column";

/** An item that {@link TimetableLayout} could not place. */
export interface SkippedItem {
  readonly itemId: string;
  readonly reason: SkipReason;
}

import type {
  BackgroundRange,
  BatchItemMoveEvent,
  CardPlacement,
  CellInfo,
  CollapsedRangeSummary,
  ColumnDef,
  ColumnHeaderMeta,
  ColumnReorderEvent,
  ColumnResizeEvent,
  DragMessage,
  DropResult,
  EditKind,
  ExternalDropEvent,
  HeaderActionInfo,
  HeaderCell,
  ItemActionInfo,
  ItemChangeEvent,
  ItemReorderEvent,
  LayoutOptions,
  LeafColumn,
  MoveToPinnedTopEvent,
  NowIndicatorMode,
  PinnedTopItem,
  PinnedTopMoveEvent,
  RangeSelectEvent,
  RenderItemContext,
  RenderPinnedTopItemContext,
  ResizeEdges,
  Row,
  ScheduleFromPinnedTopEvent,
  SelectionChangeEvent,
  SpanMode,
  TimeAdapter,
  TimeInput,
  TimetableItem,
  TimetableMessages,
  VirtualizeOption,
} from "@blueheart0/elastic-timetable";
import { DEFAULT_VIRTUALIZE_THRESHOLD } from "@blueheart0/elastic-timetable";
import { defaultGetItemText } from "@blueheart0/elastic-timetable/dom";

export type ElasticTimetableRendererResult = string | Node | null;
type ItemCallback = (item: TimetableItem, placement: CardPlacement, info: ItemActionInfo) => void;

type PinnedItemCallback = (item: PinnedTopItem, info: ItemActionInfo) => void;

export interface Callbacks {
  onItemClick: ItemCallback;
  onItemDoubleClick: ItemCallback;
  onItemContextMenu: ItemCallback;
  onItemHover: (item: TimetableItem | null, placement: CardPlacement | null) => void;
  onCellClick: (cell: CellInfo) => void;
  onCellDoubleClick: (cell: CellInfo) => void;
  onHeaderClick: (cell: HeaderCell, info: HeaderActionInfo) => void;
  onItemMove: (event: ItemChangeEvent<TimetableItem>) => void;
  onItemsMove: (event: BatchItemMoveEvent<TimetableItem>) => void;
  onItemResize: (event: ItemChangeEvent<TimetableItem>) => void;
  onItemReorder: (event: ItemReorderEvent<TimetableItem>) => void;
  onRangeSelect: (event: RangeSelectEvent) => void;
  onExternalDrop: (event: ExternalDropEvent) => void;
  onSelectionChange: (ids: readonly string[], event: SelectionChangeEvent<TimetableItem>) => void;
  onColumnResize: (event: ColumnResizeEvent) => void;
  onColumnReorder: (event: ColumnReorderEvent) => void;
  onItemMoveToPinnedTop: (event: MoveToPinnedTopEvent<TimetableItem>) => void;
  onPinnedTopItemClick: PinnedItemCallback;
  onPinnedTopItemDoubleClick: PinnedItemCallback;
  onPinnedTopCellClick: (column: LeafColumn) => void;
  onPinnedTopItemSchedule: (event: ScheduleFromPinnedTopEvent<PinnedTopItem>) => void;
  onPinnedTopItemMove: (event: PinnedTopMoveEvent<PinnedTopItem>) => void;
  onCollapsedRangeToggle: (range: CollapsedRangeSummary, expanded: boolean) => void;
  onCollapsedGroupIdsChange: (ids: string[]) => void;
}

const itemDetail = (item: TimetableItem, placement: CardPlacement, info: ItemActionInfo) => ({ item, placement, info });
const pinnedItemDetail = (item: PinnedTopItem, info: ItemActionInfo) => ({ item, info });
const detail = <T>(event: T) => event;

export const events = {
  onItemClick: ["et-item-click", itemDetail],
  onItemDoubleClick: ["et-item-double-click", itemDetail],
  onItemContextMenu: ["et-item-context-menu", itemDetail],
  onItemHover: [
    "et-item-hover",
    (item: TimetableItem | null, placement: CardPlacement | null) => ({ item, placement }),
  ],
  onCellClick: ["et-cell-click", detail<CellInfo>],
  onCellDoubleClick: ["et-cell-double-click", detail<CellInfo>],
  onHeaderClick: ["et-header-click", (cell: HeaderCell, info: HeaderActionInfo) => ({ cell, info })],
  onItemMove: ["et-item-move", detail<ItemChangeEvent<TimetableItem>>],
  onItemsMove: ["et-items-move", detail<BatchItemMoveEvent<TimetableItem>>],
  onItemResize: ["et-item-resize", detail<ItemChangeEvent<TimetableItem>>],
  onItemReorder: ["et-item-reorder", detail<ItemReorderEvent<TimetableItem>>],
  onRangeSelect: ["et-range-select", detail<RangeSelectEvent>],
  onExternalDrop: ["et-external-drop", detail<ExternalDropEvent>],
  onSelectionChange: [
    "et-selection-change",
    (_ids: readonly string[], event: SelectionChangeEvent<TimetableItem>) => event,
  ],
  onColumnResize: ["et-column-resize", detail<ColumnResizeEvent>],
  onColumnReorder: ["et-column-reorder", detail<ColumnReorderEvent>],
  onItemMoveToPinnedTop: ["et-item-move-to-pinned-top", detail<MoveToPinnedTopEvent<TimetableItem>>],
  onPinnedTopItemClick: ["et-pinned-top-item-click", pinnedItemDetail],
  onPinnedTopItemDoubleClick: ["et-pinned-top-item-double-click", pinnedItemDetail],
  onPinnedTopCellClick: ["et-pinned-top-cell-click", detail<LeafColumn>],
  onPinnedTopItemSchedule: ["et-pinned-top-item-schedule", detail<ScheduleFromPinnedTopEvent<PinnedTopItem>>],
  onPinnedTopItemMove: ["et-pinned-top-item-move", detail<PinnedTopMoveEvent<PinnedTopItem>>],
  onCollapsedRangeToggle: [
    "et-collapsed-range-toggle",
    (range: CollapsedRangeSummary, expanded: boolean) => ({ range, expanded }),
  ],
  onCollapsedGroupIdsChange: ["et-collapsed-group-ids-change", (ids: string[]) => ({ ids })],
} as const satisfies { [K in keyof Callbacks]: readonly [string, (...args: Parameters<Callbacks[K]>) => unknown] };

export type ElasticTimetableEventMap = {
  [K in keyof Callbacks as (typeof events)[K][0]]: CustomEvent<ReturnType<(typeof events)[K][1]>>;
};

export interface Options extends Partial<Callbacks> {
  items: readonly TimetableItem[];
  columns: readonly ColumnDef[];
  start: TimeInput;
  end: TimeInput;
  step: number;
  mode: SpanMode;
  minLines: number;
  maxBarLanes?: number;
  now?: TimeInput | null;
  nowIndicator: NowIndicatorMode;
  backgroundRanges?: readonly BackgroundRange[];
  pinnedTopItems?: readonly PinnedTopItem[];
  pinnedTopLabel?: string;
  pinnedTopItemClassName?: (item: PinnedTopItem) => string | undefined;
  pinnedTopDropDuration?: number | ((item: PinnedTopItem) => number);
  collapseEmptyRanges?: boolean | number;
  collapsedGroupIds?: readonly string[];
  defaultCollapsedGroupIds?: readonly string[];
  responsive?: "none" | "snap" | "compact";
  virtualize: VirtualizeOption;
  virtualizeThreshold: number;
  findInPage: boolean;
  timeColumnLabel?: string;
  columnFooterLabel?: string;
  resizableColumns?: boolean;
  selectedIds?: readonly string[] | ReadonlySet<string>;
  activeItemId?: string | null;
  messages?: Partial<TimetableMessages>;
  timeAdapter?: TimeAdapter;
  nextDayColumn?: LayoutOptions["nextDayColumn"];
  resizeEdges: ResizeEdges;
  externalDropDuration?: number | ((dataTransfer: DataTransfer) => number);
  isCellDisabled?: (cell: CellInfo, column: LeafColumn) => boolean;
  cellClassName?: (cell: CellInfo, column: LeafColumn) => string | undefined;
  itemClassName?: (item: TimetableItem) => string | undefined;
  getItemText: (item: TimetableItem) => string;
  getPinnedTopItemText: (item: PinnedTopItem) => string;
  getCellLabel?: (cell: CellInfo, column: LeafColumn) => string;
  getDragMessage?: (message: DragMessage<TimetableItem>) => string;
  canDragItem?: (item: TimetableItem, kind: EditKind) => boolean;
  canDropItem?: (event: ItemChangeEvent<TimetableItem>) => DropResult;
  canDropItems?: (event: BatchItemMoveEvent<TimetableItem>) => DropResult;
  canReorderItem?: (event: ItemReorderEvent<TimetableItem>) => DropResult;
  canMoveToPinnedTop?: (event: MoveToPinnedTopEvent<TimetableItem>) => DropResult;
  canScheduleFromPinnedTop?: (event: ScheduleFromPinnedTopEvent<PinnedTopItem>) => DropResult;
  canMovePinnedTopItem?: (event: PinnedTopMoveEvent<PinnedTopItem>) => DropResult;
  canSelectRange?: (event: RangeSelectEvent) => DropResult;
  canDropExternal?: (event: ExternalDropEvent) => DropResult;
  canReorderColumn?: (event: ColumnReorderEvent) => DropResult;
  renderItem?: (ctx: RenderItemContext<TimetableItem>) => ElasticTimetableRendererResult;
  renderTime?: (row: Row) => ElasticTimetableRendererResult;
  renderColumnHeader?: (cell: HeaderCell, meta: ColumnHeaderMeta) => ElasticTimetableRendererResult;
  renderColumnFooter?: (column: LeafColumn, meta: ColumnHeaderMeta) => ElasticTimetableRendererResult;
  renderPinnedTopItem?: (ctx: RenderPinnedTopItemContext<PinnedTopItem>) => ElasticTimetableRendererResult;
  renderCollapsedRange?: (range: CollapsedRangeSummary) => ElasticTimetableRendererResult;
}

export const defaults = {
  items: Object.freeze([]),
  columns: Object.freeze([]),
  start: "00:00",
  end: "24:00",
  step: 30,
  mode: "start",
  minLines: 1,
  nowIndicator: "row",
  virtualize: "auto",
  virtualizeThreshold: DEFAULT_VIRTUALIZE_THRESHOLD,
  findInPage: true,
  resizeEdges: "end",
  getItemText: defaultGetItemText,
  getPinnedTopItemText: defaultGetItemText,
} satisfies Partial<Options>;

export function numberAttribute(value: string, minimum: number, allowInfinity = false): number | undefined {
  const number = Number(value);
  return value.trim() && ((Number.isInteger(number) && number >= minimum) || (allowInfinity && number === Infinity))
    ? number
    : undefined;
}

function finiteAttribute(value: string): number | undefined {
  const number = Number(value);
  return value.trim() && Number.isFinite(number) ? number : undefined;
}

export function booleanAttribute(value: string): boolean {
  return value.trim().toLowerCase() !== "false";
}

export function timeAttribute(value: string): TimeInput | undefined {
  const trimmed = value.trim();
  return trimmed ? (Number.isFinite(Number(trimmed)) ? Number(trimmed) : trimmed) : undefined;
}

function groupIdsAttribute(value: string): readonly string[] {
  return value
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

export const attributes = {
  start: ["start", timeAttribute],
  end: ["end", timeAttribute],
  step: [
    "step",
    (value: string) => {
      const minutes = finiteAttribute(value);
      return minutes !== undefined && minutes > 0 ? minutes : undefined;
    },
  ],
  mode: ["mode", (value: string) => (value === "start" || value === "repeat" ? value : undefined)],
  "min-lines": ["minLines", (value: string) => numberAttribute(value, 0)],
  "max-bar-lanes": ["maxBarLanes", (value: string) => numberAttribute(value, 0, true)],
  now: ["now", timeAttribute],
  "now-indicator": ["nowIndicator", (value: string) => (value === "row" || value === "line" ? value : undefined)],
  virtualize: ["virtualize", (value: string) => (value === "auto" ? value : booleanAttribute(value))],
  "virtualize-threshold": ["virtualizeThreshold", (value: string) => numberAttribute(value, 0, true)],
  "find-in-page": ["findInPage", booleanAttribute],
  "pinned-top-label": ["pinnedTopLabel", String],
  "column-footer-label": ["columnFooterLabel", String],
  "time-column-label": ["timeColumnLabel", String],
  "resizable-columns": ["resizableColumns", booleanAttribute],
  "collapse-empty-ranges": [
    "collapseEmptyRanges",
    (value: string) => numberAttribute(value, 0) ?? booleanAttribute(value),
  ],
  "collapsed-group-ids": ["collapsedGroupIds", groupIdsAttribute],
  "default-collapsed-group-ids": ["defaultCollapsedGroupIds", groupIdsAttribute],
  responsive: [
    "responsive",
    (value: string) => (value === "none" || value === "snap" || value === "compact" ? value : undefined),
  ],
} as const;

export const optionKeys = [
  ...Object.keys(defaults),
  ...Object.values(attributes).map(([name]) => name),
  ...Object.keys(events),
  "backgroundRanges",
  "pinnedTopItems",
  "pinnedTopItemClassName",
  "pinnedTopDropDuration",
  "selectedIds",
  "activeItemId",
  "messages",
  "timeAdapter",
  "nextDayColumn",
  "externalDropDuration",
  "isCellDisabled",
  "cellClassName",
  "itemClassName",
  "getCellLabel",
  "getDragMessage",
  "canDragItem",
  "canDropItem",
  "canDropItems",
  "canReorderItem",
  "canMoveToPinnedTop",
  "canScheduleFromPinnedTop",
  "canMovePinnedTopItem",
  "canSelectRange",
  "canDropExternal",
  "canReorderColumn",
  "renderItem",
  "renderTime",
  "renderColumnHeader",
  "renderColumnFooter",
  "renderPinnedTopItem",
  "renderCollapsedRange",
] as (keyof Options)[];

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
  ElasticTimetableHandle,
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
  TimeAdapter,
  TimeInput,
  TimetableItem,
  TimetableMessages,
  VirtualizeOption,
} from "@blueheart0/elastic-timetable";
import type { Component, Snippet } from "svelte";

export interface ElasticTimetableProps<T extends TimetableItem = TimetableItem, P extends PinnedTopItem = PinnedTopItem>
  extends LayoutOptions {
  readonly items: readonly T[];
  readonly columns: readonly ColumnDef[];
  /** Controlled list or set of selected item ids. */
  readonly selectedIds?: readonly string[] | ReadonlySet<string>;
  /** Fired when selection changes via click, modifier click, range select, Ctrl/Cmd+A, Escape, or empty-cell click. */
  readonly onSelectionChange?: (selectedIds: readonly string[], event: SelectionChangeEvent<T>) => void;
  /** Fired when dragging multiple selected items (or any movable item when `onItemMove` is unset). */
  readonly onItemsMove?: (event: BatchItemMoveEvent<T>) => void;
  /** Return `false` or a refusal reason string to reject a batch move. */
  readonly canDropItems?: (event: BatchItemMoveEvent<T>) => DropResult;
  /** Declarative business/break/blocked/custom background time bands. */
  readonly backgroundRanges?: readonly BackgroundRange[];
  /** Collapses contiguous empty rows (`true` = 2+, or a minimum run length) and full-width collapsible bands. */
  readonly collapseEmptyRanges?: boolean | number;
  /** Controlled ids of collapsed column groups. */
  readonly collapsedGroupIds?: readonly string[];
  /** Initial ids of collapsed column groups in uncontrolled mode. */
  readonly defaultCollapsedGroupIds?: readonly string[];
  /** Fired when a collapsible column group is toggled. */
  readonly onCollapsedGroupIdsChange?: (ids: string[]) => void;
  /** Mobile display preset for column snapping or compact spacing. */
  readonly responsive?: "none" | "snap" | "compact";
  /** Custom label snippet for a collapsed range toggle button. */
  readonly collapsedRange?: Snippet<[CollapsedRangeSummary]>;
  /** Fired when the user toggles a collapsed range open. */
  readonly onCollapsedRangeToggle?: (range: CollapsedRangeSummary, expanded: boolean) => void;
  /** Items pinned in a sticky band above the timed body rows (e.g. all-day or unscheduled queue). Pass `[]` for an empty drop band. */
  readonly pinnedTopItems?: readonly P[];
  /** Label shown in the pinned top band's row header. Defaults to `"All day"`. */
  readonly pinnedTopLabel?: string;
  /** Default duration in minutes (or resolver) when scheduling a pinned top item without `duration`. */
  readonly pinnedTopDropDuration?: number | ((item: P) => number);
  readonly pinnedTopItemClassName?: (item: P) => string | undefined;
  readonly getPinnedTopItemText?: (item: P) => string;
  readonly pinnedTopItem?: Snippet<[RenderPinnedTopItemContext<P>]>;
  readonly onPinnedTopItemClick?: (item: P, info: ItemActionInfo) => void;
  readonly onPinnedTopItemDoubleClick?: (item: P, info: ItemActionInfo) => void;
  readonly onPinnedTopCellClick?: (column: LeafColumn) => void;
  readonly onItemMoveToPinnedTop?: (event: MoveToPinnedTopEvent<T>) => void;
  readonly canMoveToPinnedTop?: (event: MoveToPinnedTopEvent<T>) => DropResult;
  readonly onPinnedTopItemSchedule?: (event: ScheduleFromPinnedTopEvent<P>) => void;
  readonly canScheduleFromPinnedTop?: (event: ScheduleFromPinnedTopEvent<P>) => DropResult;
  readonly onPinnedTopItemMove?: (event: PinnedTopMoveEvent<P>) => void;
  readonly canMovePinnedTopItem?: (event: PinnedTopMoveEvent<P>) => DropResult;
  /** Highlights the row containing this time. Pass `null` to disable. */
  readonly now?: TimeInput | null;
  /** Formats and parses timetable times. */
  readonly timeAdapter?: TimeAdapter;
  /** Visual style of `now`: highlight the row background (`"row"`, default) or draw a proportional line (`"line"`). */
  readonly nowIndicator?: NowIndicatorMode;
  /** Highlights all cards and duration bars belonging to this item id (controlled active state). */
  readonly activeItemId?: string | null;
  readonly virtualize?: VirtualizeOption;
  readonly virtualizeThreshold?: number;
  readonly findInPage?: boolean;
  readonly getItemText?: (item: T) => string;
  readonly item?: Snippet<[RenderItemContext<T>]>;
  readonly time?: Snippet<[Row]>;
  readonly columnHeader?: Snippet<[HeaderCell, ColumnHeaderMeta]>;
  /** Renders a sticky summary footer cell for each leaf column. */
  readonly columnFooter?: Snippet<[LeafColumn, ColumnHeaderMeta]>;
  /** Row header text for the summary footer row. Defaults to visually hidden `"Summary"`. */
  readonly columnFooterLabel?: string;
  readonly itemClassName?: (item: T) => string | undefined;
  readonly cellClassName?: (cell: CellInfo, column: LeafColumn) => string | undefined;
  readonly isCellDisabled?: (cell: CellInfo, column: LeafColumn) => boolean;
  readonly onItemClick?: (item: T, placement: CardPlacement, info: ItemActionInfo) => void;
  readonly onItemDoubleClick?: (item: T, placement: CardPlacement, info: ItemActionInfo) => void;
  readonly onItemContextMenu?: (item: T, placement: CardPlacement, info: ItemActionInfo) => void;
  readonly onItemHover?: (item: T | null, placement: CardPlacement | null) => void;
  readonly onItemMove?: (event: ItemChangeEvent<T>) => void;
  readonly onItemResize?: (event: ItemChangeEvent<T>) => void;
  readonly onItemReorder?: (event: ItemReorderEvent<T>) => void;
  readonly canReorderItem?: (event: ItemReorderEvent<T>) => DropResult;
  readonly resizeEdges?: ResizeEdges;
  readonly canDropItem?: (event: ItemChangeEvent<T>) => DropResult;
  readonly canDragItem?: (item: T, kind: EditKind) => boolean;
  readonly getDragMessage?: (message: DragMessage<T>) => string;
  readonly onCellClick?: (cell: CellInfo) => void;
  readonly onCellDoubleClick?: (cell: CellInfo) => void;
  readonly onHeaderClick?: (cell: HeaderCell, info: HeaderActionInfo) => void;
  /** Enables interactive column width resize handles. Defaults to `onColumnResize !== undefined`. */
  readonly resizableColumns?: boolean;
  /** Fired when a column width is resized via pointer drag or keyboard arrows on its resize handle. */
  readonly onColumnResize?: (event: ColumnResizeEvent) => void;
  /** Fired when a leaf column is reordered among its same-group, same-pin siblings. */
  readonly onColumnReorder?: (event: ColumnReorderEvent) => void;
  /** Return `false` or a refusal reason string to reject a column reorder. */
  readonly canReorderColumn?: (event: ColumnReorderEvent) => DropResult;
  readonly onRangeSelect?: (event: RangeSelectEvent) => void;
  readonly canSelectRange?: (event: RangeSelectEvent) => DropResult;
  readonly onExternalDrop?: (event: ExternalDropEvent) => void;
  readonly canDropExternal?: (event: ExternalDropEvent) => DropResult;
  readonly externalDropDuration?: number | ((dataTransfer: DataTransfer) => number);
  readonly getCellLabel?: (cell: CellInfo, column: LeafColumn) => string;
  /** Localized UI labels and live-region announcements (e.g. `koMessages`, `enMessages`, `jaMessages`). Explicit props take precedence. */
  readonly messages?: Partial<TimetableMessages>;
  readonly timeColumnLabel?: string;
  readonly "aria-label"?: string;
  readonly ariaLabel?: string;
  readonly dir?: "ltr" | "rtl" | "auto";
  readonly class?: string;
  readonly style?: string | Record<string, string | number | undefined>;
}

export type ElasticTimetableComponent = Component<
  ElasticTimetableProps<TimetableItem, PinnedTopItem>,
  ElasticTimetableHandle
>;

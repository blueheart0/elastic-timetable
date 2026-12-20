import type {
  CardPlacement,
  CellInfo,
  ColumnDef,
  ColumnHeaderMeta,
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
  RangeSelectEvent,
  RenderItemContext,
  ResizeEdges,
  Row,
  TimeInput,
  TimetableItem,
  VirtualizeOption,
} from "@blueheart0/elastic-timetable";
import type { Component, Snippet } from "svelte";

export interface ElasticTimetableProps<T extends TimetableItem = TimetableItem> extends LayoutOptions {
  readonly items: readonly T[];
  readonly columns: readonly ColumnDef[];
  /** Highlights the row containing this time. Pass `null` to disable. */
  readonly now?: TimeInput | null;
  /** Highlights all cards and duration bars belonging to this item id (controlled active state). */
  readonly activeItemId?: string | null;
  readonly virtualize?: VirtualizeOption;
  readonly virtualizeThreshold?: number;
  readonly findInPage?: boolean;
  readonly getItemText?: (item: T) => string;
  readonly item?: Snippet<[RenderItemContext<T>]>;
  readonly time?: Snippet<[Row]>;
  readonly columnHeader?: Snippet<[HeaderCell, ColumnHeaderMeta]>;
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
  readonly onRangeSelect?: (event: RangeSelectEvent) => void;
  readonly canSelectRange?: (event: RangeSelectEvent) => DropResult;
  readonly onExternalDrop?: (event: ExternalDropEvent) => void;
  readonly canDropExternal?: (event: ExternalDropEvent) => DropResult;
  readonly externalDropDuration?: number | ((dataTransfer: DataTransfer) => number);
  readonly getCellLabel?: (cell: CellInfo, column: LeafColumn) => string;
  readonly timeColumnLabel?: string;
  readonly "aria-label"?: string;
  readonly ariaLabel?: string;
  readonly dir?: "ltr" | "rtl" | "auto";
  readonly class?: string;
  readonly style?: string | Record<string, string | number | undefined>;
}

export type ElasticTimetableComponent = Component<ElasticTimetableProps<TimetableItem>, ElasticTimetableHandle>;

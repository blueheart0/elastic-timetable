import type {
  BatchItemMoveEvent,
  CardPlacement,
  DragMessage,
  DropResult,
  EditKind,
  ItemActionInfo,
  ItemChangeEvent,
  ItemReorderEvent,
  MoveToPinnedTopEvent,
  ResizeEdges,
  ResolvedTimeAdapter,
  TimetableItem,
  TimetableLayout,
} from "@blueheart0/elastic-timetable";
import {
  createItemEditController,
  type ItemEditOptions,
  type ItemEditSnapshot,
} from "@blueheart0/elastic-timetable/dom";
import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useRef, useState } from "react";

export interface EditOptions<T extends TimetableItem> {
  readonly layout: TimetableLayout;
  readonly itemById: ReadonlyMap<string, T>;
  readonly cardsByCell: ReadonlyMap<string, readonly CardPlacement[]>;
  readonly rootRef: { readonly current: HTMLElement | null };
  readonly cornerRef: { readonly current: HTMLElement | null };
  readonly selectedIds?: ReadonlySet<string> | undefined;
  readonly onItemMove: ((event: ItemChangeEvent<T>) => void) | undefined;
  readonly onItemsMove?: ((event: BatchItemMoveEvent<T>) => void) | undefined;
  readonly onItemResize: ((event: ItemChangeEvent<T>) => void) | undefined;
  readonly onItemReorder: ((event: ItemReorderEvent<T>) => void) | undefined;
  readonly canReorderItem: ((event: ItemReorderEvent<T>) => DropResult) | undefined;
  readonly hasPinnedTop?: boolean;
  readonly onItemMoveToPinnedTop?: ((event: MoveToPinnedTopEvent<T>) => void) | undefined;
  readonly canMoveToPinnedTop?: ((event: MoveToPinnedTopEvent<T>) => DropResult) | undefined;
  readonly resizeEdges: ResizeEdges;
  readonly canDragItem: ((item: T, kind: EditKind) => boolean) | undefined;
  readonly canDropItem: ((event: ItemChangeEvent<T>) => DropResult) | undefined;
  readonly canDropItems?: ((event: BatchItemMoveEvent<T>, outOfBounds: boolean) => DropResult) | undefined;
  readonly getDragMessage: ((message: DragMessage<T>) => string) | undefined;
  readonly formatTimeRange: ResolvedTimeAdapter["formatTimeRange"];
  readonly parseTime: ResolvedTimeAdapter["parseTime"];
  readonly getItemText: (item: T) => string;
  readonly hasItemClick: boolean;
  readonly onItemContextMenu: ((item: T, placement: CardPlacement, info: ItemActionInfo) => void) | undefined;
  readonly isRtl?: () => boolean;
}

export function useItemEdit<T extends TimetableItem>(options: EditOptions<T>) {
  const controllerRef = useRef<ReturnType<typeof createItemEditController<T>> | null>(null);
  const [snapshot, setSnapshot] = useState<ItemEditSnapshot<T>>({ session: null, liveText: "" });

  const domOptions: ItemEditOptions<T> = {
    layout: options.layout,
    itemById: options.itemById,
    cardsByCell: options.cardsByCell,
    getRoot: () => options.rootRef.current,
    getCorner: () => options.cornerRef.current,
    selectedIds: options.selectedIds,
    onItemMove: options.onItemMove,
    onItemsMove: options.onItemsMove,
    onItemResize: options.onItemResize,
    onItemReorder: options.onItemReorder,
    canReorderItem: options.canReorderItem,
    hasPinnedTop: options.hasPinnedTop ?? false,
    onItemMoveToPinnedTop: options.onItemMoveToPinnedTop,
    canMoveToPinnedTop: options.canMoveToPinnedTop,
    resizeEdges: options.resizeEdges,
    canDragItem: options.canDragItem,
    canDropItem: options.canDropItem,
    canDropItems: options.canDropItems,
    getDragMessage: options.getDragMessage,
    formatTimeRange: options.formatTimeRange,
    parseTime: options.parseTime,
    getItemText: options.getItemText,
    hasItemClick: options.hasItemClick,
    onItemContextMenu: options.onItemContextMenu,
    ...(options.isRtl ? { isRtl: options.isRtl } : {}),
  };

  if (!controllerRef.current) {
    controllerRef.current = createItemEditController(domOptions, (next) => {
      setSnapshot(next);
    });
  } else {
    controllerRef.current.updateOptions(domOptions);
  }
  const controller = controllerRef.current;

  useEffect(() => {
    controller.reconcile();
  });

  useEffect(() => () => controller.destroy(), [controller]);

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => controller.onPointerDown(event),
    [controller],
  );
  const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => controller.onKeyDown(event), [controller]);
  const onKeyUp = useCallback((event: KeyboardEvent<HTMLElement>) => controller.onKeyUp(event), [controller]);
  const onBlur = useCallback(
    (target: EventTarget | null, relatedTarget: EventTarget | null, root: HTMLElement) =>
      controller.onBlur(target, relatedTarget, root),
    [controller],
  );
  const shouldSuppressClick = useCallback(() => controller.shouldSuppressClick(), [controller]);
  const markContextKey = useCallback(() => controller.markContextKey(), [controller]);
  const contextFromKey = useCallback(() => controller.contextFromKey(), [controller]);
  const cardPlacement = useCallback((card: HTMLElement) => controller.cardPlacement(card), [controller]);

  return {
    editable: controller.isEditable(),
    session: snapshot.session,
    liveText: snapshot.liveText,
    instructions: controller.getInstructions(),
    pendingFocus: controller.pendingFocus,
    onPointerDown,
    onKeyDown,
    onKeyUp,
    onBlur,
    shouldSuppressClick,
    markContextKey,
    contextFromKey,
    touchPress: controller.touchPress,
    cardPlacement,
  };
}

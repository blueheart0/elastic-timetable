import type {
  CellInfo,
  DropResult,
  LeafColumn,
  PinnedAnnouncement,
  PinnedTopItem,
  PinnedTopMoveEvent,
  ScheduleFromPinnedTopEvent,
  TimetableLayout,
} from "@blueheart0/elastic-timetable";
import {
  createPinnedEditController,
  type PinnedEditOptions,
  type PinnedEditSnapshot,
} from "@blueheart0/elastic-timetable/dom";
import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useRef, useState } from "react";

export interface UsePinnedEditOptions<P extends PinnedTopItem> {
  readonly layout: TimetableLayout;
  readonly itemsByColumn: ReadonlyMap<string, readonly P[]>;
  readonly itemById: ReadonlyMap<string, P>;
  readonly rootRef: { readonly current: HTMLElement | null };
  readonly cornerRef: { readonly current: HTMLElement | null };
  readonly isCellDisabled: ((cell: CellInfo, column: LeafColumn) => boolean) | undefined;
  readonly getCellDisabledReason?: ((cell: CellInfo, column: LeafColumn) => string | undefined) | undefined;
  readonly pinnedTopDropDuration: number | ((item: P) => number) | undefined;
  readonly onPinnedTopItemSchedule: ((event: ScheduleFromPinnedTopEvent<P>) => void) | undefined;
  readonly canScheduleFromPinnedTop: ((event: ScheduleFromPinnedTopEvent<P>) => DropResult) | undefined;
  readonly onPinnedTopItemMove: ((event: PinnedTopMoveEvent<P>) => void) | undefined;
  readonly canMovePinnedTopItem: ((event: PinnedTopMoveEvent<P>) => DropResult) | undefined;
  readonly getPinnedTopItemText: (item: P) => string;
  readonly hasPinnedTopItemClick: boolean;
  readonly isRtl?: () => boolean;
  readonly formatAnnouncement?: ((event: PinnedAnnouncement) => string) | undefined;
}

export function usePinnedEdit<P extends PinnedTopItem>(options: UsePinnedEditOptions<P>) {
  const controllerRef = useRef<ReturnType<typeof createPinnedEditController<P>> | null>(null);
  const [snapshot, setSnapshot] = useState<PinnedEditSnapshot<P>>({ session: null, liveText: "" });

  const domOptions: PinnedEditOptions<P> = {
    layout: options.layout,
    itemsByColumn: options.itemsByColumn,
    itemById: options.itemById,
    getRoot: () => options.rootRef.current,
    getCorner: () => options.cornerRef.current,
    isCellDisabled: options.isCellDisabled,
    getCellDisabledReason: options.getCellDisabledReason,
    pinnedTopDropDuration: options.pinnedTopDropDuration,
    onPinnedTopItemSchedule: options.onPinnedTopItemSchedule,
    canScheduleFromPinnedTop: options.canScheduleFromPinnedTop,
    onPinnedTopItemMove: options.onPinnedTopItemMove,
    canMovePinnedTopItem: options.canMovePinnedTopItem,
    getPinnedTopItemText: options.getPinnedTopItemText,
    hasPinnedTopItemClick: options.hasPinnedTopItemClick,
    ...(options.isRtl ? { isRtl: options.isRtl } : {}),
    ...(options.formatAnnouncement ? { formatAnnouncement: options.formatAnnouncement } : {}),
  };

  if (!controllerRef.current) {
    controllerRef.current = createPinnedEditController(domOptions, (next) => {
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

  return {
    editable: controller.isEditable(),
    session: snapshot.session,
    liveText: snapshot.liveText,
    pendingFocus: controller.pendingFocus,
    onPointerDown,
    onKeyDown,
    onKeyUp,
    onBlur,
    shouldSuppressClick,
  };
}

import type {
  CellInfo,
  DropResult,
  LeafColumn,
  RangeSelectEvent,
  TimetableLayout,
} from "@blueheart0/elastic-timetable";
import {
  createRangeSelectController,
  type RangeSelectOptions as DomRangeSelectOptions,
  type RangeSelectSession,
} from "@blueheart0/elastic-timetable/dom";
import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useRef, useState } from "react";

export type { RangeSelectEvent, RangeSelectSession };

export interface RangeSelectOptions {
  readonly layout: TimetableLayout;
  readonly rootRef: { readonly current: HTMLElement | null };
  readonly cornerRef: { readonly current: HTMLElement | null };
  readonly isCellDisabled: ((cell: CellInfo, column: LeafColumn) => boolean) | undefined;
  readonly getCellDisabledReason?: ((cell: CellInfo, column: LeafColumn) => string | undefined) | undefined;
  readonly onRangeSelect: ((event: RangeSelectEvent) => void) | undefined;
  readonly canSelectRange: ((event: RangeSelectEvent) => DropResult) | undefined;
}

export function useRangeSelect(options: RangeSelectOptions) {
  const controllerRef = useRef<ReturnType<typeof createRangeSelectController> | null>(null);
  const [session, setSession] = useState<RangeSelectSession | null>(null);

  const domOptions: DomRangeSelectOptions = {
    layout: options.layout,
    getRoot: () => options.rootRef.current,
    getCorner: () => options.cornerRef.current,
    isCellDisabled: options.isCellDisabled,
    getCellDisabledReason: options.getCellDisabledReason,
    onRangeSelect: options.onRangeSelect,
    canSelectRange: options.canSelectRange,
  };

  if (!controllerRef.current) {
    controllerRef.current = createRangeSelectController(domOptions, (next) => {
      setSession(next);
    });
  } else {
    controllerRef.current.updateOptions(domOptions);
  }
  const controller = controllerRef.current;

  useEffect(() => () => controller.destroy(), [controller]);

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => controller.onPointerDown(event),
    [controller],
  );
  const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => controller.onKeyDown(event), [controller]);
  const onKeyUp = useCallback((event: KeyboardEvent<HTMLElement>) => controller.onKeyUp(event), [controller]);
  const onBlur = useCallback(
    (target: EventTarget | null, relatedTarget: EventTarget | null) => controller.onBlur(target, relatedTarget),
    [controller],
  );
  const shouldSuppressClick = useCallback(() => controller.shouldSuppressClick(), [controller]);

  return {
    session,
    onPointerDown,
    onKeyDown,
    onKeyUp,
    onBlur,
    shouldSuppressClick,
  };
}

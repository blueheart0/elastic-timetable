import type { Row } from "@blueheart0/elastic-timetable";
import {
  clippingAncestors,
  createVirtualWindowController,
  type VirtualRange,
  type VirtualWindowSnapshot,
} from "@blueheart0/elastic-timetable/dom";
import { type RefObject, useCallback, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

export { clippingAncestors, type VirtualRange };

export interface VirtualWindow {
  readonly range: VirtualRange;
  readonly tracks: string;
  readonly contentVaries: boolean;
  readonly rowBox: (rowIndex: number) => { readonly top: number; readonly height: number } | null;
}

// useLayoutEffect warns during server rendering; there is nothing to do there anyway.
const useIsomorphicLayoutEffect = typeof document === "undefined" ? () => {} : useLayoutEffect;

export function useVirtualWindow(
  enabled: boolean,
  refs: {
    readonly root: RefObject<HTMLDivElement | null>;
    readonly probe: RefObject<HTMLDivElement | null>;
    readonly corner: RefObject<HTMLDivElement | null>;
  },
  rows: readonly Row[],
  columnCount: number,
  hasCustomColumnWidths = false,
  pinnedTopKey = 0,
  hiddenRows?: ReadonlySet<number>,
): VirtualWindow {
  const controllerRef = useRef<ReturnType<typeof createVirtualWindowController> | null>(null);
  const [, setVersion] = useState(0);

  if (!controllerRef.current) {
    controllerRef.current = createVirtualWindowController(rows, columnCount, (sync) => {
      if (sync) flushSync(() => setVersion((n) => n + 1));
      else setVersion((n) => n + 1);
    });
  }
  const controller = controllerRef.current;
  controller.syncData(rows, columnCount, hasCustomColumnWidths, hiddenRows);

  useIsomorphicLayoutEffect(() => {
    if (!enabled) return;
    return controller.attach(() => ({
      root: refs.root.current,
      probe: refs.probe.current,
      corner: refs.corner.current,
    }));
  }, [enabled, refs, controller]);

  useIsomorphicLayoutEffect(() => {
    if (!enabled) return;
    controller.afterCommit({
      root: refs.root.current,
      probe: refs.probe.current,
      corner: refs.corner.current,
    });
  });

  useIsomorphicLayoutEffect(() => {
    if (!enabled) return;
    void pinnedTopKey;
    void hiddenRows;
    controller.recomputeWindow({
      root: refs.root.current,
      probe: refs.probe.current,
      corner: refs.corner.current,
    });
  }, [enabled, rows, columnCount, hasCustomColumnWidths, pinnedTopKey, hiddenRows, refs, controller]);

  const rowBox = useCallback((rowIndex: number) => controller.rowBox(rowIndex), [controller]);
  const snapshot: VirtualWindowSnapshot = controller.getSnapshot();

  return {
    range: snapshot.range,
    tracks: snapshot.tracks,
    contentVaries: snapshot.contentVaries,
    rowBox,
  };
}

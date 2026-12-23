import {
  type ColumnEditController,
  type ColumnEditOptions,
  type ColumnEditSnapshot,
  createColumnEditController,
} from "@blueheart0/elastic-timetable/dom";
import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";

const INITIAL: ColumnEditSnapshot = { resizing: null, reordering: null, liveText: "" };

export function useColumnEdit(options: ColumnEditOptions) {
  const [snap, setSnap] = useState<ColumnEditSnapshot>(INITIAL);
  const controllerRef = useRef<ColumnEditController | null>(null);
  if (controllerRef.current === null) {
    controllerRef.current = createColumnEditController(options, setSnap);
  }
  controllerRef.current.updateOptions(options);
  useEffect(() => () => controllerRef.current?.destroy(), []);

  return {
    resizing: snap.resizing,
    reordering: snap.reordering,
    liveText: snap.liveText,
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => controllerRef.current?.onPointerDown(event),
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => controllerRef.current?.onKeyDown(event) ?? false,
    onClickCapture: (event: MouseEvent<HTMLDivElement>) => controllerRef.current?.onClickCapture(event) ?? false,
  };
}

/**
 * Framework-agnostic DOM controller for interactive column resizing and sibling column reordering.
 */
import {
  buildColumnReorder,
  type ColumnReorderEvent,
  type ColumnReorderPreview,
  type ColumnResizeEvent,
  computeColumnReorderTarget,
  computeResizedWidth,
  DEFAULT_COLUMN_RESIZE_LARGE_STEP,
  DEFAULT_COLUMN_RESIZE_STEP,
  findReorderableSiblings,
  resolveColumnDropResult,
} from "../columnEdit.js";
import { type DropResult, exceedsThreshold } from "../drag.js";
import { enMessages, type TimetableMessages } from "../messages.js";
import type { LeafColumn, TimetableLayout } from "../types.js";
import type { KeyboardEventLike, PointerDownLike } from "./itemEdit.js";

export type ColumnPointerDownLike = PointerDownLike & {
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
};

export interface ColumnEditSnapshot {
  readonly resizing: {
    readonly columnId: string;
    readonly columnIndex: number;
    readonly width: number;
  } | null;
  readonly reordering: {
    readonly columnId: string;
    readonly columnIndex: number;
    readonly preview: ColumnReorderPreview | null;
  } | null;
  readonly liveText: string;
}

export interface ColumnEditOptions {
  readonly layout: TimetableLayout;
  readonly getRoot: () => HTMLElement | null;
  readonly isRtl: () => boolean;
  readonly resizableColumns: boolean;
  readonly onColumnResize?: ((event: ColumnResizeEvent) => void) | undefined;
  readonly onColumnReorder?: ((event: ColumnReorderEvent) => void) | undefined;
  readonly canReorderColumn?: ((event: ColumnReorderEvent) => DropResult) | undefined;
  readonly messages?: Pick<TimetableMessages, "columnResized" | "columnReordered" | "columnReorderRefused"> | undefined;
}

export interface ColumnEditController {
  readonly getSnapshot: () => ColumnEditSnapshot;
  readonly updateOptions: (next: ColumnEditOptions) => void;
  readonly onPointerDown: (event: ColumnPointerDownLike) => void;
  readonly onKeyDown: (event: KeyboardEventLike) => boolean;
  readonly onClickCapture: (event: { preventDefault: () => void; stopPropagation: () => void }) => boolean;
  readonly destroy: () => void;
}

const EMPTY_SNAPSHOT: ColumnEditSnapshot = { resizing: null, reordering: null, liveText: "" };

function queryLeafHeader(root: HTMLElement | null, columnId: string): HTMLElement | null {
  if (!root) return null;
  const escaped = typeof CSS !== "undefined" ? CSS.escape(columnId) : columnId;
  return root.querySelector<HTMLElement>(`:scope > .et-row > .et-header--leaf[data-column="${escaped}"]`);
}

function numericMinWidth(column: LeafColumn): number | undefined {
  return typeof column.minWidth === "number" ? column.minWidth : undefined;
}

export function createColumnEditController(
  initial: ColumnEditOptions,
  onSnapshot: (snap: ColumnEditSnapshot) => void,
): ColumnEditController {
  let options = initial;
  let snapshot: ColumnEditSnapshot = EMPTY_SNAPSHOT;
  let suppressClick = false;
  let cleanupActive: (() => void) | null = null;

  const emit = (next: Partial<ColumnEditSnapshot>) => {
    snapshot = { ...snapshot, ...next };
    onSnapshot(snapshot);
  };

  const stopActive = () => {
    const fn = cleanupActive;
    cleanupActive = null;
    fn?.();
  };

  const replaceActive = () => {
    stopActive();
    if (snapshot.resizing || snapshot.reordering) emit({ resizing: null, reordering: null });
  };

  const startResizePointer = (event: ColumnPointerDownLike, column: LeafColumn) => {
    const root = options.getRoot();
    const header = queryLeafHeader(root, column.id);
    if (!root || !header) return;
    const win = root.ownerDocument.defaultView ?? window;
    replaceActive();
    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startWidth = header.getBoundingClientRect().width;
    let currentWidth = Math.round(startWidth);
    const minW = numericMinWidth(column);

    event.preventDefault();
    event.stopPropagation();

    const finish = (commit: boolean) => {
      stopActive();
      emit({ resizing: null });
      if (commit && currentWidth !== Math.round(startWidth)) {
        suppressClick = true;
        options.onColumnResize?.({
          column,
          columnId: column.id,
          width: currentWidth,
          previousWidth: Math.round(startWidth),
          via: "pointer",
        });
        emit({ liveText: (options.messages?.columnResized ?? enMessages.columnResized)(column.label, currentWidth) });
      }
    };

    const onMove = (moveEv: PointerEvent) => {
      if (moveEv.pointerId !== pointerId) return;
      currentWidth = computeResizedWidth(startWidth, moveEv.clientX - startX, options.isRtl(), minW);
      emit({ resizing: { columnId: column.id, columnIndex: column.index, width: currentWidth } });
    };
    const onUp = (upEv: PointerEvent) => {
      if (upEv.pointerId === pointerId) finish(true);
    };
    const onCancel = (cancelEv: PointerEvent) => {
      if (cancelEv.pointerId === pointerId) finish(false);
    };
    const onKey = (keyEv: KeyboardEvent) => {
      if (keyEv.key === "Escape") {
        keyEv.preventDefault();
        finish(false);
      }
    };

    win.addEventListener("pointermove", onMove);
    win.addEventListener("pointerup", onUp);
    win.addEventListener("pointercancel", onCancel);
    win.addEventListener("keydown", onKey);
    cleanupActive = () => {
      win.removeEventListener("pointermove", onMove);
      win.removeEventListener("pointerup", onUp);
      win.removeEventListener("pointercancel", onCancel);
      win.removeEventListener("keydown", onKey);
    };
    emit({ resizing: { columnId: column.id, columnIndex: column.index, width: currentWidth } });
  };

  const startReorderPointer = (event: ColumnPointerDownLike, column: LeafColumn) => {
    const root = options.getRoot();
    if (!root || !options.onColumnReorder) return;
    const siblingInfo = findReorderableSiblings(options.layout.columns, column.id);
    if (!siblingInfo || siblingInfo.siblings.length < 2) return;
    const win = root.ownerDocument.defaultView ?? window;
    replaceActive();
    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    let started = false;
    let latestEvent: ColumnReorderEvent | null = null;
    let latestAllowed = false;

    const finish = (commit: boolean) => {
      const ev = latestEvent;
      const allow = latestAllowed;
      const didStart = started;
      stopActive();
      if (didStart) {
        suppressClick = true;
        emit({ reordering: null });
      }
      if (commit && didStart && ev && allow) {
        options.onColumnReorder?.(ev);
        emit({
          liveText: (options.messages?.columnReordered ?? enMessages.columnReordered)(
            column.label,
            ev.toIndex + 1,
            siblingInfo.siblings.length,
          ),
        });
      }
    };

    const onMove = (moveEv: PointerEvent) => {
      if (moveEv.pointerId !== pointerId) return;
      if (!started) {
        if (!exceedsThreshold(moveEv.clientX - startX, moveEv.clientY - startY)) return;
        started = true;
      }
      const rects = siblingInfo.siblings.map((s) => {
        const el = queryLeafHeader(root, s.id);
        const r = el?.getBoundingClientRect();
        return { left: r?.left ?? 0, right: r?.right ?? 0 };
      });
      const target = computeColumnReorderTarget(
        siblingInfo.siblings,
        rects,
        moveEv.clientX,
        options.isRtl(),
        siblingInfo.fromIndex,
      );
      if (!target) {
        latestEvent = null;
        latestAllowed = false;
        emit({ reordering: { columnId: column.id, columnIndex: column.index, preview: null } });
        return;
      }
      const candidate = buildColumnReorder(options.layout.columns, column.id, target.toIndex, "pointer");
      if (!candidate) {
        latestEvent = null;
        latestAllowed = false;
        emit({ reordering: { columnId: column.id, columnIndex: column.index, preview: null } });
        return;
      }
      const verdict = resolveColumnDropResult(candidate, options.canReorderColumn);
      latestEvent = candidate;
      latestAllowed = verdict.allowed;
      emit({
        reordering: {
          columnId: column.id,
          columnIndex: column.index,
          preview: {
            targetColumnIndex: target.targetColumnIndex,
            edge: target.edge,
            allowed: verdict.allowed,
            ...(verdict.reason === undefined ? {} : { reason: verdict.reason }),
          },
        },
      });
    };

    const onUp = (upEv: PointerEvent) => {
      if (upEv.pointerId === pointerId) finish(true);
    };
    const onCancel = (cancelEv: PointerEvent) => {
      if (cancelEv.pointerId === pointerId) finish(false);
    };
    const onKey = (keyEv: KeyboardEvent) => {
      if (keyEv.key === "Escape") {
        keyEv.preventDefault();
        finish(false);
      }
    };

    win.addEventListener("pointermove", onMove);
    win.addEventListener("pointerup", onUp);
    win.addEventListener("pointercancel", onCancel);
    win.addEventListener("keydown", onKey);
    cleanupActive = () => {
      win.removeEventListener("pointermove", onMove);
      win.removeEventListener("pointerup", onUp);
      win.removeEventListener("pointercancel", onCancel);
      win.removeEventListener("keydown", onKey);
    };
  };

  return {
    getSnapshot: () => snapshot,
    updateOptions: (next) => {
      options = next;
    },
    onPointerDown: (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      const resizeHandle = target.closest<HTMLElement>("[data-et-col-resize]");
      if (resizeHandle && options.resizableColumns && options.onColumnResize) {
        const colId = resizeHandle.dataset.etColResize;
        const column = colId ? options.layout.columns.find((c) => c.id === colId) : undefined;
        if (column) startResizePointer(event, column);
        return;
      }
      if (!options.onColumnReorder) return;
      const header = target.closest<HTMLElement>(".et-header--leaf[data-et-col-reorder]");
      if (!header) return;
      const colId = header.dataset.etColReorder;
      const column = colId ? options.layout.columns.find((c) => c.id === colId) : undefined;
      if (column) startReorderPointer(event, column);
    },
    onKeyDown: (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return false;
      const resizeHandle = target.closest<HTMLElement>("[data-et-col-resize]");
      if (resizeHandle && options.resizableColumns && options.onColumnResize) {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return false;
        const colId = resizeHandle.dataset.etColResize;
        const column = colId ? options.layout.columns.find((c) => c.id === colId) : undefined;
        const header = column ? queryLeafHeader(options.getRoot(), column.id) : null;
        if (!column || !header) return false;
        event.preventDefault();
        const currentWidth = Math.round(header.getBoundingClientRect().width);
        const step = event.shiftKey ? DEFAULT_COLUMN_RESIZE_LARGE_STEP : DEFAULT_COLUMN_RESIZE_STEP;
        const delta = event.key === "ArrowRight" ? step : -step;
        const width = computeResizedWidth(currentWidth, delta, options.isRtl(), numericMinWidth(column));
        if (width !== currentWidth) {
          options.onColumnResize({
            column,
            columnId: column.id,
            width,
            previousWidth: currentWidth,
            via: "keyboard",
          });
          emit({ liveText: (options.messages?.columnResized ?? enMessages.columnResized)(column.label, width) });
        }
        return true;
      }
      if (event.altKey && options.onColumnReorder && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        const header = target.closest<HTMLElement>(".et-header--leaf[data-et-col-reorder]");
        const colId = header?.dataset.etColReorder;
        if (!colId) return false;
        const info = findReorderableSiblings(options.layout.columns, colId);
        if (!info || info.siblings.length < 2) return false;
        const step = (event.key === "ArrowRight" ? 1 : -1) * (options.isRtl() ? -1 : 1);
        const nextIndex = info.fromIndex + step;
        if (nextIndex < 0 || nextIndex >= info.siblings.length) return false;
        const candidate = buildColumnReorder(options.layout.columns, colId, nextIndex, "keyboard");
        if (!candidate) return false;
        event.preventDefault();
        const verdict = resolveColumnDropResult(candidate, options.canReorderColumn);
        if (!verdict.allowed) {
          emit({
            liveText: (options.messages?.columnReorderRefused ?? enMessages.columnReorderRefused)(verdict.reason),
          });
          return true;
        }
        options.onColumnReorder(candidate);
        emit({
          liveText: (options.messages?.columnReordered ?? enMessages.columnReordered)(
            candidate.column.label,
            candidate.toIndex + 1,
            info.siblings.length,
          ),
        });
        return true;
      }
      return false;
    },
    onClickCapture: (event) => {
      if (!suppressClick) return false;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
      return true;
    },
    destroy: () => {
      stopActive();
    },
  };
}

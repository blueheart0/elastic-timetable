/**
 * Framework-agnostic state machine for pointer and keyboard empty-cell range selection.
 */
import { type DropResult, dragKeyAction, exceedsThreshold, type InputVia, normalizeDropResult } from "../drag.js";
import type { LeafColumn, TimetableLayout } from "../types.js";
import type { CellInfo, RangeSelectEvent, RangeSelectSession } from "../view.js";
import type { KeyboardEventLike, KeyUpLike, PointerDownLike } from "./itemEdit.js";
import { clippingAncestors, stickyTopHeight } from "./scroll.js";

export interface RangeSelectOptions {
  readonly layout: TimetableLayout;
  readonly getRoot: () => HTMLElement | null;
  readonly getCorner: () => HTMLElement | null;
  readonly isCellDisabled: ((cell: CellInfo, column: LeafColumn) => boolean) | undefined;
  readonly getCellDisabledReason?: ((cell: CellInfo, column: LeafColumn) => string | undefined) | undefined;
  readonly onRangeSelect: ((event: RangeSelectEvent) => void) | undefined;
  readonly canSelectRange: ((event: RangeSelectEvent) => DropResult) | undefined;
}

const EDGE = 40;
const MAX_SCROLL = 20;
const edgeSpeed = (distanceIntoEdge: number) =>
  Math.round(MAX_SCROLL * Math.min(1, Math.max(0, distanceIntoEdge) / EDGE));
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export interface RangeSelectController {
  readonly updateOptions: (options: RangeSelectOptions) => void;
  readonly destroy: () => void;
  readonly getSession: () => RangeSelectSession | null;
  readonly onPointerDown: (event: PointerDownLike) => void;
  readonly onKeyDown: (event: KeyboardEventLike) => boolean;
  readonly onKeyUp: (event: KeyUpLike) => void;
  readonly onBlur: (target: EventTarget | null, relatedTarget: EventTarget | null) => void;
  readonly shouldSuppressClick: () => boolean;
}

export function createRangeSelectController(
  initialOptions: RangeSelectOptions,
  onSessionChange: (session: RangeSelectSession | null) => void,
): RangeSelectController {
  let opts = initialOptions;
  let session: RangeSelectSession | null = null;
  let suppressClick = false;
  let suppressTimer = 0;
  let swallowSpace = false;
  let cleanup: (() => void) | null = null;

  const setSession = (next: RangeSelectSession | null) => {
    session = next;
    onSessionChange(next);
  };

  const evaluate = (
    anchorRow: number,
    focusRow: number,
    columnIndex: number,
    via: InputVia,
  ): RangeSelectSession | null => {
    const col = opts.layout.columns[columnIndex];
    if (!col || col.isCollapsedGroup || opts.layout.rows.length === 0) return null;
    const startRow = clamp(Math.min(anchorRow, focusRow), 0, opts.layout.rows.length - 1);
    const endRow = clamp(Math.max(anchorRow, focusRow), 0, opts.layout.rows.length - 1);
    const start = opts.layout.rows[startRow]?.start ?? 0;
    const end = opts.layout.rows[endRow]?.end ?? start;
    let blocked = false;
    let disabledReason: string | undefined;
    if (opts.isCellDisabled) {
      for (let r = startRow; r <= endRow; r++) {
        const row = opts.layout.rows[r];
        if (!row) continue;
        const cellInfo: CellInfo = { column: col.id, row: r, start: row.start, end: row.end };
        if (opts.isCellDisabled(cellInfo, col)) {
          blocked = true;
          disabledReason = opts.getCellDisabledReason?.(cellInfo, col);
          break;
        }
      }
    }
    const event: RangeSelectEvent = {
      column: col.id,
      columnIndex,
      startRow,
      endRow,
      start,
      end,
      via,
    };
    const res = blocked
      ? { allowed: false, ...(disabledReason === undefined ? {} : { reason: disabledReason }) }
      : normalizeDropResult(opts.canSelectRange?.(event));
    return {
      via,
      columnIndex,
      column: col.id,
      anchorRow,
      focusRow,
      startRow,
      endRow,
      start,
      end,
      allowed: res.allowed,
      ...(res.reason === undefined ? {} : { reason: res.reason }),
      outside: false,
    };
  };

  const end = (commit: boolean) => {
    const current = session;
    cleanup?.();
    cleanup = null;
    setSession(null);
    if (!current || !commit || current.outside || !current.allowed) return;
    const column = opts.layout.columns[current.columnIndex];
    if (column?.id !== current.column || column.isCollapsedGroup) return;
    opts.onRangeSelect?.({
      column: current.column,
      columnIndex: current.columnIndex,
      startRow: current.startRow,
      endRow: current.endRow,
      start: current.start,
      end: current.end,
      via: current.via,
    });
  };

  const hitRow = (x: number, y: number): number | null => {
    const root = opts.getRoot();
    if (!root) return null;
    const el = root.ownerDocument.elementFromPoint(x, y);
    if (!el || !root.contains(el)) return null;
    const holder = el.closest<HTMLElement>(".et-cell, .et-time");
    if (!holder || !root.contains(holder)) return null;
    if (opts.layout.columns.some((col) => col.isCollapsedGroup && col.id === holder.dataset.column)) return null;
    const row = Number(holder.dataset.row);
    return Number.isInteger(row) ? row : null;
  };

  const onPointerDown = (event: PointerDownLike) => {
    if (!opts.onRangeSelect || !event.isPrimary || event.button !== 0 || event.pointerType === "touch") return;
    if (session || cleanup || !(event.target instanceof Element)) return;
    if (typeof window !== "undefined") window.clearTimeout(suppressTimer);
    suppressClick = false;
    if (event.target.closest(".et-card, [data-et-resize]")) return;
    const cell = event.target.closest<HTMLElement>(".et-cell");
    if (!cell || cell.hasAttribute("data-disabled")) return;
    const startRow = Number(cell.dataset.row);
    const col = opts.layout.columns.find((c) => c.id === cell.dataset.column);
    if (!Number.isInteger(startRow) || !col || col.isCollapsedGroup) return;

    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    const doc = cell.ownerDocument;
    const win = doc.defaultView ?? window;
    let started = false;
    let last = { x: startX, y: startY };
    let raf = 0;

    const retarget = (x: number, y: number) => {
      if (!session) return;
      const row = hitRow(x, y);
      if (row === null) {
        if (!session.outside) {
          setSession({ ...session, outside: true });
        }
        return;
      }
      if (session.focusRow === row && !session.outside) return;
      const next = evaluate(session.anchorRow, row, session.columnIndex, "pointer");
      if (next) setSession(next);
    };

    const scrollStep = () => {
      raf = 0;
      const root = opts.getRoot();
      if (!root || !session) return;
      const { scroller: yScroller } = clippingAncestors(root);
      const yBox = yScroller ? yScroller.getBoundingClientRect() : null;
      const corner = opts.getCorner();
      const top = (yBox && yScroller ? yBox.top + yScroller.clientTop : 0) + stickyTopHeight(root, corner);
      const bottom = yBox && yScroller ? yBox.top + yScroller.clientTop + yScroller.clientHeight : win.innerHeight;
      const dy = edgeSpeed(last.y - (bottom - EDGE)) - edgeSpeed(top + EDGE - last.y);
      if (dy === 0) return;
      const beforeY = yScroller ? yScroller.scrollTop : win.scrollY;
      (yScroller ?? win).scrollBy(0, dy);
      const afterY = yScroller ? yScroller.scrollTop : win.scrollY;
      if (afterY === beforeY) return;
      retarget(last.x, last.y);
      raf = win.requestAnimationFrame(scrollStep);
    };

    const finish = (commit: boolean) => {
      if (started) {
        suppressClick = true;
        win.clearTimeout(suppressTimer);
        suppressTimer = win.setTimeout(() => {
          suppressClick = false;
        }, 0);
      }
      if (started) end(commit);
      else {
        cleanup?.();
        cleanup = null;
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      last = { x: e.clientX, y: e.clientY };
      if (!started) {
        if (!exceedsThreshold(e.clientX - startX, e.clientY - startY)) return;
        started = true;
        const first = evaluate(startRow, startRow, col.index, "pointer");
        if (!first) return finish(false);
        setSession(first);
        try {
          cell.setPointerCapture(pointerId);
        } catch {
          // Pointer capture unavailable in synthetic test events.
        }
      }
      retarget(e.clientX, e.clientY);
      if (!raf) raf = win.requestAnimationFrame(scrollStep);
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      if (started) retarget(e.clientX, e.clientY);
      finish(true);
    };
    const onCancel = (e: PointerEvent) => {
      if (e.pointerId === pointerId) finish(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish(false);
    };
    const onWinBlur = () => finish(false);
    const onLost = (e: Event) => {
      if (started && e.target === cell) finish(false);
    };

    win.addEventListener("pointermove", onMove);
    win.addEventListener("pointerup", onUp);
    win.addEventListener("pointercancel", onCancel);
    win.addEventListener("keydown", onKey);
    win.addEventListener("blur", onWinBlur);
    cell.addEventListener("lostpointercapture", onLost);
    cleanup = () => {
      win.cancelAnimationFrame(raf);
      win.removeEventListener("pointermove", onMove);
      win.removeEventListener("pointerup", onUp);
      win.removeEventListener("pointercancel", onCancel);
      win.removeEventListener("keydown", onKey);
      win.removeEventListener("blur", onWinBlur);
      cell.removeEventListener("lostpointercapture", onLost);
    };
  };

  const onKeyDown = (event: KeyboardEventLike): boolean => {
    if (!opts.onRangeSelect) return false;
    const current = session;
    if (current && current.via === "keyboard") {
      const action = dragKeyAction(event.key, "resize");
      if (!action || event.ctrlKey || event.metaKey || event.altKey) {
        end(false);
        return false;
      }
      event.preventDefault();
      if (event.key === " ") swallowSpace = true;
      if (action.type === "move" && action.rows !== 0) {
        const focusRow = clamp(current.focusRow + action.rows, 0, opts.layout.rows.length - 1);
        const next = evaluate(current.anchorRow, focusRow, current.columnIndex, "keyboard");
        if (next) setSession(next);
      } else if (action.type === "commit") end(true);
      else if (action.type === "cancel") end(false);
      return true;
    }
    if (!event.shiftKey || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return false;
    if (event.ctrlKey || event.metaKey || event.altKey || !(event.target instanceof Element)) return false;
    if (event.target.closest(".et-card")) return false;
    const cell = event.target.closest<HTMLElement>(".et-cell");
    if (!cell || cell.hasAttribute("data-disabled")) return false;
    const row = Number(cell.dataset.row);
    const col = opts.layout.columns.find((c) => c.id === cell.dataset.column);
    if (!Number.isInteger(row) || !col || col.isCollapsedGroup) return false;
    event.preventDefault();
    const focusRow = clamp(row + (event.key === "ArrowDown" ? 1 : -1), 0, opts.layout.rows.length - 1);
    const next = evaluate(row, focusRow, col.index, "keyboard");
    if (!next) return false;
    setSession(next);
    return true;
  };

  const onKeyUp = (event: KeyUpLike) => {
    if (event.key === " " && swallowSpace) {
      swallowSpace = false;
      event.preventDefault();
    }
  };

  const onBlur = (target: EventTarget | null, relatedTarget: EventTarget | null) => {
    if (session?.via === "keyboard" && relatedTarget !== target) {
      end(false);
    }
  };

  const shouldSuppressClick = () => {
    if (!suppressClick) return false;
    suppressClick = false;
    if (typeof window !== "undefined") window.clearTimeout(suppressTimer);
    return true;
  };

  const destroy = () => {
    cleanup?.();
    cleanup = null;
    if (typeof window !== "undefined") window.clearTimeout(suppressTimer);
  };

  return {
    updateOptions: (next) => {
      opts = next;
    },
    destroy,
    getSession: () => session,
    onPointerDown,
    onKeyDown,
    onKeyUp,
    onBlur,
    shouldSuppressClick,
  };
}

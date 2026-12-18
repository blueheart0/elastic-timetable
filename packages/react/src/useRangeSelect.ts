import type { LeafColumn, TimetableLayout } from "@blueheart0/elastic-timetable";
import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useRef, useState } from "react";
import { type DropResult, dragKeyAction, exceedsThreshold, type InputVia, normalizeDropResult } from "./drag.js";
import { clippingAncestors } from "./useVirtualWindow.js";

/** Cell coordinates passed to `isCellDisabled` without introducing circular imports. */
interface CellTarget {
  readonly column: string;
  readonly row: number;
  readonly start: number;
  readonly end: number;
}

/** A cell range dragged or keyboard-selected over empty timetable space. */
export interface RangeSelectEvent {
  readonly column: string;
  readonly columnIndex: number;
  readonly startRow: number;
  readonly endRow: number;
  readonly start: number;
  readonly end: number;
  readonly via: InputVia;
}

export interface RangeSelectOptions {
  readonly layout: TimetableLayout;
  readonly rootRef: { readonly current: HTMLElement | null };
  readonly cornerRef: { readonly current: HTMLElement | null };
  readonly isCellDisabled: ((cell: CellTarget, column: LeafColumn) => boolean) | undefined;
  readonly onRangeSelect: ((event: RangeSelectEvent) => void) | undefined;
  readonly canSelectRange: ((event: RangeSelectEvent) => DropResult) | undefined;
}

export interface RangeSelectSession {
  readonly via: InputVia;
  readonly columnIndex: number;
  readonly column: string;
  readonly anchorRow: number;
  readonly focusRow: number;
  readonly startRow: number;
  readonly endRow: number;
  readonly start: number;
  readonly end: number;
  readonly allowed: boolean;
  readonly reason?: string;
  readonly outside: boolean;
}

const EDGE = 40;
const MAX_SCROLL = 20;
const edgeSpeed = (distanceIntoEdge: number) =>
  Math.round(MAX_SCROLL * Math.min(1, Math.max(0, distanceIntoEdge) / EDGE));
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function useRangeSelect(options: RangeSelectOptions) {
  const opts = useRef(options);
  opts.current = options;
  const [session, setSession] = useState<RangeSelectSession | null>(null);
  const sessionRef = useRef<RangeSelectSession | null>(null);
  const suppressClick = useRef(false);
  const suppressTimer = useRef(0);
  const swallowSpace = useRef(false);
  const cleanup = useRef<(() => void) | null>(null);

  const evaluate = useCallback(
    (anchorRow: number, focusRow: number, columnIndex: number, via: InputVia): RangeSelectSession | null => {
      const o = opts.current;
      const col = o.layout.columns[columnIndex];
      if (!col || o.layout.rows.length === 0) return null;
      const startRow = clamp(Math.min(anchorRow, focusRow), 0, o.layout.rows.length - 1);
      const endRow = clamp(Math.max(anchorRow, focusRow), 0, o.layout.rows.length - 1);
      const start = o.layout.rows[startRow]?.start ?? 0;
      const end = o.layout.rows[endRow]?.end ?? start;
      let blocked = false;
      if (o.isCellDisabled) {
        for (let r = startRow; r <= endRow; r++) {
          const row = o.layout.rows[r];
          if (row && o.isCellDisabled({ column: col.id, row: r, start: row.start, end: row.end }, col)) {
            blocked = true;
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
      const res = blocked ? { allowed: false } : normalizeDropResult(o.canSelectRange?.(event));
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
    },
    [],
  );

  const end = useCallback((commit: boolean) => {
    const current = sessionRef.current;
    sessionRef.current = null;
    cleanup.current?.();
    cleanup.current = null;
    setSession(null);
    if (!current || !commit || current.outside || !current.allowed) return;
    opts.current.onRangeSelect?.({
      column: current.column,
      columnIndex: current.columnIndex,
      startRow: current.startRow,
      endRow: current.endRow,
      start: current.start,
      end: current.end,
      via: current.via,
    });
  }, []);

  useEffect(
    () => () => {
      cleanup.current?.();
      window.clearTimeout(suppressTimer.current);
    },
    [],
  );

  const hitRow = useCallback((x: number, y: number): number | null => {
    const root = opts.current.rootRef.current;
    if (!root) return null;
    const el = root.ownerDocument.elementFromPoint(x, y);
    if (!el || !root.contains(el)) return null;
    const holder = el.closest<HTMLElement>(".et-cell, .et-time");
    if (!holder || !root.contains(holder)) return null;
    const row = Number(holder.dataset.row);
    return Number.isInteger(row) ? row : null;
  }, []);

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const o = opts.current;
      if (!o.onRangeSelect || !event.isPrimary || event.button !== 0 || event.pointerType === "touch") return;
      if (sessionRef.current || cleanup.current) return;
      window.clearTimeout(suppressTimer.current);
      suppressClick.current = false;
      const target = event.target as HTMLElement;
      if (target.closest(".et-card, [data-et-resize]")) return;
      const cell = target.closest<HTMLElement>(".et-cell");
      if (!cell || cell.hasAttribute("data-disabled")) return;
      const startRow = Number(cell.dataset.row);
      const col = o.layout.columns.find((c) => c.id === cell.dataset.column);
      if (!Number.isInteger(startRow) || !col) return;

      const pointerId = event.pointerId;
      const startX = event.clientX;
      const startY = event.clientY;
      const doc = cell.ownerDocument;
      const win = doc.defaultView ?? window;
      let started = false;
      let last = { x: startX, y: startY };
      let raf = 0;

      const retarget = (x: number, y: number) => {
        const current = sessionRef.current;
        if (!current) return;
        const row = hitRow(x, y);
        if (row === null) {
          if (!current.outside) {
            const next = { ...current, outside: true };
            sessionRef.current = next;
            setSession(next);
          }
          return;
        }
        if (current.focusRow === row && !current.outside) return;
        const next = evaluate(current.anchorRow, row, current.columnIndex, "pointer");
        if (!next) return;
        sessionRef.current = next;
        setSession(next);
      };

      const scrollStep = () => {
        raf = 0;
        const root = opts.current.rootRef.current;
        if (!root || !sessionRef.current) return;
        const { scroller: yScroller } = clippingAncestors(root);
        const yBox = yScroller ? yScroller.getBoundingClientRect() : null;
        const corner = opts.current.cornerRef.current;
        const top = (yBox && yScroller ? yBox.top + yScroller.clientTop : 0) + (corner?.offsetHeight ?? 0);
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

      const onMove = (e: globalThis.PointerEvent) => {
        if (e.pointerId !== pointerId) return;
        last = { x: e.clientX, y: e.clientY };
        if (!started) {
          if (!exceedsThreshold(e.clientX - startX, e.clientY - startY)) return;
          started = true;
          const first = evaluate(startRow, startRow, col.index, "pointer");
          if (!first) return finish(false);
          sessionRef.current = first;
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

      const finish = (commit: boolean) => {
        if (started) {
          suppressClick.current = true;
          win.clearTimeout(suppressTimer.current);
          suppressTimer.current = win.setTimeout(() => {
            suppressClick.current = false;
          }, 0);
        }
        if (started) end(commit);
        else {
          cleanup.current?.();
          cleanup.current = null;
        }
      };

      const onUp = (e: globalThis.PointerEvent) => {
        if (e.pointerId !== pointerId) return;
        if (started) retarget(e.clientX, e.clientY);
        finish(true);
      };
      const onCancel = (e: globalThis.PointerEvent) => {
        if (e.pointerId === pointerId) finish(false);
      };
      const onKey = (e: globalThis.KeyboardEvent) => {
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
      cleanup.current = () => {
        win.cancelAnimationFrame(raf);
        win.removeEventListener("pointermove", onMove);
        win.removeEventListener("pointerup", onUp);
        win.removeEventListener("pointercancel", onCancel);
        win.removeEventListener("keydown", onKey);
        win.removeEventListener("blur", onWinBlur);
        cell.removeEventListener("lostpointercapture", onLost);
      };
    },
    [end, evaluate, hitRow],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>): boolean => {
      const o = opts.current;
      if (!o.onRangeSelect) return false;
      const current = sessionRef.current;
      if (current && current.via === "keyboard") {
        const action = dragKeyAction(event.key, "resize");
        if (!action || event.ctrlKey || event.metaKey || event.altKey) {
          end(false);
          return false;
        }
        event.preventDefault();
        if (event.key === " ") swallowSpace.current = true;
        if (action.type === "move" && action.rows !== 0) {
          const focusRow = clamp(current.focusRow + action.rows, 0, o.layout.rows.length - 1);
          const next = evaluate(current.anchorRow, focusRow, current.columnIndex, "keyboard");
          if (next) {
            sessionRef.current = next;
            setSession(next);
          }
        } else if (action.type === "commit") end(true);
        else if (action.type === "cancel") end(false);
        return true;
      }
      if (!event.shiftKey || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return false;
      if (event.ctrlKey || event.metaKey || event.altKey) return false;
      const target = event.target as HTMLElement;
      if (target.closest(".et-card")) return false;
      const cell = target.closest<HTMLElement>(".et-cell");
      if (!cell || cell.hasAttribute("data-disabled")) return false;
      const row = Number(cell.dataset.row);
      const col = o.layout.columns.find((c) => c.id === cell.dataset.column);
      if (!Number.isInteger(row) || !col) return false;
      event.preventDefault();
      const focusRow = clamp(row + (event.key === "ArrowDown" ? 1 : -1), 0, o.layout.rows.length - 1);
      const next = evaluate(row, focusRow, col.index, "keyboard");
      if (!next) return false;
      sessionRef.current = next;
      setSession(next);
      return true;
    },
    [end, evaluate],
  );

  const onKeyUp = useCallback((event: KeyboardEvent<HTMLElement>) => {
    if (event.key === " " && swallowSpace.current) {
      swallowSpace.current = false;
      event.preventDefault();
    }
  }, []);

  const onBlur = useCallback(
    (target: EventTarget | null, relatedTarget: EventTarget | null) => {
      if (sessionRef.current?.via === "keyboard" && relatedTarget !== target) {
        end(false);
      }
    },
    [end],
  );

  const shouldSuppressClick = useCallback(() => {
    if (!suppressClick.current) return false;
    suppressClick.current = false;
    window.clearTimeout(suppressTimer.current);
    return true;
  }, []);

  return {
    session,
    onPointerDown,
    onKeyDown,
    onKeyUp,
    onBlur,
    shouldSuppressClick,
  };
}

/**
 * Framework-agnostic state machine for dragging, reordering, and scheduling sticky pinned top band items.
 */
import {
  type DropResult,
  dragKeyAction,
  exceedsThreshold,
  type InputVia,
  normalizeDropResult,
  reorderGapToIndex,
  reorderIndexToGap,
  resolveReorderGap,
} from "../drag.js";
import { enMessages, type PinnedAnnouncement } from "../messages.js";
import {
  buildPinnedTopMove,
  buildScheduleFromPinnedTop,
  type PinnedTopItem,
  type PinnedTopMoveEvent,
  type ScheduleFromPinnedTopEvent,
} from "../pinned.js";
import type { LeafColumn, TimetableLayout } from "../types.js";
import type { CellInfo } from "../view.js";
import type { KeyboardEventLike, KeyUpLike, PointerDownLike } from "./itemEdit.js";
import { clippingAncestors, stickyTopHeight } from "./scroll.js";

export interface PinnedReorderPreview {
  readonly columnIndex: number;
  readonly gap: number;
  readonly top?: number;
  readonly allowed: boolean;
  readonly reason?: string;
}

export interface PinnedEditSession<P extends PinnedTopItem> {
  readonly via: InputVia;
  readonly item: P;
  readonly fromColumn: string;
  readonly fromColumnIndex: number;
  readonly fromIndex: number;
  readonly targetPinnedColumn: number | null;
  readonly pinnedReorderPreview: PinnedReorderPreview | null;
  readonly pinnedMove: PinnedTopMoveEvent<P> | null;
  readonly schedule: ScheduleFromPinnedTopEvent<P> | null;
  readonly scheduleRowEnd: number | null;
  readonly allowed: boolean;
  readonly reason?: string;
  readonly outside: boolean;
}

export interface PinnedEditOptions<P extends PinnedTopItem> {
  readonly layout: TimetableLayout;
  readonly itemsByColumn: ReadonlyMap<string, readonly P[]>;
  readonly itemById: ReadonlyMap<string, P>;
  readonly getRoot: () => HTMLElement | null;
  readonly getCorner: () => HTMLElement | null;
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

export interface PinnedEditSnapshot<P extends PinnedTopItem> {
  readonly session: PinnedEditSession<P> | null;
  readonly liveText: string;
}

export interface PinnedEditController<P extends PinnedTopItem> {
  readonly pendingFocus: { current: string | null };
  readonly updateOptions: (options: PinnedEditOptions<P>) => void;
  readonly reconcile: () => void;
  readonly destroy: () => void;
  readonly getSnapshot: () => PinnedEditSnapshot<P>;
  readonly isEditable: () => boolean;
  readonly onPointerDown: (event: PointerDownLike) => void;
  readonly onKeyDown: (event: KeyboardEventLike) => boolean;
  readonly onKeyUp: (event: KeyUpLike) => void;
  readonly onBlur: (target: EventTarget | null, relatedTarget: EventTarget | null, root: HTMLElement) => void;
  readonly shouldSuppressClick: () => boolean;
}

const EDGE = 40;
const MAX_SCROLL = 20;
const edgeSpeed = (distanceIntoEdge: number) =>
  Math.round(MAX_SCROLL * Math.min(1, Math.max(0, distanceIntoEdge) / EDGE));

export function createPinnedEditController<P extends PinnedTopItem>(
  initialOptions: PinnedEditOptions<P>,
  onStateChange: (snapshot: PinnedEditSnapshot<P>) => void,
): PinnedEditController<P> {
  let opts = initialOptions;
  let session: PinnedEditSession<P> | null = null;
  let liveText = "";
  let liveCount = 0;
  let suppressClick = false;
  let suppressTimer = 0;
  let swallowSpace = false;
  let cleanup: (() => void) | null = null;
  let keyboardPinnedIndex = -1;

  const pendingFocus: { current: string | null } = { current: null };

  const emit = () => {
    onStateChange({ session, liveText });
  };

  const announce = (text: string) => {
    liveCount += 1;
    liveText = liveCount % 2 ? text : `${text}\u00a0`;
    emit();
  };

  const announceEvent = (event: PinnedAnnouncement) => {
    announce((opts.formatAnnouncement ?? enMessages.pinnedMoveMessage)(event));
  };

  const isEditable = () => opts.onPinnedTopItemSchedule !== undefined || opts.onPinnedTopItemMove !== undefined;

  const findPinnedCellElement = (columnId: string): HTMLElement | null => {
    const root = opts.getRoot();
    if (!root) return null;
    for (const el of root.querySelectorAll<HTMLElement>(".et-pinned-cell")) {
      if (el.dataset.pinnedColumn === columnId) return el;
    }
    return null;
  };

  const computeDropLineTop = (cellEl: HTMLElement | null, gap: number, count: number): number | undefined => {
    if (!cellEl) return undefined;
    const cardEls = [...cellEl.querySelectorAll<HTMLElement>(".et-pinned-card")];
    if (cardEls.length !== count || !cardEls.some((el) => el.offsetHeight > 0)) return undefined;
    if (gap === 0) return Math.max(0, (cardEls[0]?.offsetTop ?? 0) - 1);
    if (gap === count) {
      const last = cardEls[count - 1];
      return last ? last.offsetTop + last.offsetHeight + 1 : undefined;
    }
    const prev = cardEls[gap - 1];
    const next = cardEls[gap];
    return prev && next ? (prev.offsetTop + prev.offsetHeight + next.offsetTop) / 2 : undefined;
  };

  const resolveCard = (card: HTMLElement): { item: P; col: LeafColumn; index: number } | null => {
    const id = card.dataset.pinnedItem;
    if (!id) return null;
    const item = opts.itemById.get(id);
    if (!item) return null;
    const col = opts.layout.columns.find((c) => c.id === item.column || c.collapsedChildIds?.includes(item.column));
    if (!col) return null;
    const list = opts.itemsByColumn.get(col.id) ?? [];
    const index = list.findIndex((entry) => entry.id === item.id);
    if (index < 0) return null;
    return { item, col, index };
  };

  const evaluateSchedule = (
    base: Pick<PinnedEditSession<P>, "via" | "item" | "fromColumn" | "fromColumnIndex" | "fromIndex">,
    row: number,
    columnIndex: number,
  ): PinnedEditSession<P> => {
    const schedule = buildScheduleFromPinnedTop(
      opts.layout,
      base.item,
      row,
      columnIndex,
      base.via,
      opts.pinnedTopDropDuration,
    );
    if (!schedule) {
      return {
        ...base,
        targetPinnedColumn: null,
        pinnedReorderPreview: null,
        pinnedMove: null,
        schedule: null,
        scheduleRowEnd: null,
        allowed: false,
        outside: true,
      };
    }
    const rowSpan = Math.max(1, Math.ceil((schedule.end - schedule.start) / opts.layout.step));
    const rowEnd = Math.min(opts.layout.rows.length - 1, row + rowSpan - 1);
    const col = opts.layout.columns[columnIndex];
    let blocked = false;
    let disabledReason: string | undefined;
    if (col && opts.isCellDisabled) {
      for (let r = row; r <= rowEnd; r++) {
        const rowObj = opts.layout.rows[r];
        if (!rowObj) continue;
        const cellInfo: CellInfo = { column: col.id, row: r, start: rowObj.start, end: rowObj.end };
        if (opts.isCellDisabled(cellInfo, col)) {
          blocked = true;
          disabledReason = opts.getCellDisabledReason?.(cellInfo, col);
          break;
        }
      }
    }
    const res = blocked
      ? { allowed: false, ...(disabledReason === undefined ? {} : { reason: disabledReason }) }
      : normalizeDropResult(opts.canScheduleFromPinnedTop?.(schedule));
    return {
      ...base,
      targetPinnedColumn: null,
      pinnedReorderPreview: null,
      pinnedMove: null,
      schedule,
      scheduleRowEnd: rowEnd,
      allowed: res.allowed,
      ...(res.reason === undefined ? {} : { reason: res.reason }),
      outside: false,
    };
  };

  const evaluatePinnedMove = (
    base: Pick<PinnedEditSession<P>, "via" | "item" | "fromColumn" | "fromColumnIndex" | "fromIndex">,
    toColumnIndex: number,
    toIndex: number,
    gap: number | null,
  ): PinnedEditSession<P> => {
    const toCol = opts.layout.columns[toColumnIndex];
    if (!toCol || toCol.isCollapsedGroup) {
      return {
        ...base,
        targetPinnedColumn: null,
        pinnedReorderPreview: null,
        pinnedMove: null,
        schedule: null,
        scheduleRowEnd: null,
        allowed: false,
        outside: true,
      };
    }
    const move = buildPinnedTopMove(
      opts.layout.columns,
      opts.itemsByColumn,
      base.item,
      toColumnIndex,
      toIndex,
      base.via,
    );
    const res = move === null ? { allowed: true } : normalizeDropResult(opts.canMovePinnedTopItem?.(move));
    const sameCol = toCol.id === base.fromColumn;
    let reorderPreview: PinnedReorderPreview | null = null;
    if (sameCol && move && gap !== null) {
      const list = opts.itemsByColumn.get(base.fromColumn) ?? [];
      const top = computeDropLineTop(findPinnedCellElement(base.fromColumn), gap, list.length);
      reorderPreview = {
        columnIndex: base.fromColumnIndex,
        gap,
        ...(top === undefined ? {} : { top }),
        allowed: res.allowed,
        ...(res.reason === undefined ? {} : { reason: res.reason }),
      };
    }
    return {
      ...base,
      targetPinnedColumn: sameCol ? null : toColumnIndex,
      pinnedReorderPreview: reorderPreview,
      pinnedMove: move,
      schedule: null,
      scheduleRowEnd: null,
      allowed: res.allowed,
      ...(res.reason === undefined ? {} : { reason: res.reason }),
      outside: false,
    };
  };

  const end = (commit: boolean, announceIt: boolean) => {
    const current = session;
    session = null;
    keyboardPinnedIndex = -1;
    cleanup?.();
    cleanup = null;
    emit();
    if (!current) return;
    const label = opts.getPinnedTopItemText(current.item);
    const canCommit = (target: { columnIndex: number; column: string }) => {
      const col = opts.layout.columns[target.columnIndex];
      return commit && current.allowed && !current.outside && col?.id === target.column && !col.isCollapsedGroup;
    };
    if (current.schedule && canCommit(current.schedule)) {
      pendingFocus.current = null;
      opts.onPinnedTopItemSchedule?.(current.schedule);
      if (announceIt) announceEvent({ type: "scheduled", label, column: current.schedule.column });
      return;
    }
    if (current.pinnedMove && canCommit(current.pinnedMove)) {
      if (current.via === "keyboard") pendingFocus.current = current.item.id;
      opts.onPinnedTopItemMove?.(current.pinnedMove);
      if (announceIt) announceEvent({ type: "moved", label, column: current.pinnedMove.column });
      return;
    }
    if (announceIt) {
      announceEvent(commit && !current.outside ? { type: "noChange", label } : { type: "cancelled", label });
    }
  };

  const hit = (
    x: number,
    y: number,
  ):
    | { readonly kind: "pinned-top"; readonly column: number | null }
    | { readonly kind: "body"; readonly row: number; readonly column: number | null }
    | null => {
    const root = opts.getRoot();
    if (!root) return null;
    const el = root.ownerDocument.elementFromPoint(x, y);
    if (!el || !root.contains(el)) return null;
    const holder = el.closest<HTMLElement>(".et-pinned-cell, .et-pinned-label, .et-cell, .et-time");
    if (!holder || !root.contains(holder)) return null;
    if (holder.classList.contains("et-pinned-cell") || holder.classList.contains("et-pinned-label")) {
      const colId = holder.dataset.pinnedColumn;
      const column = colId === undefined ? null : (opts.layout.columns.find((c) => c.id === colId)?.index ?? null);
      return { kind: "pinned-top", column };
    }
    const row = Number(holder.dataset.row);
    const column = opts.layout.columns.find((c) => c.id === holder.dataset.column)?.index ?? null;
    return Number.isInteger(row) ? { kind: "body", row, column } : null;
  };

  const retarget = (x: number, y: number) => {
    const current = session;
    if (!current) return;
    const found = hit(x, y);
    if (!found) {
      if (!current.outside || current.schedule || current.pinnedMove || current.pinnedReorderPreview) {
        session = {
          ...current,
          targetPinnedColumn: null,
          pinnedReorderPreview: null,
          pinnedMove: null,
          schedule: null,
          scheduleRowEnd: null,
          outside: true,
        };
        emit();
      }
      return;
    }
    if (found.kind === "pinned-top") {
      if (!opts.onPinnedTopItemMove) {
        if (!current.outside || current.schedule) {
          session = {
            ...current,
            targetPinnedColumn: null,
            pinnedReorderPreview: null,
            pinnedMove: null,
            schedule: null,
            scheduleRowEnd: null,
            outside: true,
          };
          emit();
        }
        return;
      }
      const colIdx = found.column ?? current.fromColumnIndex;
      const col = opts.layout.columns[colIdx];
      if (!col) return;
      if (col.id === current.fromColumn) {
        const list = opts.itemsByColumn.get(col.id) ?? [];
        if (list.length < 2) {
          const next = evaluatePinnedMove(current, colIdx, current.fromIndex, null);
          session = { ...next, pinnedMove: null, pinnedReorderPreview: null, targetPinnedColumn: null };
          emit();
          return;
        }
        const cellEl = findPinnedCellElement(col.id);
        const midpoints = cellEl
          ? [...cellEl.querySelectorAll<HTMLElement>(".et-pinned-card")].map((el) => {
              const box = el.getBoundingClientRect();
              return box.top + box.height / 2;
            })
          : [];
        const gap = resolveReorderGap(y, midpoints);
        const toIndex = reorderGapToIndex(current.fromIndex, gap, list.length);
        const next =
          toIndex === null
            ? {
                ...current,
                targetPinnedColumn: null,
                pinnedReorderPreview: null,
                pinnedMove: null,
                schedule: null,
                scheduleRowEnd: null,
                allowed: true,
                outside: false,
              }
            : evaluatePinnedMove(current, colIdx, toIndex, gap);
        session = next;
        emit();
        return;
      }
      const destList = opts.itemsByColumn.get(col.id) ?? [];
      session = evaluatePinnedMove(current, colIdx, destList.length, null);
      emit();
      return;
    }

    if (!opts.onPinnedTopItemSchedule) {
      if (
        !current.outside ||
        current.pinnedMove ||
        current.pinnedReorderPreview ||
        current.targetPinnedColumn != null
      ) {
        session = {
          ...current,
          targetPinnedColumn: null,
          pinnedReorderPreview: null,
          pinnedMove: null,
          schedule: null,
          scheduleRowEnd: null,
          allowed: false,
          outside: true,
        };
        emit();
      }
      return;
    }
    const colIdx = found.column ?? current.schedule?.columnIndex ?? current.fromColumnIndex;
    const next = evaluateSchedule(current, found.row, colIdx);
    if (
      current.outside ||
      current.schedule?.row !== next.schedule?.row ||
      current.schedule?.columnIndex !== next.schedule?.columnIndex ||
      current.allowed !== next.allowed ||
      current.reason !== next.reason
    ) {
      session = next;
      emit();
    }
  };

  const onPointerDown = (event: PointerDownLike) => {
    if (!isEditable() || !event.isPrimary || session || cleanup) return;
    pendingFocus.current = null;
    if (typeof window !== "undefined") window.clearTimeout(suppressTimer);
    suppressClick = false;
    if (event.button !== 0 || event.pointerType === "touch" || !(event.target instanceof Element)) return;
    const card = event.target.closest<HTMLElement>(".et-pinned-card[data-et-pinned-draggable]");
    if (!card) return;
    const found = resolveCard(card);
    if (!found) return;
    const doc = card.ownerDocument;
    const win = doc.defaultView ?? window;
    const startX = event.clientX;
    const startY = event.clientY;
    const pointerId = event.pointerId;
    let started = false;
    let last = { x: startX, y: startY };
    let raf = 0;

    const base = {
      via: "pointer" as const,
      item: found.item,
      fromColumn: found.col.id,
      fromColumnIndex: found.col.index,
      fromIndex: found.index,
    };

    const scrollStep = () => {
      raf = 0;
      const root = opts.getRoot();
      if (!root || !session) return;
      const { scroller: yScroller, xScroller } = clippingAncestors(root);
      const yBox = yScroller ? yScroller.getBoundingClientRect() : null;
      const xBox = xScroller ? xScroller.getBoundingClientRect() : null;
      const corner = opts.getCorner();
      const top = (yBox && yScroller ? yBox.top + yScroller.clientTop : 0) + stickyTopHeight(root, corner);
      const left = (xBox && xScroller ? xBox.left + xScroller.clientLeft : 0) + (corner?.offsetWidth ?? 0);
      const bottom = yBox && yScroller ? yBox.top + yScroller.clientTop + yScroller.clientHeight : win.innerHeight;
      const right = xBox && xScroller ? xBox.left + xScroller.clientLeft + xScroller.clientWidth : win.innerWidth;
      const dy = edgeSpeed(last.y - (bottom - EDGE)) - edgeSpeed(top + EDGE - last.y);
      const dx = edgeSpeed(last.x - (right - EDGE)) - edgeSpeed(left + EDGE - last.x);
      if (dx === 0 && dy === 0) return;
      const beforeY = yScroller ? yScroller.scrollTop : win.scrollY;
      const beforeX = xScroller ? xScroller.scrollLeft : win.scrollX;
      if (yScroller === xScroller) {
        (yScroller ?? win).scrollBy(dx, dy);
      } else {
        if (dy !== 0) (yScroller ?? win).scrollBy(0, dy);
        if (dx !== 0) (xScroller ?? win).scrollBy(dx, 0);
      }
      const afterY = yScroller ? yScroller.scrollTop : win.scrollY;
      const afterX = xScroller ? xScroller.scrollLeft : win.scrollX;
      if (afterY === beforeY && afterX === beforeX) return;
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
        end(commit, false);
      } else {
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
        session = {
          ...base,
          targetPinnedColumn: null,
          pinnedReorderPreview: null,
          pinnedMove: null,
          schedule: null,
          scheduleRowEnd: null,
          allowed: true,
          outside: false,
        };
        emit();
        try {
          card.setPointerCapture(pointerId);
        } catch {
          // Synthetic pointer events may not support capture.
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
      if (started && e.target === card) finish(false);
    };

    win.addEventListener("pointermove", onMove);
    win.addEventListener("pointerup", onUp);
    win.addEventListener("pointercancel", onCancel);
    win.addEventListener("keydown", onKey);
    win.addEventListener("blur", onWinBlur);
    card.addEventListener("lostpointercapture", onLost);
    cleanup = () => {
      win.cancelAnimationFrame(raf);
      win.removeEventListener("pointermove", onMove);
      win.removeEventListener("pointerup", onUp);
      win.removeEventListener("pointercancel", onCancel);
      win.removeEventListener("keydown", onKey);
      win.removeEventListener("blur", onWinBlur);
      card.removeEventListener("lostpointercapture", onLost);
    };
  };

  const onKeyDown = (event: KeyboardEventLike): boolean => {
    const current = session;
    if (current && current.via === "keyboard") {
      const action = dragKeyAction(event.key, "move");
      if (!action || event.ctrlKey || event.metaKey || event.altKey) {
        suppressClick = false;
        return false;
      }
      event.preventDefault();
      if (event.key === " ") swallowSpace = true;
      if (action.type === "commit") {
        end(true, true);
        return true;
      }
      if (action.type === "cancel") {
        end(false, true);
        return true;
      }
      if (action.type !== "move") return true;

      const label = opts.getPinnedTopItemText(current.item);
      if (current.schedule === null) {
        if (action.rows > 0 && opts.onPinnedTopItemSchedule && opts.layout.rows.length > 0) {
          const colIdx = current.targetPinnedColumn ?? current.fromColumnIndex;
          const next = evaluateSchedule(current, 0, colIdx);
          session = next;
          emit();
          announceEvent({
            type: "overColumn",
            label,
            target: next.schedule?.column ?? "",
            allowed: next.allowed,
            ...(next.reason === undefined ? {} : { reason: next.reason }),
          });
          return true;
        }
        if (action.rows !== 0 && opts.onPinnedTopItemMove) {
          const list = opts.itemsByColumn.get(current.fromColumn) ?? [];
          const step = action.rows > 0 ? 1 : -1;
          const nextIndex = Math.min(list.length - 1, Math.max(0, keyboardPinnedIndex + step));
          if (nextIndex === keyboardPinnedIndex) return true;
          keyboardPinnedIndex = nextIndex;
          const gap = nextIndex === current.fromIndex ? null : reorderIndexToGap(current.fromIndex, nextIndex);
          const next = evaluatePinnedMove(current, current.fromColumnIndex, nextIndex, gap);
          session = next;
          emit();
          announceEvent({
            type: "overPosition",
            label,
            position: nextIndex + 1,
            total: list.length,
            allowed: next.allowed,
            ...(next.reason === undefined ? {} : { reason: next.reason }),
          });
          return true;
        }
        if (action.columns !== 0 && opts.onPinnedTopItemMove) {
          const delta = opts.isRtl?.() ? -action.columns : action.columns;
          const curCol = current.targetPinnedColumn ?? current.fromColumnIndex;
          const nextCol = Math.min(opts.layout.columns.length - 1, Math.max(0, curCol + delta));
          if (nextCol === curCol) return true;
          const targetCol = opts.layout.columns[nextCol];
          if (!targetCol) return true;
          const toIndex =
            targetCol.id === current.fromColumn
              ? current.fromIndex
              : (opts.itemsByColumn.get(targetCol.id)?.length ?? 0);
          const next = evaluatePinnedMove(current, nextCol, toIndex, null);
          session = next;
          emit();
          announceEvent({
            type: "overColumn",
            label,
            target: targetCol.label,
            allowed: next.allowed,
            ...(next.reason === undefined ? {} : { reason: next.reason }),
          });
          return true;
        }
        return true;
      }

      if (action.rows === -1 && current.schedule.row === 0 && opts.onPinnedTopItemMove) {
        keyboardPinnedIndex = current.fromIndex;
        const next = evaluatePinnedMove(current, current.schedule.columnIndex, current.fromIndex, null);
        session = next;
        emit();
        announceEvent({ type: "pinnedBand", label });
        return true;
      }
      const nextRow = Math.min(opts.layout.rows.length - 1, Math.max(0, current.schedule.row + action.rows));
      const colDelta = action.columns !== 0 && opts.isRtl?.() ? -action.columns : action.columns;
      const nextCol = Math.min(opts.layout.columns.length - 1, Math.max(0, current.schedule.columnIndex + colDelta));
      const next = evaluateSchedule(current, nextRow, nextCol);
      session = next;
      emit();
      announceEvent({
        type: "overColumn",
        label,
        target: next.schedule?.column ?? "",
        allowed: next.allowed,
        ...(next.reason === undefined ? {} : { reason: next.reason }),
      });
      return true;
    }

    if (!isEditable() || current || !(event.target instanceof Element)) return false;
    const card = event.target.closest<HTMLElement>(".et-pinned-card[data-et-pinned-draggable]");
    if (!card || event.ctrlKey || event.metaKey) return false;

    if (
      opts.onPinnedTopItemMove !== undefined &&
      event.altKey &&
      !event.shiftKey &&
      (event.key === "ArrowUp" || event.key === "ArrowDown")
    ) {
      event.preventDefault();
      const found = resolveCard(card);
      if (!found) return true;
      const list = opts.itemsByColumn.get(found.col.id) ?? [];
      const toIndex = found.index + (event.key === "ArrowUp" ? -1 : 1);
      const label = opts.getPinnedTopItemText(found.item);
      if (toIndex < 0 || toIndex >= list.length) {
        announceEvent({ type: "noChange", label });
        return true;
      }
      const move = buildPinnedTopMove(
        opts.layout.columns,
        opts.itemsByColumn,
        found.item,
        found.col.index,
        toIndex,
        "keyboard",
      );
      const res = move === null ? { allowed: false } : normalizeDropResult(opts.canMovePinnedTopItem?.(move));
      if (!move || !res.allowed) {
        announceEvent({
          type: "overColumn",
          label,
          target: label,
          allowed: false,
          ...(res.reason === undefined ? {} : { reason: res.reason }),
        });
        return true;
      }
      pendingFocus.current = found.item.id;
      opts.onPinnedTopItemMove(move);
      announceEvent({ type: "reordered", label, position: toIndex + 1, total: list.length });
      return true;
    }

    if (event.altKey || event.shiftKey) return false;
    const pick = event.key === " " || (event.key === "Enter" && !opts.hasPinnedTopItemClick);
    if (!pick) return false;
    event.preventDefault();
    if (event.key === " ") swallowSpace = true;
    const found = resolveCard(card);
    if (!found) return true;
    keyboardPinnedIndex = found.index;
    const base = {
      via: "keyboard" as const,
      item: found.item,
      fromColumn: found.col.id,
      fromColumnIndex: found.col.index,
      fromIndex: found.index,
    };
    session = {
      ...base,
      targetPinnedColumn: found.col.index,
      pinnedReorderPreview: null,
      pinnedMove: null,
      schedule: null,
      scheduleRowEnd: null,
      allowed: true,
      outside: false,
    };
    emit();
    announceEvent({ type: "pickup", label: opts.getPinnedTopItemText(found.item) });
    return true;
  };

  const onKeyUp = (event: KeyUpLike) => {
    if (event.key === " " && swallowSpace) {
      swallowSpace = false;
      event.preventDefault();
    }
  };

  const onBlur = (target: EventTarget | null, relatedTarget: EventTarget | null, root: HTMLElement) => {
    if (session?.via === "keyboard" && relatedTarget !== target) {
      end(false, false);
    }
    if (relatedTarget !== null && !(relatedTarget instanceof Node && root.contains(relatedTarget))) {
      pendingFocus.current = null;
    }
  };

  const shouldSuppressClick = () => {
    if (!suppressClick) return false;
    suppressClick = false;
    if (typeof window !== "undefined") window.clearTimeout(suppressTimer);
    return true;
  };

  const reconcile = () => {
    const current = session;
    if (!current) return;
    const latest = opts.itemById.get(current.item.id);
    if (!latest || latest.column !== current.item.column || latest.order !== current.item.order || !isEditable()) {
      end(false, false);
    }
  };

  const destroy = () => {
    cleanup?.();
    cleanup = null;
    if (typeof window !== "undefined") window.clearTimeout(suppressTimer);
  };

  return {
    pendingFocus,
    updateOptions: (next) => {
      opts = next;
    },
    reconcile,
    destroy,
    getSnapshot: () => ({ session, liveText }),
    isEditable,
    onPointerDown,
    onKeyDown,
    onKeyUp,
    onBlur,
    shouldSuppressClick,
  };
}

/**
 * Framework-agnostic state machine for moving and resizing items with pointer, touch, or keyboard.
 */
import {
  buildChange,
  clampDragRow,
  type DragMessage,
  type DragMessageType,
  type DragTarget,
  type DropResult,
  defaultDragMessage,
  dragKeyAction,
  type EditKind,
  endRowOf,
  exceedsThreshold,
  type ItemActionInfo,
  type ItemChangeEvent,
  normalizeDropResult,
  type ResizeEdges,
} from "../drag.js";
import type { ResizeEdge } from "../edit.js";
import { toMinutes } from "../time.js";
import type { CardPlacement, TimetableItem, TimetableLayout } from "../types.js";
import type { EditSession } from "../view.js";
import { clippingAncestors } from "./scroll.js";

export interface PointerDownLike {
  readonly isPrimary: boolean;
  readonly button: number;
  readonly pointerId: number;
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerType: string;
  readonly target: EventTarget | null;
}

export interface KeyboardEventLike {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
  readonly target: EventTarget | null;
  preventDefault(): void;
}

export interface KeyUpLike {
  readonly key: string;
  preventDefault(): void;
}

export interface ItemEditOptions<T extends TimetableItem> {
  readonly layout: TimetableLayout;
  readonly itemById: ReadonlyMap<string, T>;
  readonly cardsByCell: ReadonlyMap<string, readonly CardPlacement[]>;
  readonly getRoot: () => HTMLElement | null;
  readonly getCorner: () => HTMLElement | null;
  readonly onItemMove: ((event: ItemChangeEvent<T>) => void) | undefined;
  readonly onItemResize: ((event: ItemChangeEvent<T>) => void) | undefined;
  readonly resizeEdges: ResizeEdges;
  readonly canDragItem: ((item: T, kind: EditKind) => boolean) | undefined;
  readonly canDropItem: ((event: ItemChangeEvent<T>) => DropResult) | undefined;
  readonly getDragMessage: ((message: DragMessage<T>) => string) | undefined;
  readonly getItemText: (item: T) => string;
  /** The item has a click handler: then Enter clicks and only Space picks it up. */
  readonly hasItemClick: boolean;
  readonly onItemContextMenu: ((item: T, placement: CardPlacement, info: ItemActionInfo) => void) | undefined;
  readonly isRtl?: () => boolean;
}

export interface ItemEditSnapshot<T extends TimetableItem> {
  readonly session: EditSession<T> | null;
  readonly liveText: string;
}

interface PendingPress<T extends TimetableItem> {
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
  readonly card: HTMLElement;
  readonly item: T;
  readonly placement: CardPlacement;
  readonly kind: EditKind;
  readonly edge?: ResizeEdge;
}

const EDGE = 40;
/** Touch: how long to hold a card before it is picked up, and how far the finger may drift meanwhile. */
const LONG_PRESS_MS = 400;
const LONG_PRESS_SLOP = 8;
const MAX_SCROLL = 20;

const edgeSpeed = (distanceIntoEdge: number) =>
  Math.round(MAX_SCROLL * Math.min(1, Math.max(0, distanceIntoEdge) / EDGE));

export interface ItemEditController<T extends TimetableItem> {
  readonly pendingFocus: { current: { readonly id: string; readonly carriedOver: boolean } | null };
  readonly touchPress: { current: boolean };
  readonly updateOptions: (options: ItemEditOptions<T>) => void;
  readonly reconcile: () => void;
  readonly destroy: () => void;
  readonly getSnapshot: () => ItemEditSnapshot<T>;
  readonly getInstructions: () => string;
  readonly isEditable: () => boolean;
  readonly onPointerDown: (event: PointerDownLike) => void;
  readonly onKeyDown: (event: KeyboardEventLike) => boolean;
  readonly onKeyUp: (event: KeyUpLike) => void;
  readonly onBlur: (target: EventTarget | null, relatedTarget: EventTarget | null, root: HTMLElement) => void;
  readonly shouldSuppressClick: () => boolean;
  readonly markContextKey: () => void;
  readonly contextFromKey: () => boolean;
  readonly cardPlacement: (card: HTMLElement) => { item: T; placement: CardPlacement } | null;
}

export function createItemEditController<T extends TimetableItem>(
  initialOptions: ItemEditOptions<T>,
  onStateChange: (snapshot: ItemEditSnapshot<T>) => void,
): ItemEditController<T> {
  let opts = initialOptions;
  let session: EditSession<T> | null = null;
  let liveText = "";
  let liveCount = 0;
  let suppressClick = false;
  let suppressTimer = 0;
  let touchPressTimer = 0;
  let swallowSpace = false;
  let lastContextKey = 0;
  let cleanup: (() => void) | null = null;

  const pendingFocus: { current: { readonly id: string; readonly carriedOver: boolean } | null } = { current: null };
  const touchPress: { current: boolean } = { current: false };

  const emit = () => {
    onStateChange({ session, liveText });
  };

  const isEditable = () => opts.onItemMove !== undefined || opts.onItemResize !== undefined;

  const message = (
    type: DragMessageType,
    s: Pick<EditSession<T>, "kind" | "item" | "change" | "allowed" | "reason"> & { target?: DragTarget },
  ) => {
    const column = s.target ? opts.layout.columns[s.target.column] : undefined;
    const m: DragMessage<T> = {
      type,
      kind: s.kind,
      item: s.item,
      candidate: s.change,
      allowed: s.allowed,
      ...(s.reason === undefined ? {} : { reason: s.reason }),
      column,
      label: opts.getItemText(s.item),
    };
    return (opts.getDragMessage ?? defaultDragMessage)(m);
  };

  const announce = (text: string) => {
    // Alternate a trailing non-breaking space so screen readers read repeated identical sentences again.
    liveCount += 1;
    liveText = liveCount % 2 ? text : `${text}\u00a0`;
    emit();
  };

  const evaluate = (
    base: Pick<EditSession<T>, "kind" | "edge" | "via" | "item" | "placement">,
    target: DragTarget,
  ): EditSession<T> => {
    const edge = base.kind === "resize" ? (base.edge ?? "end") : undefined;
    const change = buildChange(opts.layout, base.item, base.placement, base.kind, target, base.via, edge);
    const res = change === null ? { allowed: true } : normalizeDropResult(opts.canDropItem?.(change));
    return {
      ...base,
      ...(edge === undefined ? {} : { edge }),
      target,
      change,
      allowed: res.allowed,
      ...(res.reason === undefined ? {} : { reason: res.reason }),
      outside: false,
    };
  };

  const setTarget = (target: DragTarget): EditSession<T> | undefined => {
    if (!session || (session.target.row === target.row && session.target.column === target.column)) return undefined;
    const next = evaluate(session, target);
    session = next;
    emit();
    return next;
  };

  const end = (commit: boolean, announceIt: boolean) => {
    const current = session;
    session = null;
    cleanup?.();
    cleanup = null;
    emit();
    if (!current) return;
    const done = commit && current.change !== null && current.allowed && !current.outside;
    if (done && current.change) {
      if (current.via === "keyboard") {
        pendingFocus.current = { id: current.item.id, carriedOver: current.placement.carriedOver };
      }
      (current.kind === "move" ? opts.onItemMove : opts.onItemResize)?.(current.change);
    }
    if (announceIt) {
      const type = done || (commit && current.change === null && !current.outside) ? "drop" : "cancel";
      announce(message(type, current));
    }
  };

  const cardPlacement = (card: HTMLElement): { item: T; placement: CardPlacement } | null => {
    const cell = card.closest<HTMLElement>(".et-cell");
    const column = cell?.dataset.column;
    const index = opts.layout.columns.find((c) => c.id === column)?.index;
    const id = card.dataset.item;
    if (!cell || index === undefined || id === undefined) return null;
    const placement = opts.cardsByCell.get(`${cell.dataset.row}:${index}`)?.find((p) => p.itemId === id);
    const item = opts.itemById.get(id);
    return placement && item ? { item, placement } : null;
  };

  /** The cell under a viewport point, or `null` outside the table's body (header, gaps, other elements). */
  const hit = (x: number, y: number): { row: number; column: number | null } | null => {
    const root = opts.getRoot();
    if (!root) return null;
    const el = root.ownerDocument.elementFromPoint(x, y);
    if (!el || !root.contains(el)) return null;
    const holder = el.closest<HTMLElement>(".et-cell, .et-time");
    if (!holder || !root.contains(holder)) return null;
    const row = Number(holder.dataset.row);
    const column = opts.layout.columns.find((c) => c.id === holder.dataset.column)?.index ?? null;
    return Number.isInteger(row) ? { row, column } : null;
  };

  const retarget = (x: number, y: number) => {
    if (!session) return;
    const found = hit(x, y);
    if (!found) {
      if (!session.outside) {
        session = { ...session, outside: true };
        emit();
      }
      return;
    }
    if (session.outside) {
      session = { ...session, outside: false };
      emit();
    }
    setTarget({
      row: found.row,
      column: session.kind === "resize" || found.column === null ? session.target.column : found.column,
    });
  };

  const beginPointer = (press: PendingPress<T>, x: number, y: number) => {
    const start: DragTarget =
      press.kind === "resize"
        ? {
            row: press.edge === "start" ? press.placement.row : endRowOf(opts.layout, press.placement),
            column: press.placement.columnIndex,
          }
        : { row: press.placement.row, column: press.placement.columnIndex };
    const base = {
      kind: press.kind,
      ...(press.kind === "resize" && press.edge ? { edge: press.edge } : {}),
      via: "pointer" as const,
      item: press.item,
      placement: press.placement,
    };
    session = evaluate(base, start);
    emit();
    try {
      press.card.setPointerCapture(press.pointerId);
    } catch {
      // The pointer is already gone; the move and up listeners below still end the drag.
    }
    retarget(x, y);
  };

  const resizeCard = (id: string, focused: CardPlacement, edge: ResizeEdge = "end"): CardPlacement | undefined => {
    const fits = (p: CardPlacement) =>
      edge === "start" ? p.isFirst && !p.clippedStart && !p.carriedOver : p.isLast && !p.clippedEnd;
    if (fits(focused)) return focused;
    return opts.layout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === id && fits(p));
  };

  const onPointerDown = (event: PointerDownLike) => {
    const menu = opts.onItemContextMenu;
    if (!(isEditable() || menu) || !event.isPrimary || session || cleanup) return;
    pendingFocus.current = null;
    if (typeof window !== "undefined") window.clearTimeout(suppressTimer);
    suppressClick = false;
    if (event.button !== 0 || !(event.target instanceof Element)) return;
    const card = event.target.closest<HTMLElement>(".et-card");
    if (!card) return;
    const handleEl = event.target.closest<HTMLElement>("[data-et-resize]");
    const handle = handleEl !== null;
    const edge: ResizeEdge | undefined = handle ? (handleEl.dataset.etResize === "start" ? "start" : "end") : undefined;
    const touch = event.pointerType === "touch";
    const movable = card.hasAttribute("data-et-draggable");
    const longPress = touch && !handle && (movable || menu !== undefined);
    if (!handle && !longPress && (touch || !movable)) return;
    const found = cardPlacement(card);
    if (!found) return;
    const press: PendingPress<T> = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      card,
      ...found,
      kind: handle ? "resize" : "move",
      ...(edge ? { edge } : {}),
    };
    const doc = card.ownerDocument;
    const win = doc.defaultView ?? window;
    let started = false;
    let armed = !longPress;
    let timer = 0;
    const block = (e: Event) => e.preventDefault();
    let last = { x: event.clientX, y: event.clientY };
    let raf = 0;
    const scrollStep = () => {
      raf = 0;
      const root = opts.getRoot();
      if (!root || !session) return;
      const { scroller: yScroller, xScroller } = clippingAncestors(root);
      const yBox = yScroller ? yScroller.getBoundingClientRect() : null;
      const xBox = xScroller ? xScroller.getBoundingClientRect() : null;
      const corner = opts.getCorner();
      const top = (yBox && yScroller ? yBox.top + yScroller.clientTop : 0) + (corner?.offsetHeight ?? 0);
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
      if (longPress && armed && !started && commit && menu) {
        menu(press.item, press.placement, {
          anchor: press.card,
          point: { x: press.x, y: press.y },
          via: "pointer",
        });
      }
      if (started || (longPress && armed)) suppressClick = true;
      if (started) end(commit, false);
      else {
        cleanup?.();
        cleanup = null;
      }
      if (suppressClick) {
        win.clearTimeout(suppressTimer);
        suppressTimer = win.setTimeout(
          () => {
            suppressClick = false;
          },
          touch ? 400 : 0,
        );
      }
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== press.pointerId) return;
      last = { x: e.clientX, y: e.clientY };
      if (!started) {
        const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
        if (!armed) {
          if (moved > LONG_PRESS_SLOP) finish(false);
          return;
        }
        if (!exceedsThreshold(e.clientX - press.x, e.clientY - press.y)) return;
        if (longPress && !movable) return finish(false);
        started = true;
        beginPointer(press, e.clientX, e.clientY);
      } else retarget(e.clientX, e.clientY);
      if (!raf) raf = win.requestAnimationFrame(scrollStep);
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== press.pointerId) return;
      if (started) retarget(e.clientX, e.clientY);
      finish(true);
    };
    const onCancel = (e: PointerEvent) => {
      if (e.pointerId === press.pointerId) finish(false);
    };
    const onOtherDown = (e: PointerEvent) => {
      if (e.pointerId !== press.pointerId && !started) finish(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish(false);
    };
    const onWinBlur = () => finish(false);
    const onLost = (e: Event) => {
      if ((started || armed) && e.target === press.card) finish(false);
    };
    if (touch) {
      win.clearTimeout(touchPressTimer);
      touchPress.current = true;
    }
    if (longPress) {
      timer = win.setTimeout(() => {
        armed = true;
        press.card.classList.add("et-card--armed");
        win.addEventListener("touchmove", block, { passive: false });
        try {
          press.card.setPointerCapture(press.pointerId);
        } catch {
          // The pointer is already gone.
        }
      }, LONG_PRESS_MS);
    }
    win.addEventListener("pointermove", onMove);
    win.addEventListener("pointerup", onUp);
    win.addEventListener("pointercancel", onCancel);
    win.addEventListener("pointerdown", onOtherDown);
    win.addEventListener("keydown", onKey);
    win.addEventListener("blur", onWinBlur);
    press.card.addEventListener("lostpointercapture", onLost);
    cleanup = () => {
      win.clearTimeout(timer);
      win.removeEventListener("touchmove", block);
      press.card.classList.remove("et-card--armed");
      if (touch) {
        win.clearTimeout(touchPressTimer);
        touchPressTimer = win.setTimeout(() => {
          touchPress.current = false;
        }, 400);
      }
      win.cancelAnimationFrame(raf);
      win.removeEventListener("pointermove", onMove);
      win.removeEventListener("pointerup", onUp);
      win.removeEventListener("pointercancel", onCancel);
      win.removeEventListener("pointerdown", onOtherDown);
      win.removeEventListener("keydown", onKey);
      win.removeEventListener("blur", onWinBlur);
      press.card.removeEventListener("lostpointercapture", onLost);
    };
  };

  const onKeyDown = (event: KeyboardEventLike): boolean => {
    const current = session;
    if (current && current.via === "keyboard") {
      const action = dragKeyAction(event.key, current.kind);
      if (!action || event.ctrlKey || event.metaKey || event.altKey) {
        suppressClick = false;
        return false;
      }
      event.preventDefault();
      if (event.key === " ") swallowSpace = true;
      if (action.type === "move") {
        const row = clampDragRow(
          opts.layout,
          current.item,
          current.placement,
          current.kind,
          current.target.row + action.rows,
          current.edge,
        );
        const colDelta = action.columns !== 0 && opts.isRtl?.() ? -action.columns : action.columns;
        const column = Math.min(opts.layout.columns.length - 1, Math.max(0, current.target.column + colDelta));
        const next = setTarget({ row, column });
        if (next) announce(message("over", next));
      } else if (action.type === "commit") end(true, true);
      else if (action.type === "cancel") end(false, true);
      return true;
    }
    if (!isEditable() || current || !(event.target instanceof Element)) {
      suppressClick = false;
      return false;
    }
    const card = event.target.closest<HTMLElement>(".et-card");
    if (!card || event.ctrlKey || event.metaKey || (event.altKey && !(event.shiftKey && event.key === " "))) {
      suppressClick = false;
      return false;
    }
    const pick = event.key === " " || (event.key === "Enter" && !opts.hasItemClick);
    if (!pick) {
      suppressClick = false;
      return false;
    }
    event.preventDefault();
    if (event.key === " ") swallowSpace = true;
    const found = cardPlacement(card);
    if (!found) return true;
    const movable = card.hasAttribute("data-et-draggable");
    const allowStart = opts.resizeEdges === "start" || opts.resizeEdges === "both";
    const allowEnd = opts.resizeEdges === "end" || opts.resizeEdges === "both";
    const preferredEdge: ResizeEdge = event.altKey && allowStart ? "start" : allowEnd ? "end" : "start";
    const fallbackEdge: ResizeEdge = preferredEdge === "end" && allowStart ? "start" : preferredEdge;
    let edge: ResizeEdge = preferredEdge;
    let resizeTarget = resizeCard(found.item.id, found.placement, edge);
    if (!resizeTarget && fallbackEdge !== edge) {
      edge = fallbackEdge;
      resizeTarget = resizeCard(found.item.id, found.placement, edge);
    }
    const canResize =
      opts.onItemResize !== undefined &&
      opts.canDragItem?.(found.item, "resize") !== false &&
      resizeTarget !== undefined;
    const wantsResize = event.shiftKey || (!movable && (opts.onItemMove === undefined || canResize));
    const kind: EditKind = wantsResize ? "resize" : "move";
    const placement = kind === "resize" ? resizeTarget : found.placement;
    const base = { kind, ...(kind === "resize" ? { edge } : {}), via: "keyboard" as const, item: found.item };
    const allowed = kind === "resize" ? canResize : movable;
    if (!placement || !allowed) {
      announce(message("unavailable", { ...base, change: null, allowed: false }));
      return true;
    }
    const start: DragTarget =
      kind === "resize"
        ? {
            row: edge === "start" ? placement.row : endRowOf(opts.layout, placement),
            column: placement.columnIndex,
          }
        : { row: placement.row, column: placement.columnIndex };
    const first = evaluate({ ...base, placement }, start);
    session = first;
    emit();
    announce(message("pickup", first));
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
    const placed = opts.cardsByCell
      .get(`${current.placement.row}:${current.placement.columnIndex}`)
      ?.some((p) => p.itemId === current.item.id && p.carriedOver === current.placement.carriedOver);
    const active = current.kind === "move" ? opts.onItemMove !== undefined : opts.onItemResize !== undefined;
    if (
      !latest ||
      latest.column !== current.item.column ||
      toMinutes(latest.start) !== toMinutes(current.item.start) ||
      toMinutes(latest.end) !== toMinutes(current.item.end) ||
      !placed ||
      !active
    ) {
      end(false, false);
    }
  };

  const destroy = () => {
    cleanup?.();
    cleanup = null;
    if (typeof window !== "undefined") {
      window.clearTimeout(suppressTimer);
      window.clearTimeout(touchPressTimer);
    }
  };

  const getInstructions = () =>
    isEditable()
      ? (opts.getDragMessage ?? defaultDragMessage)({
          type: "instructions",
          kind: "move",
          item: null,
          candidate: null,
          allowed: true,
          column: undefined,
          label: "",
        })
      : "";

  return {
    pendingFocus,
    touchPress,
    updateOptions: (next) => {
      opts = next;
    },
    reconcile,
    destroy,
    getSnapshot: () => ({ session, liveText }),
    getInstructions,
    isEditable,
    onPointerDown,
    onKeyDown,
    onKeyUp,
    onBlur,
    shouldSuppressClick,
    markContextKey: () => {
      lastContextKey = Date.now();
    },
    contextFromKey: () => Date.now() - lastContextKey < 100,
    cardPlacement,
  };
}

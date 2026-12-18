/**
 * Moving and resizing items with the pointer or the keyboard, and the click / context menu information.
 *
 * Placement stays with CSS Grid: the hook only works out which cell is the drop target (from the cell under the
 * pointer, through its data attributes, or from the arrow keys) and what times that means. Reading the position of
 * the pointer and the edges of the scroll container is input handling (auto-scroll), not placement.
 * The table never changes the data: it calls `onItemMove` / `onItemResize` and the caller updates `items`.
 */
import {
  type CardPlacement,
  type ResizeEdge,
  type TimetableItem,
  type TimetableLayout,
  toMinutes,
} from "@blueheart0/elastic-timetable";
import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  type InputVia,
  type ItemActionInfo,
  type ItemChangeEvent,
  normalizeDropResult,
  type ResizeEdges,
} from "./drag.js";
import { clippingAncestors } from "./useVirtualWindow.js";

export interface EditOptions<T extends TimetableItem> {
  readonly layout: TimetableLayout;
  readonly itemById: ReadonlyMap<string, T>;
  readonly cardsByCell: ReadonlyMap<string, readonly CardPlacement[]>;
  readonly rootRef: { readonly current: HTMLElement | null };
  readonly cornerRef: { readonly current: HTMLElement | null };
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

/** A drag or keyboard move in progress. */
export interface EditSession<T extends TimetableItem> {
  readonly kind: EditKind;
  readonly edge?: ResizeEdge;
  readonly via: InputVia;
  readonly item: T;
  readonly placement: CardPlacement;
  readonly target: DragTarget;
  /** `null` while the target would not change anything. */
  readonly change: ItemChangeEvent<T> | null;
  readonly allowed: boolean;
  readonly reason?: string;
  /** The pointer is outside the table's body: letting go here cancels, so there is no target to show. */
  readonly outside: boolean;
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

export function useItemEdit<T extends TimetableItem>(options: EditOptions<T>) {
  const opts = useRef(options);
  opts.current = options;
  const [session, setSession] = useState<EditSession<T> | null>(null);
  const sessionRef = useRef<EditSession<T> | null>(null);
  const [liveText, setLiveText] = useState("");
  /** Item to focus once the caller's update has moved it (after a keyboard drop). */
  const pendingFocus = useRef<{ readonly id: string; readonly carriedOver: boolean } | null>(null);
  const suppressClick = useRef(false);
  const suppressTimer = useRef(0);
  /** A touch press on a card is in progress or just ended: the browser's own long-press menu is ours to replace. */
  const touchPress = useRef(false);
  const touchPressTimer = useRef(0);
  const swallowSpace = useRef(false);
  const lastContextKey = useRef(0);
  const cleanup = useRef<(() => void) | null>(null);
  const live = useRef(0);

  const editable = options.onItemMove !== undefined || options.onItemResize !== undefined;

  const message = useCallback(
    (
      type: DragMessageType,
      s: Pick<EditSession<T>, "kind" | "item" | "change" | "allowed" | "reason"> & { target?: DragTarget },
    ) => {
      const o = opts.current;
      const column = s.target ? o.layout.columns[s.target.column] : undefined;
      const m: DragMessage<T> = {
        type,
        kind: s.kind,
        item: s.item,
        candidate: s.change,
        allowed: s.allowed,
        ...(s.reason === undefined ? {} : { reason: s.reason }),
        column,
        label: o.getItemText(s.item),
      };
      return (o.getDragMessage ?? defaultDragMessage)(m);
    },
    [],
  );
  const announce = useCallback((text: string) => {
    // Alternate a trailing space so the same sentence is read again.
    live.current += 1;
    setLiveText(live.current % 2 ? text : `${text} `);
  }, []);

  const evaluate = useCallback(
    (
      base: Pick<EditSession<T>, "kind" | "edge" | "via" | "item" | "placement">,
      target: DragTarget,
    ): EditSession<T> => {
      const o = opts.current;
      const edge = base.kind === "resize" ? (base.edge ?? "end") : undefined;
      const change = buildChange(o.layout, base.item, base.placement, base.kind, target, base.via, edge);
      const res = change === null ? { allowed: true } : normalizeDropResult(o.canDropItem?.(change));
      return {
        ...base,
        ...(edge === undefined ? {} : { edge }),
        target,
        change,
        allowed: res.allowed,
        ...(res.reason === undefined ? {} : { reason: res.reason }),
        outside: false,
      };
    },
    [],
  );

  const setTarget = useCallback(
    (target: DragTarget) => {
      const current = sessionRef.current;
      if (!current || (current.target.row === target.row && current.target.column === target.column)) return;
      const next = evaluate(current, target);
      sessionRef.current = next;
      setSession(next);
      return next;
    },
    [evaluate],
  );

  const end = useCallback(
    (commit: boolean, announceIt: boolean) => {
      const current = sessionRef.current;
      sessionRef.current = null;
      cleanup.current?.();
      cleanup.current = null;
      setSession(null);
      if (!current) return;
      const o = opts.current;
      const done = commit && current.change !== null && current.allowed && !current.outside;
      if (done && current.change) {
        if (current.via === "keyboard") {
          pendingFocus.current = { id: current.item.id, carriedOver: current.placement.carriedOver };
        }
        (current.kind === "move" ? o.onItemMove : o.onItemResize)?.(current.change);
      }
      if (announceIt) {
        const type = done || (commit && current.change === null && !current.outside) ? "drop" : "cancel";
        announce(message(type, current));
      }
    },
    [announce, message],
  );

  // A source item that left or changed in the layout (or whose handler turned off) ends the drag.
  useEffect(() => {
    const current = sessionRef.current;
    if (!current) return;
    const latest = options.itemById.get(current.item.id);
    const placed = options.cardsByCell
      .get(`${current.placement.row}:${current.placement.columnIndex}`)
      ?.some((p) => p.itemId === current.item.id && p.carriedOver === current.placement.carriedOver);
    const active = current.kind === "move" ? options.onItemMove !== undefined : options.onItemResize !== undefined;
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
  });
  useEffect(
    () => () => {
      cleanup.current?.();
      window.clearTimeout(suppressTimer.current);
      window.clearTimeout(touchPressTimer.current);
    },
    [],
  );

  const cardPlacement = useCallback((card: HTMLElement): { item: T; placement: CardPlacement } | null => {
    const o = opts.current;
    const cell = card.closest<HTMLElement>(".et-cell");
    const column = cell?.dataset.column;
    const index = o.layout.columns.find((c) => c.id === column)?.index;
    const id = card.dataset.item;
    if (!cell || index === undefined || id === undefined) return null;
    const placement = o.cardsByCell.get(`${cell.dataset.row}:${index}`)?.find((p) => p.itemId === id);
    const item = o.itemById.get(id);
    return placement && item ? { item, placement } : null;
  }, []);

  /** The cell under a viewport point, or `null` outside the table's body (header, gaps, other elements). */
  const hit = useCallback((x: number, y: number): { row: number; column: number | null } | null => {
    const root = opts.current.rootRef.current;
    if (!root) return null;
    const el = root.ownerDocument.elementFromPoint(x, y);
    if (!el || !root.contains(el)) return null;
    const holder = el.closest<HTMLElement>(".et-cell, .et-time");
    if (!holder || !root.contains(holder)) return null;
    const row = Number(holder.dataset.row);
    const column = opts.current.layout.columns.find((c) => c.id === holder.dataset.column)?.index ?? null;
    return Number.isInteger(row) ? { row, column } : null;
  }, []);

  const retarget = useCallback(
    (x: number, y: number) => {
      const current = sessionRef.current;
      if (!current) return;
      const found = hit(x, y);
      if (!found) {
        // Left the body of the table (below it, the header, another element): letting go here cancels.
        if (!current.outside) {
          const next = { ...current, outside: true };
          sessionRef.current = next;
          setSession(next);
        }
        return;
      }
      if (current.outside) {
        const back = { ...current, outside: false };
        sessionRef.current = back;
        setSession(back);
      }
      setTarget({
        row: found.row,
        column: current.kind === "resize" || found.column === null ? current.target.column : found.column,
      });
    },
    [hit, setTarget],
  );

  const beginPointer = useCallback(
    (press: PendingPress<T>, x: number, y: number) => {
      const o = opts.current;
      const start: DragTarget =
        press.kind === "resize"
          ? {
              row: press.edge === "start" ? press.placement.row : endRowOf(o.layout, press.placement),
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
      const first = evaluate(base, start);
      sessionRef.current = first;
      setSession(first);
      try {
        press.card.setPointerCapture(press.pointerId);
      } catch {
        // The pointer is already gone; the move and up listeners below still end the drag.
      }
      retarget(x, y);
    },
    [evaluate, retarget],
  );

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const menu = opts.current.onItemContextMenu;
      if (!(editable || menu) || !event.isPrimary || sessionRef.current || cleanup.current) return;
      pendingFocus.current = null;
      window.clearTimeout(suppressTimer.current);
      suppressClick.current = false;
      if (event.button !== 0) return;
      const target = event.target as HTMLElement;
      const card = target.closest<HTMLElement>(".et-card");
      if (!card) return;
      const handleEl = target.closest<HTMLElement>("[data-et-resize]");
      const handle = handleEl !== null;
      const edge: ResizeEdge | undefined = handle
        ? handleEl.dataset.etResize === "start"
          ? "start"
          : "end"
        : undefined;
      const touch = event.pointerType === "touch";
      const movable = card.hasAttribute("data-et-draggable");
      // A touch on a card body scrolls the table; holding it still for a moment picks the card up (to move it
      // or, on release, to open its menu). The handle drags at once.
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
        const root = opts.current.rootRef.current;
        if (!root || !sessionRef.current) return;
        const { scroller: yScroller, xScroller } = clippingAncestors(root);
        const yBox = yScroller ? yScroller.getBoundingClientRect() : null;
        const xBox = xScroller ? xScroller.getBoundingClientRect() : null;
        const corner = opts.current.cornerRef.current;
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
      const onMove = (e: globalThis.PointerEvent) => {
        if (e.pointerId !== press.pointerId) return;
        last = { x: e.clientX, y: e.clientY };
        if (!started) {
          const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
          // Moving before the hold is over means the finger is scrolling: let it.
          if (!armed) {
            if (moved > LONG_PRESS_SLOP) finish(false);
            return;
          }
          if (!exceedsThreshold(e.clientX - press.x, e.clientY - press.y)) return;
          // Held for the menu only (the item cannot be moved): moving away cancels.
          if (longPress && !movable) return finish(false);
          started = true;
          beginPointer(press, e.clientX, e.clientY);
        } else retarget(e.clientX, e.clientY);
        if (!raf) raf = win.requestAnimationFrame(scrollStep);
      };
      const finish = (commit: boolean) => {
        if (longPress && armed && !started && commit && menu) {
          menu(press.item, press.placement, {
            anchor: press.card,
            point: { x: press.x, y: press.y },
            via: "pointer",
          });
        }
        if (started || (longPress && armed)) suppressClick.current = true;
        if (started) end(commit, false);
        else {
          cleanup.current?.();
          cleanup.current = null;
        }
        // The click that follows the pointer up is swallowed once; a drag that never ends in a click must not
        // swallow the next real one.
        if (suppressClick.current) {
          win.clearTimeout(suppressTimer.current);
          suppressTimer.current = win.setTimeout(
            () => {
              suppressClick.current = false;
            },
            touch ? 400 : 0,
          );
        }
      };
      const onUp = (e: globalThis.PointerEvent) => {
        if (e.pointerId !== press.pointerId) return;
        if (started) retarget(e.clientX, e.clientY);
        finish(true);
      };
      const onCancel = (e: globalThis.PointerEvent) => {
        if (e.pointerId === press.pointerId) finish(false);
      };
      const onOtherDown = (e: globalThis.PointerEvent) => {
        if (e.pointerId !== press.pointerId && !started) finish(false);
      };
      const onKey = (e: globalThis.KeyboardEvent) => {
        if (e.key === "Escape") finish(false);
      };
      const onWinBlur = () => finish(false);
      const onLost = (e: Event) => {
        if ((started || armed) && e.target === press.card) finish(false);
      };
      if (touch) {
        win.clearTimeout(touchPressTimer.current);
        touchPress.current = true;
      }
      if (longPress) {
        timer = win.setTimeout(() => {
          armed = true;
          press.card.classList.add("et-card--armed");
          // The finger has not scrolled yet, so stopping touchmove keeps the page from starting to.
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
      cleanup.current = () => {
        win.clearTimeout(timer);
        win.removeEventListener("touchmove", block);
        press.card.classList.remove("et-card--armed");
        if (touch) {
          win.clearTimeout(touchPressTimer.current);
          touchPressTimer.current = win.setTimeout(() => {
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
    },
    [beginPointer, cardPlacement, editable, end, retarget],
  );

  /** The card that carries an item's resized edge: the one the keyboard resizes. */
  const resizeCard = useCallback(
    (id: string, focused: CardPlacement, edge: ResizeEdge = "end"): CardPlacement | undefined => {
      const fits = (p: CardPlacement) =>
        edge === "start" ? p.isFirst && !p.clippedStart && !p.carriedOver : p.isLast && !p.clippedEnd;
      if (fits(focused)) return focused;
      return opts.current.layout.placements.find(
        (p): p is CardPlacement => p.kind === "card" && p.itemId === id && fits(p),
      );
    },
    [],
  );

  /** Handles a key press for a keyboard move in progress or starting. Returns `true` when the key was used. */
  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>): boolean => {
      const o = opts.current;
      const current = sessionRef.current;
      if (current && current.via === "keyboard") {
        const action = dragKeyAction(event.key, current.kind);
        if (!action || event.ctrlKey || event.metaKey || event.altKey) {
          suppressClick.current = false;
          return false;
        }
        event.preventDefault();
        if (event.key === " ") swallowSpace.current = true;
        if (action.type === "move") {
          const row = clampDragRow(
            o.layout,
            current.item,
            current.placement,
            current.kind,
            current.target.row + action.rows,
            current.edge,
          );
          const colDelta = action.columns !== 0 && o.isRtl?.() ? -action.columns : action.columns;
          const column = Math.min(o.layout.columns.length - 1, Math.max(0, current.target.column + colDelta));
          const next = setTarget({ row, column });
          if (next) announce(message("over", next));
        } else if (action.type === "commit") end(true, true);
        else if (action.type === "cancel") end(false, true);
        return true;
      }
      if (!editable || current) {
        suppressClick.current = false;
        return false;
      }
      const card = (event.target as HTMLElement).closest<HTMLElement>(".et-card");
      if (!card || event.ctrlKey || event.metaKey || (event.altKey && !(event.shiftKey && event.key === " "))) {
        suppressClick.current = false;
        return false;
      }
      const pick = event.key === " " || (event.key === "Enter" && !o.hasItemClick);
      if (!pick) {
        suppressClick.current = false;
        return false;
      }
      event.preventDefault();
      if (event.key === " ") swallowSpace.current = true;
      const found = cardPlacement(card);
      if (!found) return true;
      const movable = card.hasAttribute("data-et-draggable");
      const allowStart = o.resizeEdges === "start" || o.resizeEdges === "both";
      const allowEnd = o.resizeEdges === "end" || o.resizeEdges === "both";
      const preferredEdge: ResizeEdge = event.altKey && allowStart ? "start" : allowEnd ? "end" : "start";
      const fallbackEdge: ResizeEdge = preferredEdge === "end" && allowStart ? "start" : preferredEdge;
      let edge: ResizeEdge = preferredEdge;
      let resizeTarget = resizeCard(found.item.id, found.placement, edge);
      if (!resizeTarget && fallbackEdge !== edge) {
        edge = fallbackEdge;
        resizeTarget = resizeCard(found.item.id, found.placement, edge);
      }
      const canResize =
        o.onItemResize !== undefined && o.canDragItem?.(found.item, "resize") !== false && resizeTarget !== undefined;
      const wantsResize = event.shiftKey || (!movable && (o.onItemMove === undefined || canResize));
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
              row: edge === "start" ? placement.row : endRowOf(o.layout, placement),
              column: placement.columnIndex,
            }
          : { row: placement.row, column: placement.columnIndex };
      const first = evaluate({ ...base, placement }, start);
      sessionRef.current = first;
      setSession(first);
      announce(message("pickup", first));
      return true;
    },
    [announce, cardPlacement, editable, end, evaluate, message, resizeCard, setTarget],
  );

  /** Space activates a button on key up; after Space picked up, moved or dropped an item it must not click. */
  const onKeyUp = useCallback((event: KeyboardEvent<HTMLElement>) => {
    if (event.key === " " && swallowSpace.current) {
      swallowSpace.current = false;
      event.preventDefault();
    }
  }, []);

  const onBlur = useCallback(
    (target: EventTarget | null, relatedTarget: EventTarget | null, root: HTMLElement) => {
      const current = sessionRef.current;
      if (current?.via === "keyboard" && relatedTarget !== target) {
        end(false, false);
      }
      if (!(relatedTarget instanceof Node && root.contains(relatedTarget))) {
        pendingFocus.current = null;
      }
    },
    [end],
  );

  /** `true` for the click that ends a drag, so it does not also count as a click on the item. */
  const shouldSuppressClick = useCallback(() => {
    if (!suppressClick.current) return false;
    suppressClick.current = false;
    window.clearTimeout(suppressTimer.current);
    return true;
  }, []);
  const markContextKey = useCallback(() => {
    lastContextKey.current = Date.now();
  }, []);
  const contextFromKey = useCallback(() => Date.now() - lastContextKey.current < 100, []);

  const instructions = useMemo(
    () =>
      editable
        ? (options.getDragMessage ?? defaultDragMessage)({
            type: "instructions",
            kind: "move",
            item: null,
            candidate: null,
            allowed: true,
            column: undefined,
            label: "",
          })
        : "",
    [editable, options.getDragMessage],
  );

  return {
    editable,
    session,
    liveText,
    instructions,
    pendingFocus,
    onPointerDown,
    onKeyDown,
    onKeyUp,
    onBlur,
    shouldSuppressClick,
    markContextKey,
    contextFromKey,
    touchPress,
    cardPlacement,
  };
}

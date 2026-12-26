/**
 * Framework-agnostic state machine for moving and resizing items with pointer, touch, or keyboard.
 */
import {
  buildChange,
  buildReorder,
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
  type ItemReorderEvent,
  normalizeDropResult,
  type ResizeEdges,
  reorderGapToIndex,
  reorderIndexToGap,
  resolveReorderGap,
} from "../drag.js";
import type { ResizeEdge } from "../edit.js";
import { buildMoveToPinnedTop, type MoveToPinnedTopEvent } from "../pinned.js";
import {
  type BatchItemMoveEvent,
  type BatchMoveMember,
  buildBatchMove,
  clampBatchTarget,
  collectBatchMembers,
} from "../selection.js";
import { toMinutes } from "../time.js";
import type { CardPlacement, TimeInput, TimetableItem, TimetableLayout } from "../types.js";
import { computeCardCapabilities, type EditSession, type ReorderPreview } from "../view.js";
import { clippingAncestors, stickyTopHeight } from "./scroll.js";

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
  readonly selectedIds?: ReadonlySet<string> | undefined;
  readonly onItemMove: ((event: ItemChangeEvent<T>) => void) | undefined;
  readonly onItemsMove?: ((event: BatchItemMoveEvent<T>) => void) | undefined;
  readonly onItemResize: ((event: ItemChangeEvent<T>) => void) | undefined;
  readonly onItemReorder?: ((event: ItemReorderEvent<T>) => void) | undefined;
  readonly canReorderItem?: ((event: ItemReorderEvent<T>) => DropResult) | undefined;
  readonly hasPinnedTop?: boolean;
  readonly onItemMoveToPinnedTop?: ((event: MoveToPinnedTopEvent<T>) => void) | undefined;
  readonly canMoveToPinnedTop?: ((event: MoveToPinnedTopEvent<T>) => DropResult) | undefined;
  readonly resizeEdges: ResizeEdges;
  readonly canDragItem: ((item: T, kind: EditKind) => boolean) | undefined;
  readonly canDropItem: ((event: ItemChangeEvent<T>) => DropResult) | undefined;
  readonly canDropItems?: ((event: BatchItemMoveEvent<T>, outOfBounds: boolean) => DropResult) | undefined;
  readonly getDragMessage: ((message: DragMessage<T>) => string) | undefined;
  readonly getItemText: (item: T) => string;
  readonly formatTimeRange?: ((start: number, end: number) => string) | undefined;
  readonly parseTime?: ((input: TimeInput) => number) | undefined;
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

const EMPTY_SELECTED_IDS: ReadonlySet<string> = new Set();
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
  let sessionLayout = opts.layout;
  let liveText = "";
  let liveCount = 0;
  let suppressClick = false;
  let suppressTimer = 0;
  let touchPressTimer = 0;
  let swallowSpace = false;
  let lastContextKey = 0;
  let cleanup: (() => void) | null = null;
  let keyboardReorderIndex = -1;

  const pendingFocus: { current: { readonly id: string; readonly carriedOver: boolean } | null } = { current: null };
  const touchPress: { current: boolean } = { current: false };

  const emit = () => {
    onStateChange({ session, liveText });
  };

  const isEditable = () =>
    opts.onItemMove !== undefined ||
    opts.onItemsMove !== undefined ||
    opts.onItemResize !== undefined ||
    opts.onItemReorder !== undefined ||
    (opts.hasPinnedTop === true && opts.onItemMoveToPinnedTop !== undefined);

  const message = (
    type: DragMessageType,
    s: Pick<
      EditSession<T>,
      | "kind"
      | "item"
      | "change"
      | "reorder"
      | "moveToPinnedTop"
      | "pinnedTopColumn"
      | "batchMembers"
      | "batchMove"
      | "allowed"
      | "reason"
    > & {
      target?: DragTarget;
    },
  ) => {
    const colIndex = s.pinnedTopColumn ?? s.target?.column;
    const column = colIndex === undefined ? undefined : opts.layout.columns[colIndex];
    const m: DragMessage<T> = {
      type,
      kind: s.kind,
      item: s.item,
      candidate: s.change,
      ...(s.reorder === undefined || s.moveToPinnedTop ? {} : { reorder: s.reorder }),
      ...(s.moveToPinnedTop === undefined ? {} : { moveToPinnedTop: s.moveToPinnedTop }),
      ...(s.batchMove === undefined ? {} : { batchMove: s.batchMove }),
      ...(s.batchMembers === undefined ? {} : { selectedCount: s.batchMembers.length }),
      allowed: s.allowed,
      ...(s.reason === undefined ? {} : { reason: s.reason }),
      column,
      label: opts.getItemText(s.item),
      ...(opts.formatTimeRange === undefined ? {} : { formatTimeRange: opts.formatTimeRange }),
    };
    return (opts.getDragMessage ?? defaultDragMessage)(m);
  };

  const announce = (text: string) => {
    // Alternate a trailing non-breaking space so screen readers read repeated identical sentences again.
    liveCount += 1;
    liveText = liveCount % 2 ? text : `${text}\u00a0`;
    emit();
  };

  const findCellElement = (row: number, columnId: string): HTMLElement | null => {
    const root = opts.getRoot();
    if (!root) return null;
    const rowStr = String(row);
    for (const el of root.querySelectorAll<HTMLElement>(".et-cell")) {
      if (el.dataset.row === rowStr && el.dataset.column === columnId) return el;
    }
    return null;
  };

  const computeDropLineTop = (cellEl: HTMLElement | null, gap: number, count: number): number | undefined => {
    if (!cellEl) return undefined;
    const cardEls = [...cellEl.querySelectorAll<HTMLElement>(".et-card")];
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

  const buildReorderState = (
    base: Pick<EditSession<T>, "kind" | "edge" | "via" | "item" | "placement" | "reorderOnly" | "batchMembers">,
    target: DragTarget,
    cellCards: readonly CardPlacement[],
    gap: number,
    toIndex: number | null,
    cellEl: HTMLElement | null,
  ): EditSession<T> => {
    const reorder =
      toIndex === null ? null : buildReorder(opts.layout, base.item, base.placement, cellCards, toIndex, base.via);
    const res = reorder === null ? { allowed: true } : normalizeDropResult(opts.canReorderItem?.(reorder));
    const top = reorder === null ? undefined : computeDropLineTop(cellEl, gap, cellCards.length);
    const reorderPreview: ReorderPreview | null =
      reorder === null
        ? null
        : {
            row: base.placement.row,
            columnIndex: base.placement.columnIndex,
            gap,
            ...(top === undefined ? {} : { top }),
            allowed: res.allowed,
            ...(res.reason === undefined ? {} : { reason: res.reason }),
          };
    return {
      kind: base.kind,
      via: base.via,
      item: base.item,
      placement: base.placement,
      ...(base.batchMembers !== undefined ? { batchMembers: base.batchMembers } : {}),
      ...(base.reorderOnly ? { reorderOnly: true } : {}),
      target,
      change: null,
      reorder,
      reorderPreview,
      pinnedTopColumn: null,
      moveToPinnedTop: null,
      allowed: res.allowed,
      ...(res.reason === undefined ? {} : { reason: res.reason }),
      outside: false,
    };
  };

  const buildPinnedTopState = (
    base: Pick<EditSession<T>, "kind" | "edge" | "via" | "item" | "placement" | "target" | "batchMembers">,
    columnIndex: number,
  ): EditSession<T> => {
    const moveToPinnedTop = buildMoveToPinnedTop(
      opts.layout,
      base.item,
      base.placement,
      columnIndex,
      base.via,
      opts.parseTime,
    );
    const res =
      moveToPinnedTop === null ? { allowed: false } : normalizeDropResult(opts.canMoveToPinnedTop?.(moveToPinnedTop));
    return {
      kind: base.kind,
      via: base.via,
      item: base.item,
      placement: base.placement,
      ...(base.batchMembers !== undefined ? { batchMembers: base.batchMembers } : {}),
      target: { row: base.target.row, column: columnIndex },
      change: null,
      reorder: null,
      reorderPreview: null,
      pinnedTopColumn: moveToPinnedTop ? columnIndex : null,
      moveToPinnedTop,
      allowed: res.allowed,
      ...(res.reason === undefined ? {} : { reason: res.reason }),
      outside: moveToPinnedTop === null,
    };
  };

  const resolveBatchMembers = (primary: BatchMoveMember<T>): BatchMoveMember<T>[] => {
    const collected = collectBatchMembers(
      opts.layout,
      opts.itemById,
      primary,
      opts.selectedIds ?? EMPTY_SELECTED_IDS,
      opts.canDragItem,
    );
    if (collected.length > 1 && opts.onItemsMove === undefined) return [primary];
    return collected;
  };

  const evaluate = (
    base: Pick<EditSession<T>, "kind" | "edge" | "via" | "item" | "placement" | "batchMembers">,
    target: DragTarget,
  ): EditSession<T> => {
    const batchMembers = base.batchMembers;
    const useBatch =
      base.kind === "move" &&
      batchMembers !== undefined &&
      (batchMembers.length > 1 || (opts.onItemMove === undefined && opts.onItemsMove !== undefined));
    if (useBatch && batchMembers) {
      const built = buildBatchMove(
        opts.layout,
        { item: base.item, placement: base.placement },
        batchMembers,
        target,
        base.via,
        opts.parseTime,
      );
      const unchanged = target.row === base.placement.row && target.column === base.placement.columnIndex;
      const res = built
        ? normalizeDropResult(opts.canDropItems?.(built.event, built.outOfBounds) ?? !built.outOfBounds)
        : { allowed: unchanged };
      return {
        kind: base.kind,
        via: base.via,
        item: base.item,
        placement: base.placement,
        target,
        change: built?.event.primary ?? null,
        batchMembers,
        batchMove: built?.event ?? null,
        batchOutOfBounds: built?.outOfBounds ?? false,
        pinnedTopColumn: null,
        moveToPinnedTop: null,
        allowed: res.allowed,
        ...(res.reason === undefined ? {} : { reason: res.reason }),
        outside: false,
      };
    }
    const edge = base.kind === "resize" ? (base.edge ?? "end") : undefined;
    const change = buildChange(
      opts.layout,
      base.item,
      base.placement,
      base.kind,
      target,
      base.via,
      edge,
      opts.parseTime,
    );
    const dest = opts.layout.columns[target.column];
    const invalidColumn = !dest || (dest.isCollapsedGroup && target.column !== base.placement.columnIndex);
    const res = change === null ? { allowed: !invalidColumn } : normalizeDropResult(opts.canDropItem?.(change));
    return {
      kind: base.kind,
      ...(edge === undefined ? {} : { edge }),
      via: base.via,
      item: base.item,
      placement: base.placement,
      target,
      change,
      pinnedTopColumn: null,
      moveToPinnedTop: null,
      allowed: res.allowed,
      ...(res.reason === undefined ? {} : { reason: res.reason }),
      outside: false,
    };
  };

  const setTarget = (target: DragTarget): EditSession<T> | undefined => {
    if (
      !session ||
      (session.target.row === target.row &&
        session.target.column === target.column &&
        !session.reorderPreview &&
        session.pinnedTopColumn == null &&
        session.moveToPinnedTop == null &&
        !session.outside)
    ) {
      return undefined;
    }
    const next = evaluate(session, target);
    session = next;
    emit();
    return next;
  };

  const end = (commit: boolean, announceIt: boolean) => {
    if (commit) {
      reconcile();
      if (!session) return;
    }
    const current = session;
    session = null;
    keyboardReorderIndex = -1;
    cleanup?.();
    cleanup = null;
    emit();
    if (!current) return;
    const doneBatch = commit && current.batchMove != null && current.allowed && !current.outside;
    const donePinned = !doneBatch && commit && current.moveToPinnedTop != null && current.allowed && !current.outside;
    const doneReorder = !doneBatch && commit && current.reorder != null && current.allowed && !current.outside;
    const doneChange = !doneBatch && commit && current.change !== null && current.allowed && !current.outside;
    if (doneBatch && current.batchMove) {
      if (current.via === "keyboard") {
        pendingFocus.current = { id: current.item.id, carriedOver: current.placement.carriedOver };
      }
      opts.onItemsMove?.(current.batchMove);
    } else if (donePinned && current.moveToPinnedTop) {
      pendingFocus.current = null;
      opts.onItemMoveToPinnedTop?.(current.moveToPinnedTop);
    } else if (doneReorder && current.reorder) {
      if (current.via === "keyboard") {
        pendingFocus.current = { id: current.item.id, carriedOver: current.placement.carriedOver };
      }
      opts.onItemReorder?.(current.reorder);
    } else if (doneChange && current.change) {
      if (current.via === "keyboard") {
        pendingFocus.current = { id: current.item.id, carriedOver: current.placement.carriedOver };
      }
      (current.kind === "move" ? opts.onItemMove : opts.onItemResize)?.(current.change);
    }
    if (announceIt) {
      const noChange =
        commit &&
        current.change === null &&
        current.batchMove == null &&
        current.reorder == null &&
        current.moveToPinnedTop == null &&
        !current.outside;
      const type = doneBatch || donePinned || doneReorder || doneChange || noChange ? "drop" : "cancel";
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

  /** The body cell or pinned top cell under a viewport point, or `null` outside drop targets. */
  const hit = (
    x: number,
    y: number,
  ):
    | { readonly kind: "body"; readonly row: number; readonly column: number | null }
    | { readonly kind: "pinned-top"; readonly column: number | null }
    | null => {
    const root = opts.getRoot();
    if (!root) return null;
    const el = root.ownerDocument.elementFromPoint(x, y);
    if (!el || !root.contains(el)) return null;
    const holder = el.closest<HTMLElement>(".et-cell, .et-time, .et-pinned-cell, .et-pinned-label");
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
    if (sessionLayout !== opts.layout) reconcile();
    const current = session;
    if (!current) return;
    const found = hit(x, y);
    if (!found) {
      if (
        !current.outside ||
        current.reorderPreview ||
        current.pinnedTopColumn != null ||
        current.moveToPinnedTop != null
      ) {
        const { reorder: _r, reorderPreview: _p, pinnedTopColumn: _ptc, moveToPinnedTop: _mtp, ...rest } = current;
        session = {
          ...rest,
          outside: true,
          ...(current.reorderOnly ? { reorder: null } : {}),
          reorderPreview: null,
          pinnedTopColumn: null,
          moveToPinnedTop: null,
        };
        emit();
      }
      return;
    }
    const isBatchMulti = (current.batchMembers?.length ?? 0) > 1;
    if (found.kind === "pinned-top") {
      const canPin =
        !isBatchMulti &&
        current.kind === "move" &&
        !current.placement.carriedOver &&
        opts.hasPinnedTop === true &&
        opts.onItemMoveToPinnedTop !== undefined;
      if (!canPin) {
        if (!current.outside || current.reorderPreview || current.moveToPinnedTop != null) {
          const { reorder: _r, reorderPreview: _p, pinnedTopColumn: _ptc, moveToPinnedTop: _mtp, ...rest } = current;
          session = {
            ...rest,
            outside: true,
            reorderPreview: null,
            pinnedTopColumn: null,
            moveToPinnedTop: null,
          };
          emit();
        }
        return;
      }
      const colIdx = found.column ?? current.target.column;
      const next = buildPinnedTopState(current, colIdx);
      if (
        current.outside ||
        current.pinnedTopColumn !== next.pinnedTopColumn ||
        current.moveToPinnedTop?.column !== next.moveToPinnedTop?.column ||
        current.allowed !== next.allowed ||
        current.reason !== next.reason
      ) {
        session = next;
        emit();
      }
      return;
    }
    const target: DragTarget = {
      row: found.row,
      column: current.kind === "resize" || found.column === null ? current.target.column : found.column,
    };
    if (current.kind === "move") {
      const inOriginCell = target.row === current.placement.row && target.column === current.placement.columnIndex;
      const cellCards = opts.cardsByCell.get(`${current.placement.row}:${current.placement.columnIndex}`) ?? [];
      const reorderEnabled =
        !isBatchMulti && opts.onItemReorder !== undefined && !current.placement.carriedOver && cellCards.length > 1;
      if (inOriginCell && reorderEnabled) {
        const cellEl = findCellElement(current.placement.row, current.placement.column);
        const midpoints = cellEl
          ? [...cellEl.querySelectorAll<HTMLElement>(".et-card")].map((el) => {
              const box = el.getBoundingClientRect();
              return box.top + box.height / 2;
            })
          : [];
        const gap = resolveReorderGap(y, midpoints);
        const fromIndex = cellCards.findIndex((c) => c.itemId === current.placement.itemId);
        const toIndex = reorderGapToIndex(fromIndex, gap, cellCards.length);
        const next = buildReorderState(current, target, cellCards, gap, toIndex, cellEl);
        const same =
          !current.outside &&
          current.pinnedTopColumn == null &&
          current.target.row === next.target.row &&
          current.target.column === next.target.column &&
          (current.reorder?.toIndex ?? null) === (next.reorder?.toIndex ?? null) &&
          (current.reorderPreview?.gap ?? null) === (next.reorderPreview?.gap ?? null) &&
          current.reorderPreview?.top === next.reorderPreview?.top &&
          current.allowed === next.allowed &&
          current.reason === next.reason;
        if (!same) {
          session = next;
          emit();
        }
        return;
      }
      if (!inOriginCell && opts.onItemMove === undefined && opts.onItemsMove === undefined) {
        if (!current.outside || current.reorderPreview || current.moveToPinnedTop != null || current.allowed) {
          const {
            reason: _reason,
            reorder: _r,
            reorderPreview: _p,
            pinnedTopColumn: _ptc,
            moveToPinnedTop: _mtp,
            ...rest
          } = current;
          session = {
            ...rest,
            outside: true,
            change: null,
            ...(current.reorderOnly ? { reorder: null } : {}),
            reorderPreview: null,
            pinnedTopColumn: null,
            moveToPinnedTop: null,
            allowed: false,
          };
          emit();
        }
        return;
      }
    }
    if (current.outside || current.pinnedTopColumn != null || current.moveToPinnedTop != null) {
      session = { ...current, outside: false, pinnedTopColumn: null, moveToPinnedTop: null };
      emit();
    }
    setTarget(target);
  };

  const beginPointer = (press: PendingPress<T>, x: number, y: number) => {
    const start: DragTarget =
      press.kind === "resize"
        ? {
            row: press.edge === "start" ? press.placement.row : endRowOf(opts.layout, press.placement),
            column: press.placement.columnIndex,
          }
        : { row: press.placement.row, column: press.placement.columnIndex };
    const batchMembers =
      press.kind === "move" ? resolveBatchMembers({ item: press.item, placement: press.placement }) : undefined;
    const base = {
      kind: press.kind,
      ...(press.kind === "resize" && press.edge ? { edge: press.edge } : {}),
      via: "pointer" as const,
      item: press.item,
      placement: press.placement,
      ...(batchMembers !== undefined ? { batchMembers } : {}),
    };
    sessionLayout = opts.layout;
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
    if (session?.via === "keyboard" && sessionLayout !== opts.layout) {
      reconcile();
      if (!session) return false;
    }
    const current = session;
    if (current && current.via === "keyboard") {
      const action = dragKeyAction(event.key, current.kind);
      if (!action || event.ctrlKey || event.metaKey || event.altKey) {
        suppressClick = false;
        return false;
      }
      event.preventDefault();
      if (event.key === " ") swallowSpace = true;
      if (current.reorderOnly) {
        if (action.type === "move") {
          if (action.rows === 0 || Math.abs(action.rows) > 1) return true;
          const cellCards = opts.cardsByCell.get(`${current.placement.row}:${current.placement.columnIndex}`) ?? [];
          const fromIndex = cellCards.findIndex((c) => c.itemId === current.placement.itemId);
          const nextIndex = Math.min(cellCards.length - 1, Math.max(0, keyboardReorderIndex + action.rows));
          if (nextIndex === keyboardReorderIndex) return true;
          keyboardReorderIndex = nextIndex;
          const toIndex = nextIndex === fromIndex ? null : nextIndex;
          const gap = toIndex === null ? fromIndex : reorderIndexToGap(fromIndex, toIndex);
          const cellEl = findCellElement(current.placement.row, current.placement.column);
          const next = buildReorderState(current, current.target, cellCards, gap, toIndex, cellEl);
          session = next;
          emit();
          announce(message("over", next));
        } else if (action.type === "commit") end(true, true);
        else if (action.type === "cancel") end(false, true);
        return true;
      }
      if (current.pinnedTopColumn != null) {
        if (action.type === "move") {
          if (action.rows > 0 && (opts.onItemMove !== undefined || opts.onItemsMove !== undefined)) {
            const next = setTarget({ row: 0, column: current.pinnedTopColumn });
            if (next) announce(message("over", next));
          } else if (action.columns !== 0) {
            const colDelta = opts.isRtl?.() ? -action.columns : action.columns;
            const nextCol = Math.min(opts.layout.columns.length - 1, Math.max(0, current.pinnedTopColumn + colDelta));
            if (nextCol !== current.pinnedTopColumn) {
              const next = buildPinnedTopState(current, nextCol);
              session = next;
              emit();
              announce(message("over", next));
            }
          }
        } else if (action.type === "commit") end(true, true);
        else if (action.type === "cancel") end(false, true);
        return true;
      }
      if (action.type === "move") {
        const isBatchMulti = (current.batchMembers?.length ?? 0) > 1;
        if (
          !isBatchMulti &&
          action.rows === -1 &&
          current.target.row === 0 &&
          current.kind === "move" &&
          !current.placement.carriedOver &&
          opts.hasPinnedTop === true &&
          opts.onItemMoveToPinnedTop !== undefined
        ) {
          const next = buildPinnedTopState(current, current.target.column);
          session = next;
          emit();
          announce(message("over", next));
          return true;
        }
        const colDelta = action.columns !== 0 && opts.isRtl?.() ? -action.columns : action.columns;
        const target =
          isBatchMulti && current.batchMembers
            ? clampBatchTarget(opts.layout, current.batchMembers, current.placement, {
                row: current.target.row + action.rows,
                column: current.target.column + colDelta,
              })
            : {
                row: clampDragRow(
                  opts.layout,
                  current.item,
                  current.placement,
                  current.kind,
                  current.target.row + action.rows,
                  current.edge,
                  opts.parseTime,
                ),
                column: Math.min(opts.layout.columns.length - 1, Math.max(0, current.target.column + colDelta)),
              };
        const next = setTarget(target);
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
    if (!card || event.ctrlKey || event.metaKey) {
      suppressClick = false;
      return false;
    }
    if (
      opts.onItemReorder !== undefined &&
      event.altKey &&
      !event.shiftKey &&
      (event.key === "ArrowUp" || event.key === "ArrowDown")
    ) {
      event.preventDefault();
      const found = cardPlacement(card);
      if (!found) return true;
      const cellCards = opts.cardsByCell.get(`${found.placement.row}:${found.placement.columnIndex}`) ?? [];
      const fromIndex = cellCards.findIndex((c) => c.itemId === found.placement.itemId);
      const canReorder =
        !found.placement.carriedOver && cellCards.length > 1 && opts.canDragItem?.(found.item, "move") !== false;
      if (!canReorder || fromIndex < 0) {
        announce(
          message("unavailable", {
            kind: "move",
            item: found.item,
            change: null,
            reorder: null,
            allowed: false,
          }),
        );
        return true;
      }
      const toIndex = fromIndex + (event.key === "ArrowUp" ? -1 : 1);
      if (toIndex < 0 || toIndex >= cellCards.length) {
        announce(
          message("over", {
            kind: "move",
            item: found.item,
            change: null,
            reorder: null,
            allowed: true,
          }),
        );
        return true;
      }
      const reorder = buildReorder(opts.layout, found.item, found.placement, cellCards, toIndex, "keyboard");
      const res = reorder === null ? { allowed: false } : normalizeDropResult(opts.canReorderItem?.(reorder));
      if (!reorder || !res.allowed) {
        announce(
          message("over", {
            kind: "move",
            item: found.item,
            change: null,
            reorder,
            allowed: false,
            ...(res.reason === undefined ? {} : { reason: res.reason }),
          }),
        );
        return true;
      }
      pendingFocus.current = { id: found.item.id, carriedOver: found.placement.carriedOver };
      opts.onItemReorder(reorder);
      announce(
        message("drop", {
          kind: "move",
          item: found.item,
          change: null,
          reorder,
          allowed: true,
        }),
      );
      return true;
    }
    if (event.altKey && !(event.shiftKey && event.key === " ")) {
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
    const reorderOnlyMode =
      opts.onItemMove === undefined && opts.onItemsMove === undefined && opts.onItemReorder !== undefined;
    const wantsResize =
      event.shiftKey ||
      (!movable &&
        ((opts.onItemMove === undefined && opts.onItemsMove === undefined && !reorderOnlyMode) || canResize));
    const kind: EditKind = wantsResize ? "resize" : "move";
    const placement = kind === "resize" ? resizeTarget : found.placement;
    const base = { kind, ...(kind === "resize" ? { edge } : {}), via: "keyboard" as const, item: found.item };
    if (kind === "move" && reorderOnlyMode) {
      const cellCards = opts.cardsByCell.get(`${found.placement.row}:${found.placement.columnIndex}`) ?? [];
      const fromIndex = cellCards.findIndex((c) => c.itemId === found.placement.itemId);
      const canReorder =
        !found.placement.carriedOver &&
        cellCards.length > 1 &&
        opts.canDragItem?.(found.item, "move") !== false &&
        fromIndex >= 0;
      if (!canReorder) {
        announce(message("unavailable", { ...base, change: null, reorder: null, allowed: false }));
        return true;
      }
      keyboardReorderIndex = fromIndex;
      const first: EditSession<T> = {
        ...base,
        placement: found.placement,
        reorderOnly: true,
        target: { row: found.placement.row, column: found.placement.columnIndex },
        change: null,
        reorder: null,
        reorderPreview: null,
        allowed: true,
        outside: false,
      };
      sessionLayout = opts.layout;
      session = first;
      emit();
      announce(message("pickup", first));
      return true;
    }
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
    const batchMembers = kind === "move" ? resolveBatchMembers({ item: found.item, placement }) : undefined;
    const first = evaluate({ ...base, placement, ...(batchMembers !== undefined ? { batchMembers } : {}) }, start);
    sessionLayout = opts.layout;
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
    const { layout } = opts;
    const layoutChanged = sessionLayout !== layout;
    const parseTime = opts.parseTime ?? toMinutes;

    const refreshMember = ({ item, placement }: BatchMoveMember<T>): BatchMoveMember<T> | null => {
      const latest = opts.itemById.get(item.id);
      if (
        !latest ||
        latest.column !== item.column ||
        parseTime(latest.start) !== parseTime(item.start) ||
        parseTime(latest.end) !== parseTime(item.end) ||
        latest.order !== item.order ||
        opts.canDragItem?.(latest, current.kind) === false
      ) {
        return null;
      }
      const card = opts.cardsByCell
        .get(`${placement.row}:${placement.columnIndex}`)
        ?.find((p) => p.itemId === item.id && p.column === placement.column && p.carriedOver === placement.carriedOver);
      return card ? { item: latest, placement: card } : null;
    };

    const source = refreshMember(current);
    const targetColumn = layout.columns[current.target.column];
    const pinned = current.pinnedTopColumn != null;
    if (
      !source ||
      !targetColumn ||
      targetColumn.id !== sessionLayout.columns[current.target.column]?.id ||
      (targetColumn.isCollapsedGroup && (pinned || current.target.column !== source.placement.columnIndex)) ||
      (!pinned && !layout.rows[current.target.row])
    ) {
      end(false, false);
      return;
    }

    const batchMembers: BatchMoveMember<T>[] = [];
    for (const member of current.batchMembers ?? []) {
      const refreshed = member.item.id === source.item.id ? source : refreshMember(member);
      if (!refreshed) {
        end(false, false);
        return;
      }
      batchMembers.push(refreshed);
    }
    const base = { ...current, ...source, ...(current.batchMembers ? { batchMembers } : {}) };
    let next: EditSession<T>;
    if (pinned) {
      if (!opts.hasPinnedTop || !opts.onItemMoveToPinnedTop) {
        end(false, false);
        return;
      }
      next = buildPinnedTopState(base, targetColumn.index);
    } else if (current.reorderOnly || current.reorder) {
      if (!opts.onItemReorder) {
        end(false, false);
        return;
      }
      const cellCards = opts.cardsByCell.get(`${source.placement.row}:${source.placement.columnIndex}`) ?? [];
      const toIndex = current.reorder?.toIndex ?? null;
      next = buildReorderState(
        base,
        current.target,
        cellCards,
        current.reorderPreview?.gap ?? 0,
        toIndex,
        findCellElement(source.placement.row, source.placement.column),
      );
    } else {
      if (current.kind === "resize") {
        const caps = computeCardCapabilities(
          source.placement,
          source.item,
          false,
          !!opts.onItemResize,
          opts.resizeEdges,
        );
        if (!(current.edge === "start" ? caps.canResizeStart : caps.canResizeEnd)) {
          end(false, false);
          return;
        }
      } else if (batchMembers.length > 1 ? !opts.onItemsMove : !isEditable()) {
        end(false, false);
        return;
      }
      next = evaluate(base, current.target);
    }

    sessionLayout = layout;
    session = { ...next, outside: current.outside || next.outside };
    if (
      layoutChanged ||
      current.allowed !== session.allowed ||
      current.reason !== session.reason ||
      current.outside !== session.outside ||
      current.change?.startOnAxis !== session.change?.startOnAxis ||
      current.change?.endOnAxis !== session.change?.endOnAxis
    ) {
      emit();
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

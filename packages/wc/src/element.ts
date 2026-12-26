import type {
  CardPlacement,
  ElasticTimetableHandle,
  PinnedTopItem,
  RangeSelectEvent,
  ScrollToOptions,
  SelectionChangeEvent,
  TimeInput,
  TimetableItem,
} from "@blueheart0/elastic-timetable";
import {
  clampPosition,
  computeGuardedCanDrop,
  computeGuardedCanDropBatch,
  computeNextSelection,
  createColumnEditController,
  createItemEditController,
  createPinnedEditController,
  createRangeSelectController,
  createVirtualWindowController,
  findRowForTime,
  type GridPosition,
  type HoveredItemTarget,
  isElementRtl,
  nextPosition,
  observeStickyColumns,
  observeStickyHeaders,
  orderedItemIds,
  parsePosition,
  resolveExternalDrag,
  resolveItemTarget,
  sameExternalDragState,
  sameHoveredTarget,
  scrollToColumn as scrollColumn,
  scrollKeyboardDragPreviewIntoView,
  scrollToRow,
  type VirtualWindowRefs,
} from "@blueheart0/elastic-timetable/dom";
import {
  attributes,
  type Callbacks,
  defaults,
  type ElasticTimetableEventMap,
  events,
  type Options,
  optionKeys,
} from "./options.js";
import { createModel, type Interaction, type Model, TimetableView } from "./view.js";

export const ELASTIC_TIMETABLE_TAG = "elastic-timetable";
const BaseElement = typeof HTMLElement === "undefined" ? (class {} as typeof HTMLElement) : HTMLElement;
const eventTypes = new Set<string>(Object.values(events).map(([name]) => name));
const callbackKeys = Object.keys(events) as (keyof Callbacks)[];
const emptyPinned = new Map<string, readonly PinnedTopItem[]>();
let nextId = 0;
let registered = false;

export function defineElasticTimetableElement(tagName = ELASTIC_TIMETABLE_TAG): boolean {
  if (typeof customElements === "undefined" || customElements.get(tagName)) return false;
  // A registry may associate a constructor with only one name.
  customElements.define(tagName, registered ? class extends ElasticTimetableElement {} : ElasticTimetableElement);
  registered = true;
  return true;
}

declare global {
  interface HTMLElementTagNameMap {
    "elastic-timetable": ElasticTimetableElement;
  }
}

interface Listener {
  callback: EventListenerOrEventListenerObject;
  capture: boolean;
  wrapper: EventListener;
  removeAbort?: () => void;
}

type Viewport = Pick<ScrollToOptions, "block" | "behavior">;
type NativeEvents = HTMLElementEventMap & ElasticTimetableEventMap;

function closest(event: Event, selector: string) {
  return event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null;
}

function captureOf(options?: boolean | EventListenerOptions) {
  return typeof options === "boolean" ? options : Boolean(options?.capture);
}

function controllers(model: Model, refs: () => VirtualWindowRefs, state: Interaction, redraw: () => void) {
  const getRoot = () => refs().root;
  const getCorner = () => refs().corner;
  const isRtl = () => isElementRtl(getRoot());
  const rangeLabel = ({ columnIndex, column, start, end }: RangeSelectEvent) =>
    `${model.layout.columns[columnIndex]?.label ?? column}, ${model.adapter.formatTimeRange(start, end)}`;
  function options(model: Model) {
    const { props, layout, items, placements, messages, adapter, disabled, guardOptions, pinned } = model;
    const common = { layout, getRoot, getCorner };
    return {
      item: {
        ...common,
        itemById: items,
        cardsByCell: placements.cardsByCell,
        selectedIds: new Set(model.selectedIds),
        onItemMove: props.onItemMove,
        onItemsMove: props.onItemsMove,
        onItemResize: props.onItemResize,
        onItemReorder: props.onItemReorder,
        canReorderItem: props.canReorderItem,
        hasPinnedTop: pinned !== null,
        onItemMoveToPinnedTop: props.onItemMoveToPinnedTop,
        canMoveToPinnedTop: props.canMoveToPinnedTop,
        resizeEdges: props.resizeEdges,
        canDragItem: props.canDragItem,
        canDropItem: (event: Parameters<typeof computeGuardedCanDrop<TimetableItem>>[0]) =>
          computeGuardedCanDrop(event, layout, guardOptions),
        canDropItems: (event: Parameters<typeof computeGuardedCanDropBatch<TimetableItem>>[0], outside: boolean) =>
          computeGuardedCanDropBatch(event, outside, layout, guardOptions),
        getDragMessage: props.getDragMessage ?? messages.dragMessage,
        formatTimeRange: adapter.formatTimeRange,
        parseTime: adapter.parseTime,
        getItemText: props.getItemText,
        hasItemClick: Boolean(props.onItemClick || props.onSelectionChange),
        onItemContextMenu: props.onItemContextMenu,
        isRtl,
      },
      pinned: {
        ...common,
        ...disabled,
        itemsByColumn: pinned?.itemsByColumn ?? emptyPinned,
        itemById: model.pinnedItems,
        pinnedTopDropDuration: props.pinnedTopDropDuration,
        onPinnedTopItemSchedule: props.onPinnedTopItemSchedule,
        canScheduleFromPinnedTop: props.canScheduleFromPinnedTop,
        onPinnedTopItemMove: props.onPinnedTopItemMove,
        canMovePinnedTopItem: props.canMovePinnedTopItem,
        getPinnedTopItemText: props.getPinnedTopItemText,
        hasPinnedTopItemClick: Boolean(props.onPinnedTopItemClick),
        isRtl,
        formatAnnouncement: messages.pinnedMoveMessage,
      },
      range: {
        ...common,
        ...disabled,
        canSelectRange: props.canSelectRange,
        onRangeSelect: props.onRangeSelect
          ? (event: RangeSelectEvent) => {
              state.live = `Range selected: ${rangeLabel(event)}.`;
              props.onRangeSelect?.(event);
            }
          : undefined,
      },
      column: {
        ...common,
        isRtl,
        messages,
        resizableColumns: model.resizeColumns,
        onColumnResize: props.onColumnResize,
        onColumnReorder: props.onColumnReorder,
        canReorderColumn: props.canReorderColumn,
      },
    };
  }
  const initial = options(model);
  const item = createItemEditController(initial.item, (snapshot) => {
    state.item = snapshot.session;
    state.live = snapshot.liveText;
    redraw();
  });
  const pinned = createPinnedEditController(initial.pinned, (snapshot) => {
    state.pinned = snapshot.session;
    state.live = snapshot.liveText;
    redraw();
  });
  const range = createRangeSelectController(initial.range, (session) => {
    if (session) {
      const label = rangeLabel(session);
      const action = state.range ? "Range selection updated" : "Range selection started";
      const refusal = session.reason ? ` Not allowed: ${session.reason}` : " Not allowed.";
      state.live = session.outside
        ? "Range selection outside the timetable."
        : `${action}: ${label}.${session.allowed ? "" : refusal}`;
    } else if (state.range?.allowed && !state.range.outside) {
      state.live = "Range selection ended.";
    }
    state.range = session;
    redraw();
  });
  const column = createColumnEditController(initial.column, (snapshot) => {
    if (state.column.liveText !== snapshot.liveText) state.live = snapshot.liveText;
    state.column = snapshot;
    redraw();
  });
  return {
    item,
    pinned,
    range,
    column,
    update(nextModel: Model) {
      model = nextModel;
      const next = options(model);
      item.updateOptions(next.item);
      pinned.updateOptions(next.pinned);
      range.updateOptions(next.range);
      column.updateOptions(next.column);
      item.reconcile();
      pinned.reconcile();
    },
    destroy() {
      item.destroy();
      pinned.destroy();
      range.destroy();
      column.destroy();
    },
    editable: (model: Model) =>
      item.isEditable() || pinned.isEditable() || model.resizeColumns || Boolean(model.props.onColumnReorder),
  };
}

type ElementOptions = Pick<Options, keyof typeof defaults> & {
  [K in Exclude<keyof Options, keyof typeof defaults>]?: Options[K] | undefined;
};

// The getters use the defaults when an optional property is cleared.
export interface ElasticTimetableElement extends ElementOptions {}

// biome-ignore lint/suspicious/noUnsafeDeclarationMerging: The static block installs the Options accessors on this prototype.
export class ElasticTimetableElement extends BaseElement implements ElasticTimetableHandle {
  static readonly observedAttributes = [...Object.keys(attributes), "dir", "aria-label"];

  #values = new Map<keyof Options, Options[keyof Options]>();
  #listeners = new Map<string, Listener[]>();
  #expanded = new Set<string>();
  #view: TimetableView | null = null;
  #model!: Model;
  #controllers!: ReturnType<typeof controllers>;
  #virtual!: ReturnType<typeof createVirtualWindowController>;
  #state!: Interaction;
  #events: AbortController | null = null;
  #stopSticky: (() => void) | undefined;
  #stopVirtual: (() => void) | undefined;
  #updatePending = false;
  #paintPending = false;
  #virtualDirty = false;
  #position: GridPosition | null = null;
  #anchor: string | null = null;
  #hover: HoveredItemTarget<TimetableItem> | null = null;
  #hoveredPinned: string | null = null;
  #focused: { id: string; pinned: boolean } | null = null;
  #expandedFocusRow: number | null = null;
  #uncontrolledCollapsedGroupIds: readonly string[] | undefined;
  #scrollPreview = "";

  static {
    for (const key of new Set(optionKeys)) {
      Object.defineProperty(ElasticTimetableElement.prototype, key, {
        get(this: ElasticTimetableElement) {
          return this.#values.has(key) ? this.#values.get(key) : defaults[key as keyof typeof defaults];
        },
        set(this: ElasticTimetableElement, value: Options[typeof key]) {
          if (this.#values.has(key) && Object.is(this.#values.get(key), value)) return;
          if (key === "collapseEmptyRanges" && !this.collapseEmptyRanges && value) this.#expanded.clear();
          if (value === undefined) this.#values.delete(key);
          else this.#values.set(key, value);
          this.#scheduleUpdate();
        },
        configurable: true,
        enumerable: true,
      });
    }
  }

  override addEventListener<K extends keyof NativeEvents>(
    type: K,
    listener: (this: ElasticTimetableElement, event: NativeEvents[K]) => unknown,
    options?: boolean | AddEventListenerOptions,
  ): void;
  override addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions,
  ): void;
  override addEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions,
  ) {
    if (!callback) return;
    if (!eventTypes.has(type)) {
      super.addEventListener(type, callback, options);
      return;
    }
    const capture = captureOf(options);
    const settings = typeof options === "object" ? options : undefined;
    const signal = settings?.signal;
    const once = settings?.once;
    if (signal?.aborted) return;
    const entries = this.#listeners.get(type) ?? [];
    if (entries.some((entry) => entry.callback === callback && entry.capture === capture)) return;
    const remove = () => this.removeEventListener(type, callback, capture);
    const wrapper = (event: Event) => {
      if (once) remove();
      if (typeof callback === "function") callback.call(this, event);
      else callback.handleEvent(event);
    };
    super.addEventListener(type, wrapper, options);
    const entry: Listener = { callback, capture, wrapper };
    if (signal) {
      signal.addEventListener("abort", remove, { once: true });
      entry.removeAbort = () => signal.removeEventListener("abort", remove);
    }
    entries.push(entry);
    this.#listeners.set(type, entries);
    if (entries.length === 1) this.#scheduleUpdate();
  }

  override removeEventListener<K extends keyof NativeEvents>(
    type: K,
    listener: (this: ElasticTimetableElement, event: NativeEvents[K]) => unknown,
    options?: boolean | EventListenerOptions,
  ): void;
  override removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions,
  ): void;
  override removeEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions,
  ) {
    if (!callback) return;
    const entries = this.#listeners.get(type);
    const capture = captureOf(options);
    const entry = entries?.find((candidate) => candidate.callback === callback && candidate.capture === capture);
    if (!entries || !entry) {
      super.removeEventListener(type, callback, options);
      return;
    }
    super.removeEventListener(type, entry.wrapper, capture);
    entry.removeAbort?.();
    entries.splice(entries.indexOf(entry), 1);
    if (!entries.length) {
      this.#listeners.delete(type);
      this.#scheduleUpdate();
    }
  }

  #options(): Options {
    const props: Options = {
      ...defaults,
      ...Object.fromEntries(this.#values),
      collapsedGroupIds: this.collapsedGroupIds ?? this.#uncontrolledCollapsedGroupIds ?? [],
    };
    const setHandler = <K extends keyof Callbacks>(key: K) => {
      const [type, buildDetail] = events[key];
      if (key !== "onItemHover" && key !== "onCollapsedRangeToggle" && !this[key] && !this.#listeners.has(type)) return;
      const handler = (...args: Parameters<Callbacks[K]>) => {
        const callback = this[key] as ((...args: Parameters<Callbacks[K]>) => void) | undefined;
        const build = buildDetail as (...args: Parameters<Callbacks[K]>) => unknown;
        callback?.apply(this, args);
        this.dispatchEvent(new CustomEvent(type, { detail: build(...args), bubbles: true, composed: true }));
      };
      Object.assign(props, { [key]: handler });
    };
    for (const key of callbackKeys) setHandler(key);
    return props;
  }

  attributeChangedCallback(name: string, previous: string | null, value: string | null) {
    if (value === previous) return;
    const entry = attributes[name as keyof typeof attributes];
    if (entry) {
      const [key, parse] = entry;
      if (!Object.hasOwn(this, key)) Object.assign(this, { [key]: value === null ? undefined : parse(value) });
    } else this.#scheduleUpdate();
  }

  connectedCallback() {
    if (this.#view) return;
    // Recover values written before the browser upgraded this element.
    for (const key of this.#valuesBeforeUpgrade()) {
      const value = this[key];
      Reflect.deleteProperty(this, key);
      Object.assign(this, { [key]: value });
    }
    this.#uncontrolledCollapsedGroupIds ??= this.defaultCollapsedGroupIds ?? [];
    this.#mount();
  }

  #mount() {
    this.#updatePending = false;
    const model = createModel(this.#options(), this.#expanded);
    const view = new TimetableView(this.ownerDocument, `et-wc-instructions-${++nextId}`);
    const state: Interaction = {
      item: null,
      pinned: null,
      range: null,
      external: null,
      column: { resizing: null, reordering: null, liveText: "" },
      live: "",
    };
    const edits = controllers(model, this.#refs, state, () => this.#schedulePaint());
    const virtual = createVirtualWindowController(model.layout.rows, model.layout.columns.length, () => {
      this.#virtualDirty = true;
      this.#schedulePaint();
    });
    this.#model = model;
    this.#state = state;
    this.#controllers = edits;
    this.#virtual = virtual;
    this.#view = view;
    try {
      this.append(view.root, view.live);
      this.#bind(view.root);
      this.#commitStructure(model);
    } catch (error) {
      this.#unmount();
      throw error;
    }
  }

  #toggleCollapsedGroup = (groupId: string) => {
    const current = this.collapsedGroupIds ?? this.#uncontrolledCollapsedGroupIds ?? [];
    const next = current.includes(groupId) ? current.filter((id) => id !== groupId) : [...current, groupId];
    if (this.collapsedGroupIds === undefined) {
      this.#uncontrolledCollapsedGroupIds = next;
      this.#scheduleUpdate();
    }
    this.#model.props.onCollapsedGroupIdsChange?.(next);
  };

  #valuesBeforeUpgrade() {
    return [...new Set(optionKeys)].filter((key) => Object.hasOwn(this, key));
  }

  disconnectedCallback() {
    this.#unmount();
  }

  #unmount() {
    this.#updatePending = false;
    const view = this.#view;
    if (!view) return;
    this.#view = null;
    this.#events?.abort();
    this.#events = null;
    this.#controllers.destroy();
    this.#stopSticky?.();
    this.#stopVirtual?.();
    this.#stopSticky = undefined;
    this.#stopVirtual = undefined;
    this.#hover = null;
    this.#hoveredPinned = null;
    this.#focused = null;
    this.#expandedFocusRow = null;
    this.#virtualDirty = false;
    this.#scrollPreview = "";
    view.root.remove();
    view.live.remove();
  }

  refresh() {
    this.#updatePending = false;
    const view = this.#view;
    if (!view) {
      if (this.isConnected) this.#mount();
      return;
    }
    const oldTarget = this.ownerDocument.activeElement;
    const restore = oldTarget instanceof HTMLElement && view.root.contains(oldTarget);
    const card = restore ? oldTarget.closest<HTMLElement>(".et-card") : null;
    const headerId = restore ? oldTarget.closest<HTMLElement>(".et-header")?.dataset.column : undefined;
    const model = createModel(this.#options(), this.#expanded);
    this.#model = model;
    this.#controllers.update(model);
    const expandedRow = this.#expandedFocusRow;
    this.#commitStructure(model);
    this.#expandedFocusRow = null;
    if (expandedRow !== null) {
      const target =
        view.setActive(model, this.#activePosition()) ??
        view.root.querySelector<HTMLElement>(`.et-cell[data-row="${expandedRow}"]`) ??
        view.root.querySelector<HTMLElement>(`.et-time[data-row="${expandedRow}"]`);
      if (target) {
        if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
        target.focus();
        return;
      }
    }
    const pending = this.#controllers.item.pendingFocus.current;
    if (pending) {
      this.#controllers.item.pendingFocus.current = null;
      if (this.#focusItem(pending.id, pending.carriedOver)) return;
    }
    const pinned = this.#controllers.pinned.pendingFocus.current ?? card?.dataset.pinnedItem;
    if (pinned !== undefined && pinned !== null) {
      this.#controllers.pinned.pendingFocus.current = null;
      const target = view.root.querySelector<HTMLElement>(`[data-pinned-item="${CSS.escape(pinned)}"]`);
      if (target) {
        target.focus({ preventScroll: true });
        return;
      }
    }
    if (!restore) return;
    if (headerId !== undefined) {
      const header = view.root.querySelector<HTMLElement>(`.et-header[data-column="${CSS.escape(headerId)}"]`);
      const selector = [".et-col-resize-handle", ".et-header-button", ".et-header-collapse-btn"].find((selector) =>
        oldTarget.matches(selector),
      );
      const target = selector ? header?.querySelector<HTMLElement>(selector) : header;
      if (target) {
        target.focus({ preventScroll: true });
        return;
      }
    }
    if (card?.dataset.item && this.#focusItem(card.dataset.item, undefined, true)) return;
    view.setActive(model, this.#activePosition())?.focus({ preventScroll: true });
  }

  #scheduleUpdate() {
    if (this.#updatePending || !this.isConnected) return;
    this.#updatePending = true;
    queueMicrotask(() => {
      if (this.#updatePending) this.refresh();
    });
  }

  #schedulePaint() {
    if (this.#paintPending || !this.#view) return;
    this.#paintPending = true;
    queueMicrotask(() => {
      this.#paintPending = false;
      this.#paint();
    });
  }

  #refs = () => ({
    root: this.#view?.root ?? null,
    corner: this.#view?.corner ?? null,
    probe: this.#view?.probe ?? null,
  });

  #commitStructure(model: Model) {
    const view = this.#view as TimetableView;
    this.#stopSticky?.();
    const editable = this.#controllers.editable(model);
    const instructions =
      this.#controllers.item.getInstructions() ||
      (this.#controllers.item.isEditable() || this.#controllers.pinned.isEditable()
        ? (model.props.getDragMessage ?? model.messages.dragMessage)({
            type: "instructions",
            kind: "move",
            item: null,
            candidate: null,
            allowed: true,
            column: undefined,
            label: "",
          })
        : "");
    view.renderStructure(model, this.ariaLabel, instructions, editable, this.#toggleCollapsedGroup);
    this.#virtual.syncData(
      model.layout.rows,
      model.layout.columns.length,
      model.customWidths,
      model.collapsed.hiddenRows,
    );
    this.#paint();
    const headers = observeStickyHeaders(view.root, model.layout.headerRowCount, model.pinned !== null);
    this.#stopSticky = headers;
    const columns = observeStickyColumns(view.root, model.layout.columns);
    this.#stopSticky = () => {
      headers();
      columns();
    };
    if (model.virtual) {
      if (!this.#stopVirtual) this.#stopVirtual = this.#virtual.attach(this.#refs);
      this.#virtual.recomputeWindow(this.#refs());
    } else if (this.#stopVirtual) {
      this.#stopVirtual();
      this.#stopVirtual = undefined;
    }
    if (this.#hoveredPinned !== null && !model.pinnedItems.has(this.#hoveredPinned)) this.#setHover(this.#hover);
    if (this.#hover && !model.items.has(this.#hover.item.id)) this.#setHover(null);
  }

  #activePosition() {
    const model = this.#model;
    return model.interactive
      ? clampPosition(this.#position ?? { row: model.now?.row ?? 0, column: 0, index: 0 }, model.shape)
      : null;
  }

  #paint() {
    const view = this.#view;
    if (!view) return;
    const { item, pinned } = this.#state;
    const origin = item ? { row: item.placement.row, column: item.placement.columnIndex, index: 0 } : null;
    const model = this.#model;
    const active = this.#activePosition();
    const changed = view.renderWindow(
      model,
      this.#virtual.getSnapshot(),
      active ?? (this.#expandedFocusRow === null ? null : { row: this.#expandedFocusRow, column: 0, index: 0 }),
      origin,
      model.props.findInPage,
      this.#selectCard,
      (key, row) => {
        this.#expanded.add(key);
        this.#expandedFocusRow = row;
        this.#position = { row, column: 0, index: 0 };
        this.#scheduleUpdate();
      },
    );
    view.setActive(model, active);
    this.#syncLinked();
    view.renderInteraction(model, this.#state, this.#controllers.editable(model));
    const measure = changed || this.#virtualDirty || this.#state.column.resizing;
    this.#virtualDirty = false;
    if (model.virtual && measure) this.#virtual.afterCommit(this.#refs());
    const target = item?.via === "keyboard" ? item.target : pinned?.via === "keyboard" ? pinned.schedule : null;
    const key = target
      ? `${target.row}:${"columnIndex" in target ? target.columnIndex : target.column}:${item?.pinnedTopColumn}`
      : "";
    if (key && key !== this.#scrollPreview) {
      scrollKeyboardDragPreviewIntoView(view.root, view.corner, view.root.querySelector("span.et-drop-label"));
    }
    this.#scrollPreview = key;
  }

  #bind(root: HTMLElement) {
    this.#events = new AbortController();
    const signal = this.#events.signal;
    const { item, pinned, range, column } = this.#controllers;
    root.addEventListener(
      "pointerdown",
      (event) => {
        column.onPointerDown(event);
        pinned.onPointerDown(event);
        item.onPointerDown(event);
        range.onPointerDown(event);
      },
      { signal },
    );
    root.addEventListener("keydown", this.#keydown, { signal });
    root.addEventListener(
      "keyup",
      (event) => {
        item.onKeyUp(event);
        pinned.onKeyUp(event);
        range.onKeyUp(event);
      },
      { signal },
    );
    root.addEventListener(
      "click",
      (event) => {
        if (column.onClickCapture(event)) return;
        if (item.shouldSuppressClick() || pinned.shouldSuppressClick() || range.shouldSuppressClick()) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
      { signal, capture: true },
    );
    root.addEventListener(
      "click",
      (event) => {
        if (
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          closest(event, ".et-cell") &&
          !closest(event, ".et-card")
        ) {
          this.#select("clear", null, null, event.detail === 0 ? "keyboard" : "pointer");
        }
      },
      { signal },
    );
    root.addEventListener(
      "contextmenu",
      (event) => {
        const card = closest(event, ".et-card[data-item]");
        const handler = this.#model.props.onItemContextMenu;
        if (!card || (!handler && !item.touchPress.current)) return;
        event.preventDefault();
        if (!item.touchPress.current && !item.contextFromKey()) {
          const found = item.cardPlacement(card);
          if (found)
            handler?.(found.item, found.placement, {
              anchor: card,
              point: { x: event.clientX, y: event.clientY },
              via: "pointer",
            });
        }
      },
      { signal },
    );
    root.addEventListener(
      "focusin",
      (event) => {
        const itemId = closest(event, ".et-card[data-item]")?.dataset.item;
        const pinnedId = closest(event, ".et-pinned-card")?.dataset.pinnedItem;
        this.#focused =
          itemId !== undefined
            ? { id: itemId, pinned: false }
            : pinnedId !== undefined
              ? { id: pinnedId, pinned: true }
              : null;
        const pos = parsePosition(closest(event, "[data-et-pos]")?.dataset.etPos);
        if (pos) {
          this.#position = pos;
          this.#view?.setActive(this.#model, pos);
        }
        this.#syncLinked();
      },
      { signal },
    );
    root.addEventListener(
      "focusout",
      (event) => {
        item.onBlur(event.target, event.relatedTarget, root);
        pinned.onBlur(event.target, event.relatedTarget, root);
        range.onBlur(event.target, event.relatedTarget);
        if (!(event.relatedTarget instanceof Node && root.contains(event.relatedTarget))) {
          this.#focused = null;
          this.#syncLinked();
        }
      },
      { signal },
    );
    const hover = (target: EventTarget | null) => {
      const { layout, items, placements } = this.#model;
      const card = target instanceof Element ? target.closest<HTMLElement>(".et-pinned-card") : null;
      const pinnedId = card && root.contains(card) ? (card.dataset.pinnedItem ?? null) : null;
      this.#setHover(resolveItemTarget(root, target, layout, items, placements.cardsByCell), pinnedId);
    };
    root.addEventListener(
      "pointerover",
      (event) => {
        if (event.pointerType !== "touch") hover(event.target);
      },
      { signal },
    );
    root.addEventListener(
      "pointerout",
      (event) => {
        if (event.pointerType !== "touch") hover(event.relatedTarget);
      },
      { signal },
    );
    root.addEventListener(
      "pointerleave",
      (event) => {
        if (event.pointerType !== "touch") this.#setHover(null);
      },
      { signal },
    );
    root.addEventListener(
      "dragstart",
      (event) => {
        if (this.#controllers.editable(this.#model)) event.preventDefault();
      },
      { signal },
    );
    root.addEventListener("dragover", this.#externalDrag, { signal });
    root.addEventListener("drop", this.#externalDrag, { signal });
    root.addEventListener(
      "dragleave",
      (event) => {
        if (!(event.relatedTarget instanceof Node && root.contains(event.relatedTarget))) {
          this.#state.external = null;
          this.#schedulePaint();
        }
      },
      { signal },
    );
  }

  #syncLinked() {
    const pinned = this.#hoveredPinned;
    const hovered = this.#hover?.item.id;
    const focused = this.#focused;
    if (pinned !== null) this.#view?.setLinked(this.#model, pinned, true);
    else this.#view?.setLinked(this.#model, hovered ?? focused?.id ?? null, hovered === undefined && focused?.pinned);
  }

  #setHover(next: HoveredItemTarget<TimetableItem> | null, pinned: string | null = null) {
    const changed = !sameHoveredTarget(this.#hover, next);
    if (!changed && this.#hoveredPinned === pinned) return;
    this.#hover = next;
    this.#hoveredPinned = pinned;
    this.#syncLinked();
    if (changed) this.#model.props.onItemHover?.(next?.item ?? null, next?.placement ?? null);
  }

  #externalDrag = (event: DragEvent) => {
    const { props, layout, disabled } = this.#model;
    if (!props.onExternalDrop || this.#state.item) return;
    const next = resolveExternalDrag(this.#refs().root, event.target, event.dataTransfer, {
      layout,
      ...disabled,
      externalDropDuration: props.externalDropDuration,
      canDropExternal: props.canDropExternal,
    });
    const over = event.type === "dragover";
    const preview = over ? (next?.state ?? null) : null;
    if (!sameExternalDragState(this.#state.external, preview)) {
      this.#state.external = preview;
      this.#schedulePaint();
    }
    if (!next) return;
    event.preventDefault();
    if (over && event.dataTransfer) event.dataTransfer.dropEffect = next.state.allowed ? "copy" : "none";
    if (!over && next.state.allowed) props.onExternalDrop(next.payload);
  };

  #select(
    action: "replace" | "toggle" | "range" | "clear" | "all",
    item: TimetableItem | null,
    placement: CardPlacement | null,
    via: SelectionChangeEvent<TimetableItem>["via"],
    additive = false,
  ) {
    const model = this.#model;
    if (!model.props.onSelectionChange) return;
    const result = computeNextSelection({
      currentIds: model.selectedIds,
      orderedIds: orderedItemIds(model.layout),
      action,
      targetId: item?.id,
      anchorId: this.#anchor,
      additive,
      item,
      placement,
      via,
    });
    this.#anchor = result.nextAnchorId;
    if (result.changed) model.props.onSelectionChange(result.selectedIds, result.event);
  }

  #selectCard = (event: MouseEvent, item: TimetableItem, placement: CardPlacement) => {
    if (!this.#model.props.onSelectionChange) return false;
    const modifier = event.ctrlKey || event.metaKey;
    this.#select(
      event.shiftKey ? "range" : modifier ? "toggle" : "replace",
      item,
      placement,
      event.detail === 0 ? "keyboard" : "pointer",
      modifier,
    );
    return event.shiftKey || modifier;
  };

  #keydown = (event: KeyboardEvent) => {
    const { item, pinned, range, column } = this.#controllers;
    if (column.onKeyDown(event) || pinned.onKeyDown(event) || item.onKeyDown(event) || range.onKeyDown(event)) return;
    item.pendingFocus.current = null;
    pinned.pendingFocus.current = null;
    const { props, selectedIds, collapsed, shape } = this.#model;
    const { key, ctrlKey, metaKey, altKey, shiftKey } = event;
    const modifier = ctrlKey || metaKey;
    const card = closest(event, ".et-card[data-item]");
    const found = card && item.cardPlacement(card);
    if (props.onSelectionChange && !altKey && !this.#state.item && !this.#state.pinned && !this.#state.range) {
      if (modifier && !shiftKey && key.toLowerCase() === "a") {
        event.preventDefault();
        this.#select("all", null, null, "keyboard");
        return;
      }
      if (!modifier && key === "Escape" && selectedIds.length) {
        event.preventDefault();
        this.#select("clear", null, null, "keyboard");
        return;
      }
      if (found && ((modifier && key === " ") || (shiftKey && key === "Enter"))) {
        event.preventDefault();
        this.#select(key === " " ? "toggle" : "range", found.item, found.placement, "keyboard", modifier);
        return;
      }
    }
    if (card && found && props.onItemContextMenu && (key === "ContextMenu" || (shiftKey && key === "F10"))) {
      event.preventDefault();
      item.markContextKey();
      props.onItemContextMenu(found.item, found.placement, { anchor: card, point: null, via: "keyboard" });
      return;
    }
    const from = parsePosition(closest(event, "[data-et-pos]")?.dataset.etPos);
    if (!from || (collapsed.byStartRow.has(from.row) && (key === "ArrowLeft" || key === "ArrowRight"))) return;
    const to = nextPosition(from, { key, ctrlKey, metaKey, rtl: isElementRtl(this.#refs().root) }, shape);
    if (to) {
      event.preventDefault();
      this.#focusPosition(to);
    }
  };

  #focusPosition(position: GridPosition, preventScroll = false) {
    this.#position = position;
    this.#paint();
    this.#view?.setActive(this.#model, this.#activePosition())?.focus({ preventScroll });
  }

  #focusItem(id: string, carriedOver = false, preventScroll = false): boolean {
    const model = this.#model;
    if (!model.cards) return false;
    const cards = model.layout.placements.filter(
      (entry): entry is CardPlacement => entry.kind === "card" && entry.itemId === id,
    );
    const card = cards.find((entry) => entry.carriedOver === carriedOver) ?? cards[0];
    if (!card) return false;
    const line = model.placements.cardsByCell.get(`${card.row}:${card.columnIndex}`)?.indexOf(card) ?? 0;
    this.#focusPosition({ row: card.row, column: card.columnIndex, index: Number(model.cells) + line }, preventScroll);
    return true;
  }

  focusItem(id: string): boolean {
    if (this.#updatePending) this.refresh();
    return this.#view ? this.#focusItem(id) : false;
  }

  #scroll(row: number, options?: Viewport): boolean {
    const { root, corner } = this.#refs();
    return scrollToRow(root, corner, row, this.#model.layout.rows.length, this.#virtual.rowBox, options);
  }

  scrollToTime(time: TimeInput, options?: Viewport): boolean {
    if (this.#updatePending) this.refresh();
    if (!this.#view) return false;
    const { layout, adapter, collapsed } = this.#model;
    const row = findRowForTime(layout.rows, time, adapter.parseTime);
    return row >= 0 && this.#scroll(collapsed.ownerByRow.get(row) ?? row, options);
  }

  scrollToNow(options?: Viewport): boolean {
    if (this.#updatePending) this.refresh();
    return Boolean(this.#view && this.#model.now && this.#scroll(this.#model.now.row, options));
  }

  scrollToColumn(columnId: string, options?: Pick<ScrollToOptions, "inline" | "behavior">): boolean {
    if (this.#updatePending) this.refresh();
    const { root, corner } = this.#refs();
    return scrollColumn(root, corner, columnId, options);
  }
}

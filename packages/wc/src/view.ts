import {
  type CardPlacement,
  type CellInfo,
  type ColumnHeaderMeta,
  collapsedRangeKey,
  composeCellDisabled,
  computeCollapsedRanges,
  computeLayout,
  computeNowIndicator,
  DEFAULT_COLUMN_RESIZE_MIN,
  findReorderableSiblings,
  getGroupId,
  groupPinnedTopItems,
  type HeaderCell,
  type ItemActionInfo,
  type LeafColumn,
  type PinnedTopItem,
  type Row,
  resolveBackgroundRanges,
  resolveMessages,
  resolveTimeAdapter,
  type TimetableItem,
} from "@blueheart0/elastic-timetable";
import {
  bodyRowTracks,
  buildFindRowEntries,
  buildGridColumnStyles,
  type ColumnEditSnapshot,
  computeCardCapabilities,
  computeColumnHeaderMeta,
  computeDragPreview,
  computePinnedColumnEdges,
  computeRowsToRender,
  defaultGetCellLabel,
  defaultGetItemText,
  type EditSession,
  type ExternalDragState,
  type GridPosition,
  type GridShape,
  indexPlacements,
  normalizeSelectedIds,
  PAGE_ROWS,
  type PinnedEditSession,
  pinnedColumnClassNames,
  positionKey,
  type RangeSelectSession,
  type ReorderPreview,
  shouldVirtualize,
  targetCount,
  timeRange,
  type VirtualWindowSnapshot,
} from "@blueheart0/elastic-timetable/dom";
import type { Options } from "./options.js";

export function createModel(props: Options, expandedKeys: ReadonlySet<string>) {
  const adapter = resolveTimeAdapter(props.timeAdapter);
  const messages = resolveMessages(props.messages);
  const layoutOptions = {
    start: props.start,
    end: props.end,
    step: props.step,
    mode: props.mode,
    minLines: props.minLines,
    parseTime: adapter.parseTime,
    ...(props.maxBarLanes === undefined ? {} : { maxBarLanes: props.maxBarLanes }),
    ...(props.nextDayColumn === undefined ? {} : { nextDayColumn: props.nextDayColumn }),
    collapsedGroupIds: props.collapsedGroupIds ?? [],
  };
  const layout = computeLayout(props.items, props.columns, layoutOptions);
  const ranges = resolveBackgroundRanges(props.backgroundRanges, layout, adapter.parseTime);
  const disabled = composeCellDisabled(props.isCellDisabled, ranges.disabledCellReasons);
  const now = computeNowIndicator(layout.rows, props.now, adapter.parseTime);
  const collapsed = computeCollapsedRanges(layout, {
    collapseEmptyRanges: props.collapseEmptyRanges,
    backgroundRanges: ranges.bands,
    nowRow: now?.row ?? -1,
    expandedKeys,
  });
  const placements = indexPlacements(layout);
  const pinned = props.pinnedTopItems ? groupPinnedTopItems(props.pinnedTopItems, layout.columns) : null;
  const movable = Boolean(props.onItemMove || props.onItemsMove || (pinned && props.onItemMoveToPinnedTop));
  const cards = Boolean(
    movable ||
      props.onItemResize ||
      props.onItemReorder ||
      props.onItemClick ||
      props.onItemDoubleClick ||
      props.onItemContextMenu ||
      props.onSelectionChange,
  );
  const cells = Boolean(props.onCellClick || props.onCellDoubleClick);
  const interactive = cells || cards || Boolean(props.onRangeSelect);
  const shape: GridShape = {
    rowCount: layout.rows.length,
    columnCount: layout.columns.length,
    pageSize: PAGE_ROWS,
    isHiddenRow: (row) => collapsed.hiddenRows.has(row),
    targets: (row, column) =>
      collapsed.byStartRow.has(row)
        ? 1
        : targetCount(placements.cardsByCell.get(`${row}:${column}`)?.length ?? 0, cells, cards),
  };
  return {
    props,
    adapter,
    messages,
    layout,
    ranges,
    disabled,
    now,
    collapsed,
    placements,
    pinned,
    movable,
    cards,
    cells,
    interactive,
    shape,
    items: new Map(props.items.map((item) => [item.id, item])),
    pinnedItems: new Map(props.pinnedTopItems?.map((item) => [item.id, item])),
    selectedIds: normalizeSelectedIds(props.selectedIds),
    headerMeta: computeColumnHeaderMeta(layout),
    pinEdges: computePinnedColumnEdges(layout.columns),
    virtual: shouldVirtualize(props.virtualize, layout.rows.length, layout.columns.length, props.virtualizeThreshold),
    customWidths: layout.columns.some((column) => column.width !== undefined || column.minWidth !== undefined),
    resizeColumns: Boolean(props.onColumnResize && (props.resizableColumns ?? true)),
    topRows: layout.headerRowCount + Number(pinned !== null),
    guardOptions: {
      ...layoutOptions,
      ...disabled,
      columns: props.columns,
      canDropItem: props.canDropItem,
      canDropItems: props.canDropItems,
    },
  };
}

export type Model = ReturnType<typeof createModel>;
export interface Interaction {
  item: EditSession<TimetableItem> | null;
  pinned: PinnedEditSession<PinnedTopItem> | null;
  range: RangeSelectSession | null;
  external: ExternalDragState | null;
  column: ColumnEditSnapshot;
  live: string;
}

type Attribute = string | number | undefined | null | false;
type Content = string | Node | null | undefined;
const classes = (...parts: (string | false | undefined | null)[]) => parts.filter(Boolean).join(" ");
const columnTrack = (index: number) => index + 2;
const emptyMeta: ColumnHeaderMeta = { barLanes: 0, hiddenBars: 0, itemCount: 0, totalMinutes: 0, occupancy: 0 };

function append(node: HTMLElement, children: readonly Content[]) {
  for (const child of children) {
    if (typeof child === "string") {
      const text = node.ownerDocument.createTextNode("");
      text.textContent = child;
      node.appendChild(text);
    } else if (child) node.appendChild(child);
  }
}

function attributes(node: HTMLElement, attrs: Record<string, Attribute>) {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) node.removeAttribute(key);
    else node.setAttribute(key, String(value));
  }
}

export function actionInfo(event: MouseEvent, anchor: HTMLElement): ItemActionInfo {
  return event.detail === 0
    ? { anchor, point: null, via: "keyboard" }
    : { anchor, point: { x: event.clientX, y: event.clientY }, via: "pointer" };
}

export class TimetableView {
  readonly root: HTMLDivElement;
  readonly live: HTMLDivElement;
  readonly #instructions: HTMLDivElement;
  readonly #status: HTMLDivElement;
  readonly #bodyEnd: Comment;
  readonly #rows = new Map<number, { node: HTMLElement; cells: Map<number, HTMLElement> }>();
  #decorations: HTMLElement[] = [];
  #previews: HTMLElement[] = [];
  #windowKey = "";
  #tracks = "";
  #active: HTMLElement | null = null;
  #columnWidth = "";
  corner: HTMLElement | null = null;
  probe: HTMLElement | null = null;

  constructor(
    readonly document: Document,
    readonly instructionsId: string,
  ) {
    this.root = this.#node("div");
    this.#status = this.#node("div", undefined, { role: "status", "aria-live": "polite", "aria-atomic": "true" });
    this.#instructions = this.#node("div", undefined, { id: instructionsId });
    this.live = this.#node("div", "et-sr-only", {}, this.#status, this.#instructions);
    this.#bodyEnd = document.createComment("body rows");
  }

  #node<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className?: string,
    attrs: Record<string, Attribute> = {},
    ...content: Content[]
  ): HTMLElementTagNameMap[K] {
    const node = this.document.createElement(tag);
    if (className) node.className = className;
    attributes(node, attrs);
    append(node, content);
    return node;
  }

  #place<T extends HTMLElement>(node: T, row: string | number, column?: string | number): T {
    node.style.gridRow = String(row);
    if (column !== undefined) node.style.gridColumn = String(column);
    return node;
  }

  #pin(node: HTMLElement, pin: LeafColumn["pinned"], start: number, end = start) {
    if (pin === "start") node.style.insetInlineStart = `var(--_et-pin-start-${start}, var(--_et-time-width))`;
    if (pin === "end") node.style.insetInlineEnd = `var(--_et-pin-end-${end}, 0px)`;
  }

  #pinClasses(model: Model, pin: LeafColumn["pinned"], start: number, end = start) {
    return pinnedColumnClassNames(pin, end === model.pinEdges.startEdgeIndex, start === model.pinEdges.endEdgeIndex);
  }

  #row(index: number, extra?: string) {
    return this.#node("div", classes("et-row", extra), { role: "row", "aria-rowindex": index });
  }

  #list<T>(entries: readonly T[], render: (entry: T, index: number) => HTMLElement) {
    if (!entries.length) return null;
    return this.#node(
      "div",
      "et-card-list",
      { role: "list" },
      ...entries.map((entry, index) =>
        this.#node(
          "div",
          "et-card-item",
          { role: "listitem", "aria-posinset": index + 1, "aria-setsize": entries.length },
          render(entry, index),
        ),
      ),
    );
  }

  renderStructure(
    model: Model,
    ariaLabel: string | null,
    instructions: string,
    editable: boolean,
    onCollapsedGroupToggle: (groupId: string) => void,
  ) {
    const { props, layout, interactive, topRows, virtual, messages } = model;
    const headerRows = Array.from({ length: layout.headerRowCount }, (_, level) => this.#row(level + 1));
    this.corner = this.#place(
      this.#node(
        "div",
        "et-corner",
        {
          role: "columnheader",
          "aria-colindex": 1,
          "aria-rowspan": layout.headerRowCount > 1 ? layout.headerRowCount : undefined,
        },
        this.#node("span", "et-sr-only", {}, props.timeColumnLabel ?? messages.timeColumnLabel),
      ),
      `1 / span ${layout.headerRowCount}`,
      1,
    );
    headerRows[0]?.append(this.corner);
    for (const cell of layout.header)
      headerRows[cell.headerRow]?.append(this.#header(model, cell, onCollapsedGroupToggle));
    const footer = props.renderColumnFooter ? this.#footer(model, props.renderColumnFooter) : null;
    this.probe = virtual ? this.#node("div", "et-probe", { "aria-hidden": "true" }) : null;
    this.root.replaceChildren(
      ...headerRows,
      ...(model.pinned ? [this.#pinned(model, model.pinned.itemsByColumn)] : []),
      this.#bodyEnd,
    );
    append(this.root, [footer, this.probe]);
    attributes(this.root, {
      role: interactive ? "grid" : "table",
      "aria-label": ariaLabel ?? messages.tableLabel,
      "aria-multiselectable": interactive && props.onSelectionChange ? "true" : undefined,
      "aria-rowcount": topRows + layout.rows.length + Number(Boolean(footer)),
      "aria-colcount": layout.columns.length + 1,
    });
    this.live.hidden = !editable;
    this.#instructions.textContent = instructions;
    this.#rows.clear();
    this.#decorations = [];
    this.#previews = [];
    this.#windowKey = "";
    this.#tracks = "";
    this.#active = null;
    this.#columnWidth = "";
  }

  #header(model: Model, cell: HeaderCell, onCollapsedGroupToggle: (groupId: string) => void) {
    const { props, layout, messages } = model;
    const meta = model.headerMeta.get(cell.id) ?? emptyMeta;
    const end = cell.columnStart + cell.columnSpan - 1;
    const reorderable =
      cell.isLeaf &&
      Boolean(props.onColumnReorder) &&
      (findReorderableSiblings(layout.columns, cell.id)?.siblings.length ?? 0) > 1;
    const isCollapsible = cell.collapsible;
    const isCollapsed = cell.collapsed;
    const headerClasses = classes(
      "et-header",
      cell.isLeaf ? "et-header--leaf" : "et-header--group",
      cell.pinned && `et-header--pinned-${cell.pinned}`,
      ...this.#pinClasses(model, cell.pinned, cell.columnStart, end),
      Boolean(props.onHeaderClick) && "et-header--clickable",
      reorderable && "et-header--reorderable",
      isCollapsible && "et-header--collapsible",
      isCollapsed && "et-header--collapsed-group",
    );
    const node = this.#place(
      this.#node("div", headerClasses, {
        role: "columnheader",
        "data-column": cell.id,
        "data-pinned": cell.pinned,
        "data-collapsed-group": isCollapsed ? "true" : undefined,
        "data-et-col-index": cell.isLeaf ? cell.columnStart : undefined,
        "data-et-col-reorder": reorderable ? cell.id : undefined,
        "data-et-header-row": layout.headerRowCount > 1 && cell.rowSpan === 1 ? cell.headerRow : undefined,
        tabindex: reorderable && !props.onHeaderClick ? 0 : undefined,
        "aria-colindex": columnTrack(cell.columnStart),
        "aria-colspan": cell.columnSpan > 1 ? cell.columnSpan : undefined,
        "aria-rowspan": cell.rowSpan > 1 ? cell.rowSpan : undefined,
      }),
      `${cell.headerRow + 1} / span ${cell.rowSpan}`,
      `${columnTrack(cell.columnStart)} / span ${cell.columnSpan}`,
    );
    if (cell.headerRow > 0) node.style.top = `var(--_et-header-top-${cell.headerRow}, 0px)`;
    this.#pin(node, cell.pinned, cell.columnStart, end);
    const content = props.renderColumnHeader ? [props.renderColumnHeader(cell, meta)] : [cell.label];
    if (!props.renderColumnHeader && cell.isLeaf && meta.hiddenBars > 0) {
      const label = messages.hiddenBarsLabel(meta.hiddenBars);
      content.push(
        this.#node(
          "span",
          "et-header-badge",
          { "data-hidden-bars": meta.hiddenBars, title: label },
          this.#node("span", undefined, { "aria-hidden": "true" }, `+${meta.hiddenBars}`),
          this.#node("span", "et-sr-only", {}, ` (${label})`),
        ),
      );
    }
    const click = props.onHeaderClick;
    const headerBody = isCollapsible ? this.#node("span", "et-header-collapse") : node;
    if (click) {
      const button = this.#node("button", "et-header-button", { type: "button" }, ...content);
      button.onclick = (event) => click(cell, { ...actionInfo(event, button), meta });
      headerBody.append(button);
    } else {
      append(headerBody, content);
    }
    if (isCollapsible) {
      const collapseButton = this.#node("button", "et-header-collapse-btn", {
        type: "button",
        "aria-expanded": String(!isCollapsed),
        "aria-label": isCollapsed
          ? messages.expandGroupLabel(cell.label, cell.collapsedChildCount ?? 0)
          : messages.collapseGroupLabel(cell.label),
      });
      collapseButton.onclick = () => onCollapsedGroupToggle(cell.id);
      headerBody.append(collapseButton);
      if (isCollapsed) {
        headerBody.append(
          this.#node(
            "span",
            "et-header-collapse-count",
            { "aria-hidden": "true" },
            String(cell.collapsedChildCount ?? 0),
          ),
        );
      }
      node.append(headerBody);
    }
    if (cell.isLeaf && model.resizeColumns) {
      const leafCol = layout.columns[cell.columnStart];
      const colValNow = typeof leafCol?.width === "number" ? Math.round(leafCol.width) : 144;
      node.append(
        this.#node("span", "et-col-resize-handle", {
          "data-et-col-resize": cell.id,
          role: "separator",
          "aria-orientation": "vertical",
          "aria-label": messages.resizeColumnLabel(cell.label),
          "aria-valuemin": String(
            typeof leafCol?.minWidth === "number"
              ? Math.max(1, Math.round(leafCol.minWidth))
              : DEFAULT_COLUMN_RESIZE_MIN,
          ),
          "aria-valuenow": String(colValNow),
          "aria-valuemax": String(Math.max(1200, colValNow)),
          tabindex: 0,
        }),
      );
    }
    return node;
  }

  #pinned(model: Model, byColumn: ReadonlyMap<string, readonly PinnedTopItem[]>) {
    const { props, layout, messages, interactive, topRows } = model;
    const row = this.#row(topRows, "et-row--pinned-top");
    row.append(
      this.#place(
        this.#node(
          "div",
          "et-pinned-label",
          {
            role: "rowheader",
            "aria-colindex": 1,
          },
          props.pinnedTopLabel ?? messages.pinnedTopLabel,
        ),
        topRows,
        1,
      ),
    );
    const editable = Boolean(props.onPinnedTopItemSchedule || props.onPinnedTopItemMove);
    const button = editable || Boolean(props.onPinnedTopItemClick || props.onPinnedTopItemDoubleClick);
    for (const column of layout.columns) {
      const { index, pinned, id } = column;
      const cell = this.#place(
        this.#node(
          "div",
          classes(
            "et-pinned-cell",
            pinned && `et-pinned-cell--pinned-${pinned}`,
            ...this.#pinClasses(model, pinned, index),
          ),
          {
            role: interactive ? "gridcell" : "cell",
            "aria-colindex": columnTrack(index),
            "data-pinned-column": id,
            "data-pinned": pinned,
          },
          props.onPinnedTopCellClick
            ? Object.assign(
                this.#node("button", "et-cell-hit", {
                  type: "button",
                  "aria-label": `${props.pinnedTopLabel ?? messages.pinnedTopLabel}, ${column.label}`,
                }),
                { onclick: () => props.onPinnedTopCellClick?.(column) },
              )
            : null,
          this.#list(byColumn.get(id) ?? [], (item, itemIndex) => {
            const grouped = getGroupId(item) !== undefined;
            const card = this.#node(
              button ? "button" : "div",
              classes(
                "et-card et-pinned-card",
                props.activeItemId === item.id && "et-card--active",
                props.pinnedTopItemClassName?.(item),
              ),
              {
                type: button ? "button" : undefined,
                tabindex: !button && grouped ? 0 : undefined,
                "data-pinned-item": item.id,
                "data-et-pinned-draggable": editable ? "" : undefined,
                "aria-describedby": editable ? this.instructionsId : undefined,
              },
              props.renderPinnedTopItem
                ? props.renderPinnedTopItem({ item, column, index: itemIndex })
                : defaultGetItemText(item),
            );
            if (props.onPinnedTopItemClick)
              card.onclick = (event) => props.onPinnedTopItemClick?.(item, actionInfo(event, card));
            if (props.onPinnedTopItemDoubleClick)
              card.ondblclick = (event) => props.onPinnedTopItemDoubleClick?.(item, actionInfo(event, card));
            return card;
          }),
        ),
        topRows,
        columnTrack(index),
      );
      this.#pin(cell, pinned, index);
      row.append(cell);
    }
    return row;
  }

  #footer(model: Model, render: NonNullable<Options["renderColumnFooter"]>) {
    const { props, layout, messages, interactive, topRows } = model;
    const index = topRows + layout.rows.length + 1;
    const row = this.#row(index, "et-row--footer");
    row.append(
      this.#place(
        this.#node(
          "div",
          "et-footer-label",
          { role: "rowheader", "aria-colindex": 1 },
          props.columnFooterLabel ?? this.#node("span", "et-sr-only", {}, messages.columnFooterLabel),
        ),
        index,
        1,
      ),
    );
    for (const column of layout.columns) {
      const { index: col, pinned, id } = column;
      const cell = this.#place(
        this.#node(
          "div",
          classes(
            "et-footer-cell",
            pinned && `et-footer-cell--pinned-${pinned}`,
            ...this.#pinClasses(model, pinned, col),
          ),
          {
            role: interactive ? "gridcell" : "cell",
            "aria-colindex": columnTrack(col),
            "data-footer-column": id,
            "data-pinned": pinned,
          },
          render(column, model.headerMeta.get(id) ?? emptyMeta),
        ),
        index,
        columnTrack(col),
      );
      this.#pin(cell, pinned, col);
      row.append(cell);
    }
    return row;
  }

  #bodyCell(
    model: Model,
    row: Row,
    column: LeafColumn,
    selected: ReadonlySet<string>,
    select: (event: MouseEvent, item: TimetableItem, placement: CardPlacement) => boolean,
  ) {
    const { props, layout, adapter, now, interactive } = model;
    const { index, pinned, id } = column;
    const current = now?.row === row.index;
    const info: CellInfo = { column: id, row: row.index, start: row.start, end: row.end };
    const disabled = model.disabled.isCellDisabled?.(info, column) ?? false;
    const placements = model.placements.cardsByCell.get(`${row.index}:${index}`) ?? [];
    const focusSelf = interactive && targetCount(placements.length, model.cells, model.cards) === 0;
    const node = this.#place(
      this.#node(
        "div",
        classes(
          "et-cell",
          pinned && `et-cell--pinned-${pinned}`,
          ...this.#pinClasses(model, pinned, index),
          column.isCollapsedGroup && "et-cell--collapsed-group",
          current && props.nowIndicator === "row" && "et-cell--now",
          disabled && "et-cell--disabled",
          props.cellClassName?.(info, column),
        ),
        {
          role: interactive ? "gridcell" : "cell",
          "aria-colindex": columnTrack(index),
          "data-column": id,
          "data-row": row.index,
          "data-pinned": pinned,
          "aria-disabled": disabled ? "true" : undefined,
          "aria-current": current ? "time" : undefined,
          "data-disabled": disabled ? "" : undefined,
          "data-et-pos": focusSelf ? positionKey(row.index, index, 0) : undefined,
          tabindex: focusSelf ? -1 : undefined,
        },
      ),
      model.topRows + row.index + 1,
      columnTrack(index),
    );
    node.style.setProperty("--et-lines", String(row.lines));
    node.style.setProperty("--et-bar-lanes", String(layout.barLanes[id] ?? 0));
    this.#pin(node, pinned, index);
    if (model.cells) {
      const button = this.#node("button", "et-cell-hit", {
        type: "button",
        "aria-label": props.getCellLabel?.(info, column) ?? defaultGetCellLabel(info, column, adapter.formatTime),
        "aria-disabled": disabled ? "true" : undefined,
        tabindex: -1,
        "data-et-pos": positionKey(row.index, index, 0),
      });
      if (!disabled) {
        button.onclick = () => props.onCellClick?.(info);
        button.ondblclick = () => props.onCellDoubleClick?.(info);
      }
      node.append(button);
    }
    append(node, [
      this.#list(placements, (placement, line) => {
        const item = model.items.get(placement.itemId) as TimetableItem;
        const isSelected = selected.has(item.id);
        const { canMove, canReorder, canResizeStart, canResizeEnd } = computeCardCapabilities(
          placement,
          item,
          model.movable,
          Boolean(props.onItemResize),
          props.resizeEdges,
          props.canDragItem,
          Boolean(props.onItemReorder),
          placements.length,
        );
        const { bufferBefore, bufferAfter } = placement;
        const card = this.#node(
          model.cards ? "button" : "div",
          classes(
            "et-card",
            !placement.isFirst && "et-card--continued",
            !placement.isLast && "et-card--continues",
            props.activeItemId === item.id && "et-card--active",
            isSelected && "et-card--selected",
            canResizeStart && canResizeEnd && "et-card--resize-both",
            props.itemClassName?.(item),
          ),
          {
            type: model.cards ? "button" : undefined,
            "data-item": item.id,
            "data-line": placement.line,
            "data-selected": isSelected ? "" : undefined,
            "data-et-draggable": canMove || canReorder ? "" : undefined,
            "data-buffer-before": bufferBefore,
            "data-buffer-after": bufferAfter,
            "aria-pressed":
              model.cards && (props.selectedIds !== undefined || props.onSelectionChange)
                ? String(isSelected)
                : undefined,
            "aria-describedby":
              canMove || canReorder || canResizeStart || canResizeEnd ? this.instructionsId : undefined,
            tabindex: model.cards ? -1 : undefined,
            "data-et-pos": model.cards ? positionKey(row.index, index, Number(model.cells) + line) : undefined,
          },
          canResizeStart ? this.#resizeHandle("start") : null,
          bufferBefore === undefined
            ? null
            : this.#node(
                "span",
                "et-card-buffer et-card-buffer--before",
                { "aria-hidden": "true" },
                `-${bufferBefore}m`,
              ),
          this.#node("span", "et-sr-only", {}, `${timeRange(item, adapter.formatTimeRange, adapter.parseTime)} `),
          props.renderItem ? props.renderItem({ item, placement }) : defaultGetItemText(item),
          bufferAfter === undefined
            ? null
            : this.#node("span", "et-card-buffer et-card-buffer--after", { "aria-hidden": "true" }, `+${bufferAfter}m`),
          bufferBefore === undefined
            ? null
            : this.#node("span", "et-sr-only", {}, ` Buffer before: ${bufferBefore} min.`),
          bufferAfter === undefined ? null : this.#node("span", "et-sr-only", {}, ` Buffer after: ${bufferAfter} min.`),
          canResizeEnd ? this.#resizeHandle("end") : null,
        );
        if (model.cards) {
          card.onclick = (event) => {
            if (!select(event, item, placement)) props.onItemClick?.(item, placement, actionInfo(event, card));
          };
          card.ondblclick = (event) => {
            if (!(event.target instanceof Element && event.target.closest("[data-et-resize]"))) {
              props.onItemDoubleClick?.(item, placement, actionInfo(event, card));
            }
          };
        }
        return card;
      }),
    ]);
    return node;
  }

  #resizeHandle(edge: "start" | "end") {
    return this.#node("span", `et-resize-handle et-resize-handle--${edge}`, {
      "data-et-resize": edge,
      "aria-hidden": "true",
    });
  }

  #collapsed(model: Model, row: Row, expand: (key: string, row: number) => void) {
    const summary = model.collapsed.byStartRow.get(row.index);
    if (!summary) return null;
    const index = model.topRows + row.index + 1;
    const key = collapsedRangeKey(summary.rowStart, summary.rowEnd);
    const node = this.#row(index, "et-row--collapsed");
    const toggle = this.#node(
      "button",
      "et-collapsed-toggle",
      {
        type: "button",
        "aria-expanded": "false",
        tabindex: model.interactive ? -1 : undefined,
        "data-et-pos": model.interactive ? positionKey(row.index, 0, 0) : undefined,
      },
      model.props.renderCollapsedRange
        ? model.props.renderCollapsedRange(summary)
        : model.messages.collapsedRangeLabel(summary, model.adapter.formatTimeRange),
    );
    toggle.onclick = () => {
      expand(key, row.index);
      model.props.onCollapsedRangeToggle?.(summary, true);
    };
    node.append(
      this.#place(
        this.#node(
          "div",
          "et-time et-time--collapsed",
          {
            role: "rowheader",
            "data-row": row.index,
            "aria-colindex": 1,
          },
          model.adapter.formatTimeRange(summary.start, summary.end),
        ),
        index,
        1,
      ),
      this.#place(
        this.#node(
          "div",
          "et-collapsed-cell",
          {
            role: model.interactive ? "gridcell" : "cell",
            "aria-colindex": 2,
            "aria-colspan": model.layout.columns.length,
            "data-collapsed-range": key,
          },
          toggle,
        ),
        index,
        "2 / -1",
      ),
    );
    return node;
  }

  renderWindow(
    model: Model,
    snapshot: VirtualWindowSnapshot,
    active: GridPosition | null,
    origin: GridPosition | null,
    find: boolean,
    select: (event: MouseEvent, item: TimetableItem, placement: CardPlacement) => boolean,
    expand: (key: string, row: number) => void,
  ) {
    const { layout, props, virtual, collapsed, adapter, placements, now, topRows } = model;
    const [first, last, firstCol, lastCol] = virtual
      ? snapshot.range
      : [0, layout.rows.length, 0, layout.columns.length];
    const tracks = virtual
      ? snapshot.tracks
      : bodyRowTracks(layout.rows, 0, layout.rows.length, undefined, collapsed.hiddenRows);
    const tracksChanged = tracks !== this.#tracks;
    if (tracksChanged) {
      this.root.style.gridTemplateRows = `repeat(${topRows}, auto) ${tracks}${props.renderColumnFooter ? " auto" : ""}`;
      this.#tracks = tracks;
    }
    const allCards = virtual && snapshot.contentVaries;
    const outside = (pos: GridPosition | null) =>
      pos && (pos.row < first || pos.row >= last || pos.column < firstCol || pos.column >= lastCol)
        ? `${pos.row}:${pos.column}`
        : "";
    const key = `${first}:${last}:${firstCol}:${lastCol}:${allCards}:${find}:${outside(active)}:${outside(origin)}`;
    if (key === this.#windowKey) return tracksChanged;
    this.#windowKey = key;
    const rows = computeRowsToRender(first, last, active?.row, origin?.row).filter(
      (row) => !collapsed.hiddenRows.has(row),
    );
    const retained = new Set(rows);
    for (const [index, row] of this.#rows) {
      if (retained.has(index)) continue;
      row.node.remove();
      this.#rows.delete(index);
    }
    const selected = new Set(model.selectedIds);
    const baseColumns = new Set(layout.columns.slice(firstCol, lastCol).map((column) => column.index));
    if (model.pinEdges.hasPinned) {
      for (const column of layout.columns) if (column.pinned) baseColumns.add(column.index);
    }
    let before: ChildNode = this.#bodyEnd;
    for (const index of rows.slice().reverse()) {
      const row = layout.rows[index];
      if (!row) continue;
      const gridRow = topRows + index + 1;
      let entry = this.#rows.get(index);
      if (!entry) {
        const isNow = now?.row === index;
        const node = this.#collapsed(model, row, expand) ?? this.#row(gridRow);
        if (!collapsed.byStartRow.has(index)) {
          node.append(
            this.#place(
              this.#node(
                "div",
                classes("et-time", isNow && "et-time--now"),
                {
                  role: "rowheader",
                  "data-row": index,
                  "aria-colindex": 1,
                  "aria-current": isNow ? "time" : undefined,
                },
                props.renderTime ? props.renderTime(row) : adapter.formatTime(row.start),
              ),
              gridRow,
              1,
            ),
          );
        }
        entry = { node, cells: new Map() };
        this.#rows.set(index, entry);
      }
      if (entry.node.nextSibling !== before) this.root.insertBefore(entry.node, before);
      before = entry.node;
      if (collapsed.byStartRow.has(index)) continue;
      const columns = new Set(baseColumns);
      if (active?.row === index) columns.add(active.column);
      if (origin?.row === index) columns.add(origin.column);
      if (allCards) {
        for (const card of placements.cardsByRow.get(index) ?? []) columns.add(card.columnIndex);
      }
      for (const [col, cell] of entry.cells) {
        if (columns.has(col)) continue;
        cell.remove();
        entry.cells.delete(col);
      }
      for (const gap of Array.from(entry.node.children).filter((child) => child.classList.contains("et-gap")))
        gap.remove();
      let previous = entry.node.firstChild as ChildNode;
      let nextColumn = 0;
      const gap = (end: number) => {
        if (end <= nextColumn) return;
        const span = end - nextColumn;
        const node = this.#place(
          this.#node("div", "et-gap", {
            role: model.interactive ? "gridcell" : "cell",
            "aria-colindex": columnTrack(nextColumn),
            "aria-colspan": span,
          }),
          gridRow,
          `${columnTrack(nextColumn)} / span ${span}`,
        );
        previous.after(node);
        previous = node;
      };
      for (const c of [...columns].sort((a, b) => a - b)) {
        const column = layout.columns[c];
        if (!column) continue;
        gap(c);
        let cell = entry.cells.get(column.index);
        if (!cell) {
          cell = this.#bodyCell(model, row, column, selected, select);
          entry.cells.set(column.index, cell);
          previous.after(cell);
        }
        previous = cell;
        nextColumn = column.index + 1;
      }
      gap(layout.columns.length);
    }
    for (const node of this.#decorations) node.remove();
    this.#decorations = [];
    const decorate = (node: HTMLElement) => this.#decorations.push(node);
    const overlap = (start: number, end: number, col: number) =>
      end >= first && start < last && (layout.columns[col]?.pinned || (col >= firstCol && col < lastCol));
    for (const band of model.ranges.bands) {
      if (!overlap(band.rowStart, band.rowEnd, band.columnIndex)) continue;
      const owner = collapsed.ownerByRow.get(band.rowStart);
      if (owner !== undefined && collapsed.ownerByRow.get(band.rowEnd) === owner) continue;
      decorate(
        this.#place(
          this.#node(
            "div",
            classes("et-bg-range", `et-bg-range--${band.kind}`, band.className),
            {
              "aria-hidden": "true",
              "data-range-kind": band.kind,
              "data-range-id": band.id,
            },
            band.label ? this.#node("span", "et-bg-range-label", {}, band.label) : null,
          ),
          `${topRows + band.rowStart + 1} / ${topRows + band.rowEnd + 2}`,
          columnTrack(band.columnIndex),
        ),
      );
    }
    for (const bar of placements.bars) {
      if (!overlap(bar.rowStart, bar.rowEnd, bar.columnIndex)) continue;
      const pin = layout.columns[bar.columnIndex]?.pinned;
      const item = model.items.get(bar.itemId) as TimetableItem;
      const node = this.#place(
        this.#node(
          "div",
          classes(
            "et-bar",
            pin && `et-bar--pinned-${pin}`,
            props.activeItemId === bar.itemId && "et-bar--active",
            selected.has(bar.itemId) && "et-bar--selected",
            props.itemClassName?.(item),
          ),
          { "aria-hidden": "true", "data-item": bar.itemId, "data-carried-over": bar.carriedOver ? "" : undefined },
        ),
        `${topRows + bar.rowStart + 1} / ${topRows + bar.rowEnd + 2}`,
        columnTrack(bar.columnIndex),
      );
      node.style.setProperty("--et-bar-lane", String(bar.lane));
      if (pin === "start")
        node.style.setProperty("--et-pin-offset", `var(--_et-pin-start-${bar.columnIndex}, var(--_et-time-width))`);
      if (pin === "end") {
        node.style.setProperty("--et-pin-offset", `var(--_et-pin-end-${bar.columnIndex}, 0px)`);
        node.style.setProperty(
          "--et-pin-width",
          `var(--_et-col-width-${bar.columnIndex}, var(--_et-column-min-width))`,
        );
      }
      decorate(node);
    }
    if (props.nowIndicator === "line" && now && retained.has(now.row)) {
      const line = this.#place(
        this.#node("div", "et-now-line", { "aria-hidden": "true", "data-now-row": now.row }),
        topRows + now.row + 1,
      );
      line.style.setProperty("--et-now-offset", `${(now.offset * 100).toFixed(4)}%`);
      decorate(line);
    }
    if (virtual && find) {
      const entries = buildFindRowEntries(
        layout,
        first,
        last,
        firstCol,
        lastCol,
        allCards,
        placements.cardsByRow,
        model.items,
        props.getItemText,
        Number(model.pinned !== null),
      );
      for (const entry of entries) {
        const node = this.#place(
          this.#node("div", "et-find", { "data-row": entry.row.index, "data-armed": "", hidden: "until-found" }),
          entry.gridRow,
        );
        if (!entry.rendered) node.append(this.#findCell(1, adapter.formatTime(entry.row.start)));
        for (const [column, label] of entry.byColumn) node.append(this.#findCell(columnTrack(column), label));
        decorate(node);
      }
    }
    this.root.append(...this.#decorations);
    return true;
  }

  #findCell(column: number, text: string) {
    const node = this.#node("div", undefined, {}, text);
    node.style.gridColumn = String(column);
    return node;
  }

  setActive(model: Model, position: GridPosition | null) {
    if (this.#active) this.#active.tabIndex = -1;
    this.#active = position
      ? this.root.querySelector<HTMLElement>(
          `[data-et-pos="${model.collapsed.byStartRow.has(position.row) ? positionKey(position.row, 0, 0) : positionKey(position.row, position.column, position.index)}"]`,
        )
      : null;
    if (this.#active) this.#active.tabIndex = 0;
    return this.#active;
  }

  setLinked(model: Model, id: string | null, pinned = false) {
    for (const node of this.root.querySelectorAll(".et-card--linked, .et-bar--linked")) {
      node.classList.remove("et-card--linked", "et-bar--linked");
    }
    if (id !== null) {
      const attr = pinned ? "data-pinned-item" : "data-item";
      for (const node of this.root.querySelectorAll(`[${attr}="${CSS.escape(id)}"]`)) {
        node.classList.add(node.classList.contains("et-card") ? "et-card--linked" : "et-bar--linked");
      }
    }

    const activeId = model.props.activeItemId ?? id;
    const activeItem =
      activeId === null
        ? undefined
        : model.props.activeItemId == null && pinned
          ? model.pinnedItems.get(activeId)
          : (model.items.get(activeId) ?? model.pinnedItems.get(activeId));
    const groupId = activeItem ? getGroupId(activeItem) : undefined;
    const selector =
      groupId === undefined
        ? "[data-group-linked], .et-card[aria-description]"
        : ".et-card[data-item], .et-bar[data-item], .et-pinned-card";
    for (const node of this.root.querySelectorAll<HTMLElement>(selector)) {
      const itemId = node.dataset.item ?? node.dataset.pinnedItem;
      const item =
        itemId === undefined
          ? undefined
          : (node.dataset.item === undefined ? model.pinnedItems : model.items).get(itemId);
      const sameGroup = groupId !== undefined && item !== undefined && getGroupId(item) === groupId;
      const linked = sameGroup && item !== activeItem;
      node.classList.toggle(
        node.classList.contains("et-card") ? "et-card--group-linked" : "et-bar--group-linked",
        linked,
      );
      const card = node.classList.contains("et-card");
      if (card && sameGroup) node.classList.add("et-card--linked");
      attributes(node, {
        "data-group-linked": linked ? "true" : undefined,
        "aria-description":
          card && sameGroup ? (linked ? "Linked to the active item" : "Part of a linked group") : undefined,
      });
    }
  }

  #dropLine(preview: ReorderPreview | NonNullable<PinnedEditSession<PinnedTopItem>["pinnedReorderPreview"]>) {
    const line = this.#node(
      "div",
      classes("et-drop-line", !preview.allowed && "et-drop-line--refused"),
      { "aria-hidden": "true", "data-gap": preview.gap },
      !preview.allowed && preview.reason
        ? this.#node("span", "et-drop-line-label", {}, this.#node("span", "et-drop-reason", {}, preview.reason))
        : null,
    );
    line.style.setProperty("--et-drop-line-index", String(preview.gap));
    if (preview.top !== undefined) line.style.setProperty("--et-drop-line-top", `${preview.top}px`);
    return line;
  }

  renderInteraction(model: Model, state: Interaction, editable: boolean) {
    const { item, pinned, range, external, column, live } = state;
    const { layout, props, adapter, messages, topRows } = model;
    const { root } = this;
    root.className = classes(
      "et",
      `et--${props.mode}`,
      model.virtual && "et--virtual",
      editable && "et--editable",
      Boolean(column.resizing) && "et--col-resizing",
      Boolean(column.reordering) && "et--col-reordering",
      Boolean(item || pinned) && "et--dragging",
      item && `et--${item.kind}`,
      Boolean(pinned) && "et--move",
      item?.kind === "resize" && `et--resize-${item.edge ?? "end"}`,
      Boolean(range) && "et--selecting",
      Boolean(external) && "et--external-dragging",
      Boolean(
        [item, pinned, range].some((session) => session && (!session.allowed || session.outside)) ||
          (external && !external.allowed),
      ) && "et--drop-refused",
      (props.responsive === "snap" || props.responsive === "compact") && "et--snap-columns",
      props.responsive === "compact" && "et--compact-mobile",
    );
    if (this.#status.textContent !== live) this.#status.textContent = live;
    const widthKey = column.resizing ? JSON.stringify([column.resizing.columnId, column.resizing.width]) : "default";
    if (this.#columnWidth !== widthKey) {
      this.#columnWidth = widthKey;
      const overrides = column.resizing ? new Map([[column.resizing.columnId, column.resizing.width]]) : undefined;
      root.style.removeProperty("--_et-table-min-width");
      for (const [key, value] of Object.entries(buildGridColumnStyles(layout.columns, model.customWidths, overrides))) {
        root.style.setProperty(key, String(value));
      }
    }

    for (const node of this.#previews) node.remove();
    this.#previews = [];
    const add = (parent: HTMLElement | null, node: HTMLElement) => {
      if (parent) {
        parent.append(node);
        this.#previews.push(node);
      }
    };
    for (const node of root.querySelectorAll(
      ".et-card--dragging, .et-header--dragging, .et-pinned-cell--drop, .et-pinned-cell--drop-refused",
    )) {
      node.classList.remove(
        "et-card--dragging",
        "et-header--dragging",
        "et-pinned-cell--drop",
        "et-pinned-cell--drop-refused",
      );
    }
    if (item) {
      const ids = item.batchMembers?.map((member) => member.item.id) ?? [item.item.id];
      for (const id of ids)
        for (const card of root.querySelectorAll(`.et-card[data-item="${CSS.escape(id)}"]`))
          card.classList.add("et-card--dragging");
    }
    if (pinned)
      root.querySelector(`[data-pinned-item="${CSS.escape(pinned.item.id)}"]`)?.classList.add("et-card--dragging");
    const show = (
      kind: "drop" | "select",
      from: number,
      to: number,
      col: number,
      allowed: boolean,
      label?: string,
      reason?: string,
      continued = false,
    ) => {
      const marker = this.#place(
        this.#node(
          "div",
          classes(`et-${kind}`, !allowed && `et-${kind}--refused`, continued && "et-drop--continued"),
          { "aria-hidden": "true" },
          label === undefined
            ? null
            : this.#node(
                "span",
                `et-${kind}-label`,
                {},
                label,
                !allowed && reason ? this.#node("span", "et-drop-reason", {}, ` · ${reason}`) : null,
              ),
        ),
        `${topRows + from + 1} / ${topRows + to + 2}`,
        columnTrack(col),
      );
      add(root, marker);
    };
    const drag = computeDragPreview(item, model.guardOptions, messages.batchItemsCount, adapter.formatTimeRange);
    if (drag) {
      for (const [index, segment] of drag.segments.entries()) {
        show(
          "drop",
          segment.rowStart,
          segment.rowEnd,
          segment.columnIndex,
          drag.allowed,
          index === drag.labelIndex ? drag.label : undefined,
          drag.reason,
          segment.carriedOver,
        );
      }
    } else if (pinned?.schedule && !pinned.outside && pinned.scheduleRowEnd !== null) {
      const { schedule } = pinned;
      show(
        "drop",
        schedule.row,
        pinned.scheduleRowEnd,
        schedule.columnIndex,
        pinned.allowed,
        adapter.formatTimeRange(schedule.start, schedule.end),
        pinned.reason,
      );
    } else if (!pinned && external) {
      show(
        "drop",
        external.rowStart,
        external.rowEnd,
        external.columnIndex,
        external.allowed,
        adapter.formatTimeRange(external.start, external.end),
        external.reason,
      );
    }
    if (range && !range.outside)
      show(
        "select",
        range.startRow,
        range.endRow,
        range.columnIndex,
        range.allowed,
        adapter.formatTimeRange(range.start, range.end),
        range.reason,
      );

    if (item?.reorderPreview && !item.outside) {
      const preview = item.reorderPreview;
      const target = root.querySelector<HTMLElement>(
        `.et-cell[data-row="${preview.row}"][data-column="${CSS.escape(layout.columns[preview.columnIndex]?.id ?? "")}"]`,
      );
      add(target, this.#dropLine(preview));
    }
    const bodyDrop = item && !item.outside ? item.pinnedTopColumn : null;
    const queueDrop = pinned && !pinned.outside ? pinned.targetPinnedColumn : null;
    const index = bodyDrop ?? queueDrop;
    const pinnedDrop = bodyDrop != null ? item : pinned;
    if (index != null && pinnedDrop) {
      const id = layout.columns[index]?.id;
      const cell =
        id === undefined ? null : root.querySelector<HTMLElement>(`[data-pinned-column="${CSS.escape(id)}"]`);
      cell?.classList.add(pinnedDrop.allowed ? "et-pinned-cell--drop" : "et-pinned-cell--drop-refused");
      if (!pinnedDrop.allowed && pinnedDrop.reason)
        add(
          cell,
          this.#node("span", "et-pinned-drop-label", {}, this.#node("span", "et-drop-reason", {}, pinnedDrop.reason)),
        );
    }

    if (pinned?.pinnedReorderPreview && !pinned.outside) {
      const cell = root.querySelector<HTMLElement>(`[data-pinned-column="${CSS.escape(pinned.fromColumn)}"]`);
      add(cell, this.#dropLine(pinned.pinnedReorderPreview));
    }

    if (column.reordering) {
      root
        .querySelector(`.et-header[data-column="${CSS.escape(column.reordering.columnId)}"]`)
        ?.classList.add("et-header--dragging");
      const preview = column.reordering.preview;
      if (preview)
        add(
          root.querySelector(`.et-header[data-et-col-index="${preview.targetColumnIndex}"]`),
          this.#node(
            "span",
            classes(
              "et-col-drop-line",
              `et-col-drop-line--${preview.edge}`,
              !preview.allowed && "et-col-drop-line--refused",
            ),
            { "aria-hidden": "true" },
          ),
        );
    }
    if (column.resizing) {
      const width = Math.round(column.resizing.width);
      const handle = root.querySelector(`[data-et-col-resize="${CSS.escape(column.resizing.columnId)}"]`);
      handle?.setAttribute("aria-valuenow", String(width));
      handle?.setAttribute("aria-valuemax", String(Math.max(1200, width)));
    }
  }
}

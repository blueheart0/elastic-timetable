// biome-ignore-all lint/a11y/useSemanticElements: the layout needs CSS Grid (rows that size to their tallest cell, bars spanning rows), which native <table> elements cannot provide, so ARIA table roles carry the semantics instead.
// biome-ignore-all lint/a11y/useFocusableInteractive: row/columnheader/rowheader are static structure inside role="table" or role="grid"; in a grid, focus moves between the cells' buttons and cards (roving tabindex, see keyboard.ts), not onto rows or headers.
import {
  type BarPlacement,
  type CardPlacement,
  type ColumnDef,
  computeLayout,
  formatMinutes,
  type HeaderCell,
  type LayoutOptions,
  type LeafColumn,
  type Row,
  type TimeInput,
  type TimetableItem,
  type TimetableLayout,
  toMinutes,
} from "@blueheart0/elastic-timetable";
import {
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  memo,
  type ReactNode,
  useCallback,
  useDeferredValue,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  clampPosition,
  type GridPosition,
  type GridShape,
  nextPosition,
  parsePosition,
  positionKey,
  targetCount,
} from "./keyboard.js";
import { useVirtualWindow } from "./useVirtualWindow.js";
import { DEFAULT_VIRTUALIZE_THRESHOLD, shouldVirtualize, type VirtualizeOption } from "./virtual.js";

export interface CellInfo {
  readonly column: string;
  readonly row: number;
  /** Minutes since 00:00. */
  readonly start: number;
  readonly end: number;
}

export interface RenderItemContext<T> {
  readonly item: T;
  readonly placement: CardPlacement;
}

/** Layout options are passed straight to `computeLayout`, so their meaning is documented once, on `LayoutOptions`. */
export interface ElasticTimetableProps<T extends TimetableItem> extends LayoutOptions {
  readonly items: readonly T[];
  readonly columns: readonly ColumnDef[];
  /** Highlights the row containing this time. Pass `null` to disable. */
  readonly now?: TimeInput | null;
  /**
   * Render only the rows and columns near the visible area. Pieces are still placed by CSS Grid;
   * rows that are not rendered keep their grid track, sized from their line count.
   *
   * - `"auto"` (default): on when the table has at least `virtualizeThreshold` body cells
   * - `true` / `false`: always on / off
   *
   * Row sizes outside the visible area are exact for one-line cards (the default theme). Cards that
   * wrap or are taller than `--et-line-height` make them estimates (the scrollbar may adjust while scrolling).
   */
  readonly virtualize?: VirtualizeOption;
  /** Body cells (rows × leaf columns) from which `virtualize="auto"` turns on. Defaults to `1500`. */
  readonly virtualizeThreshold?: number;
  /**
   * Keep find in page (Ctrl+F / Cmd+F) working for rows and columns a virtualized table does not render,
   * by adding their text hidden with `hidden="until-found"`. Defaults to `true`.
   */
  readonly findInPage?: boolean;
  /**
   * Text of an item for find in page (Ctrl+F / Cmd+F) while it is not rendered (virtualized tables).
   * Defaults to `item.title` when it is a string, otherwise the id. Return `""` to leave an item out.
   */
  readonly getItemText?: (item: T) => string;
  readonly renderItem?: (ctx: RenderItemContext<T>) => ReactNode;
  /**
   * Extra class names for an item's cards and duration bar, e.g. a category: `(item) => \`kind-${item.kind}\``.
   * Return `undefined` or `""` for none. Keep the function stable (module level or `useCallback`), like
   * `renderItem`, so rows are not re-rendered on every render.
   */
  readonly itemClassName?: (item: T) => string | undefined;
  readonly renderTime?: (row: Row) => ReactNode;
  readonly renderColumnHeader?: (cell: HeaderCell) => ReactNode;
  readonly onItemClick?: (item: T, placement: CardPlacement) => void;
  readonly onCellClick?: (cell: CellInfo) => void;
  /**
   * Accessible name of a cell's button (with `onCellClick`). Defaults to the column's group labels, its
   * label and the row's start time, e.g. `"Mon 1 Dec, Room A, 09:00"`.
   */
  readonly getCellLabel?: (cell: CellInfo, column: LeafColumn) => string;
  /** Screen-reader text of the empty top-left header above the time labels. Defaults to `"Time"`. */
  readonly timeColumnLabel?: string;
  /** Accessible name of the table. Defaults to `"Timetable"`. */
  readonly "aria-label"?: string;
  readonly className?: string;
  readonly style?: CSSProperties;
}

const defaultGetItemText = (item: TimetableItem): string => {
  const label = (item as { title?: unknown }).title;
  return typeof label === "string" ? label : item.id;
};
const defaultRenderItem = <T extends TimetableItem>({ item }: RenderItemContext<T>): ReactNode =>
  defaultGetItemText(item);
// Module-level defaults keep the same identity across renders, so memoized rows are not re-rendered.
const defaultRenderTime = (row: Row): ReactNode => formatMinutes(row.start);
const defaultRenderColumnHeader = (cell: HeaderCell): ReactNode => cell.label;

const defaultGetCellLabel = (cell: CellInfo, column: LeafColumn): string =>
  [...column.pathLabels, column.label, formatMinutes(cell.start)].join(", ");

/** Rows that PageUp / PageDown move focus by. */
const PAGE_ROWS = 10;

const timeRange = (item: TimetableItem) =>
  `${formatMinutes(toMinutes(item.start))}–${formatMinutes(toMinutes(item.end))}`;

/**
 * A timetable whose rows grow to fit concurrent items: items in the same row are stacked
 * top to bottom instead of being squeezed side by side, and every column in that row
 * grows together so times stay aligned.
 */
export function ElasticTimetable<T extends TimetableItem>(props: ElasticTimetableProps<T>) {
  const {
    items,
    columns,
    start,
    end,
    step,
    mode = "start",
    minLines = 1,
    nextDayColumn,
    now,
    virtualize = "auto",
    virtualizeThreshold = DEFAULT_VIRTUALIZE_THRESHOLD,
    renderItem = defaultRenderItem,
    itemClassName,
    renderTime = defaultRenderTime,
    renderColumnHeader = defaultRenderColumnHeader,
    findInPage = true,
    getItemText = defaultGetItemText,
    onItemClick,
    onCellClick,
    getCellLabel = defaultGetCellLabel,
    timeColumnLabel = "Time",
    className,
    style,
  } = props;

  const layout = useMemo(
    () =>
      computeLayout(items, columns, {
        start,
        end,
        step,
        mode,
        minLines,
        ...(nextDayColumn === undefined ? {} : { nextDayColumn }),
      }),
    [items, columns, start, end, step, mode, minLines, nextDayColumn],
  );
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const nowRow = useMemo(() => {
    if (now === null || now === undefined) return -1;
    const minutes = toMinutes(now);
    const find = (m: number) => layout.rows.findIndex((r) => m >= r.start && m < r.end);
    // On an axis past midnight, rows after 24:00 start at 1440 or more (R4).
    const row = find(minutes);
    return row >= 0 ? row : find(minutes + 24 * 60);
  }, [now, layout.rows]);

  // cardsByCell["row:column"] = cards in stacking order
  const cardsByCell = useMemo(() => {
    const map = new Map<string, CardPlacement[]>();
    for (const p of layout.placements) {
      if (p.kind !== "card") continue;
      const key = `${p.row}:${p.columnIndex}`;
      const list = map.get(key) ?? [];
      list.push(p);
      map.set(key, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.line - b.line);
    return map;
  }, [layout.placements]);

  const cardsByRow = useMemo(() => {
    const map = new Map<number, CardPlacement[]>();
    for (const list of cardsByCell.values()) {
      for (const p of list) {
        const row = map.get(p.row) ?? [];
        row.push(p);
        map.set(p.row, row);
      }
    }
    return map;
  }, [cardsByCell]);

  const bars = useMemo(() => layout.placements.filter((p): p is BarPlacement => p.kind === "bar"), [layout.placements]);

  const rowCount = layout.rows.length;
  const columnCount = layout.columns.length;
  const virtual = shouldVirtualize(virtualize, rowCount, columnCount, virtualizeThreshold);
  const rootRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const cornerRef = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => ({ root: rootRef, probe: probeRef, corner: cornerRef }), []);
  const visible = useVirtualWindow(virtual, refs, layout.rows, columnCount);
  const [first, last, firstColumn, lastColumn] = virtual ? visible.range : [0, rowCount, 0, columnCount];
  // Cards that wrap: rendered rows also render the cards of off-screen columns, so a row is as tall as in
  // the full table and sideways scrolling never changes it.
  const allCards = virtual && visible.contentVaries;

  // Keyboard navigation (role="grid") when cells or cards are clickable: one tab stop, arrow keys move focus.
  const interactive = onCellClick !== undefined || onItemClick !== undefined;
  const shape = useMemo<GridShape>(
    () => ({
      rowCount,
      columnCount,
      pageSize: PAGE_ROWS,
      targets: (row, column) =>
        targetCount(
          cardsByCell.get(`${row}:${column}`)?.length ?? 0,
          onCellClick !== undefined,
          onItemClick !== undefined,
        ),
    }),
    [rowCount, columnCount, cardsByCell, onCellClick, onItemClick],
  );
  const [focusPos, setFocusPos] = useState<GridPosition | null>(null);
  const active = interactive
    ? clampPosition(focusPos ?? { row: Math.max(0, nowRow), column: 0, index: 0 }, shape)
    : null;
  const moveFocus = useRef(false);
  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const from = parsePosition((event.target as HTMLElement).closest<HTMLElement>("[data-et-pos]")?.dataset.etPos);
      const to = from && nextPosition(from, event, shape);
      if (!to) return;
      event.preventDefault();
      moveFocus.current = true;
      setFocusPos(to);
    },
    [shape],
  );
  const onFocus = useCallback((event: FocusEvent<HTMLDivElement>) => {
    const pos = parsePosition((event.target as HTMLElement).closest<HTMLElement>("[data-et-pos]")?.dataset.etPos);
    if (pos)
      setFocusPos((prev) =>
        prev && positionKey(prev.row, prev.column, prev.index) === positionKey(pos.row, pos.column, pos.index)
          ? prev
          : pos,
      );
  }, []);
  // After a key moved focus, focus the target once it is rendered. The target's row and column are always
  // rendered, even in a virtualized table, and focusing it scrolls it into view.
  useLayoutEffect(() => {
    if (!moveFocus.current || !active) return;
    moveFocus.current = false;
    rootRef.current
      ?.querySelector<HTMLElement>(`[data-et-pos="${positionKey(active.row, active.column, active.index)}"]`)
      ?.focus();
  });

  const headerRows = layout.headerRowCount;
  const gridStyle: CSSProperties = {
    ...style,
    gridTemplateColumns: `var(--_et-time-width) repeat(${columnCount}, minmax(var(--_et-column-min-width), 1fr))`,
    gridTemplateRows: `repeat(${headerRows}, auto) ${virtual ? visible.tracks : `repeat(${rowCount}, auto)`}`,
  };
  const bodyRow = (rowIndex: number) => headerRows + rowIndex + 1;
  const bodyColumn = (columnIndex: number) => columnIndex + 2;

  const headerByRow = Array.from({ length: headerRows }, (_, level) =>
    layout.header.filter((h) => h.headerRow === level),
  );

  const bodyRows: ReactNode[] = [];
  // The focused row is rendered even outside the window, so focus is never lost while scrolling.
  const rowsToRender: number[] = [];
  if (active && active.row < first) rowsToRender.push(active.row);
  for (let r = first; r < last; r++) rowsToRender.push(r);
  if (active && active.row >= last) rowsToRender.push(active.row);
  for (const r of rowsToRender) {
    const row = layout.rows[r];
    if (!row) continue;
    const isActiveRow = active?.row === row.index;
    bodyRows.push(
      <BodyRow<T>
        key={`r${row.index}`}
        row={row}
        gridRow={bodyRow(row.index)}
        isNow={row.index === nowRow}
        columns={layout.columns}
        firstColumn={firstColumn}
        lastColumn={lastColumn}
        allCards={allCards}
        withColumnIndex={virtual}
        barLanes={layout.barLanes}
        cardsByCell={cardsByCell}
        itemById={itemById}
        renderItem={renderItem}
        itemClassName={itemClassName}
        renderTime={renderTime}
        onItemClick={onItemClick}
        onCellClick={onCellClick}
        getCellLabel={getCellLabel}
        interactive={interactive}
        activeColumn={isActiveRow && active ? active.column : -1}
        activeIndex={isActiveRow && active ? active.index : -1}
      />,
    );
  }

  // Text of what is not rendered, hidden until find in page matches it. Built in a background render
  // (deferred values), so it never delays showing or scrolling the table.
  const findReady = useDeferredValue(virtual && findInPage, false);
  const findFirst = useDeferredValue(first);
  const findLast = useDeferredValue(last);
  const findFirstColumn = useDeferredValue(firstColumn);
  const findLastColumn = useDeferredValue(lastColumn);
  const findAllCards = useDeferredValue(allCards);
  const findCards = useDeferredValue(cardsByRow);
  const findItems = useDeferredValue(itemById);
  const findRows: ReactNode[] = [];
  if (virtual && findInPage && findReady) {
    for (const row of layout.rows) {
      const rendered = row.index >= findFirst && row.index < findLast;
      if (rendered && (findAllCards || (findFirstColumn === 0 && findLastColumn === columnCount))) continue;
      findRows.push(
        <FindRow<T>
          key={`f${row.index}`}
          row={row}
          gridRow={bodyRow(row.index)}
          rendered={rendered}
          firstColumn={rendered ? findFirstColumn : 0}
          lastColumn={rendered ? findLastColumn : 0}
          cards={findCards.get(row.index)}
          itemById={findItems}
          getItemText={getItemText}
        />,
      );
    }
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the role is "table" or "grid" (set below); the handlers are only attached for "grid", which is interactive.
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-label is supported by both "table" and "grid"; the rule cannot see the role through the expression.
    <div
      ref={rootRef}
      className={["et", `et--${mode}`, virtual && "et--virtual", className].filter(Boolean).join(" ")}
      style={gridStyle}
      role={interactive ? "grid" : "table"}
      aria-label={props["aria-label"] ?? "Timetable"}
      onKeyDown={interactive ? onKeyDown : undefined}
      onFocus={interactive ? onFocus : undefined}
      aria-rowcount={headerRows + rowCount}
      aria-colcount={columnCount + 1}
    >
      {headerByRow.map((cells, level) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: header rows are identified by their depth, which never reorders.
        <div role="row" className="et-row" key={`h${level}`} aria-rowindex={level + 1}>
          {level === 0 && (
            <div
              ref={cornerRef}
              className="et-corner"
              role="columnheader"
              aria-rowspan={headerRows > 1 ? headerRows : undefined}
              aria-colindex={virtual ? 1 : undefined}
              style={{ gridRow: `1 / span ${headerRows}`, gridColumn: 1 }}
            >
              <span className="et-sr-only">{timeColumnLabel}</span>
            </div>
          )}
          {cells.map((cell) => (
            <div
              key={cell.id}
              role="columnheader"
              className={cell.isLeaf ? "et-header et-header--leaf" : "et-header et-header--group"}
              data-column={cell.id}
              aria-colindex={virtual ? bodyColumn(cell.columnStart) : undefined}
              aria-colspan={cell.columnSpan > 1 ? cell.columnSpan : undefined}
              aria-rowspan={cell.rowSpan > 1 ? cell.rowSpan : undefined}
              style={{
                gridRow: `${cell.headerRow + 1} / span ${cell.rowSpan}`,
                gridColumn: `${bodyColumn(cell.columnStart)} / span ${cell.columnSpan}`,
              }}
            >
              {renderColumnHeader(cell)}
            </div>
          ))}
        </div>
      ))}

      {bodyRows}

      {bars.map((p) => {
        if (!(p.rowEnd >= first && p.rowStart < last && p.columnIndex >= firstColumn && p.columnIndex < lastColumn)) {
          return null;
        }
        const item = itemClassName && itemById.get(p.itemId);
        const extra = item ? itemClassName(item) : undefined;
        return (
          <div
            key={`bar:${p.itemId}:${p.column}:${p.carriedOver ? "next" : "same"}`}
            className={extra ? `et-bar ${extra}` : "et-bar"}
            aria-hidden="true"
            data-item={p.itemId}
            style={
              {
                gridRow: `${bodyRow(p.rowStart)} / ${bodyRow(p.rowEnd) + 1}`,
                gridColumn: bodyColumn(p.columnIndex),
                "--et-bar-lane": p.lane,
              } as CSSProperties
            }
          />
        );
      })}

      {findRows}

      {virtual && <div ref={probeRef} className="et-probe" aria-hidden="true" />}
    </div>
  );
}

interface BodyRowProps<T extends TimetableItem> {
  readonly row: Row;
  readonly gridRow: number;
  readonly isNow: boolean;
  readonly columns: TimetableLayout["columns"];
  /** Rendered columns: [firstColumn, lastColumn). */
  readonly firstColumn: number;
  readonly lastColumn: number;
  /** Also render the cells with cards outside [firstColumn, lastColumn), so they size the row. */
  readonly allCards: boolean;
  /** Adds aria-colindex, needed when not every column is rendered. */
  readonly withColumnIndex: boolean;
  readonly barLanes: TimetableLayout["barLanes"];
  readonly cardsByCell: ReadonlyMap<string, readonly CardPlacement[]>;
  readonly itemById: ReadonlyMap<string, T>;
  readonly renderItem: (ctx: RenderItemContext<T>) => ReactNode;
  readonly itemClassName: ((item: T) => string | undefined) | undefined;
  readonly renderTime: (row: Row) => ReactNode;
  readonly onItemClick: ((item: T, placement: CardPlacement) => void) | undefined;
  readonly onCellClick: ((cell: CellInfo) => void) | undefined;
  readonly getCellLabel: (cell: CellInfo, column: LeafColumn) => string;
  /** role="grid": cells are gridcells and take part in arrow-key navigation. */
  readonly interactive: boolean;
  /** Column and target of the focus stop in this row, or -1 when it is in another row. */
  readonly activeColumn: number;
  readonly activeIndex: number;
}

/** One body row. Memoized so that scrolling a virtualized table only renders the rows that come into view. */
const BodyRow = memo(function BodyRow<T extends TimetableItem>(props: BodyRowProps<T>) {
  const {
    row,
    gridRow,
    isNow,
    columns,
    firstColumn,
    lastColumn,
    allCards,
    withColumnIndex,
    barLanes,
    cardsByCell,
    itemById,
    renderItem,
    itemClassName,
    renderTime,
    onItemClick,
    onCellClick,
    getCellLabel,
    interactive,
    activeColumn,
    activeIndex,
  } = props;
  const cells: ReactNode[] = [];
  // Screen readers place a cell by its position among the row's cells, not by aria-colindex (WebKit, checked
  // with the macOS accessibility API), so columns left out of a virtualized row are stood in for by one empty
  // cell spanning them. Without it, a cell after the gap is announced under another column's header.
  const bodyColumnOf = (index: number) => index + 2;
  let nextColumn = 0;
  const gapBefore = (index: number) => {
    if (!withColumnIndex || index <= nextColumn) return;
    cells.push(
      // biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-colindex and aria-colspan are supported by both "cell" and "gridcell"; the rule cannot see the role through the expression.
      <div
        key={`gap${nextColumn}`}
        role={interactive ? "gridcell" : "cell"}
        className="et-gap"
        aria-colindex={bodyColumnOf(nextColumn)}
        aria-colspan={index - nextColumn}
        style={{ gridRow, gridColumn: `${bodyColumnOf(nextColumn)} / span ${index - nextColumn}` }}
      />,
    );
  };
  // Also walk the other columns when they render cards (allCards) or hold the focus stop.
  const everyColumn = allCards || (activeColumn >= 0 && (activeColumn < firstColumn || activeColumn >= lastColumn));
  for (let c = everyColumn ? 0 : firstColumn; c < (everyColumn ? columns.length : lastColumn); c++) {
    const column = columns[c];
    if (!column) continue;
    const found = cardsByCell.get(`${row.index}:${column.index}`);
    if ((c < firstColumn || c >= lastColumn) && !found && c !== activeColumn) continue;
    const cellCards = found ?? [];
    const lanes = barLanes[column.id] ?? 0;
    const info: CellInfo = { column: column.id, row: row.index, start: row.start, end: row.end };
    gapBefore(column.index);
    nextColumn = column.index + 1;
    const isActiveCell = c === activeColumn;
    // Roving tabindex: only the focus stop of the grid is in the tab order.
    const tabIndexOf = (index: number) => (isActiveCell && index === activeIndex ? 0 : -1);
    const focusSelf =
      interactive && targetCount(cellCards.length, onCellClick !== undefined, onItemClick !== undefined) === 0;
    const cardOffset = onCellClick ? 1 : 0;
    cells.push(
      // biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-colindex is supported by both "cell" and "gridcell"; the rule cannot see the role through the expression.
      <div
        key={column.id}
        role={interactive ? "gridcell" : "cell"}
        className={isNow ? "et-cell et-cell--now" : "et-cell"}
        aria-current={isNow ? "time" : undefined}
        tabIndex={focusSelf ? tabIndexOf(0) : undefined}
        data-et-pos={focusSelf ? positionKey(row.index, c, 0) : undefined}
        data-column={column.id}
        data-row={row.index}
        aria-colindex={withColumnIndex ? column.index + 2 : undefined}
        style={
          {
            gridRow,
            gridColumn: column.index + 2,
            "--et-lines": row.lines,
            "--et-bar-lanes": lanes,
          } as CSSProperties
        }
      >
        {onCellClick && (
          // Covers the whole cell behind the cards, so empty space is clickable and keyboard reachable.
          <button
            type="button"
            className="et-cell-hit"
            aria-label={getCellLabel(info, column)}
            tabIndex={tabIndexOf(0)}
            data-et-pos={positionKey(row.index, c, 0)}
            onClick={() => onCellClick(info)}
          />
        )}
        {cellCards.map((placement, line) => {
          const item = itemById.get(placement.itemId);
          if (!item) return null;
          const classes = ["et-card"];
          if (!placement.isFirst) classes.push("et-card--continued");
          if (!placement.isLast) classes.push("et-card--continues");
          const extra = itemClassName?.(item);
          if (extra) classes.push(extra);
          const content = (
            <>
              <span className="et-sr-only">{timeRange(item)} </span>
              {renderItem({ item, placement })}
            </>
          );
          const shared = {
            className: classes.join(" "),
            "data-item": placement.itemId,
            "data-line": placement.line,
          };
          return onItemClick ? (
            <button
              key={`${placement.itemId}:${placement.row}`}
              type="button"
              {...shared}
              tabIndex={tabIndexOf(cardOffset + line)}
              data-et-pos={positionKey(row.index, c, cardOffset + line)}
              onClick={() => onItemClick(item, placement)}
            >
              {content}
            </button>
          ) : (
            <div key={`${placement.itemId}:${placement.row}`} {...shared}>
              {content}
            </div>
          );
        })}
      </div>,
    );
  }
  return (
    <div role="row" className="et-row" aria-rowindex={gridRow}>
      <div
        role="rowheader"
        className={isNow ? "et-time et-time--now" : "et-time"}
        aria-current={isNow ? "time" : undefined}
        data-row={row.index}
        aria-colindex={withColumnIndex ? 1 : undefined}
        style={{ gridRow, gridColumn: 1 }}
      >
        {renderTime(row)}
      </div>
      {cells}
    </div>
  );
}) as <T extends TimetableItem>(props: BodyRowProps<T>) => ReactNode;

/** Marks a placeholder so the browser's find in page can reveal it (React renders `hidden` as a boolean). */
const armFind = (el: HTMLDivElement | null) => {
  if (el && !("armed" in el.dataset)) {
    el.setAttribute("hidden", "until-found");
    el.dataset.armed = "";
  }
};

interface FindRowProps<T extends TimetableItem> {
  readonly row: Row;
  readonly gridRow: number;
  /** The row is rendered; only its columns outside the window need text here. */
  readonly rendered: boolean;
  readonly firstColumn: number;
  readonly lastColumn: number;
  readonly cards: readonly CardPlacement[] | undefined;
  readonly itemById: ReadonlyMap<string, T>;
  readonly getItemText: (item: T) => string;
}

/**
 * The searchable text of what a virtualized table does not render: one element per row, laid on the
 * row's own grid track as a subgrid so each text sits in its column. It stays `hidden="until-found"`,
 * which costs no layout; when find in page matches it, the browser reveals it and scrolls there, and
 * the table renders the real row in its place.
 */
const FindRow = memo(function FindRow<T extends TimetableItem>(props: FindRowProps<T>) {
  const { row, gridRow, rendered, firstColumn, lastColumn, cards, itemById, getItemText } = props;
  const byColumn = new Map<number, string[]>();
  for (const p of cards ?? []) {
    if (rendered && p.columnIndex >= firstColumn && p.columnIndex < lastColumn) continue;
    const item = itemById.get(p.itemId);
    const text = item ? getItemText(item) : "";
    if (!text) continue;
    const list = byColumn.get(p.columnIndex) ?? [];
    list.push(text);
    byColumn.set(p.columnIndex, list);
  }
  if (rendered && byColumn.size === 0) return null;
  return (
    <div ref={armFind} className="et-find" data-row={row.index} style={{ gridRow }}>
      {!rendered && <div style={{ gridColumn: 1 }}>{formatMinutes(row.start)}</div>}
      {[...byColumn].map(([column, texts]) => (
        <div key={column} style={{ gridColumn: column + 2 }}>
          {texts.join("\n")}
        </div>
      ))}
    </div>
  );
}) as <T extends TimetableItem>(props: FindRowProps<T>) => ReactNode;

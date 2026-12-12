// biome-ignore-all lint/a11y/useSemanticElements: the layout needs CSS Grid (rows that size to their tallest cell, bars spanning rows), which native <table> elements cannot provide, so ARIA table roles carry the semantics instead.
// biome-ignore-all lint/a11y/useFocusableInteractive: inside role="table", row/columnheader/rowheader are static structure, not widgets; the rule does not consider the table context. Revisit when arrow-key navigation (role="grid") lands.
import {
  type BarPlacement,
  type CardPlacement,
  type ColumnDef,
  computeLayout,
  formatMinutes,
  type HeaderCell,
  type LayoutOptions,
  type Row,
  type SpanMode,
  type TimeInput,
  type TimetableItem,
  type TimetableLayout,
  toMinutes,
} from "@elastic-timetable/core";
import { type CSSProperties, memo, type ReactNode, useDeferredValue, useMemo, useRef } from "react";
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

export interface ElasticTimetableProps<T extends TimetableItem> {
  readonly items: readonly T[];
  readonly columns: readonly ColumnDef[];
  readonly start: TimeInput;
  readonly end: TimeInput;
  /** Row size in minutes. */
  readonly step: number;
  /** How items covering several rows are shown. Defaults to `"start"`. */
  readonly mode?: SpanMode;
  /** Minimum lines per row. Defaults to `1`. */
  readonly minLines?: number;
  /** Where the after-midnight part of an overnight item continues. See `LayoutOptions.nextDayColumn`. */
  readonly nextDayColumn?: LayoutOptions["nextDayColumn"];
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
  readonly renderTime?: (row: Row) => ReactNode;
  readonly renderColumnHeader?: (cell: HeaderCell) => ReactNode;
  readonly onItemClick?: (item: T, placement: CardPlacement) => void;
  readonly onCellClick?: (cell: CellInfo) => void;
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
    renderTime = defaultRenderTime,
    renderColumnHeader = defaultRenderColumnHeader,
    findInPage = true,
    getItemText = defaultGetItemText,
    onItemClick,
    onCellClick,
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

  const headerRows = layout.headerRowCount;
  const gridStyle: CSSProperties = {
    ...style,
    gridTemplateColumns: `var(--et-time-width) repeat(${columnCount}, minmax(var(--et-column-min-width), 1fr))`,
    gridTemplateRows: `repeat(${headerRows}, auto) ${virtual ? visible.tracks : `repeat(${rowCount}, auto)`}`,
  };
  const bodyRow = (rowIndex: number) => headerRows + rowIndex + 1;
  const bodyColumn = (columnIndex: number) => columnIndex + 2;

  const headerByRow = Array.from({ length: headerRows }, (_, level) =>
    layout.header.filter((h) => h.headerRow === level),
  );

  const bodyRows: ReactNode[] = [];
  for (let r = first; r < last; r++) {
    const row = layout.rows[r];
    if (!row) continue;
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
        renderTime={renderTime}
        onItemClick={onItemClick}
        onCellClick={onCellClick}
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
    <div
      ref={rootRef}
      className={["et", `et--${mode}`, virtual && "et--virtual", className].filter(Boolean).join(" ")}
      style={gridStyle}
      role="table"
      aria-label={props["aria-label"] ?? "Timetable"}
      aria-rowcount={headerRows + rowCount}
      aria-colcount={columnCount + 1}
    >
      {headerByRow.map((cells, level) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: header rows are identified by their depth, which never reorders.
        <div role="row" className="et-row" key={`h${level}`}>
          {level === 0 && (
            <div
              ref={cornerRef}
              className="et-corner"
              role="columnheader"
              style={{ gridRow: `1 / span ${headerRows}`, gridColumn: 1 }}
            />
          )}
          {cells.map((cell) => (
            <div
              key={cell.id}
              role="columnheader"
              className={cell.isLeaf ? "et-header et-header--leaf" : "et-header et-header--group"}
              data-column={cell.id}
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

      {bars.map((p) =>
        p.rowEnd >= first && p.rowStart < last && p.columnIndex >= firstColumn && p.columnIndex < lastColumn ? (
          <div
            key={`bar:${p.itemId}:${p.column}:${p.carriedOver ? "next" : "same"}`}
            className="et-bar"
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
        ) : null,
      )}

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
  readonly renderTime: (row: Row) => ReactNode;
  readonly onItemClick: ((item: T, placement: CardPlacement) => void) | undefined;
  readonly onCellClick: ((cell: CellInfo) => void) | undefined;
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
    renderTime,
    onItemClick,
    onCellClick,
  } = props;
  const cells: ReactNode[] = [];
  for (let c = allCards ? 0 : firstColumn; c < (allCards ? columns.length : lastColumn); c++) {
    const column = columns[c];
    if (!column) continue;
    const found = cardsByCell.get(`${row.index}:${column.index}`);
    if ((c < firstColumn || c >= lastColumn) && !found) continue;
    const cellCards = found ?? [];
    const lanes = barLanes[column.id] ?? 0;
    const info: CellInfo = { column: column.id, row: row.index, start: row.start, end: row.end };
    cells.push(
      <div
        key={column.id}
        role="cell"
        className={isNow ? "et-cell et-cell--now" : "et-cell"}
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
            aria-label={`${column.label}, ${formatMinutes(row.start)}`}
            onClick={() => onCellClick(info)}
          />
        )}
        {cellCards.map((placement) => {
          const item = itemById.get(placement.itemId);
          if (!item) return null;
          const classes = ["et-card"];
          if (!placement.isFirst) classes.push("et-card--continued");
          if (!placement.isLast) classes.push("et-card--continues");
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

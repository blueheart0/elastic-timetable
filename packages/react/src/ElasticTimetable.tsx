// biome-ignore-all lint/a11y/useSemanticElements: the layout needs CSS Grid (rows that size to their tallest cell, bars spanning rows), which native <table> elements cannot provide, so ARIA table roles carry the semantics instead.
// biome-ignore-all lint/a11y/useFocusableInteractive: inside role="table", row/columnheader/rowheader are static structure, not widgets; the rule does not consider the table context. Revisit when arrow-key navigation (role="grid") lands.
import {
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
  toMinutes,
} from "@elastic-timetable/core";
import { type CSSProperties, type ReactNode, useMemo } from "react";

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
  readonly renderItem?: (ctx: RenderItemContext<T>) => ReactNode;
  readonly renderTime?: (row: Row) => ReactNode;
  readonly renderColumnHeader?: (cell: HeaderCell) => ReactNode;
  readonly onItemClick?: (item: T, placement: CardPlacement) => void;
  readonly onCellClick?: (cell: CellInfo) => void;
  readonly "aria-label"?: string;
  readonly className?: string;
  readonly style?: CSSProperties;
}

const defaultRenderItem = <T extends TimetableItem>({ item }: RenderItemContext<T>): ReactNode => {
  const label = (item as { title?: unknown }).title;
  return typeof label === "string" ? label : item.id;
};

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
    renderItem = defaultRenderItem,
    renderTime = (row: Row) => formatMinutes(row.start),
    renderColumnHeader = (cell: HeaderCell) => cell.label,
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
    return layout.rows.findIndex((r) => minutes >= r.start && minutes < r.end);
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

  const headerRows = layout.headerRowCount;
  const gridStyle: CSSProperties = {
    ...style,
    gridTemplateColumns: `var(--et-time-width) repeat(${layout.columns.length}, minmax(var(--et-column-min-width), 1fr))`,
    gridTemplateRows: `repeat(${headerRows}, auto) repeat(${layout.rows.length}, auto)`,
  };
  const bodyRow = (rowIndex: number) => headerRows + rowIndex + 1;
  const bodyColumn = (columnIndex: number) => columnIndex + 2;

  const headerByRow = Array.from({ length: headerRows }, (_, level) =>
    layout.header.filter((h) => h.headerRow === level),
  );

  return (
    <div
      className={["et", `et--${mode}`, className].filter(Boolean).join(" ")}
      style={gridStyle}
      role="table"
      aria-label={props["aria-label"] ?? "Timetable"}
      aria-rowcount={headerRows + layout.rows.length}
      aria-colcount={layout.columns.length + 1}
    >
      {headerByRow.map((cells, level) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: header rows are identified by their depth, which never reorders.
        <div role="row" className="et-row" key={`h${level}`}>
          {level === 0 && (
            <div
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

      {layout.rows.map((row) => {
        const isNow = row.index === nowRow;
        return (
          <div role="row" className="et-row" key={`r${row.index}`} aria-rowindex={bodyRow(row.index)}>
            <div
              role="rowheader"
              className={isNow ? "et-time et-time--now" : "et-time"}
              style={{ gridRow: bodyRow(row.index), gridColumn: 1 }}
            >
              {renderTime(row)}
            </div>
            {layout.columns.map((column) => {
              const cellCards = cardsByCell.get(`${row.index}:${column.index}`) ?? [];
              const lanes = layout.barLanes[column.id] ?? 0;
              const info: CellInfo = { column: column.id, row: row.index, start: row.start, end: row.end };
              return (
                <div
                  key={column.id}
                  role="cell"
                  className={isNow ? "et-cell et-cell--now" : "et-cell"}
                  data-column={column.id}
                  data-row={row.index}
                  style={
                    {
                      gridRow: bodyRow(row.index),
                      gridColumn: bodyColumn(column.index),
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
                </div>
              );
            })}
          </div>
        );
      })}

      {layout.placements.map((p) =>
        p.kind === "bar" ? (
          <div
            key={`bar:${p.itemId}:${p.columnIndex}`}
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
    </div>
  );
}

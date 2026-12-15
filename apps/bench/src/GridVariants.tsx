// biome-ignore-all lint/a11y/useSemanticElements: mirrors ElasticTimetable's markup.
// biome-ignore-all lint/a11y/useFocusableInteractive: same as above.
import { type CardPlacement, computeLayout, formatMinutes, type TimetableLayout } from "@blueheart0/elastic-timetable";
import {
  type CSSProperties,
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from "react";
import { flushSync } from "react-dom";
import type { BenchItem, Dataset } from "./data";

/**
 * Prototypes that keep the CSS Grid placement (grid-row / grid-column, `auto` rows,
 * --et-lines) but cut the number of DOM nodes. No element is measured.
 *
 * - `virtual`: only the rows near the viewport are rendered. Rows above and below
 *   keep their own grid track, but with a fixed size *computed* from the row's `lines`
 *   (core already knows it), not measured. Exact for single-line cards; an estimate
 *   when cards wrap.
 * - `band`: empty cells are not rendered. Each row gets one "band" element spanning all
 *   columns that draws the row's borders and minimum height; only cells with cards exist.
 */
export interface GridVariantOptions {
  readonly virtual?: boolean;
  readonly band?: boolean;
  /** Also render only the columns near the viewport (needs `virtual`). */
  readonly virtualColumns?: boolean;
  /** Rows rendered above/below the viewport. */
  readonly overscan?: number;
}

export interface SyncHandle {
  /** Re-reads the scroll position and renders the matching rows synchronously. */
  sync(): void;
}

// Default theme values in px (1rem = 16px): --et-line-height, --et-line-gap, --et-cell-padding, border.
const LINE = 28;
const GAP = 2;
const PAD = 2;
const BORDER = 1;
const TIME_WIDTH = 72;
const COLUMN_MIN_WIDTH = 144;
export const estimateRowHeight = (lines: number) => lines * LINE + Math.max(0, lines - 1) * GAP + 2 * PAD + BORDER;

export const GridVariant = forwardRef<
  SyncHandle,
  { data: Dataset; options: GridVariantOptions; scrollElement: () => HTMLElement | null }
>(function GridVariant({ data, options, scrollElement }, ref) {
  const { virtual = false, band = false, virtualColumns = false, overscan = 4 } = options;
  const layout = useMemo(
    () => computeLayout(data.items, data.columns, { start: data.start, end: data.end, step: data.step }),
    [data],
  );
  const itemById = useMemo(() => new Map(data.items.map((item) => [item.id, item])), [data.items]);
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

  // Prefix sums of the computed row heights (virtual mode only).
  const offsets = useMemo(() => {
    const out = new Float64Array(layout.rows.length + 1);
    for (let r = 0; r < layout.rows.length; r++) out[r + 1] = out[r] + estimateRowHeight(layout.rows[r].lines);
    return out;
  }, [layout.rows]);

  const rowCount = layout.rows.length;
  const colCount = layout.columns.length;
  type Range = readonly [number, number, number, number];
  const [range, setRange] = useState<Range>(() =>
    virtual
      ? [0, Math.min(rowCount, 40), 0, virtualColumns ? Math.min(colCount, 12) : colCount]
      : [0, rowCount, 0, colCount],
  );
  const headerHeight = 33;

  const computeRange = useCallback((): Range => {
    const el = scrollElement();
    if (!el) return [0, rowCount, 0, colCount];
    const top = Math.max(0, el.scrollTop - headerHeight);
    const bottom = top + el.clientHeight;
    let first = 0;
    // Binary search the first row whose bottom edge is below the viewport top.
    let lo = 0;
    let hi = rowCount - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (offsets[mid + 1] > top) {
        first = mid;
        hi = mid - 1;
      } else lo = mid + 1;
    }
    let last = first;
    while (last < rowCount && offsets[last] < bottom) last++;
    let c0 = 0;
    let c1 = colCount;
    if (virtualColumns) {
      // Columns are equal (minmax(min, 1fr)), so their positions follow from the table width.
      // Only the scroll container is read here, never a cell.
      const table = el.firstElementChild as HTMLElement | null;
      const width = (table?.clientWidth ?? el.clientWidth) - TIME_WIDTH;
      const colWidth = Math.max(COLUMN_MIN_WIDTH, width / colCount);
      const left = Math.max(0, el.scrollLeft - TIME_WIDTH);
      c0 = Math.max(0, Math.floor(left / colWidth) - 1);
      c1 = Math.min(colCount, Math.ceil((left + el.clientWidth) / colWidth) + 1);
    }
    return [Math.max(0, first - overscan), Math.min(rowCount, last + overscan), c0, c1];
  }, [scrollElement, rowCount, colCount, offsets, overscan, virtualColumns]);

  const sync = useCallback(() => {
    if (!virtual) return;
    const next = computeRange();
    flushSync(() => setRange((prev) => (prev.every((v, i) => v === next[i]) ? prev : next)));
  }, [virtual, computeRange]);
  useImperativeHandle(ref, () => ({ sync }));

  useEffect(() => {
    if (!virtual) return;
    const el = scrollElement();
    if (!el) return;
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    return () => el.removeEventListener("scroll", sync);
  }, [virtual, scrollElement, sync]);

  const [first, last, c0, c1] = virtual ? range : [0, rowCount, 0, colCount];
  // Every row keeps its own grid track, so a row's grid-row never changes while scrolling and
  // memoized rows are not re-rendered. Rows outside the window get a fixed track whose size is
  // computed from `lines` (runs of equal sizes are merged with repeat()); rows inside are `auto`.
  let rowTracks = `repeat(${rowCount}, auto)`;
  if (virtual) {
    const parts: string[] = [];
    const run = (token: string, n: number) => parts.push(n === 1 ? token : `repeat(${n}, ${token})`);
    let token = "";
    let count = 0;
    for (let r = 0; r < rowCount; r++) {
      const t = r >= first && r < last ? "auto" : `${estimateRowHeight(layout.rows[r].lines)}px`;
      if (t === token) count++;
      else {
        if (count) run(token, count);
        token = t;
        count = 1;
      }
    }
    if (count) run(token, count);
    rowTracks = parts.join(" ");
  }
  const gridStyle = {
    gridTemplateColumns: `var(--_et-time-width) repeat(${colCount}, minmax(var(--_et-column-min-width), 1fr))`,
    gridTemplateRows: `auto ${rowTracks}`,
    "--et-columns": colCount,
  } as CSSProperties;
  const bodyRow = (r: number) => r + 2;
  const bodyColumn = (c: number) => c + 2;

  const rows = [];
  for (let r = first; r < last; r++) {
    rows.push(
      <BodyRow
        key={r}
        gridRow={bodyRow(r)}
        index={r}
        layout={layout}
        cardsByCell={cardsByCell}
        itemById={itemById}
        band={band}
        c0={c0}
        c1={c1}
      />,
    );
  }

  const bars = [];
  for (const p of layout.placements) {
    if (p.kind !== "bar" || p.rowEnd < first || p.rowStart >= last || p.columnIndex < c0 || p.columnIndex >= c1)
      continue;
    const from = Math.max(first, p.rowStart);
    const to = Math.min(last - 1, p.rowEnd);
    bars.push(
      <div
        key={`bar:${p.itemId}`}
        className="et-bar"
        aria-hidden="true"
        data-item={p.itemId}
        style={
          {
            gridRow: `${bodyRow(from)} / ${bodyRow(to) + 1}`,
            gridColumn: bodyColumn(p.columnIndex),
            "--et-bar-lane": p.lane,
          } as CSSProperties
        }
      />,
    );
  }

  return (
    <div
      className={band ? "et et--start bench-banded" : "et et--start"}
      style={gridStyle}
      role="table"
      aria-label="Timetable"
      aria-rowcount={rowCount + 1}
      aria-colcount={colCount + 1}
    >
      <div role="row" className="et-row">
        <div className="et-corner" role="columnheader" style={{ gridRow: 1, gridColumn: 1 }} />
        {layout.columns.map((column) => (
          <div
            key={column.id}
            role="columnheader"
            className="et-header et-header--leaf"
            style={{ gridRow: 1, gridColumn: bodyColumn(column.index) }}
          >
            {column.label}
          </div>
        ))}
      </div>
      {rows}
      {bars}
    </div>
  );
});

interface BodyRowProps {
  readonly gridRow: number;
  readonly index: number;
  readonly layout: TimetableLayout;
  readonly cardsByCell: ReadonlyMap<string, CardPlacement[]>;
  readonly itemById: ReadonlyMap<string, BenchItem>;
  readonly band: boolean;
  /** Rendered columns [c0, c1). */
  readonly c0: number;
  readonly c1: number;
}

/** One body row. Memoized so scrolling only mounts the rows that enter the window. */
const BodyRow = memo(function BodyRow({ gridRow, index, layout, cardsByCell, itemById, band, c0, c1 }: BodyRowProps) {
  const row = layout.rows[index];
  const cells = [
    <div key="time" role="rowheader" className="et-time" style={{ gridRow, gridColumn: 1 }}>
      {formatMinutes(row.start)}
    </div>,
  ];
  if (band) {
    cells.push(
      <div
        key="band"
        className="bench-band"
        style={{ gridRow, gridColumn: "2 / -1", "--et-lines": row.lines } as CSSProperties}
      />,
    );
  }
  for (let c = c0; c < c1; c++) {
    const column = layout.columns[c];
    const cards = cardsByCell.get(`${index}:${column.index}`);
    if (band && !cards) continue;
    cells.push(
      <div
        key={column.id}
        role="cell"
        className={band ? "et-cell bench-cell--banded" : "et-cell"}
        data-column={column.id}
        data-row={index}
        style={
          {
            gridRow,
            gridColumn: column.index + 2,
            "--et-lines": row.lines,
            "--et-bar-lanes": layout.barLanes[column.id] ?? 0,
          } as CSSProperties
        }
      >
        {(cards ?? []).map((p) => {
          const item = itemById.get(p.itemId) as BenchItem;
          return (
            <div key={p.itemId} className="et-card" data-item={p.itemId} data-line={p.line}>
              <span className="et-sr-only">
                {formatMinutes(item.start as number)}–{formatMinutes(item.end as number)}{" "}
              </span>
              {item.title}
            </div>
          );
        })}
      </div>,
    );
  }
  return (
    <div role="row" className="et-row" aria-rowindex={index + 2}>
      {cells}
    </div>
  );
});

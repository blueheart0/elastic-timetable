// biome-ignore-all lint/a11y/useSemanticElements: mirrors ElasticTimetable's markup so both renderers create the same DOM.
// biome-ignore-all lint/a11y/useFocusableInteractive: same as above.
import { type CardPlacement, computeLayout, formatMinutes } from "@blueheart0/elastic-timetable";
import { type CSSProperties, forwardRef, useImperativeHandle, useLayoutEffect, useMemo, useRef } from "react";
import type { BenchItem, Dataset } from "./data";

/**
 * Comparison renderer: the "JS absolute positioning" approach.
 *
 * Uses the same core layout and the same cell/card markup and CSS as ElasticTimetable,
 * but instead of CSS Grid every cell is `position: absolute`. After rendering it measures
 * each cell's height (offsetHeight), takes the tallest cell per row, and writes
 * top/left/width/height for every cell, time label and bar. It writes straight to the DOM
 * (no second React render), which is the fastest form of this approach.
 */
export interface RelayoutHandle {
  relayout(): void;
}

const TIME_WIDTH = 72; // 4.5rem
const COLUMN_MIN_WIDTH = 144; // 9rem
const HEADER_HEIGHT = 32;
const BAR_STEP = 7; // --et-bar-width + --et-bar-gap
const CELL_PADDING = 2;

export const AbsoluteTimetable = forwardRef<RelayoutHandle, { data: Dataset }>(function AbsoluteTimetable(
  { data },
  ref,
) {
  const rootRef = useRef<HTMLDivElement>(null);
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

  const relayout = () => {
    const root = rootRef.current;
    if (!root) return;
    const rowCount = layout.rows.length;
    const colCount = layout.columns.length;
    const cells = root.querySelectorAll<HTMLElement>(":scope > .et-cell");
    const times = root.querySelectorAll<HTMLElement>(":scope > .et-time");
    const headers = root.querySelectorAll<HTMLElement>(":scope > .et-header");
    const bars = root.querySelectorAll<HTMLElement>(":scope > .et-bar");

    // 1. Measure the available width and write the horizontal geometry.
    // Minus the 1px left border of .et, as in the grid version.
    const width = (root.parentElement ?? root).clientWidth - 1;
    const colWidth = Math.max(COLUMN_MIN_WIDTH, (width - TIME_WIDTH) / colCount);
    for (let c = 0; c < colCount; c++) {
      const h = headers[c].style;
      h.left = `${TIME_WIDTH + c * colWidth}px`;
      h.width = `${colWidth}px`;
    }
    for (let i = 0; i < cells.length; i++) {
      const s = cells[i].style;
      s.height = "";
      s.left = `${TIME_WIDTH + (i % colCount) * colWidth}px`;
      s.width = `${colWidth}px`;
    }
    for (let r = 0; r < rowCount; r++) times[r].style.height = "";

    // 2. Measure every cell (one forced layout) and take the tallest cell of each row.
    const heights = new Float64Array(rowCount);
    for (let r = 0; r < rowCount; r++) {
      let max = times[r].offsetHeight;
      for (let c = 0; c < colCount; c++) {
        const h = cells[r * colCount + c].offsetHeight;
        if (h > max) max = h;
      }
      heights[r] = max;
    }
    const tops = new Float64Array(rowCount + 1);
    tops[0] = HEADER_HEIGHT;
    for (let r = 0; r < rowCount; r++) tops[r + 1] = tops[r] + heights[r];

    // 3. Write the vertical geometry.
    for (let r = 0; r < rowCount; r++) {
      const t = times[r].style;
      t.top = `${tops[r]}px`;
      t.height = `${heights[r]}px`;
      for (let c = 0; c < colCount; c++) {
        const s = cells[r * colCount + c].style;
        s.top = `${tops[r]}px`;
        s.height = `${heights[r]}px`;
      }
    }
    for (const bar of bars) {
      const start = Number(bar.dataset.rowStart);
      const end = Number(bar.dataset.rowEnd);
      const col = Number(bar.dataset.col);
      const lane = Number(bar.dataset.lane);
      const s = bar.style;
      s.top = `${tops[start] + CELL_PADDING}px`;
      s.height = `${tops[end + 1] - tops[start] - 2 * CELL_PADDING}px`;
      s.left = `${TIME_WIDTH + col * colWidth + CELL_PADDING + lane * BAR_STEP}px`;
    }
    root.style.height = `${tops[rowCount]}px`;
    root.style.width = `${TIME_WIDTH + colCount * colWidth}px`;
  };

  useImperativeHandle(ref, () => ({ relayout }));
  // Re-measure whenever the rendered layout changes.
  useLayoutEffect(relayout, [layout]);

  return (
    <div ref={rootRef} className="et et--abs" role="table" aria-label="Timetable">
      <div className="et-corner" role="columnheader" style={{ width: TIME_WIDTH, height: HEADER_HEIGHT }} />
      {layout.columns.map((column) => (
        <div key={column.id} role="columnheader" className="et-header et-header--leaf" style={{ top: 0 }}>
          {column.label}
        </div>
      ))}
      {layout.rows.map((row) => (
        <div key={`t${row.index}`} role="rowheader" className="et-time" style={{ width: TIME_WIDTH }}>
          {formatMinutes(row.start)}
        </div>
      ))}
      {layout.rows.flatMap((row) =>
        layout.columns.map((column) => {
          const cards = cardsByCell.get(`${row.index}:${column.index}`) ?? [];
          return (
            <div
              key={`${row.index}:${column.id}`}
              role="cell"
              className="et-cell"
              data-column={column.id}
              data-row={row.index}
              style={{ "--et-lines": row.lines, "--et-bar-lanes": layout.barLanes[column.id] ?? 0 } as CSSProperties}
            >
              {cards.map((p) => {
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
            </div>
          );
        }),
      )}
      {layout.placements.map((p) =>
        p.kind === "bar" ? (
          <div
            key={`bar:${p.itemId}`}
            className="et-bar"
            aria-hidden="true"
            data-item={p.itemId}
            data-row-start={p.rowStart}
            data-row-end={p.rowEnd}
            data-col={p.columnIndex}
            data-lane={p.lane}
          />
        ) : null,
      )}
    </div>
  );
});

import type { Row } from "@blueheart0/elastic-timetable";
import { type RefObject, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  bodyRowTracks,
  DEFAULT_METRICS,
  estimatedTrack,
  INITIAL_COLUMNS,
  INITIAL_ROWS,
  rowHeight,
  rowSizes,
  type ThemeMetrics,
  visibleColumns,
  visibleRows,
} from "./virtual.js";

/** Rendered rows `[first, last)` and columns `[firstColumn, lastColumn)`. */
export type VirtualRange = readonly [first: number, last: number, firstColumn: number, lastColumn: number];

export interface VirtualWindow {
  readonly range: VirtualRange;
  /** `grid-template-rows` for the body rows. */
  readonly tracks: string;
  /**
   * A rendered row came out taller or shorter than its one-line estimate, so cards wrap (or are custom-sized)
   * and a row's height depends on every column's cards. Rendered rows then also render the cards of
   * columns outside the window, so scrolling sideways never changes row heights.
   */
  readonly contentVaries: boolean;
  /** Offset and height of a row below the header (px), or `null` when out of bounds. */
  readonly rowBox: (rowIndex: number) => { readonly top: number; readonly height: number } | null;
}

// useLayoutEffect warns during server rendering; there is nothing to do there anyway.
const useIsomorphicLayoutEffect = typeof document === "undefined" ? () => {} : useLayoutEffect;

const px = (value: string) => Number.parseFloat(value) || 0;

/** Reads the theme sizes from a hidden probe whose box is made of the --et-* variables (see .et-probe). */
function readMetrics(probe: HTMLElement): ThemeMetrics {
  const cs = getComputedStyle(probe);
  return {
    lineHeight: px(cs.height),
    lineGap: px(cs.paddingBottom),
    cellPadding: px(cs.paddingTop),
    timeWidth: px(cs.paddingInlineStart),
    columnMinWidth: px(cs.width),
  };
}

const sameMetrics = (a: ThemeMetrics, b: ThemeMetrics) =>
  a.lineHeight === b.lineHeight &&
  a.lineGap === b.lineGap &&
  a.cellPadding === b.cellPadding &&
  a.timeWidth === b.timeWidth &&
  a.columnMinWidth === b.columnMinWidth;

const isScrollable = (overflow: string) => overflow === "auto" || overflow === "scroll" || overflow === "overlay";

/** Ancestors that clip the table, and the nearest ones that scroll vertically or horizontally (`null`: the page). */
export function clippingAncestors(el: HTMLElement): {
  clippers: HTMLElement[];
  scroller: HTMLElement | null;
  xScroller: HTMLElement | null;
} {
  const clippers: HTMLElement[] = [];
  let scroller: HTMLElement | null = null;
  let xScroller: HTMLElement | null = null;
  for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.overflowX !== "visible" || cs.overflowY !== "visible") clippers.push(p);
    if (!scroller && isScrollable(cs.overflowY)) scroller = p;
    if (!xScroller && isScrollable(cs.overflowX)) xScroller = p;
  }
  return { clippers, scroller, xScroller };
}

const unknownHeights = (n: number) => new Float64Array(n).fill(Number.NaN);

/** Keeps measured row heights whose row still has the same line count. */
function carryOver(prevRows: readonly Row[], prev: Float64Array, rows: readonly Row[]): Float64Array {
  const next = unknownHeights(rows.length);
  for (let r = 0; r < rows.length; r++) {
    if (prevRows[r]?.lines === rows[r]?.lines) next[r] = prev[r] ?? Number.NaN;
  }
  return next;
}

function readColumnOffsets(root: HTMLElement, columnCount: number): Float64Array | null {
  const headers = root.querySelectorAll<HTMLElement>(":scope > .et-row > .et-header--leaf[data-et-col-index]");
  if (headers.length !== columnCount) return null;
  const widths = new Float64Array(columnCount);
  for (const h of headers) {
    const idx = Number(h.dataset.etColIndex);
    if (Number.isInteger(idx) && idx >= 0 && idx < columnCount) {
      widths[idx] = h.getBoundingClientRect().width;
    }
  }
  const offsets = new Float64Array(columnCount + 1);
  for (let i = 0; i < columnCount; i++) {
    offsets[i + 1] = (offsets[i] ?? 0) + (widths[i] ?? 0);
  }
  return offsets;
}

/**
 * Tracks which rows and columns of the table are near the visible area.
 *
 * Placement stays with CSS Grid. This hook only reads: the scroll position, the boxes of the table and
 * its scroll containers, and the heights of the rows it rendered (one read per rendered row, through its
 * time label, which stretches to the row). Those heights replace the estimates for the same rows once
 * they leave the window, and their average error corrects the estimates of rows never rendered, so the
 * scrollbar settles on the real size. Whenever a commit moves a row that was on screen (rows above it
 * rendered for the first time, or their estimates corrected), the scroll position is shifted by the same
 * amount before paint, so the content on screen does not jump.
 */
export function useVirtualWindow(
  enabled: boolean,
  refs: {
    readonly root: RefObject<HTMLDivElement | null>;
    readonly probe: RefObject<HTMLDivElement | null>;
    readonly corner: RefObject<HTMLDivElement | null>;
  },
  rows: readonly Row[],
  columnCount: number,
  hasCustomColumnWidths = false,
): VirtualWindow {
  const rowCount = rows.length;
  const [range, setRange] = useState<VirtualRange>(() => [
    0,
    Math.min(rowCount, INITIAL_ROWS),
    0,
    Math.min(columnCount, INITIAL_COLUMNS),
  ]);
  const [metrics, setMetrics] = useState<ThemeMetrics>(DEFAULT_METRICS);

  // Measured row heights (NaN = not rendered yet). Bumping `version` recomputes sizes from them.
  const measured = useRef<{ rows: readonly Row[]; heights: Float64Array }>({ rows, heights: unknownHeights(rowCount) });
  if (measured.current.rows !== rows) {
    measured.current = { rows, heights: carryOver(measured.current.rows, measured.current.heights, rows) };
  }
  const [version, setVersion] = useState(0);
  const [contentVaries, setContentVaries] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `version` signals new values in the mutable heights array.
  const sized = useMemo(() => rowSizes(rows, metrics, measured.current.heights), [rows, metrics, version]);

  // Handlers read the latest values through a ref, so they subscribe only once.
  const state = useRef({
    sized,
    metrics,
    columnCount,
    hasCustomColumnWidths,
    columnOffsets: null as Float64Array | null,
    clippers: [] as HTMLElement[],
    scroller: null as HTMLElement | null,
    /**
     * Top of every row (px below the header) as last committed, to keep the content on screen in place: read
     * from the DOM for rendered rows, otherwise summed from the tracks (the browser rounds each track a little).
     */
    committed: null as Float64Array | null,
    /** Which rows were rendered (on or near the screen) in the last commit. */
    wasRendered: null as Uint8Array | null,
  });
  state.current.sized = sized;
  state.current.metrics = metrics;
  state.current.columnCount = columnCount;
  state.current.hasCustomColumnWidths = hasCustomColumnWidths;

  /** Body area visible on screen, in px from the top-start edge of the first body cell. */
  const viewport = useCallback(() => {
    const root = refs.root.current;
    if (!root) return null;
    const { metrics, clippers } = state.current;
    let top = 0;
    let left = 0;
    let bottom = window.innerHeight;
    let right = window.innerWidth;
    for (const el of clippers) {
      const r = el.getBoundingClientRect();
      top = Math.max(top, r.top + el.clientTop);
      left = Math.max(left, r.left + el.clientLeft);
      bottom = Math.min(bottom, r.top + el.clientTop + el.clientHeight);
      right = Math.min(right, r.left + el.clientLeft + el.clientWidth);
    }
    const box = root.getBoundingClientRect();
    const bodyTop = box.top + root.clientTop + (refs.corner.current?.offsetHeight ?? 0);
    if (getComputedStyle(root).direction === "rtl") {
      const borderRight = box.width - root.clientWidth - root.clientLeft;
      const bodyStart = box.right - borderRight - metrics.timeWidth;
      return {
        bodyTop,
        top: top - bodyTop,
        bottom: bottom - bodyTop,
        left: bodyStart - right,
        right: bodyStart - left,
        width: root.clientWidth,
      };
    }
    const bodyLeft = box.left + root.clientLeft + metrics.timeWidth;
    return {
      bodyTop,
      top: top - bodyTop,
      bottom: bottom - bodyTop,
      left: left - bodyLeft,
      right: right - bodyLeft,
      width: root.clientWidth,
    };
  }, [refs]);

  const compute = useCallback((): VirtualRange | null => {
    const v = viewport();
    if (!v) return null;
    const { sized, metrics, columnCount, columnOffsets } = state.current;
    const [first, last] = visibleRows(sized.offsets, v.top, v.bottom);
    const [c0, c1] = visibleColumns(
      columnCount,
      v.width,
      v.left,
      v.right,
      metrics,
      undefined,
      columnOffsets ?? undefined,
    );
    return [first, last, c0, c1];
  }, [viewport]);

  const apply = useCallback((next: VirtualRange | null, sync: boolean) => {
    if (!next) return;
    const update = () => setRange((prev) => (prev.every((v, i) => v === next[i]) ? prev : next));
    // Render the newly visible rows in the same frame as the scroll, so no blank rows flash by.
    if (sync) flushSync(update);
    else update();
  }, []);

  useIsomorphicLayoutEffect(() => {
    if (!enabled) return;
    const root = refs.root.current;
    if (!root) return;
    const refresh = () => {
      const { clippers, scroller } = clippingAncestors(root);
      state.current.clippers = clippers;
      state.current.scroller = scroller;
      const probe = refs.probe.current;
      if (probe) {
        const m = readMetrics(probe);
        if (m.lineHeight > 0) setMetrics((prev) => (sameMetrics(prev, m) ? prev : m));
      }
      state.current.columnOffsets = state.current.hasCustomColumnWidths
        ? readColumnOffsets(root, state.current.columnCount)
        : null;
    };
    refresh();
    apply(compute(), false);
    const onScroll = () => apply(compute(), true);
    const onResize = () => {
      // Widths changed, so wrapping (and row heights) may have too: measure again.
      measured.current.heights.fill(Number.NaN);
      refresh();
      setVersion((n) => n + 1);
      apply(compute(), true);
    };
    // Find in page revealed hidden text of a row that is not rendered (see FindRow). The browser scrolls
    // to it next, which renders the real row; then hide the placeholder again for the next search.
    let rearm = 0;
    const onBeforeMatch = () => {
      cancelAnimationFrame(rearm);
      rearm = requestAnimationFrame(() => {
        apply(compute(), true);
        for (const el of root.querySelectorAll<HTMLElement>(":scope > .et-find[data-armed]:not([hidden])")) {
          el.setAttribute("hidden", "until-found");
        }
      });
    };
    // Capture: scroll events do not bubble, but any scrolling ancestor (or the page) reaches the document here.
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    root.addEventListener("beforematch", onBeforeMatch, { capture: true });
    return () => {
      cancelAnimationFrame(rearm);
      document.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onResize);
      root.removeEventListener("beforematch", onBeforeMatch, { capture: true });
    };
  }, [enabled, refs, compute, apply]);

  // After every commit: keep the content on screen in place, then measure the rows that were rendered.
  useIsomorphicLayoutEffect(() => {
    if (!enabled) return;
    const root = refs.root.current;
    if (!root) return;
    const s = state.current;
    const labels = root.querySelectorAll<HTMLElement>(":scope > .et-row > .et-time[data-row]");

    // Scroll anchoring (the browser's own is off: overflow-anchor: none). Pick a row in the viewport that was
    // rendered in the last commit, so it is what the user was looking at, and where it was then. If this commit
    // moved it (rows above it rendered for the first time, or their estimates corrected), shift the scroll
    // position by the same amount before paint.
    let v = viewport();
    const prev = s.committed;
    const wasRendered = s.wasRendered;
    if (v && prev && wasRendered && v.top > 0) {
      let [anchor] = visibleRows(prev, v.top, v.top, 0);
      for (let r = anchor; r < rows.length && (prev[r] ?? 0) < v.bottom; r++) {
        if (wasRendered[r] && (prev[r] ?? 0) >= v.top) {
          anchor = r;
          break;
        }
      }
      const label = root.querySelector<HTMLElement>(`:scope > .et-row > .et-time[data-row="${anchor}"]`);
      const dy = label ? label.getBoundingClientRect().top - v.bodyTop - (prev[anchor] ?? 0) : 0;
      if (Math.abs(dy) >= 0.5) {
        if (s.scroller) s.scroller.scrollTop += dy;
        else window.scrollBy(0, dy);
        v = viewport();
      }
    }

    const heights = measured.current.heights;
    const rendered = new Float64Array(rows.length).fill(Number.NaN);
    const renderedTop = new Float64Array(rows.length).fill(Number.NaN);
    let changed = false;
    let varies = false;
    for (const label of labels) {
      const r = Number(label.dataset.row);
      const box = label.getBoundingClientRect();
      const h = box.height;
      rendered[r] = h;
      if (v) renderedTop[r] = box.top - v.bodyTop;
      // NaN (never measured) fails the comparison too.
      if (h > 0 && !(Math.abs((heights[r] ?? Number.NaN) - h) < 0.5)) {
        heights[r] = h;
        changed = true;
      }
      if (h > 0 && Math.abs(h - rowHeight(rows[r]?.lines ?? 1, s.metrics)) >= 1) varies = true;
    }
    if (varies && !contentVaries) setContentVaries(true);

    // The layout as committed: rendered rows at their real height, the others at the track they were given.
    const committed = new Float64Array(rows.length + 1);
    for (let r = 0; r < rows.length; r++) {
      const top = renderedTop[r] ?? Number.NaN;
      if (!Number.isNaN(top)) committed[r] = top;
      const h = rendered[r] ?? Number.NaN;
      committed[r + 1] = (committed[r] ?? 0) + (h > 0 ? h : (s.sized.sizes[r] ?? 0));
    }
    // Rows above the rendered ones: count back from the first rendered row, so rounding does not add up from row 0.
    const firstRendered = renderedTop.findIndex((t) => !Number.isNaN(t));
    for (let r = firstRendered - 1; r >= 0; r--) {
      committed[r] = (committed[r + 1] ?? 0) - (s.sized.sizes[r] ?? 0);
    }
    s.committed = committed;
    s.wasRendered = Uint8Array.from(renderedTop, (t) => (Number.isNaN(t) ? 0 : 1));
    if (changed) setVersion((n) => n + 1);
  });

  // Rows or columns changed (new data, other range) or sizes did: recompute the window before paint.
  useIsomorphicLayoutEffect(() => {
    if (!enabled) return;
    const root = refs.root.current;
    if (root) {
      state.current.columnOffsets = hasCustomColumnWidths ? readColumnOffsets(root, columnCount) : null;
    }
    apply(compute(), false);
  }, [enabled, sized, columnCount, hasCustomColumnWidths, refs, compute, apply]);

  const first = Math.min(range[0], rowCount);
  const last = Math.min(range[1], rowCount);
  const tracks = useMemo(() => {
    const heights = measured.current.heights;
    return bodyRowTracks(rows, first, last, (r) => {
      const h = heights[r] ?? Number.NaN;
      if (!Number.isNaN(h)) return `${h}px`;
      // Nothing measured differs from the estimate: keep it in the theme's own units.
      return sized.ratio === 1 ? estimatedTrack(rows[r]?.lines ?? 1) : `${sized.sizes[r]}px`;
    });
  }, [rows, sized, first, last]);
  const rowBox = useCallback((rowIndex: number) => {
    const s = state.current.sized;
    if (rowIndex < 0 || rowIndex >= s.sizes.length) return null;
    return { top: s.offsets[rowIndex] ?? 0, height: s.sizes[rowIndex] ?? 0 };
  }, []);

  return {
    range: [first, last, Math.min(range[2], columnCount), Math.min(range[3], columnCount)],
    tracks,
    contentVaries,
    rowBox,
  };
}

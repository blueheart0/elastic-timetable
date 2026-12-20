/**
 * Framework-agnostic 2D CSS Grid virtualization window controller.
 *
 * Placement stays with CSS Grid. This controller measures `.et-probe` metrics, tracks scroll
 * containers, corrects row-height estimates with scroll anchoring, and re-arms `hidden="until-found"`
 * placeholders after browser find-in-page (`beforematch`).
 */
import type { Row } from "../types.js";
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
} from "../virtual.js";
import { clippingAncestors, stickyTopHeight } from "./scroll.js";

/** Rendered rows `[first, last)` and columns `[firstColumn, lastColumn)`. */
export type VirtualRange = readonly [first: number, last: number, firstColumn: number, lastColumn: number];

export interface VirtualWindowSnapshot {
  readonly range: VirtualRange;
  /** `grid-template-rows` for the body rows. */
  readonly tracks: string;
  /**
   * A rendered row came out taller or shorter than its one-line estimate, so cards wrap (or are custom-sized)
   * and a row's height depends on every column's cards.
   */
  readonly contentVaries: boolean;
}

export interface VirtualWindowRefs {
  readonly root: HTMLElement | null;
  readonly probe: HTMLElement | null;
  readonly corner: HTMLElement | null;
}

const px = (value: string) => Number.parseFloat(value) || 0;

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

const unknownHeights = (n: number): Float64Array => new Float64Array(n).fill(Number.NaN);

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

export interface VirtualWindowController {
  readonly syncData: (
    rows: readonly Row[],
    columnCount: number,
    hasCustomColumnWidths: boolean,
    hiddenRows?: ReadonlySet<number>,
  ) => void;
  readonly getSnapshot: () => VirtualWindowSnapshot;
  readonly rowBox: (rowIndex: number) => { readonly top: number; readonly height: number } | null;
  readonly attach: (getRefs: () => VirtualWindowRefs) => () => void;
  readonly afterCommit: (refs: VirtualWindowRefs) => void;
  readonly recomputeWindow: (refs: VirtualWindowRefs) => void;
}

const sameSet = (a: ReadonlySet<number> | undefined, b: ReadonlySet<number> | undefined): boolean => {
  if (a === b) return true;
  if (!a && (!b || b.size === 0)) return true;
  if (!b && (!a || a.size === 0)) return true;
  if (!a || !b || a.size !== b.size) return false;
  for (const v of a) if (!b.has(v)) return false;
  return true;
};

export function createVirtualWindowController(
  initialRows: readonly Row[],
  initialColumnCount: number,
  onChange: (sync: boolean) => void,
): VirtualWindowController {
  let rows = initialRows;
  let columnCount = initialColumnCount;
  let hasCustomColumnWidths = false;
  let hiddenRows: ReadonlySet<number> | undefined;
  let metrics: ThemeMetrics = DEFAULT_METRICS;
  let heights: Float64Array = unknownHeights(rows.length);
  let sized = rowSizes(rows, metrics, heights, hiddenRows);
  let contentVaries = false;
  let range: VirtualRange = [0, Math.min(rows.length, INITIAL_ROWS), 0, Math.min(columnCount, INITIAL_COLUMNS)];
  let columnOffsets: Float64Array | null = null;
  let clippers: HTMLElement[] = [];
  let scroller: HTMLElement | null = null;
  let committed: Float64Array | null = null;
  let wasRendered: Uint8Array | null = null;
  let activeRefs: (() => VirtualWindowRefs) | null = null;

  const rebuildSizes = () => {
    sized = rowSizes(rows, metrics, heights, hiddenRows);
  };

  const syncData = (
    nextRows: readonly Row[],
    nextColumnCount: number,
    nextCustomWidths: boolean,
    nextHiddenRows?: ReadonlySet<number>,
  ) => {
    let dirty = false;
    if (nextRows !== rows) {
      heights = carryOver(rows, heights, nextRows);
      rows = nextRows;
      dirty = true;
    }
    if (nextColumnCount !== columnCount) {
      columnCount = nextColumnCount;
      dirty = true;
    }
    if (!sameSet(hiddenRows, nextHiddenRows)) {
      hiddenRows = nextHiddenRows;
      dirty = true;
    }
    hasCustomColumnWidths = nextCustomWidths;
    if (dirty) rebuildSizes();
  };

  const viewport = (refs: VirtualWindowRefs) => {
    const root = refs.root;
    if (!root) return null;
    const win = root.ownerDocument.defaultView ?? window;
    let top = 0;
    let left = 0;
    let bottom = win.innerHeight;
    let right = win.innerWidth;
    for (const el of clippers) {
      const r = el.getBoundingClientRect();
      top = Math.max(top, r.top + el.clientTop);
      left = Math.max(left, r.left + el.clientLeft);
      bottom = Math.min(bottom, r.top + el.clientTop + el.clientHeight);
      right = Math.min(right, r.left + el.clientLeft + el.clientWidth);
    }
    const box = root.getBoundingClientRect();
    const bodyTop = box.top + root.clientTop + stickyTopHeight(root, refs.corner);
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
  };

  const compute = (refs: VirtualWindowRefs): VirtualRange | null => {
    const v = viewport(refs);
    if (!v) return null;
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
  };

  const apply = (next: VirtualRange | null, sync: boolean) => {
    if (!next) return;
    if (range.every((val, i) => val === next[i])) return;
    range = next;
    onChange(sync);
  };

  const refresh = (refs: VirtualWindowRefs): boolean => {
    const root = refs.root;
    if (!root) return false;
    const found = clippingAncestors(root);
    clippers = found.clippers;
    scroller = found.scroller;
    let metricsChanged = false;
    if (refs.probe) {
      const m = readMetrics(refs.probe);
      if (m.lineHeight > 0 && !sameMetrics(metrics, m)) {
        metrics = m;
        rebuildSizes();
        metricsChanged = true;
      }
    }
    columnOffsets = hasCustomColumnWidths ? readColumnOffsets(root, columnCount) : null;
    return metricsChanged;
  };

  const attach = (getRefs: () => VirtualWindowRefs): (() => void) => {
    activeRefs = getRefs;
    const refs = getRefs();
    const root = refs.root;
    if (!root) return () => {};
    const doc = root.ownerDocument;
    const win = doc.defaultView ?? window;
    const metricsChanged = refresh(refs);
    const nextRange = compute(refs);
    const rangeChanged = nextRange !== null && !range.every((val, i) => val === nextRange[i]);
    if (rangeChanged) range = nextRange;
    if (metricsChanged || rangeChanged) onChange(false);

    const onScroll = () => {
      if (!activeRefs) return;
      apply(compute(activeRefs()), true);
    };
    const onResize = () => {
      if (!activeRefs) return;
      const current = activeRefs();
      heights.fill(Number.NaN);
      rebuildSizes();
      refresh(current);
      const next = compute(current);
      if (next && !range.every((val, i) => val === next[i])) range = next;
      onChange(true);
    };
    let rearm = 0;
    const onBeforeMatch = () => {
      win.cancelAnimationFrame(rearm);
      rearm = win.requestAnimationFrame(() => {
        if (!activeRefs) return;
        const current = activeRefs();
        apply(compute(current), true);
        if (!current.root) return;
        for (const el of current.root.querySelectorAll<HTMLElement>(":scope > .et-find[data-armed]:not([hidden])")) {
          el.setAttribute("hidden", "until-found");
        }
      });
    };
    doc.addEventListener("scroll", onScroll, { capture: true, passive: true });
    win.addEventListener("resize", onResize, { passive: true });
    root.addEventListener("beforematch", onBeforeMatch, { capture: true });
    return () => {
      if (activeRefs === getRefs) activeRefs = null;
      win.cancelAnimationFrame(rearm);
      doc.removeEventListener("scroll", onScroll, { capture: true });
      win.removeEventListener("resize", onResize);
      root.removeEventListener("beforematch", onBeforeMatch, { capture: true });
    };
  };

  const afterCommit = (refs: VirtualWindowRefs) => {
    const root = refs.root;
    if (!root) return;
    const win = root.ownerDocument.defaultView ?? window;
    const labels = root.querySelectorAll<HTMLElement>(":scope > .et-row > .et-time[data-row]");

    // Scroll anchoring: shift scrollTop by any drift in an already-rendered visible row before paint.
    let v = viewport(refs);
    if (v && committed && wasRendered && v.top > 0) {
      let [anchor] = visibleRows(committed, v.top, v.top, 0);
      for (let r = anchor; r < rows.length && (committed[r] ?? 0) < v.bottom; r++) {
        if (wasRendered[r] && (committed[r] ?? 0) >= v.top) {
          anchor = r;
          break;
        }
      }
      const label = root.querySelector<HTMLElement>(`:scope > .et-row > .et-time[data-row="${anchor}"]`);
      const dy = label ? label.getBoundingClientRect().top - v.bodyTop - (committed[anchor] ?? 0) : 0;
      if (Math.abs(dy) >= 0.5) {
        if (scroller) scroller.scrollTop += dy;
        else win.scrollBy(0, dy);
        v = viewport(refs);
      }
    }

    const rendered = new Float64Array(rows.length).fill(Number.NaN);
    const renderedTop = new Float64Array(rows.length).fill(Number.NaN);
    let changed = false;
    let varies = false;
    for (const label of labels) {
      const r = Number(label.dataset.row);
      if (hiddenRows?.has(r)) continue;
      const box = label.getBoundingClientRect();
      const h = box.height;
      rendered[r] = h;
      if (v) renderedTop[r] = box.top - v.bodyTop;
      if (h > 0 && !(Math.abs((heights[r] ?? Number.NaN) - h) < 0.5)) {
        heights[r] = h;
        changed = true;
      }
      if (h > 0 && Math.abs(h - rowHeight(rows[r]?.lines ?? 1, metrics)) >= 1) varies = true;
    }
    let notify = false;
    if (varies && !contentVaries) {
      contentVaries = true;
      notify = true;
    }
    if (changed) {
      rebuildSizes();
      notify = true;
    }

    const nextCommitted = new Float64Array(rows.length + 1);
    for (let r = 0; r < rows.length; r++) {
      const top = renderedTop[r] ?? Number.NaN;
      if (!Number.isNaN(top)) nextCommitted[r] = top;
      const h = rendered[r] ?? Number.NaN;
      nextCommitted[r + 1] = (nextCommitted[r] ?? 0) + (h > 0 ? h : (sized.sizes[r] ?? 0));
    }
    const firstRendered = renderedTop.findIndex((t) => !Number.isNaN(t));
    for (let r = firstRendered - 1; r >= 0; r--) {
      nextCommitted[r] = (nextCommitted[r + 1] ?? 0) - (sized.sizes[r] ?? 0);
    }
    committed = nextCommitted;
    wasRendered = Uint8Array.from(renderedTop, (t) => (Number.isNaN(t) ? 0 : 1));
    if (notify) onChange(false);
  };

  const recomputeWindow = (refs: VirtualWindowRefs) => {
    if (refs.root) {
      columnOffsets = hasCustomColumnWidths ? readColumnOffsets(refs.root, columnCount) : null;
    }
    apply(compute(refs), false);
  };

  const getSnapshot = (): VirtualWindowSnapshot => {
    const first = Math.min(range[0], rows.length);
    const last = Math.min(range[1], rows.length);
    const tracks = bodyRowTracks(
      rows,
      first,
      last,
      (r) => {
        const h = heights[r] ?? Number.NaN;
        if (!Number.isNaN(h)) return `${h}px`;
        return sized.ratio === 1 ? estimatedTrack(rows[r]?.lines ?? 1) : `${sized.sizes[r]}px`;
      },
      hiddenRows,
    );
    return {
      range: [first, last, Math.min(range[2], columnCount), Math.min(range[3], columnCount)],
      tracks,
      contentVaries,
    };
  };

  const rowBox = (rowIndex: number) => {
    if (rowIndex < 0 || rowIndex >= sized.sizes.length) return null;
    return { top: sized.offsets[rowIndex] ?? 0, height: sized.sizes[rowIndex] ?? 0 };
  };

  return {
    syncData,
    getSnapshot,
    rowBox,
    attach,
    afterCommit,
    recomputeWindow,
  };
}

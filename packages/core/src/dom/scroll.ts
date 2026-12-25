import { computePinnedOffsets } from "../columns.js";
import type { LeafColumn } from "../types.js";
import type { ScrollToOptions } from "../view.js";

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
  const doc = el.ownerDocument;
  for (let p = el.parentElement; p && p !== doc.body && p !== doc.documentElement; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.overflowX !== "visible" || cs.overflowY !== "visible") clippers.push(p);
    if (!scroller && isScrollable(cs.overflowY)) scroller = p;
    if (!xScroller && isScrollable(cs.overflowX)) xScroller = p;
  }
  return { clippers, scroller, xScroller };
}

export function isElementRtl(el: HTMLElement | null): boolean {
  return el !== null && getComputedStyle(el).direction === "rtl";
}

export function stickyTopHeight(root: HTMLElement | null, corner: HTMLElement | null): number {
  const pinnedLabel = root?.querySelector<HTMLElement>(":scope > .et-row > .et-pinned-label");
  return (corner?.offsetHeight ?? 0) + (pinnedLabel?.offsetHeight ?? 0);
}

export function stickyBottomHeight(root: HTMLElement | null): number {
  const footer = root?.querySelector<HTMLElement>(
    ":scope > .et-row--footer > .et-footer-label, :scope > .et-row--footer > .et-footer-cell",
  );
  return footer?.offsetHeight ?? 0;
}

export function scrollToRow(
  root: HTMLElement | null,
  corner: HTMLElement | null,
  rowIndex: number,
  rowCount: number,
  rowBox: (index: number) => { readonly top: number; readonly height: number } | null,
  options?: Pick<ScrollToOptions, "block" | "behavior">,
): boolean {
  if (!root || rowIndex < 0 || rowIndex >= rowCount) return false;
  const win = root.ownerDocument.defaultView ?? window;
  const { scroller: yScroller } = clippingAncestors(root);
  const headerHeight = stickyTopHeight(root, corner);
  const footerHeight = stickyBottomHeight(root);
  const yBox = yScroller ? yScroller.getBoundingClientRect() : null;
  const visibleTop = (yBox && yScroller ? yBox.top + yScroller.clientTop : 0) + headerHeight;
  const visibleHeight = (yScroller ? yScroller.clientHeight : win.innerHeight) - headerHeight - footerHeight;
  const label = root.querySelector<HTMLElement>(`:scope > .et-row > .et-time[data-row="${rowIndex}"]`);
  let top: number;
  let height: number;
  if (label) {
    const rect = label.getBoundingClientRect();
    top = rect.top;
    height = rect.height;
  } else {
    const box = rowBox(rowIndex);
    if (!box) return false;
    top = root.getBoundingClientRect().top + root.clientTop + headerHeight + box.top;
    height = box.height;
  }
  const block = options?.block ?? "start";
  const relTop = top - visibleTop;
  const delta =
    block === "start"
      ? relTop
      : block === "center"
        ? relTop - (visibleHeight - height) / 2
        : relTop < 0
          ? relTop
          : relTop + height > visibleHeight
            ? relTop + height - visibleHeight
            : 0;
  const currentTop = yScroller ? yScroller.scrollTop : win.scrollY;
  (yScroller ?? win).scrollTo({ top: Math.max(0, currentTop + delta), behavior: options?.behavior ?? "auto" });
  return true;
}

export function scrollToColumn(
  root: HTMLElement | null,
  corner: HTMLElement | null,
  columnId: string,
  options?: Pick<ScrollToOptions, "inline" | "behavior">,
): boolean {
  if (!root) return false;
  const win = root.ownerDocument.defaultView ?? window;
  const escaped = typeof CSS !== "undefined" ? CSS.escape(columnId) : columnId;
  const header = root.querySelector<HTMLElement>(`:scope > .et-row > .et-header[data-column="${escaped}"]`);
  if (!header) return false;
  if (header.hasAttribute("data-pinned")) return true;
  const { xScroller } = clippingAncestors(root);
  const timeWidth = corner?.offsetWidth ?? 0;
  let pinnedStartWidth = 0;
  let pinnedEndWidth = 0;
  const pinnedHeaders = root.querySelectorAll<HTMLElement>(":scope > .et-row > .et-header--leaf[data-pinned]");
  for (const el of pinnedHeaders) {
    const side = el.getAttribute("data-pinned");
    const width = el.getBoundingClientRect().width;
    if (side === "start") pinnedStartWidth += width;
    else if (side === "end") pinnedEndWidth += width;
  }
  const xBox = xScroller ? xScroller.getBoundingClientRect() : null;
  const containerLeft = xBox && xScroller ? xBox.left + xScroller.clientLeft : 0;
  const containerWidth = xScroller ? xScroller.clientWidth : win.innerWidth;
  const startInset = timeWidth + pinnedStartWidth;
  const visibleWidth = containerWidth - startInset - pinnedEndWidth;
  const rect = header.getBoundingClientRect();
  const inline = options?.inline ?? "start";
  let delta: number;
  if (isElementRtl(root)) {
    const visibleRight = containerLeft + containerWidth - startInset;
    const visibleLeft = containerLeft + pinnedEndWidth;
    delta =
      inline === "start"
        ? rect.right - visibleRight
        : inline === "center"
          ? rect.right - visibleRight + (visibleWidth - rect.width) / 2
          : rect.right > visibleRight
            ? rect.right - visibleRight
            : rect.left < visibleLeft
              ? rect.left - visibleLeft
              : 0;
  } else {
    const visibleLeft = containerLeft + startInset;
    const relLeft = rect.left - visibleLeft;
    delta =
      inline === "start"
        ? relLeft
        : inline === "center"
          ? relLeft - (visibleWidth - rect.width) / 2
          : relLeft < 0
            ? relLeft
            : relLeft + rect.width > visibleWidth
              ? relLeft + rect.width - visibleWidth
              : 0;
  }
  if (delta !== 0) {
    (xScroller ?? win).scrollBy({
      left: delta,
      behavior: options?.behavior ?? "auto",
    });
  }
  return true;
}

/** Measures stacked multi-level column header rows and optional pinned top band sticky offset. */
export function observeStickyHeaders(root: HTMLElement | null, headerRows: number, hasPinnedTop = false): () => void {
  if ((headerRows <= 1 && !hasPinnedTop) || !root) return () => {};
  const rows = Array.from({ length: Math.max(0, headerRows - 1) }, (_, level) =>
    root.querySelector<HTMLElement>(`:scope > .et-row > .et-header[data-et-header-row="${level}"]`),
  );
  const corner = hasPinnedTop ? root.querySelector<HTMLElement>(":scope > .et-row > .et-corner") : null;
  const measure = () => {
    let y = 0;
    for (let level = 0; level < rows.length; level++) {
      y += rows[level]?.getBoundingClientRect().height ?? 0;
      root.style.setProperty(`--_et-header-top-${level + 1}`, `${y}px`);
    }
    if (hasPinnedTop) {
      const topHeight = corner?.getBoundingClientRect().height ?? y;
      root.style.setProperty("--_et-pinned-top-offset", `${topHeight}px`);
    }
  };
  measure();
  let ro: ResizeObserver | undefined;
  if (typeof ResizeObserver !== "undefined") {
    ro = new ResizeObserver(measure);
    for (const cell of rows) if (cell) ro.observe(cell);
    if (corner) ro.observe(corner);
  }
  return () => {
    ro?.disconnect();
    for (let level = 1; level < headerRows; level++) {
      root.style.removeProperty(`--_et-header-top-${level}`);
    }
    if (hasPinnedTop) root.style.removeProperty("--_et-pinned-top-offset");
  };
}

/** Measures pinned start/end column widths and publishes sticky/focus-scroll offset CSS custom properties. */
export function observeStickyColumns(root: HTMLElement | null, columns: readonly LeafColumn[]): () => void {
  if (!root) return () => {};
  const hasPinned = columns.some((c) => c.pinned !== undefined);
  const setProps = new Set<string>();
  const applyProp = (name: string, value: string) => {
    root.style.setProperty(name, value);
    setProps.add(name);
  };
  const corner = root.querySelector<HTMLElement>(":scope > .et-row > .et-corner");
  const pinnedHeaders = Array.from(
    root.querySelectorAll<HTMLElement>(":scope > .et-row > .et-header--leaf[data-pinned][data-et-col-index]"),
  );
  const measure = () => {
    const timeWidth = corner?.getBoundingClientRect().width ?? 0;
    const widths: number[] = new Array(columns.length).fill(0);
    for (const el of pinnedHeaders) {
      const idx = Number(el.dataset.etColIndex);
      if (Number.isInteger(idx) && idx >= 0 && idx < columns.length) {
        widths[idx] = el.getBoundingClientRect().width;
      }
    }
    const { startOffsets, endOffsets, pinnedStartWidth, pinnedEndWidth } = computePinnedOffsets(
      widths,
      columns,
      timeWidth,
    );
    if (hasPinned) {
      for (const [colIndex, offset] of startOffsets) {
        applyProp(`--_et-pin-start-${colIndex}`, `${offset}px`);
      }
      for (const [colIndex, offset] of endOffsets) {
        applyProp(`--_et-pin-end-${colIndex}`, `${offset}px`);
        applyProp(`--_et-col-width-${colIndex}`, `${widths[colIndex] ?? 0}px`);
      }
      applyProp("--_et-pinned-start-width", `${pinnedStartWidth}px`);
      applyProp("--_et-pinned-end-width", `${pinnedEndWidth}px`);
    }
    applyProp("--_et-focus-scroll-top", `${stickyTopHeight(root, corner) + 4}px`);
    applyProp("--_et-focus-scroll-start", `${(corner?.offsetWidth ?? 0) + pinnedStartWidth + 4}px`);
    applyProp("--_et-focus-scroll-end", `${pinnedEndWidth + 4}px`);
    applyProp("--_et-focus-scroll-bottom", `${stickyBottomHeight(root) + 4}px`);
  };
  measure();
  let ro: ResizeObserver | undefined;
  if (typeof ResizeObserver !== "undefined") {
    ro = new ResizeObserver(measure);
    ro.observe(root);
    if (corner) ro.observe(corner);
    for (const el of pinnedHeaders) ro.observe(el);
  }
  return () => {
    ro?.disconnect();
    for (const name of setProps) root.style.removeProperty(name);
  };
}

export function scrollKeyboardDragPreviewIntoView(
  root: HTMLElement | null,
  corner: HTMLElement | null,
  dropAnchor: HTMLElement | null,
): void {
  const el = dropAnchor ?? root?.querySelector<HTMLElement>(".et-card--dragging");
  if (!el) return;
  el.style.scrollMarginTop = `${stickyTopHeight(root, corner) + 4}px`;
  el.style.scrollMarginInlineStart = `${(corner?.offsetWidth ?? 0) + 4}px`;
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
}

import { describe, expect, it } from "vitest";
import type { Row } from "./types.js";
import {
  bodyRowTracks,
  DEFAULT_METRICS,
  rowHeight,
  rowSizes,
  shouldVirtualize,
  visibleColumns,
  visibleRows,
} from "./virtual.js";

const rows = (lines: number[]): Row[] =>
  lines.map((l, index) => ({ index, start: index * 10, end: index * 10 + 10, lines: l }));

describe("virtualization math", () => {
  it("turns on automatically from the threshold, and can be forced", () => {
    expect(shouldVirtualize("auto", 100, 14, 1500)).toBe(false);
    expect(shouldVirtualize("auto", 100, 15, 1500)).toBe(true);
    expect(shouldVirtualize(true, 1, 1, 1500)).toBe(true);
    expect(shouldVirtualize(false, 1000, 1000, 1500)).toBe(false);
  });

  it("estimates a row from its lines like the CSS does (border included)", () => {
    // 28 * 2 + 2 + 2 * 2 + 1
    expect(rowHeight(2, DEFAULT_METRICS)).toBe(63);
    // Rows with no lines are as tall as one line (the time label sets the height).
    expect(rowHeight(0, DEFAULT_METRICS)).toBe(rowHeight(1, DEFAULT_METRICS));
  });

  it("finds the rows in view with overscan", () => {
    expect(visibleRows(new Float64Array([0]), 0, 100)).toEqual([0, 0]);
    expect(visibleRows(new Float64Array([]), 0, 100)).toEqual([0, 0]);
    const { offsets } = rowSizes(rows(Array(100).fill(1)), DEFAULT_METRICS); // 33px each
    expect(visibleRows(offsets, 0, 330, 0)).toEqual([0, 10]);
    expect(visibleRows(offsets, 660, 660, 0)).toEqual([20, 21]);
    expect(visibleRows(offsets, 660, 990, 2)).toEqual([18, 32]);
    expect(visibleRows(offsets, 99999, 100500, 0)).toEqual([99, 100]);
  });

  it("finds the columns in view from equal column widths", () => {
    expect(visibleColumns(0, 500, 0, 100, DEFAULT_METRICS)).toEqual([0, 0]);
    // 10 columns in 1512px: (1512 - 72) / 10 = 144px each
    expect(visibleColumns(10, 1512, 0, 300, DEFAULT_METRICS, 0)).toEqual([0, 3]);
    expect(visibleColumns(10, 1512, 500, 800, DEFAULT_METRICS, 1)).toEqual([2, 7]);
    expect(visibleColumns(4, 1000, 9999, 10500, DEFAULT_METRICS, 0)).toEqual([3, 4]);
    expect(visibleColumns(4, 1000, 500, 100, DEFAULT_METRICS, 0)).toEqual([2, 3]);
  });

  it("finds the columns in view from custom column offsets and falls back on mismatched length", () => {
    const offsets = new Float64Array([0, 240, 360, 660, 800]);
    expect(visibleColumns(4, 900, 0, 250, DEFAULT_METRICS, 0, offsets)).toEqual([0, 2]);
    expect(visibleColumns(4, 900, 250, 500, DEFAULT_METRICS, 1, offsets)).toEqual([0, 4]);
    expect(visibleColumns(4, 900, 670, 900, DEFAULT_METRICS, 0, offsets)).toEqual([3, 4]);
    const skewed = new Float64Array([0, 50, 100, 700, 800]);
    expect(visibleColumns(4, 900, 120, 200, DEFAULT_METRICS, 0, skewed)).toEqual([2, 3]);
    expect(visibleColumns(4, 900, 450, 600, DEFAULT_METRICS, 0, new Float64Array([0, 50, 100]))).toEqual([2, 3]);
  });

  it("uses measured heights, ignores sub-pixel noise, and scales multi-line estimates", () => {
    const measured = new Float64Array([66, Number.NaN, 66, Number.NaN]);
    const sized = rowSizes(rows([1, 1, 1, 1]), DEFAULT_METRICS, measured);
    expect(sized.ratio).toBe(2);
    expect([...sized.sizes]).toEqual([66, 66, 66, 66]);
    expect(sized.offsets[4]).toBe(264);

    const noisy = rowSizes(rows([1]), DEFAULT_METRICS, new Float64Array([33 * 1.0005]));
    expect(noisy.ratio).toBe(1);
    const scaled = rowSizes(rows([1]), DEFAULT_METRICS, new Float64Array([33 * 1.002]));
    expect(scaled.ratio).toBeCloseTo(1.002, 5);

    const multi = rowSizes(rows([1, 2, 1]), DEFAULT_METRICS, new Float64Array([33, Number.NaN, 33]));
    expect(multi.sizes[1]).toBe(63);
    const multiMeasured = rowSizes(rows([1, 2, 1]), DEFAULT_METRICS, new Float64Array([33, 126, Number.NaN]));
    expect(multiMeasured.ratio).toBeCloseTo(159 / 96, 5);
  });

  it("keeps rendered rows auto and sizes the others", () => {
    const tracks = bodyRowTracks(rows([1, 1, 2, 1, 1]), 2, 3);
    expect(tracks).toBe(
      "repeat(2, calc(1 * var(--_et-line-height) + 0 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px)) auto " +
        "repeat(2, calc(1 * var(--_et-line-height) + 0 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px))",
    );
    expect(bodyRowTracks(rows([1, 2, 1]), 0, 1)).toBe(
      "auto calc(2 * var(--_et-line-height) + 1 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px) " +
        "calc(1 * var(--_et-line-height) + 0 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px)",
    );
    expect(bodyRowTracks(rows([1, 1]), 0, 2, () => "10px")).toBe("repeat(2, auto)");
  });

  it("collapses hiddenRows to 0px and excludes them from measured height ratios", () => {
    const hidden = new Set([1, 2]);
    const measured = new Float64Array([66, 999, 999, Number.NaN]);
    const sized = rowSizes(rows([1, 1, 1, 1]), DEFAULT_METRICS, measured, hidden);
    expect(sized.ratio).toBe(2);
    expect([...sized.sizes]).toEqual([66, 0, 0, 66]);
    expect([...sized.offsets]).toEqual([0, 66, 66, 66, 132]);
    expect(bodyRowTracks(rows([1, 1, 1, 1]), 0, 4, undefined, hidden)).toBe("auto repeat(2, 0px) auto");
  });
});

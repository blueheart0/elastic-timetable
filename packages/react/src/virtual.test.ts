import type { Row } from "@blueheart0/elastic-timetable";
import { describe, expect, it } from "vitest";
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
    const { offsets } = rowSizes(rows(Array(100).fill(1)), DEFAULT_METRICS); // 33px each
    expect(visibleRows(offsets, 0, 330, 0)).toEqual([0, 10]);
    expect(visibleRows(offsets, 660, 990, 2)).toEqual([18, 32]);
    expect(visibleRows(offsets, 99999, 100500, 0)).toEqual([99, 100]);
  });

  it("finds the columns in view from equal column widths", () => {
    // 10 columns in 1512px: (1512 - 72) / 10 = 144px each
    expect(visibleColumns(10, 1512, 0, 300, DEFAULT_METRICS, 0)).toEqual([0, 3]);
    expect(visibleColumns(10, 1512, 500, 800, DEFAULT_METRICS, 1)).toEqual([2, 7]);
  });

  it("finds the columns in view from custom column offsets", () => {
    const offsets = new Float64Array([0, 240, 360, 660, 800]);
    expect(visibleColumns(4, 900, 0, 250, DEFAULT_METRICS, 0, offsets)).toEqual([0, 2]);
    expect(visibleColumns(4, 900, 250, 500, DEFAULT_METRICS, 1, offsets)).toEqual([0, 4]);
    expect(visibleColumns(4, 900, 670, 900, DEFAULT_METRICS, 0, offsets)).toEqual([3, 4]);
  });

  it("uses measured heights and scales the estimates of rows not measured yet", () => {
    const measured = new Float64Array([66, Number.NaN, 66, Number.NaN]);
    const sized = rowSizes(rows([1, 1, 1, 1]), DEFAULT_METRICS, measured);
    expect(sized.ratio).toBe(2);
    expect([...sized.sizes]).toEqual([66, 66, 66, 66]);
    expect(sized.offsets[4]).toBe(264);
  });

  it("keeps rendered rows auto and sizes the others", () => {
    const tracks = bodyRowTracks(rows([1, 1, 2, 1, 1]), 2, 3);
    expect(tracks).toBe(
      "repeat(2, calc(1 * var(--_et-line-height) + 0 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px)) auto " +
        "repeat(2, calc(1 * var(--_et-line-height) + 0 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px))",
    );
    expect(bodyRowTracks(rows([1, 1]), 0, 2, () => "10px")).toBe("repeat(2, auto)");
  });
});

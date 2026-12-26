import { describe, expect, it } from "vitest";
import { computeLayout } from "./layout.js";
import {
  collapsedRangeKey,
  composeCellDisabled,
  computeCollapsedRanges,
  computeNowIndicator,
  defaultCollapsedRangeLabel,
  resolveBackgroundRanges,
} from "./ranges.js";
import type { ColumnDef, Row, TimetableItem } from "./types.js";

const cols: ColumnDef[] = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];

const makeLayout = (
  items: TimetableItem[] = [],
  options: { start?: string; end?: string; step?: number; columns?: ColumnDef[] } = {},
) =>
  computeLayout(items, options.columns ?? cols, {
    start: options.start ?? "09:00",
    end: options.end ?? "12:00",
    step: options.step ?? 30,
  });

describe("resolveBackgroundRanges", () => {
  it("returns empty results when ranges, rows, or columns are empty", () => {
    const layout = makeLayout();
    expect(resolveBackgroundRanges(undefined, layout)).toEqual({
      bands: [],
      disabledCellReasons: new Map(),
    });
    expect(resolveBackgroundRanges([], layout)).toEqual({
      bands: [],
      disabledCellReasons: new Map(),
    });
    const noCols = makeLayout([], { columns: [] });
    expect(resolveBackgroundRanges([{ start: "09:00", end: "10:00" }], noCols).bands).toEqual([]);
  });

  it("resolves all columns, a single column, multiple columns, and skips unknown columns", () => {
    const layout = makeLayout();
    const resolved = resolveBackgroundRanges(
      [
        { id: "biz", start: "09:00", end: "10:00", kind: "business", label: "Open" },
        { column: "a", start: "10:00", end: "10:30", kind: "break", className: "lunch", label: "Break" },
        { column: ["b", "missing"], start: "10:30", end: "11:00", kind: "blocked", reason: "Maintenance" },
        { column: "missing", start: "09:00", end: "10:00" },
        { column: "a", start: "11:00", end: "11:30" },
      ],
      layout,
    );

    expect(resolved.bands).toHaveLength(5);
    expect(resolved.bands[0]).toMatchObject({
      key: "biz:a:0:1",
      id: "biz",
      kind: "business",
      column: "a",
      columnIndex: 0,
      rowStart: 0,
      rowEnd: 1,
      start: 540,
      end: 600,
      label: "Open",
      disabled: false,
      collapsible: false,
    });
    expect(resolved.bands[2]).toMatchObject({
      kind: "break",
      column: "a",
      rowStart: 2,
      rowEnd: 2,
      className: "lunch",
      label: "Break",
      disabled: false,
    });
    expect(resolved.bands[3]).toMatchObject({
      kind: "blocked",
      column: "b",
      rowStart: 3,
      rowEnd: 3,
      disabled: true,
      reason: "Maintenance",
    });
    expect(resolved.bands[4]).toMatchObject({
      kind: "custom",
      column: "a",
      rowStart: 4,
      rowEnd: 4,
      disabled: false,
    });
    expect(resolved.disabledCellReasons.get("3:1")).toBe("Maintenance");
    expect(resolved.disabledCellReasons.size).toBe(1);
  });

  it("clips ranges to axis bounds, wraps string and numeric overnight ranges, and ignores empty spans", () => {
    const overnight = makeLayout([], { start: "22:00", end: "02:00", step: 60 });
    const resolved = resolveBackgroundRanges(
      [
        { start: "21:00", end: "23:00", kind: "business" },
        { start: "00:30", end: "03:00", kind: "break" },
        { start: "23:00", end: "01:00", kind: "blocked", label: "Closed" },
        { start: "23:00", end: "23:00", kind: "blocked" },
        { start: 1400, end: 1380, kind: "blocked" },
        { start: "10:00", end: "11:00", kind: "custom" },
      ],
      overnight,
    );

    const colA = resolved.bands.filter((b) => b.column === "a");
    expect(colA.map((b) => [b.kind, b.rowStart, b.rowEnd])).toEqual([
      ["business", 0, 0],
      ["break", 2, 3],
      ["blocked", 1, 2],
      ["blocked", 1, 3],
    ]);
    expect(resolved.disabledCellReasons.get("1:0")).toBe("Closed");
    expect(resolved.disabledCellReasons.get("2:0")).toBe("Closed");
    expect(resolved.disabledCellReasons.get("3:0")).toBe(true);
  });

  it("merges disabled cell reasons without overwriting an existing string reason", () => {
    const layout = makeLayout();
    const resolved = resolveBackgroundRanges(
      [
        { column: "a", start: "09:00", end: "09:30", kind: "blocked" },
        { column: "a", start: "09:00", end: "09:30", kind: "blocked", reason: "Cleaning" },
        { column: "a", start: "09:00", end: "09:30", kind: "blocked", reason: "Later reason" },
        { column: "a", start: "09:30", end: "10:00", kind: "blocked", disabled: false },
      ],
      layout,
    );

    expect(resolved.disabledCellReasons.get("0:0")).toBe("Cleaning");
    expect(resolved.disabledCellReasons.has("1:0")).toBe(false);
    expect(resolved.bands[0]?.disabled).toBe(true);
    expect(resolved.bands[0]?.reason).toBeUndefined();
    expect(resolved.bands[3]?.disabled).toBe(false);
  });

  it("uses label as default disabled reason when disabled is explicitly true", () => {
    const layout = makeLayout();
    const resolved = resolveBackgroundRanges(
      [{ column: "a", start: "09:00", end: "09:30", kind: "break", disabled: true, label: "Lunch break" }],
      layout,
    );
    expect(resolved.disabledCellReasons.get("0:0")).toBe("Lunch break");
  });

  it("ignores bands whose rowEnd precedes rowStart after clipping", () => {
    const layout = makeLayout([], { start: "09:00", end: "10:00", step: 30 });
    expect(resolveBackgroundRanges([{ start: "08:00", end: "09:00" }], layout).bands).toEqual([]);
    expect(resolveBackgroundRanges([{ start: "10:00", end: "11:00" }], layout).bands).toEqual([]);
  });
});

describe("composeCellDisabled", () => {
  const layout = makeLayout();
  const cell0 = { column: "a", row: 0, start: 540, end: 570 };
  const cell1 = { column: "a", row: 1, start: 570, end: 600 };

  it("returns original callback unchanged when no range disables cells", () => {
    const userFn = () => false;
    const composed = composeCellDisabled(userFn, new Map());
    expect(composed.isCellDisabled).toBe(userFn);
    expect(composed.getCellDisabledReason).toBeUndefined();
  });

  it("combines user disabled predicate with range reasons", () => {
    const colA = layout.columns[0];
    if (!colA) throw new Error("expected column a");
    const userFn = (cell: typeof cell0) => cell.row === 1;
    const map = new Map<string, string | true>([
      ["0:0", "Blocked"],
      ["2:0", true],
    ]);
    const composed = composeCellDisabled(userFn, map);
    expect(composed.isCellDisabled?.(cell0, colA)).toBe(true);
    expect(composed.isCellDisabled?.(cell1, colA)).toBe(true);
    expect(composed.isCellDisabled?.({ column: "a", row: 3, start: 630, end: 660 }, colA)).toBe(false);
    expect(composed.getCellDisabledReason?.(cell0, colA)).toBe("Blocked");
    expect(composed.getCellDisabledReason?.({ column: "a", row: 2, start: 600, end: 630 }, colA)).toBeUndefined();
    expect(composed.getCellDisabledReason?.(cell1, colA)).toBeUndefined();
  });
});

describe("computeCollapsedRanges", () => {
  it("returns empty when disabled and no collapsible bands exist or layout is empty", () => {
    const layout = makeLayout();
    expect(computeCollapsedRanges(layout)).toEqual({
      byStartRow: new Map(),
      hiddenRows: new Set(),
      ownerByRow: new Map(),
      ranges: [],
    });
    expect(computeCollapsedRanges(layout, { collapseEmptyRanges: false }).ranges).toEqual([]);
    expect(computeCollapsedRanges(makeLayout([], { columns: [] }), { collapseEmptyRanges: true }).ranges).toEqual([]);
  });

  it("collapses runs of empty rows respecting minRun, occupied cards, bars, and nowRow", () => {
    const layout = makeLayout(
      [
        { id: "c1", column: "a", start: "09:00", end: "09:30" },
        { id: "b1", column: "b", start: "10:30", end: "11:30" },
      ],
      { start: "09:00", end: "13:00", step: 30 },
    );
    // rows: 0(c1), 1(empty), 2(empty), 3(b1), 4(b1), 5(empty), 6(empty), 7(empty)
    const collapsed = computeCollapsedRanges(layout, { collapseEmptyRanges: true, nowRow: 6 });
    expect(collapsed.ranges).toEqual([{ rowStart: 1, rowEnd: 2, start: 570, end: 630, rowCount: 2 }]);
    expect([...collapsed.hiddenRows]).toEqual([2]);
    expect(collapsed.ownerByRow.get(1)).toBe(1);
    expect(collapsed.ownerByRow.get(2)).toBe(1);

    const minThree = computeCollapsedRanges(layout, { collapseEmptyRanges: 3 });
    expect(minThree.ranges).toEqual([{ rowStart: 5, rowEnd: 7, start: 690, end: 780, rowCount: 3 }]);

    const expanded = computeCollapsedRanges(layout, {
      collapseEmptyRanges: true,
      nowRow: 6,
      expandedKeys: new Set([collapsedRangeKey(1, 2)]),
    });
    expect(expanded.ranges).toEqual([]);
    expect(expanded.hiddenRows.size).toBe(0);
  });

  it("collapses full-width collapsible bands even when collapseEmptyRanges is off, and splits runs when label changes", () => {
    const layout = makeLayout([{ id: "m1", column: "a", start: "09:00", end: "09:30" }], {
      start: "09:00",
      end: "12:00",
      step: 30,
    });
    const resolved = resolveBackgroundRanges(
      [
        { start: "09:30", end: "10:00", kind: "break", label: "Coffee", collapsible: true },
        { start: "10:00", end: "11:00", kind: "break", label: "Lunch", collapsible: true },
        // Partial-column collapsible range should NOT collapse on its own
        { column: "a", start: "11:00", end: "11:30", kind: "blocked", label: "Only A", collapsible: true },
      ],
      layout,
    );

    const onlyBands = computeCollapsedRanges(layout, { backgroundRanges: resolved.bands });
    expect(onlyBands.ranges).toEqual([
      { rowStart: 1, rowEnd: 1, start: 570, end: 600, rowCount: 1, label: "Coffee" },
      { rowStart: 2, rowEnd: 3, start: 600, end: 660, rowCount: 2, label: "Lunch" },
    ]);
    expect([...onlyBands.hiddenRows]).toEqual([3]);

    // With collapseEmptyRanges: true, rows 4-5 collapse together as an unlabeled 2-row run.
    const withAuto = computeCollapsedRanges(layout, {
      collapseEmptyRanges: true,
      backgroundRanges: resolved.bands,
    });
    expect(withAuto.ranges).toEqual([
      { rowStart: 1, rowEnd: 1, start: 570, end: 600, rowCount: 1, label: "Coffee" },
      { rowStart: 2, rowEnd: 3, start: 600, end: 660, rowCount: 2, label: "Lunch" },
      { rowStart: 4, rowEnd: 5, start: 660, end: 720, rowCount: 2 },
    ]);
  });

  it("prefers full-width collapsible labels over outer background bands and keeps non-collapsible disabled rows visible", () => {
    const layout = makeLayout([{ id: "m1", column: "a", start: "09:00", end: "09:30" }], {
      start: "09:00",
      end: "12:30",
      step: 30,
    });
    const resolved = resolveBackgroundRanges(
      [
        { start: "09:00", end: "12:30", kind: "business", label: "Open" },
        { column: "b", start: "09:30", end: "10:00", kind: "blocked", reason: "Maintenance" },
        { start: "10:00", end: "11:00", kind: "break", label: "Lunch", collapsible: true },
        { start: "11:00", end: "11:30", kind: "blocked", label: "Closed", collapsible: true },
      ],
      layout,
    );

    const collapsed = computeCollapsedRanges(layout, {
      collapseEmptyRanges: true,
      backgroundRanges: resolved.bands,
    });
    expect(collapsed.ranges).toEqual([
      { rowStart: 2, rowEnd: 3, start: 600, end: 660, rowCount: 2, label: "Lunch" },
      { rowStart: 4, rowEnd: 4, start: 660, end: 690, rowCount: 1, label: "Closed" },
      { rowStart: 5, rowEnd: 6, start: 690, end: 750, rowCount: 2, label: "Open" },
    ]);
    expect([...collapsed.hiddenRows]).toEqual([3, 6]);
  });

  it("formats default collapsed range labels for labeled, singular, and plural runs", () => {
    expect(
      defaultCollapsedRangeLabel({ rowStart: 1, rowEnd: 2, start: 720, end: 780, rowCount: 2, label: "Lunch" }),
    ).toBe("12:00–13:00 · Lunch");
    expect(defaultCollapsedRangeLabel({ rowStart: 1, rowEnd: 1, start: 720, end: 750, rowCount: 1 })).toBe(
      "12:00–12:30 · 1 empty slot",
    );
    expect(defaultCollapsedRangeLabel({ rowStart: 1, rowEnd: 3, start: 720, end: 810, rowCount: 3 })).toBe(
      "12:00–13:30 · 3 empty slots",
    );
  });
});

describe("computeNowIndicator", () => {
  it("computes normalized offsets, handles null/out-of-range/overnight/zero-duration rows", () => {
    const layout = makeLayout([], { start: "09:00", end: "11:00", step: 30 });
    expect(computeNowIndicator(layout.rows, null)).toBeNull();
    expect(computeNowIndicator(layout.rows, undefined)).toBeNull();
    expect(computeNowIndicator(layout.rows, "08:00")).toBeNull();
    expect(computeNowIndicator(layout.rows, "09:00")).toEqual({ row: 0, offset: 0, minutes: 540 });
    expect(computeNowIndicator(layout.rows, "09:15")).toEqual({ row: 0, offset: 0.5, minutes: 555 });
    expect(computeNowIndicator(layout.rows, "10:59")).toEqual({
      row: 3,
      offset: 29 / 30,
      minutes: 659,
    });

    const overnight = makeLayout([], { start: "23:00", end: "02:00", step: 60 });
    expect(computeNowIndicator(overnight.rows, "00:30")).toEqual({ row: 1, offset: 0.5, minutes: 1470 });

    const zeroDuration: Row[] = [{ index: 0, start: 540, end: 540, lines: 1 }];
    expect(computeNowIndicator(zeroDuration, "09:00")).toBeNull();
  });
});

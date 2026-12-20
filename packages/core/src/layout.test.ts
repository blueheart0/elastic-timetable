import { describe, expect, it } from "vitest";
import { computeLayout, rowRange } from "./layout.js";
import type { CardPlacement, ColumnDef, TimetableItem, TimetableLayout } from "./types.js";

const columns: ColumnDef[] = [{ id: "a" }, { id: "b" }];
const base = { start: "09:00", end: "10:00", step: 10 } as const;

const cards = (layout: TimetableLayout) => layout.placements.filter((p): p is CardPlacement => p.kind === "card");
const cardsAt = (layout: TimetableLayout, row: number, column: string) =>
  cards(layout)
    .filter((c) => c.row === row && c.column === column)
    .sort((x, y) => x.line - y.line)
    .map((c) => c.itemId);

describe("computeLayout — rows", () => {
  it("creates one row per step with a minimum of one line", () => {
    const layout = computeLayout([], columns, base);
    expect(layout.rows).toHaveLength(6);
    expect(layout.rows[0]).toEqual({ index: 0, start: 540, end: 550, lines: 1 });
    expect(layout.rows.every((r) => r.lines === 1)).toBe(true);
  });

  it("keeps a partial last row when the range is not a multiple of step", () => {
    const layout = computeLayout([], columns, { start: "09:00", end: "09:25", step: 10 });
    expect(layout.rows.map((r) => [r.start, r.end])).toEqual([
      [540, 550],
      [550, 560],
      [560, 565],
    ]);
  });

  it("allows empty rows to collapse with minLines: 0", () => {
    const layout = computeLayout([], columns, { ...base, minLines: 0 });
    expect(layout.rows.every((r) => r.lines === 0)).toBe(true);
  });

  it("grows a row in every column to the busiest cell of that row", () => {
    const items: TimetableItem[] = [
      { id: "1", column: "a", start: "09:00", end: "09:10" },
      { id: "2", column: "a", start: "09:00", end: "09:10" },
      { id: "3", column: "a", start: "09:05", end: "09:10" },
      { id: "4", column: "b", start: "09:00", end: "09:10" },
    ];
    const layout = computeLayout(items, columns, base);
    expect(layout.rows[0]?.lines).toBe(3);
    expect(layout.rows[1]?.lines).toBe(1);
    expect(cards(layout).find((c) => c.itemId === "4")?.columnIndex).toBe(1);
  });
});

describe("computeLayout — stacking order", () => {
  it("stacks by order, then by input order, without overlapping", () => {
    const items: TimetableItem[] = [
      { id: "late", column: "a", start: "09:00", end: "09:10", order: 3 },
      { id: "no-order-1", column: "a", start: "09:00", end: "09:10" },
      { id: "first", column: "a", start: "09:00", end: "09:10", order: 1 },
      { id: "no-order-2", column: "a", start: "09:00", end: "09:10" },
    ];
    const layout = computeLayout(items, columns, base);
    expect(cardsAt(layout, 0, "a")).toEqual(["first", "late", "no-order-1", "no-order-2"]);
  });

  it("does not let an item ending on a row boundary occupy the next row", () => {
    const items: TimetableItem[] = [
      { id: "x", column: "a", start: "09:00", end: "09:20" },
      { id: "y", column: "a", start: "09:20", end: "09:30" },
    ];
    const layout = computeLayout(items, columns, { ...base, mode: "repeat" });
    expect(cardsAt(layout, 1, "a")).toEqual(["x"]);
    expect(cardsAt(layout, 2, "a")).toEqual(["y"]);
  });

  it("snaps an item starting mid-row into that row", () => {
    const layout = computeLayout([{ id: "x", column: "a", start: "09:15", end: "09:18" }], columns, base);
    expect(cardsAt(layout, 1, "a")).toEqual(["x"]);
  });

  it("treats a zero-length item as one row", () => {
    const layout = computeLayout([{ id: "x", column: "a", start: "09:10", end: "09:10" }], columns, base);
    expect(cards(layout)).toEqual([expect.objectContaining({ itemId: "x", row: 1, rowSpan: 1 })]);
  });
});

describe('computeLayout — mode "start"', () => {
  const items: TimetableItem[] = [
    { id: "long", column: "a", start: "09:00", end: "09:30", order: 1 },
    { id: "short", column: "a", start: "09:10", end: "09:20", order: 2 },
    { id: "long2", column: "a", start: "09:10", end: "09:40", order: 3 },
    { id: "after", column: "a", start: "09:30", end: "09:50", order: 4 },
  ];
  const layout = computeLayout(items, columns, base);

  it("places one card per item, in its first row", () => {
    expect(cards(layout).map((c) => [c.itemId, c.row, c.rowSpan, c.isFirst, c.isLast, c.clippedStart])).toEqual([
      ["long", 0, 3, true, true, false],
      ["short", 1, 1, true, true, false],
      ["long2", 1, 3, true, true, false],
      ["after", 3, 2, true, true, false],
    ]);
  });

  it("only counts cards starting in a row toward its height", () => {
    expect(layout.rows.map((r) => r.lines)).toEqual([1, 2, 1, 1, 1, 1]);
  });

  it("adds bars for multi-row items and reuses free lanes", () => {
    const bars = layout.placements.filter((p) => p.kind === "bar");
    expect(bars.map((b) => [b.itemId, b.rowStart, b.rowEnd, b.lane])).toEqual([
      ["long", 0, 2, 0],
      ["long2", 1, 3, 1],
      ["after", 3, 4, 0],
    ]);
    expect(layout.barLanes).toEqual({ a: 2, b: 0 });
  });

  it("sorts bars by start row then order when given out of order", () => {
    const unordered = computeLayout(
      [
        { id: "later", column: "a", start: "09:30", end: "09:50", order: 1 },
        { id: "same-2", column: "a", start: "09:10", end: "09:40", order: 2 },
        { id: "same-1", column: "a", start: "09:10", end: "09:30", order: 1 },
      ],
      columns,
      base,
    );
    const bars = unordered.placements.filter((p) => p.kind === "bar");
    expect(bars.map((b) => [b.itemId, b.lane])).toEqual([
      ["same-1", 0],
      ["same-2", 1],
      ["later", 0],
    ]);
  });

  it("caps visible bar lanes with maxBarLanes and counts hidden bars", () => {
    const capped = computeLayout(
      [
        { id: "b1", column: "a", start: "09:00", end: "09:30", order: 1 },
        { id: "b2", column: "a", start: "09:10", end: "09:40", order: 2 },
      ],
      columns,
      { ...base, maxBarLanes: 1 },
    );
    expect(capped.barLanes).toEqual({ a: 1, b: 0 });
    expect(capped.hiddenBars).toEqual({ a: 1, b: 0 });
    expect(capped.placements.filter((p) => p.kind === "bar").map((b) => b.itemId)).toEqual(["b1"]);
  });
});

describe('computeLayout — mode "repeat"', () => {
  it("shows a card in every covered row and marks the first and last", () => {
    const layout = computeLayout(
      [
        { id: "long", column: "a", start: "09:00", end: "09:30", order: 1 },
        { id: "short", column: "a", start: "09:10", end: "09:20", order: 2 },
      ],
      columns,
      { ...base, mode: "repeat" },
    );
    expect(cardsAt(layout, 0, "a")).toEqual(["long"]);
    expect(cardsAt(layout, 1, "a")).toEqual(["long", "short"]);
    expect(cardsAt(layout, 2, "a")).toEqual(["long"]);
    const longCards = cards(layout).filter((c) => c.itemId === "long");
    expect(longCards.map((c) => [c.isFirst, c.isLast])).toEqual([
      [true, false],
      [false, false],
      [false, true],
    ]);
    expect(layout.placements.some((p) => p.kind === "bar")).toBe(false);
    expect(layout.rows.map((r) => r.lines)).toEqual([1, 2, 1, 1, 1, 1]);
  });
});

describe("computeLayout — overnight and carried-over", () => {
  const days: ColumnDef[] = [
    { id: "d1", children: [{ id: "d1/a" }] },
    { id: "d2", children: [{ id: "d2/a" }] },
  ];

  it("handles axis start and end boundaries on an overnight axis", () => {
    const layout = computeLayout(
      [
        { id: "at-start", column: "a", start: "22:00", end: "22:30" },
        { id: "at-midnight", column: "a", start: "23:00", end: "00:00" },
        { id: "at-end", column: "a", start: "02:00", end: "02:30" },
      ],
      columns,
      { start: "22:00", end: "02:00", step: 30 },
    );
    expect(cards(layout).map((c) => [c.itemId, c.row, c.carriedOver])).toEqual([
      ["at-start", 0, false],
      ["at-midnight", 2, false],
    ]);
    expect(layout.skipped).toEqual([{ itemId: "at-end", reason: "out-of-range" }]);

    const numericAxis = computeLayout([{ id: "zero", column: "a", start: 0, end: 60 }], columns, {
      start: 0,
      end: 1500,
      step: 60,
    });
    expect(cards(numericAxis)).toEqual([expect.objectContaining({ itemId: "zero", row: 0, carriedOver: false })]);
  });

  it("places only the carried-over part when the start day is outside the axis", () => {
    const layout = computeLayout([{ id: "night", column: "d1/a", start: "23:00", end: "01:00" }], days, {
      start: "00:00",
      end: "12:00",
      step: 60,
    });
    expect(layout.skipped).toEqual([]);
    expect(cards(layout)).toEqual([
      expect.objectContaining({ itemId: "night", column: "d2/a", row: 0, rowSpan: 1, carriedOver: true }),
    ]);

    const skippedBoth = computeLayout([{ id: "night", column: "d1/a", start: "23:00", end: "01:00" }], days, {
      start: "01:00",
      end: "04:00",
      step: 60,
    });
    expect(skippedBoth.placements).toEqual([]);
    expect(skippedBoth.skipped).toEqual([{ itemId: "night", reason: "out-of-range" }]);
  });

  it("does not carry over items ending at 24:00 and preserves start after axisStart + 24h", () => {
    const atMidnight = computeLayout([{ id: "eve", column: "d1/a", start: "23:00", end: "24:00" }], days, {
      start: -60,
      end: 1440,
      step: 60,
    });
    expect(cards(atMidnight)).toHaveLength(1);
    expect(cards(atMidnight)[0]).toMatchObject({ itemId: "eve", column: "d1/a", carriedOver: false });

    const lateAxis = computeLayout([{ id: "late", column: "d1/a", start: 1500, end: 1560 }], days, {
      start: 0,
      end: 1560,
      step: 60,
    });
    expect(cards(lateAxis).find((c) => c.carriedOver)).toMatchObject({
      itemId: "late",
      column: "d2/a",
      row: 1,
      rowSpan: 1,
      carriedOver: true,
    });
  });

  it("skips carried-over placement when nextDayColumn returns an unknown column, is disabled, or misses axis", () => {
    const missing = computeLayout([{ id: "night", column: "d1/a", start: "23:00", end: "01:00" }], days, {
      start: "00:00",
      end: "12:00",
      step: 60,
      nextDayColumn: () => "missing",
    });
    expect(missing.placements).toEqual([]);
    expect(missing.skipped).toEqual([{ itemId: "night", reason: "out-of-range" }]);

    const outsideAxis = computeLayout([{ id: "night", column: "d1/a", start: "23:00", end: "01:00" }], days, {
      start: "09:00",
      end: "12:00",
      step: 60,
    });
    expect(outsideAxis.skipped).toEqual([{ itemId: "night", reason: "out-of-range" }]);

    const disabled = computeLayout([{ id: "night", column: "d1/a", start: "23:00", end: "01:00" }], days, {
      start: "00:00",
      end: "24:00",
      step: 60,
      nextDayColumn: false,
    });
    expect(cards(disabled)).toHaveLength(1);
    expect(cards(disabled)[0]?.carriedOver).toBe(false);
  });
});

describe("computeLayout — range and validation", () => {
  it("clips items that run past the visible axis and flags them", () => {
    const layout = computeLayout([{ id: "x", column: "a", start: "08:40", end: "09:20" }], columns, base);
    expect(cards(layout)).toEqual([
      expect.objectContaining({ itemId: "x", row: 0, rowSpan: 2, clippedStart: true, clippedEnd: false }),
    ]);
  });

  it("reports items it could not place", () => {
    const layout = computeLayout(
      [
        { id: "early", column: "a", start: "08:00", end: "09:00" },
        { id: "late", column: "a", start: "10:00", end: "10:30" },
        { id: "ghost", column: "zzz", start: "09:00", end: "09:10" },
      ],
      columns,
      base,
    );
    expect(layout.placements).toHaveLength(0);
    expect(layout.skipped).toEqual([
      { itemId: "early", reason: "out-of-range" },
      { itemId: "late", reason: "out-of-range" },
      { itemId: "ghost", reason: "unknown-column" },
    ]);
  });

  it("rejects invalid options and non-finite item order", () => {
    expect(() => computeLayout([], columns, { ...base, step: 0 })).toThrow("step must be greater than 0 (got 0)");
    expect(() => computeLayout([], columns, { ...base, step: -10 })).toThrow("step must be greater than 0 (got -10)");
    expect(() => computeLayout([], columns, { start: 600, end: 540, step: 10 })).toThrow("end must be after start");
    expect(() => computeLayout([], columns, { start: "09:00", end: "09:00", step: 10 })).toThrow(
      "end must be after start",
    );
    expect(() => computeLayout([], columns, { ...base, maxBarLanes: -1 })).toThrow(
      "maxBarLanes must be a non-negative integer (got -1)",
    );
    expect(() =>
      computeLayout([{ id: "bad", column: "a", start: "09:00", end: "09:10", order: Number.NaN }], columns, base),
    ).toThrow('order must be a finite number (item "bad" has NaN)');
  });

  it("handles prototype key column IDs safely without polluting Object.prototype", () => {
    const protoCols: ColumnDef[] = [{ id: "__proto__" }, { id: "constructor" }, { id: "toString" }];
    const layout = computeLayout(
      [
        { id: "p1", column: "__proto__", start: "09:00", end: "09:30", order: 1 },
        { id: "p2", column: "__proto__", start: "09:10", end: "09:40", order: 2 },
        { id: "c1", column: "constructor", start: "09:00", end: "09:30", order: 1 },
        { id: "c2", column: "constructor", start: "09:10", end: "09:40", order: 2 },
        { id: "t1", column: "toString", start: "09:00", end: "09:20", order: 1 },
      ],
      protoCols,
      { ...base, maxBarLanes: 1 },
    );
    expect(Object.hasOwn(layout.barLanes, "__proto__")).toBe(true);
    expect(Object.hasOwn(layout.barLanes, "constructor")).toBe(true);
    expect(Object.hasOwn(layout.barLanes, "toString")).toBe(true);
    expect(Object.getOwnPropertyDescriptor(layout.barLanes, "__proto__")?.value).toBe(1);
    expect(layout.barLanes.constructor).toBe(1);
    expect(layout.barLanes.toString).toBe(1);
    expect(Object.getOwnPropertyDescriptor(layout.hiddenBars, "__proto__")?.value).toBe(1);
    expect(layout.hiddenBars.constructor).toBe(1);
    expect(layout.hiddenBars.toString).toBe(0);
    expect(Object.getPrototypeOf(layout.barLanes)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.hasOwn({}, "constructor")).toBe(false);
    expect(Object.hasOwn({}, "toString")).toBe(false);
  });

  it("returns the time range of a row", () => {
    const layout = computeLayout([], columns, base);
    expect(rowRange(layout, 2)).toEqual({ start: 560, end: 570 });
    expect(() => rowRange(layout, 99)).toThrow("Row 99 does not exist");
  });
});

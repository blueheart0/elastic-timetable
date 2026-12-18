/**
 * Tests for the rules in docs/behavior.md. Each test name starts with the rule id it guards,
 * so `pnpm test -t "S2"` runs the tests for one rule. Older cases for the same rules live in
 * layout.test.ts, columns.test.ts and time.test.ts.
 */
import { describe, expect, it } from "vitest";
import { flattenColumns, nextDayColumns } from "./columns.js";
import { computeLayout } from "./layout.js";
import { formatMinutes, toMinutes } from "./time.js";
import type { BarPlacement, CardPlacement, ColumnDef, TimetableItem, TimetableLayout } from "./types.js";

const columns: ColumnDef[] = [{ id: "a" }, { id: "b" }];
const base = { start: "09:00", end: "10:00", step: 10 } as const;

const cards = (layout: TimetableLayout) => layout.placements.filter((p): p is CardPlacement => p.kind === "card");
const bars = (layout: TimetableLayout) => layout.placements.filter((p): p is BarPlacement => p.kind === "bar");
const cardsAt = (layout: TimetableLayout, row: number, column: string) =>
  cards(layout)
    .filter((c) => c.row === row && c.column === column)
    .sort((x, y) => x.line - y.line)
    .map((c) => c.itemId);
const item = (id: string, column: string, start: string, end: string, order?: number): TimetableItem =>
  order === undefined ? { id, column, start, end } : { id, column, start, end, order };

describe("Rows and the time axis", () => {
  it("R2 shares one height across all columns, taken from the busiest cell", () => {
    const layout = computeLayout(
      [
        item("a1", "a", "09:00", "09:10"),
        item("b1", "b", "09:00", "09:10"),
        item("b2", "b", "09:00", "09:10"),
        item("b3", "b", "09:00", "09:10"),
      ],
      columns,
      base,
    );
    expect(layout.rows[0]?.lines).toBe(3);
    expect(cardsAt(layout, 0, "a")).toEqual(["a1"]);
  });

  it("R3 keeps minLines as a floor but lets busy rows grow past it", () => {
    const layout = computeLayout(
      [item("1", "a", "09:00", "09:10"), item("2", "a", "09:00", "09:10"), item("3", "a", "09:00", "09:10")],
      columns,
      { ...base, minLines: 2 },
    );
    expect(layout.rows.map((r) => r.lines)).toEqual([3, 2, 2, 2, 2, 2]);
  });

  it("R4 runs past midnight with numeric minutes and wraps the labels", () => {
    const layout = computeLayout([{ id: "x", column: "a", start: 1500, end: 1530 }], columns, {
      start: 1320,
      end: 1560,
      step: 60,
    });
    expect(layout.rows).toHaveLength(4);
    expect(layout.rows.map((r) => formatMinutes(r.start))).toEqual(["22:00", "23:00", "00:00", "01:00"]);
    expect(cards(layout).map((c) => c.row)).toEqual([3]);
  });

  it("R4 reads a string axis whose end is before its start as running past midnight", () => {
    const layout = computeLayout(
      [
        item("late", "a", "23:00", "23:30"),
        item("early", "a", "00:30", "01:00"),
        item("before", "a", "21:00", "22:30"),
      ],
      columns,
      { start: "22:00", end: "02:00", step: 60 },
    );
    expect(layout.rows.map((r) => formatMinutes(r.start))).toEqual(["22:00", "23:00", "00:00", "01:00"]);
    expect(cards(layout).map((c) => [c.itemId, c.row, c.clippedStart])).toEqual([
      ["before", 0, true],
      ["late", 1, false],
      ["early", 2, false],
    ]);
  });

  it("R4 still rejects a numeric axis whose end is not after its start", () => {
    expect(() => computeLayout([], columns, { start: 600, end: 540, step: 10 })).toThrow(RangeError);
  });
});

describe("Which rows an item occupies", () => {
  it("P1 snaps an item that starts mid-row into that row", () => {
    const layout = computeLayout([item("x", "a", "09:15", "09:18")], columns, base);
    expect(cards(layout).map((c) => [c.row, c.rowSpan])).toEqual([[1, 1]]);
  });

  it("P2 does not extend an item into the next row when it ends on a boundary", () => {
    const layout = computeLayout([item("x", "a", "09:00", "09:20")], columns, base);
    expect(cards(layout)[0]?.rowSpan).toBe(2);
  });

  it("P2 extends an item into the next row when it ends just after a boundary", () => {
    const layout = computeLayout([item("x", "a", "09:00", "09:21")], columns, base);
    expect(cards(layout)[0]?.rowSpan).toBe(3);
  });

  it("P4 clips on both sides and flags each side", () => {
    const layout = computeLayout([item("x", "a", "08:00", "11:00")], columns, base);
    expect(cards(layout)).toEqual([
      expect.objectContaining({ row: 0, rowSpan: 6, clippedStart: true, clippedEnd: true }),
    ]);
  });

  it("P4 skips an item that ends exactly where the axis starts", () => {
    const layout = computeLayout([item("x", "a", "08:50", "09:00")], columns, base);
    expect(layout.skipped).toEqual([{ itemId: "x", reason: "out-of-range" }]);
  });

  it("P5 skips an item placed on a group column instead of a leaf", () => {
    const layout = computeLayout(
      [item("x", "day1", "09:00", "09:10")],
      [{ id: "day1", children: [{ id: "r1" }] }],
      base,
    );
    expect(layout.skipped).toEqual([{ itemId: "x", reason: "unknown-column" }]);
  });

  it("P6 runs an item whose end is before its start past midnight, clipped at the axis end", () => {
    const layout = computeLayout([item("x", "a", "23:30", "00:30")], columns, {
      start: "22:00",
      end: "24:00",
      step: 30,
    });
    expect(cards(layout)).toEqual([expect.objectContaining({ row: 3, rowSpan: 1, clippedEnd: true })]);
  });

  it("P6 continues an overnight item onto an axis that runs past midnight", () => {
    const layout = computeLayout([item("x", "a", "23:30", "00:30")], columns, { start: 1320, end: 1560, step: 30 });
    expect(cards(layout)).toEqual([expect.objectContaining({ row: 3, rowSpan: 2, clippedEnd: false })]);
    expect(bars(layout).map((b) => [b.rowStart, b.rowEnd])).toEqual([[3, 4]]);
  });
});

describe("Overnight items across day columns", () => {
  const days: ColumnDef[] = [
    { id: "d1", children: [{ id: "d1-a" }, { id: "d1-b" }] },
    { id: "d2", children: [{ id: "d2-a" }, { id: "d2-b" }] },
  ];
  const night = { start: "00:00", end: "24:00", step: 60 } as const;

  it("P7 maps each leaf to the same position in the next group", () => {
    const { leaves } = flattenColumns([...days, { id: "solo" }]);
    expect(Object.fromEntries(nextDayColumns(leaves))).toEqual({ "d1-a": "d2-a", "d1-b": "d2-b" });
  });

  it("P7 continues the after-midnight part in the next day's column", () => {
    const layout = computeLayout([item("x", "d1-b", "22:00", "02:00")], days, night);
    expect(cards(layout).map((c) => [c.column, c.row, c.rowSpan, c.carriedOver, c.clippedStart, c.clippedEnd])).toEqual(
      [
        ["d2-b", 0, 2, true, true, false],
        ["d1-b", 22, 2, false, false, true],
      ],
    );
    expect(bars(layout).map((b) => [b.column, b.rowStart, b.rowEnd, b.carriedOver])).toEqual([
      ["d1-b", 22, 23, false],
      ["d2-b", 0, 1, true],
    ]);
  });

  it("P7 counts the carried-over card toward the next day's row height", () => {
    const layout = computeLayout(
      [item("x", "d1-a", "23:00", "01:00"), item("y", "d2-a", "00:00", "00:30")],
      days,
      night,
    );
    expect(cardsAt(layout, 0, "d2-a")).toEqual(["x", "y"]);
    expect(layout.rows[0]?.lines).toBe(2);
  });

  it("P7 carries over nothing from the last day or when the next day's axis starts later", () => {
    const last = computeLayout([item("x", "d2-a", "22:00", "02:00")], days, night);
    expect(cards(last).map((c) => c.column)).toEqual(["d2-a"]);
    const daytime = computeLayout([item("x", "d1-a", "22:00", "02:00")], days, {
      start: "09:00",
      end: "24:00",
      step: 60,
    });
    expect(cards(daytime).map((c) => c.column)).toEqual(["d1-a"]);
  });

  it("P7 does not repeat in the next column what the same column already shows past midnight", () => {
    const layout = computeLayout([item("x", "d1-a", "23:00", "03:00")], days, {
      start: "20:00",
      end: "02:00",
      step: 60,
    });
    // d1-a shows 23:00-02:00; d2-a's axis starts at 20:00 of day 2, after the item ended.
    expect(cards(layout).map((c) => [c.column, c.clippedEnd])).toEqual([["d1-a", true]]);
  });

  it("P7 places an item only in the next day's column when its own column's axis misses it", () => {
    const layout = computeLayout([item("x", "d1-a", "23:30", "01:00")], days, {
      start: "00:00",
      end: "12:00",
      step: 60,
    });
    expect(cards(layout).map((c) => c.column)).toEqual(["d2-a"]);
    expect(layout.skipped).toEqual([]);
  });

  it("P7 follows a custom next-day mapping or none at all", () => {
    const flat: ColumnDef[] = [{ id: "mon" }, { id: "tue" }];
    const custom = computeLayout([item("x", "mon", "23:00", "01:00")], flat, {
      ...night,
      nextDayColumn: (id) => (id === "mon" ? "tue" : undefined),
    });
    expect(cards(custom).map((c) => c.column)).toEqual(["tue", "mon"]);
    const off = computeLayout([item("x", "d1-a", "23:00", "01:00")], days, { ...night, nextDayColumn: false });
    expect(cards(off).map((c) => c.column)).toEqual(["d1-a"]);
  });
});

describe("Stacking inside a cell", () => {
  it("S1 gives every card in a cell its own line", () => {
    const layout = computeLayout(
      [item("1", "a", "09:00", "09:10"), item("2", "a", "09:02", "09:08"), item("3", "a", "09:05", "09:10")],
      columns,
      base,
    );
    expect(cards(layout).map((c) => c.line)).toEqual([0, 1, 2]);
  });

  it("S2 puts ordered items first, then unordered ones in input order", () => {
    const layout = computeLayout(
      [
        item("u1", "a", "09:00", "09:10"),
        item("o3", "a", "09:00", "09:10", 3),
        item("u2", "a", "09:00", "09:10"),
        item("o1", "a", "09:00", "09:10", 1),
      ],
      columns,
      base,
    );
    expect(cardsAt(layout, 0, "a")).toEqual(["o1", "o3", "u1", "u2"]);
  });

  it("S2 keeps input order for items with the same order value", () => {
    const layout = computeLayout(
      [
        item("second", "a", "09:00", "09:10", 1),
        item("first", "a", "09:00", "09:10", 0),
        item("third", "a", "09:00", "09:10", 1),
      ],
      columns,
      base,
    );
    expect(cardsAt(layout, 0, "a")).toEqual(["first", "second", "third"]);
  });

  it("S2 does not care about start time inside a row, only order", () => {
    const layout = computeLayout(
      [item("late", "a", "09:08", "09:10", 1), item("early", "a", "09:00", "09:10", 2)],
      columns,
      base,
    );
    expect(cardsAt(layout, 0, "a")).toEqual(["late", "early"]);
  });

  it("S3 numbers lines from 0 without gaps in every cell", () => {
    const layout = computeLayout(
      [item("a1", "a", "09:00", "09:10"), item("b1", "b", "09:00", "09:10", 5), item("b2", "b", "09:00", "09:10", 9)],
      columns,
      base,
    );
    expect(cards(layout).map((c) => [c.itemId, c.line])).toEqual([
      ["a1", 0],
      ["b1", 0],
      ["b2", 1],
    ]);
  });

  it("S4 re-packs lines per row in repeat mode", () => {
    const layout = computeLayout(
      [item("long", "a", "09:00", "09:30", 2), item("short", "a", "09:00", "09:10", 1)],
      columns,
      { ...base, mode: "repeat" },
    );
    const longLines = cards(layout)
      .filter((c) => c.itemId === "long")
      .map((c) => [c.row, c.line]);
    expect(longLines).toEqual([
      [0, 1],
      [1, 0],
      [2, 0],
    ]);
  });
});

describe("Items that cover several rows", () => {
  it("M1 gives a multi-row item one card and counts it only in its start row", () => {
    const layout = computeLayout([item("x", "a", "09:00", "09:40"), item("y", "a", "09:10", "09:20")], columns, base);
    expect(cards(layout).map((c) => [c.itemId, c.row])).toEqual([
      ["x", 0],
      ["y", 1],
    ]);
    expect(layout.rows.map((r) => r.lines)).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it("M1 draws no bar for a single-row item", () => {
    const layout = computeLayout([item("x", "a", "09:00", "09:10")], columns, base);
    expect(bars(layout)).toEqual([]);
    expect(layout.barLanes).toEqual({ a: 0, b: 0 });
  });

  it("M2 counts lanes per column independently", () => {
    const layout = computeLayout(
      [
        item("a1", "a", "09:00", "09:30"),
        item("a2", "a", "09:00", "09:30"),
        item("a3", "a", "09:10", "09:30"),
        item("b1", "b", "09:00", "09:30"),
      ],
      columns,
      base,
    );
    expect(layout.barLanes).toEqual({ a: 3, b: 1 });
  });

  it("M2 draws bars only for the visible part of a clipped item", () => {
    const layout = computeLayout([item("x", "a", "08:00", "09:25")], columns, base);
    expect(bars(layout).map((b) => [b.rowStart, b.rowEnd])).toEqual([[0, 2]]);
  });

  it("M3 counts a repeated item toward the height of every row it covers", () => {
    const layout = computeLayout(
      [item("long", "a", "09:00", "09:30"), item("b1", "b", "09:10", "09:20"), item("b2", "b", "09:10", "09:20")],
      columns,
      { ...base, mode: "repeat" },
    );
    expect(layout.rows.map((r) => r.lines)).toEqual([1, 2, 1, 1, 1, 1]);
    expect(cards(layout).filter((c) => c.itemId === "long")).toHaveLength(3);
  });

  it("M3 flags clipping on every repeated card", () => {
    const layout = computeLayout([item("x", "a", "08:00", "09:20")], columns, { ...base, mode: "repeat" });
    const xs = cards(layout).filter((c) => c.itemId === "x");
    expect(xs.map((c) => [c.row, c.isFirst, c.clippedStart])).toEqual([
      [0, true, true],
      [1, false, true],
    ]);
  });

  it("M4 caps bar lanes per column and counts hidden bars", () => {
    const layout = computeLayout(
      [
        item("a1", "a", "09:00", "09:50"),
        item("a2", "a", "09:10", "09:30"),
        item("a3", "a", "09:10", "09:40"),
        item("a4", "a", "09:20", "09:50"),
        item("a5", "a", "09:30", "10:00"),
      ],
      columns,
      { ...base, maxBarLanes: 2 },
    );
    expect(layout.barLanes).toEqual({ a: 2, b: 0 });
    expect(layout.hiddenBars).toEqual({ a: 2, b: 0 });
    // "a1" (lane 0), "a2" (lane 1, ends 09:30), then "a5" reuses lane 1 at 09:30.
    expect(bars(layout).map((b) => [b.itemId, b.lane])).toEqual([
      ["a1", 0],
      ["a2", 1],
      ["a5", 1],
    ]);
    expect(cards(layout)).toHaveLength(5);
  });

  it("M4 hides all bars when maxBarLanes is 0 and allows Infinity for unlimited", () => {
    const list = [item("a1", "a", "09:00", "09:30"), item("a2", "a", "09:00", "09:30")];
    const zero = computeLayout(list, columns, { ...base, maxBarLanes: 0 });
    expect(zero.barLanes).toEqual({ a: 0, b: 0 });
    expect(zero.hiddenBars).toEqual({ a: 2, b: 0 });
    expect(bars(zero)).toEqual([]);

    const inf = computeLayout(list, columns, { ...base, maxBarLanes: Number.POSITIVE_INFINITY });
    expect(inf.barLanes).toEqual({ a: 2, b: 0 });
    expect(inf.hiddenBars).toEqual({ a: 0, b: 0 });
  });

  it("M4 rejects negative or non-integer maxBarLanes", () => {
    for (const bad of [-1, 1.5, Number.NaN]) {
      expect(() => computeLayout([], columns, { ...base, maxBarLanes: bad })).toThrow(RangeError);
    }
  });
});

describe("Columns", () => {
  it("C1 numbers leaves depth-first across groups", () => {
    const { leaves } = flattenColumns([
      { id: "d1", children: [{ id: "r1" }, { id: "r2" }] },
      { id: "solo" },
      { id: "d2", children: [{ id: "r3" }] },
    ]);
    expect(leaves.map((l) => [l.id, l.index, l.path])).toEqual([
      ["r1", 0, ["d1"]],
      ["r2", 1, ["d1"]],
      ["solo", 2, []],
      ["r3", 3, ["d2"]],
    ]);
  });

  it("C1 gives each leaf the labels of its groups, for screen readers", () => {
    const { leaves } = flattenColumns([
      { id: "d1", label: "Mon", children: [{ id: "r1", label: "Room A" }] },
      { id: "solo" },
    ]);
    expect(leaves.map((l) => [l.label, l.pathLabels])).toEqual([
      ["Room A", ["Mon"]],
      ["solo", []],
    ]);
  });

  it("C3 rejects an id shared by a group and a leaf", () => {
    expect(() => flattenColumns([{ id: "x", children: [{ id: "x" }] }])).toThrow(/Duplicate column id/);
  });

  it("C4 treats a column with empty children as a leaf", () => {
    const layout = computeLayout([item("x", "d1", "09:00", "09:10")], [{ id: "d1", children: [] }], base);
    expect(layout.columns.map((c) => c.id)).toEqual(["d1"]);
    expect(cards(layout)).toHaveLength(1);
  });
});

describe("Time input", () => {
  it("T1 ignores the date part, so the column decides the day", () => {
    expect(toMinutes("2026-01-01T09:30")).toBe(toMinutes("2030-12-31T09:30"));
  });

  it("T3 rejects malformed or out-of-range times", () => {
    for (const bad of ["25:99", "9:30abc", "09:60", "24:01", "x09:30", "2026-12-01T09:75"]) {
      expect(() => toMinutes(bad), bad).toThrow(RangeError);
    }
    expect(() => toMinutes({ hour: 9, minute: 60 })).toThrow(RangeError);
  });

  it("T3 still accepts 24:00, seconds, offsets and bracketed zones", () => {
    expect(toMinutes("24:00")).toBe(1440);
    expect(toMinutes("09:30:30.5")).toBeCloseTo(570.508, 3);
    expect(toMinutes("2026-12-01T09:30Z")).toBe(570);
    expect(toMinutes("2026-12-01T09:30:00+09:00[Asia/Seoul]")).toBe(570);
  });
});

describe("Input validation", () => {
  it("I1 rejects duplicate item ids", () => {
    expect(() =>
      computeLayout([item("x", "a", "09:00", "09:10"), item("x", "b", "09:00", "09:10")], columns, base),
    ).toThrow(/Duplicate item id/);
  });

  it("I2 rejects a non-finite order", () => {
    for (const order of [Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => computeLayout([item("x", "a", "09:00", "09:10", order)], columns, base)).toThrow(RangeError);
    }
  });
});

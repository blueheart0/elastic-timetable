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
    expect(cards(layout).map((c) => [c.itemId, c.row, c.rowSpan])).toEqual([
      ["long", 0, 3],
      ["short", 1, 1],
      ["long2", 1, 3],
      ["after", 3, 2],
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

  it("rejects invalid options", () => {
    expect(() => computeLayout([], columns, { ...base, step: 0 })).toThrow(RangeError);
    expect(() => computeLayout([], columns, { start: 600, end: 540, step: 10 })).toThrow(RangeError);
    expect(() => computeLayout([], columns, { start: "09:00", end: "09:00", step: 10 })).toThrow(RangeError);
  });

  it("returns the time range of a row", () => {
    const layout = computeLayout([], columns, base);
    expect(rowRange(layout, 2)).toEqual({ start: 560, end: 570 });
    expect(() => rowRange(layout, 99)).toThrow(RangeError);
  });
});

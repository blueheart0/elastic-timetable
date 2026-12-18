import { describe, expect, it } from "vitest";
import { itemSpan, moveSpan, resizeSpan, toItemTimes } from "./edit.js";
import { computeLayout } from "./layout.js";
import type { CardPlacement, ColumnDef, TimetableItem, TimetableLayout } from "./types.js";

const columns: ColumnDef[] = [{ id: "a" }, { id: "b" }];
const opts = { start: "09:00", end: "12:00", step: 30 } as const;
const layoutOf = (items: TimetableItem[] = [], o: Parameters<typeof computeLayout>[2] = opts) =>
  computeLayout(items, columns, o);
const firstCard = (layout: TimetableLayout, id: string) =>
  layout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === id && !p.carriedOver);

describe("itemSpan", () => {
  it("normalizes like computeLayout, including overnight items", () => {
    const layout = layoutOf();
    expect(itemSpan(layout, { id: "x", column: "a", start: "10:00", end: "11:00" })).toEqual({
      column: "a",
      start: 600,
      end: 660,
    });
    expect(itemSpan(layout, { id: "x", column: "a", start: "23:00", end: "01:00" }).end).toBe(1500);
  });

  it("puts an item starting after midnight on the next day when the axis runs past midnight", () => {
    const layout = layoutOf([], { start: "22:00", end: "02:00", step: 30 });
    expect(itemSpan(layout, { id: "x", column: "a", start: "00:30", end: "01:00" })).toEqual({
      column: "a",
      start: 1470,
      end: 1500,
    });
    expect(itemSpan(layout, { id: "y", column: "a", start: "02:00", end: "02:30" })).toEqual({
      column: "a",
      start: 120,
      end: 150,
    });
  });

  it("rejects a layout with no rows", () => {
    const empty = { ...layoutOf(), rows: [] };
    expect(() => itemSpan(empty, { id: "x", column: "a", start: "09:00", end: "10:00" })).toThrow(
      "The layout has no rows",
    );
  });
});

describe("moveSpan", () => {
  const layout = layoutOf();
  const span = { column: "a", start: 600, end: 660 };

  it("moves by rows, keeps the length and the minutes inside the row", () => {
    expect(moveSpan(layout, span, 1)).toEqual({ column: "a", start: 630, end: 690 });
    expect(moveSpan(layout, { ...span, start: 605, end: 640 }, -1)).toEqual({ column: "a", start: 575, end: 610 });
  });

  it("changes the column", () => {
    expect(moveSpan(layout, span, 0, "b").column).toBe("b");
  });

  it("keeps the start on the axis but lets the end run past it", () => {
    expect(moveSpan(layout, span, -10).start).toBe(540);
    const last = moveSpan(layout, span, 10);
    expect(last.start).toBe(690);
    expect(last.end).toBe(750);
    expect(moveSpan(layout, { ...span, start: 605, end: 640 }, 10)).toEqual({ column: "a", start: 695, end: 730 });
  });

  it("does not push a start that is already outside the axis further out", () => {
    const clipped = { column: "a", start: 510, end: 570 };
    expect(moveSpan(layout, clipped, -3).start).toBe(510);
    expect(moveSpan(layout, clipped, 1).start).toBe(540);
  });

  it("snaps to the start of a short last row", () => {
    const short = layoutOf([], { start: "09:00", end: "09:25", step: 10 });
    expect(moveSpan(short, { column: "a", start: 545, end: 550 }, 2).start).toBe(560);
  });
});

describe("resizeSpan", () => {
  const layout = layoutOf();
  const span = { column: "a", start: 600, end: 660 };

  it("moves the end by rows and snaps it to a row boundary", () => {
    expect(resizeSpan(layout, span, 1).end).toBe(690);
    expect(resizeSpan(layout, span, -1).end).toBe(630);
    expect(resizeSpan(layout, { ...span, end: 650 }, 1).end).toBe(690);
  });

  it("keeps the span when the end stays in its row", () => {
    expect(resizeSpan(layout, { ...span, end: 650 }, 0)).toEqual({ ...span, end: 650 });
    const zero = { column: "a", start: 600, end: 600 };
    expect(resizeSpan(layout, zero, 0)).toBe(zero);
  });

  it("is at least one row long and ends at the last row at most", () => {
    expect(resizeSpan(layout, span, -10).end).toBe(630);
    expect(resizeSpan(layout, span, 10).end).toBe(720);
  });

  it("stops before 24 hours", () => {
    const long = layoutOf([], { start: "00:00", end: "24:00", step: 30 });
    const r = resizeSpan(long, { column: "a", start: 0, end: 60 }, 100);
    expect(r.end).toBe(1410);
  });

  it("counts rows from the next day for a carried-over part", () => {
    const day = layoutOf([], { start: "00:00", end: "24:00", step: 60 });
    const carried = { column: "b", start: 1380, end: 1500 };
    expect(resizeSpan(day, carried, 1, { carriedOver: true }).end).toBe(1560);
    expect(resizeSpan(day, carried, 100, { carriedOver: true }).end).toBe(2760);
    expect(resizeSpan(day, carried, -5, { carriedOver: true })).toEqual(carried);
  });

  it("moves the start edge by rows with edge: 'start' while keeping bounds and 24h cap", () => {
    expect(resizeSpan(layout, span, -1, { edge: "start" }).start).toBe(570);
    expect(resizeSpan(layout, span, 1, { edge: "start" }).start).toBe(630);
    expect(resizeSpan(layout, span, 10, { edge: "start" }).start).toBe(630);
    expect(resizeSpan(layout, span, -10, { edge: "start" }).start).toBe(540);
    expect(resizeSpan(layout, { column: "a", start: 600, end: 780 }, 10, { edge: "start" }).start).toBe(690);
    expect(resizeSpan(layout, { ...span, start: 610 }, 0, { edge: "start" })).toEqual({ ...span, start: 610 });
    expect(resizeSpan(layout, span, 0, { edge: "start" })).toBe(span);
    const zero = { column: "a", start: 600, end: 600 };
    expect(resizeSpan(layout, zero, 0, { edge: "start" })).toBe(zero);
    expect(resizeSpan(layout, zero, -1, { edge: "start" })).toEqual({
      column: "a",
      start: 570,
      end: 600,
    });

    const long = layoutOf([], { start: "00:00", end: "24:00", step: 30 });
    const capped = resizeSpan(long, { column: "a", start: 1380, end: 1440 }, -100, { edge: "start" });
    expect(capped.start).toBe(30);
    expect(resizeSpan(long, { column: "b", start: 1380, end: 1500 }, -1, { carriedOver: true, edge: "start" })).toEqual(
      { column: "b", start: 1380, end: 1500 },
    );
  });
});

describe("toItemTimes", () => {
  it("keeps 24:00 and wraps an end past midnight below the start", () => {
    expect(toItemTimes({ column: "a", start: 1380, end: 1440 })).toMatchObject({ start: 1380, end: 1440 });
    expect(toItemTimes({ column: "a", start: 1380, end: 1500 })).toMatchObject({ start: 1380, end: 60 });
  });

  it("wraps a start on the next day and keeps the axis values", () => {
    expect(toItemTimes({ column: "a", start: 1470, end: 1500 })).toEqual({
      column: "a",
      start: 30,
      end: 60,
      startOnAxis: 1470,
      endOnAxis: 1500,
    });
  });
});

describe("round trip through computeLayout", () => {
  const axes = [
    { start: "09:00", end: "12:00", step: 30 },
    { start: "22:00", end: "02:00", step: 30 },
  ] as const;
  for (const mode of ["start", "repeat"] as const) {
    for (const axis of axes) {
      it(`a moved item lands on the target row (${mode}, ${axis.start}-${axis.end})`, () => {
        const o = { ...axis, mode };
        const layout = layoutOf([], o);
        const item: TimetableItem = {
          id: "x",
          column: "a",
          start: (layout.rows[1]?.start ?? 0) % 1440,
          end: (layout.rows[2]?.end ?? 0) % 1440,
        };
        const span = itemSpan(layout, item);
        for (let target = 0; target < layout.rows.length; target++) {
          const moved = toItemTimes(moveSpan(layout, span, target - 1, "b"));
          const placed = firstCard(layoutOf([{ id: "x", ...moved }], o), "x");
          expect(placed?.row).toBe(target);
          expect(placed?.column).toBe("b");
        }
      });
    }
  }
});

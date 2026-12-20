import { describe, expect, it } from "vitest";
import { computeLayout } from "./layout.js";
import {
  applyPinnedTopMove,
  buildMoveToPinnedTop,
  buildPinnedTopMove,
  buildScheduleFromPinnedTop,
  groupPinnedTopItems,
  type PinnedTopItem,
  resolvePinnedTopDuration,
} from "./pinned.js";
import type { CardPlacement, TimetableItem } from "./types.js";

interface PinnedTask extends PinnedTopItem {
  readonly title: string;
}

interface Booking extends TimetableItem {
  readonly title: string;
}

const columns = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];

const layout = computeLayout(
  [
    { id: "b1", column: "a", start: "09:00", end: "09:30", title: "Alpha" },
    { id: "ov", column: "a", start: "22:00", end: "02:00", title: "Night" },
  ] as Booking[],
  [
    {
      id: "d1",
      label: "Day 1",
      children: columns,
    },
    {
      id: "d2",
      label: "Day 2",
      children: [
        { id: "c", label: "Room A" },
        { id: "d", label: "Room B" },
      ],
    },
  ],
  { start: "00:00", end: "24:00", step: 60 },
);

const smallLayout = computeLayout(
  [{ id: "b1", column: "a", start: "09:00", end: "09:20", title: "Alpha" }] as Booking[],
  columns,
  { start: "09:00", end: "10:00", step: 10 },
);

describe("pinned top band helpers", () => {
  it("groups and sorts pinned items by order then input order, skipping unknown columns", () => {
    const empty = groupPinnedTopItems([], smallLayout.columns);
    expect(empty.itemsByColumn.size).toBe(0);
    expect(empty.skipped).toEqual([]);
    expect(empty.maxLines).toBe(1);

    const grouped = groupPinnedTopItems<PinnedTask>(
      [
        { id: "u1", column: "a", title: "Unordered 1" },
        { id: "o2", column: "a", order: 2, title: "Order 2" },
        { id: "o1a", column: "a", order: 1, title: "Order 1a" },
        { id: "o1b", column: "a", order: 1, title: "Order 1b" },
        { id: "b1", column: "b", title: "In B" },
        { id: "miss", column: "unknown", title: "Skipped" },
      ],
      smallLayout.columns,
    );

    expect(grouped.itemsByColumn.get("a")?.map((x) => x.id)).toEqual(["o1a", "o1b", "o2", "u1"]);
    expect(grouped.itemsByColumn.get("b")?.map((x) => x.id)).toEqual(["b1"]);
    expect(grouped.skipped).toEqual([{ itemId: "miss", reason: "unknown-column" }]);
    expect(grouped.maxLines).toBe(4);
  });

  it("throws on duplicate ids and non-finite order", () => {
    expect(() =>
      groupPinnedTopItems(
        [
          { id: "dup", column: "a" },
          { id: "dup", column: "b" },
        ],
        smallLayout.columns,
      ),
    ).toThrow(/Duplicate pinned top item id/);

    expect(() => groupPinnedTopItems([{ id: "bad", column: "a", order: Number.NaN }], smallLayout.columns)).toThrow(
      RangeError,
    );
    expect(() =>
      groupPinnedTopItems([{ id: "bad2", column: "a", order: Number.POSITIVE_INFINITY }], smallLayout.columns),
    ).toThrow(RangeError);
  });

  it("resolves duration with item.duration > fallback > step priority", () => {
    const withDuration: PinnedTask = { id: "d1", column: "a", title: "D", duration: 45 };
    const noDuration: PinnedTask = { id: "d2", column: "a", title: "ND" };
    const badDuration: PinnedTask = { id: "d3", column: "a", title: "BD", duration: 0 };

    expect(resolvePinnedTopDuration(withDuration, 10, 30)).toBe(45);
    expect(resolvePinnedTopDuration(noDuration, 10, 30)).toBe(30);
    expect(resolvePinnedTopDuration(noDuration, 10, (it) => (it.id === "d2" ? 25 : 5))).toBe(25);
    expect(resolvePinnedTopDuration(badDuration, 10, -10)).toBe(10);
    expect(resolvePinnedTopDuration(noDuration, 10, Number.NaN)).toBe(10);
    expect(resolvePinnedTopDuration(noDuration, 10)).toBe(10);
  });

  it("builds move-to-pinned-top events and rejects carried-over fragments or unknown columns", () => {
    const bodyItem: Booking = { id: "b1", column: "a", start: "09:00", end: "09:20", title: "Alpha" };
    const mainCard = smallLayout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === "b1");
    expect(mainCard).toBeDefined();
    if (!mainCard) return;

    const ev = buildMoveToPinnedTop(smallLayout, bodyItem, mainCard, 1, "pointer");
    expect(ev).toEqual({
      item: bodyItem,
      placement: mainCard,
      column: "b",
      columnIndex: 1,
      previous: { column: "a", start: 540, end: 560, startOnAxis: 540, endOnAxis: 560 },
      via: "pointer",
    });

    expect(buildMoveToPinnedTop(smallLayout, bodyItem, mainCard, 99, "pointer")).toBeNull();

    const carriedCard = layout.placements.find(
      (p): p is CardPlacement => p.kind === "card" && p.itemId === "ov" && p.carriedOver,
    );
    expect(carriedCard).toBeDefined();
    if (!carriedCard) return;
    expect(
      buildMoveToPinnedTop(layout, { id: "ov", column: "a", start: "22:00", end: "02:00" }, carriedCard, 2, "pointer"),
    ).toBeNull();
  });

  it("builds schedule-from-pinned-top events clamped to the visible axis end", () => {
    const item: PinnedTask = { id: "p1", column: "a", title: "Waitlist", duration: 25 };
    expect(buildScheduleFromPinnedTop(smallLayout, item, -1, 0, "pointer")).toBeNull();
    expect(buildScheduleFromPinnedTop(smallLayout, item, 0, 5, "pointer")).toBeNull();

    expect(buildScheduleFromPinnedTop(smallLayout, item, 1, 1, "pointer")).toEqual({
      item,
      column: "b",
      columnIndex: 1,
      row: 1,
      start: 550,
      end: 580,
      via: "pointer",
    });

    expect(buildScheduleFromPinnedTop(smallLayout, item, 5, 0, "keyboard")).toEqual({
      item,
      column: "a",
      columnIndex: 0,
      row: 5,
      start: 590,
      end: 600,
      via: "keyboard",
    });

    const noDur: PinnedTask = { id: "p2", column: "a", title: "No dur" };
    expect(buildScheduleFromPinnedTop(smallLayout, noDur, 0, 0, "pointer", 20)?.end).toBe(560);
  });

  it("builds same-column reorders and cross-column moves and applies them immutably", () => {
    const items: PinnedTask[] = [
      { id: "p1", column: "a", order: 0, title: "One" },
      { id: "p2", column: "a", order: 1, title: "Two" },
      { id: "p3", column: "a", order: 2, title: "Three" },
      { id: "q1", column: "b", order: 0, title: "Other" },
    ];
    const grouped = groupPinnedTopItems(items, smallLayout.columns);
    const p1 = items[0] as PinnedTask;
    const p3 = items[2] as PinnedTask;

    expect(buildPinnedTopMove(smallLayout.columns, grouped.itemsByColumn, p1, 5, 0, "pointer")).toBeNull();
    expect(
      buildPinnedTopMove(
        smallLayout.columns,
        grouped.itemsByColumn,
        { id: "x", column: "z", title: "X" },
        0,
        0,
        "pointer",
      ),
    ).toBeNull();
    expect(
      buildPinnedTopMove(
        smallLayout.columns,
        grouped.itemsByColumn,
        { id: "x", column: "a", title: "X" },
        0,
        0,
        "pointer",
      ),
    ).toBeNull();
    expect(buildPinnedTopMove(smallLayout.columns, grouped.itemsByColumn, p1, 0, 0, "pointer")).toBeNull();
    expect(buildPinnedTopMove(smallLayout.columns, grouped.itemsByColumn, p1, 0, -1, "pointer")).toBeNull();
    expect(buildPinnedTopMove(smallLayout.columns, grouped.itemsByColumn, p1, 0, 3, "pointer")).toBeNull();

    const down = buildPinnedTopMove(smallLayout.columns, grouped.itemsByColumn, p1, 0, 2, "pointer");
    expect(down).toEqual({
      item: p1,
      fromColumn: "a",
      fromColumnIndex: 0,
      column: "a",
      columnIndex: 0,
      fromIndex: 0,
      toIndex: 2,
      orderedIds: ["p2", "p3", "p1"],
      via: "pointer",
    });

    const reordered = applyPinnedTopMove(items, down as NonNullable<typeof down>);
    expect(reordered.map((x) => [x.id, x.column, x.order])).toEqual([
      ["p1", "a", 2],
      ["p2", "a", 0],
      ["p3", "a", 1],
      ["q1", "b", 0],
    ]);
    // Input array/items stay untouched.
    expect(items[0]?.order).toBe(0);

    const up = buildPinnedTopMove(smallLayout.columns, grouped.itemsByColumn, p3, 0, 0, "keyboard");
    expect(up?.orderedIds).toEqual(["p3", "p1", "p2"]);

    const crossClampedHigh = buildPinnedTopMove(smallLayout.columns, grouped.itemsByColumn, p1, 1, 99, "pointer");
    expect(crossClampedHigh).toEqual({
      item: p1,
      fromColumn: "a",
      fromColumnIndex: 0,
      column: "b",
      columnIndex: 1,
      fromIndex: 0,
      toIndex: 1,
      orderedIds: ["q1", "p1"],
      via: "pointer",
    });

    const crossClampedLow = buildPinnedTopMove(smallLayout.columns, grouped.itemsByColumn, p1, 1, -5, "keyboard");
    expect(crossClampedLow?.toIndex).toBe(0);
    expect(crossClampedLow?.orderedIds).toEqual(["p1", "q1"]);

    const moved = applyPinnedTopMove(items, crossClampedLow as NonNullable<typeof crossClampedLow>);
    expect(moved.map((x) => [x.id, x.column, x.order])).toEqual([
      ["p1", "b", 0],
      ["p2", "a", 1],
      ["p3", "a", 2],
      ["q1", "b", 1],
    ]);

    const emptyDestCols = [...smallLayout.columns, { id: "c", label: "Room C", index: 2, path: [], pathLabels: [] }];
    const crossEmpty = buildPinnedTopMove(emptyDestCols, grouped.itemsByColumn, p1, 2, 0, "pointer");
    expect(crossEmpty?.orderedIds).toEqual(["p1"]);
  });
});

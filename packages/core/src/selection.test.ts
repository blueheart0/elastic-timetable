import { describe, expect, it } from "vitest";
import { computeLayout } from "./layout.js";
import {
  applyItemsMove,
  buildBatchMove,
  clampBatchTarget,
  collectBatchMembers,
  computeNextSelection,
  findOverlappingItems,
  normalizeSelectedIds,
  orderedItemIds,
} from "./selection.js";
import type { CardPlacement, ColumnDef, TimetableItem } from "./types.js";

const cols: ColumnDef[] = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
  { id: "c", label: "Room C" },
];

describe("findOverlappingItems", () => {
  const items: TimetableItem[] = [
    { id: "i1", column: "a", start: "09:00", end: "10:00" },
    { id: "i2", column: "a", start: "10:00", end: "11:00" },
    { id: "i3", column: "a", start: "09:30", end: "10:30" },
    { id: "i4", column: "b", start: "09:00", end: "11:00" },
    { id: "z1", column: "a", start: "12:00", end: "12:00" },
  ];

  it("matches overlapping intervals in the same column and treats adjacent boundaries as non-overlapping", () => {
    expect(findOverlappingItems(items, { column: "a", start: "09:00", end: "10:00" }).map((item) => item.id)).toEqual([
      "i1",
      "i3",
    ]);
    expect(findOverlappingItems(items, { column: "a", start: "08:00", end: "09:00" }).map((item) => item.id)).toEqual(
      [],
    );
    expect(findOverlappingItems(items, { column: "a", start: "09:15", end: "09:45" }).map((item) => item.id)).toEqual([
      "i1",
      "i3",
    ]);
    expect(findOverlappingItems(items, { column: "a", start: "08:30", end: "11:30" }).map((item) => item.id)).toEqual([
      "i1",
      "i2",
      "i3",
    ]);
    expect(findOverlappingItems(items, { column: "b", start: "09:30", end: "10:00" }).map((item) => item.id)).toEqual([
      "i4",
    ]);
  });

  it("handles zero-duration candidates and items", () => {
    expect(findOverlappingItems(items, { column: "a", start: "12:00", end: "12:00" }).map((item) => item.id)).toEqual([
      "z1",
    ]);
    expect(findOverlappingItems(items, { column: "a", start: "11:30", end: "12:30" }).map((item) => item.id)).toEqual([
      "z1",
    ]);
    expect(findOverlappingItems(items, { column: "a", start: "12:00", end: "12:30" }).map((item) => item.id)).toEqual([
      "z1",
    ]);
    expect(findOverlappingItems(items, { column: "a", start: "11:30", end: "12:00" }).map((item) => item.id)).toEqual(
      [],
    );
    expect(findOverlappingItems(items, { column: "a", start: "09:30", end: "09:30" }).map((item) => item.id)).toEqual([
      "i1",
      "i3",
    ]);
    expect(findOverlappingItems(items, { column: "a", start: "10:00", end: "10:00" }).map((item) => item.id)).toEqual([
      "i2",
      "i3",
    ]);
  });

  it("respects excludeIds (array or Set) and includeSelf", () => {
    expect(
      findOverlappingItems(items, { id: "i1", column: "a", start: "09:00", end: "10:00" }).map((item) => item.id),
    ).toEqual(["i3"]);
    expect(
      findOverlappingItems(items, { id: "i1", column: "a", start: "09:00", end: "10:00" }, { includeSelf: true }).map(
        (item) => item.id,
      ),
    ).toEqual(["i1", "i3"]);
    expect(
      findOverlappingItems(items, { id: "i1", column: "a", start: "09:00", end: "10:00" }, { excludeIds: ["i3"] }).map(
        (item) => item.id,
      ),
    ).toEqual([]);
    expect(
      findOverlappingItems(
        items,
        { id: "i1", column: "a", start: "09:00", end: "10:00" },
        { excludeIds: new Set(["i3"]), includeSelf: true },
      ).map((item) => item.id),
    ).toEqual(["i1"]);
  });

  it("handles overnight spans with and without explicit axis bounds", () => {
    const overnight: TimetableItem[] = [
      { id: "late", column: "a", start: "23:00", end: "02:00" },
      { id: "early", column: "a", start: "01:00", end: "03:00" },
    ];
    expect(
      findOverlappingItems(overnight, { column: "a", start: "23:30", end: "01:30" }).map((item) => item.id),
    ).toEqual(["late"]);
    expect(
      findOverlappingItems(
        overnight,
        { column: "a", start: "23:30", end: "01:30" },
        { axisStart: "20:00", axisEnd: "04:00" },
      ).map((item) => item.id),
    ).toEqual(["late", "early"]);
    expect(
      findOverlappingItems(
        overnight,
        { column: "a", start: "23:30", end: "00:30" },
        { axisStart: 20 * 60, axisEnd: 28 * 60 },
      ).map((item) => item.id),
    ).toEqual(["late"]);
  });
});

describe("selection helpers", () => {
  it("deduplicates selected ids while preserving order", () => {
    expect(normalizeSelectedIds(undefined)).toEqual([]);
    expect(normalizeSelectedIds(["b", "a", "b", "c", "a"])).toEqual(["b", "a", "c"]);
    expect(normalizeSelectedIds(new Set(["c", "a"]))).toEqual(["c", "a"]);
  });

  it("orders item ids visually and prefers non-carried-over cards", () => {
    const layout = computeLayout(
      [
        { id: "late-b", column: "b", start: "09:30", end: "10:00" },
        { id: "top-a2", column: "a", start: "09:00", end: "09:30", order: 2 },
        { id: "top-a1", column: "a", start: "09:00", end: "09:30", order: 1 },
        { id: "top-b", column: "b", start: "09:00", end: "09:30" },
      ],
      cols,
      { start: "09:00", end: "10:30", step: 30 },
    );
    expect(orderedItemIds(layout)).toEqual(["top-a1", "top-a2", "top-b", "late-b"]);

    const overnight = computeLayout(
      [{ id: "ov", column: "a", start: "22:00", end: "02:00" }],
      [
        { id: "a", label: "A" },
        { id: "b", label: "B" },
      ],
      { start: "00:00", end: "24:00", step: 60, nextDayColumn: (id) => (id === "a" ? "b" : undefined) },
    );
    expect(orderedItemIds(overnight)).toEqual(["ov"]);

    const carriedOnlyLayout = {
      ...overnight,
      placements: overnight.placements.filter((p) => p.kind === "card" && p.carriedOver),
    };
    expect(orderedItemIds(carriedOnlyLayout)).toEqual(["ov"]);
  });

  it("computes replace, toggle, range, additive range, all, and clear transitions", () => {
    const orderedIds = ["a", "b", "c", "d"];

    const rep = computeNextSelection({
      currentIds: ["a", "b"],
      orderedIds,
      action: "replace",
      targetId: "c",
      via: "pointer",
    });
    expect(rep.selectedIds).toEqual(["c"]);
    expect(rep.nextAnchorId).toBe("c");
    expect(rep.changed).toBe(true);
    expect(rep.event).toEqual({
      action: "replace",
      item: null,
      placement: null,
      previousIds: ["a", "b"],
      selectedIds: ["c"],
      via: "pointer",
    });

    const sameRep = computeNextSelection({
      currentIds: ["c"],
      orderedIds,
      action: "replace",
      targetId: "c",
      via: "pointer",
    });
    expect(sameRep.changed).toBe(false);

    const togAdd = computeNextSelection({
      currentIds: ["a"],
      orderedIds,
      action: "toggle",
      targetId: "c",
      via: "keyboard",
    });
    expect(togAdd.selectedIds).toEqual(["a", "c"]);
    expect(togAdd.nextAnchorId).toBe("c");

    const togRem = computeNextSelection({
      currentIds: ["a", "c"],
      orderedIds,
      action: "toggle",
      targetId: "a",
      via: "pointer",
    });
    expect(togRem.selectedIds).toEqual(["c"]);
    expect(togRem.nextAnchorId).toBe("a");

    const fwdRange = computeNextSelection({
      currentIds: ["a"],
      orderedIds,
      action: "range",
      targetId: "c",
      anchorId: "a",
      via: "pointer",
    });
    expect(fwdRange.selectedIds).toEqual(["a", "b", "c"]);
    expect(fwdRange.nextAnchorId).toBe("a");

    const revRange = computeNextSelection({
      currentIds: ["c"],
      orderedIds,
      action: "range",
      targetId: "a",
      anchorId: "c",
      via: "pointer",
    });
    expect(revRange.selectedIds).toEqual(["a", "b", "c"]);
    expect(revRange.nextAnchorId).toBe("c");

    const fallbackAnchor = computeNextSelection({
      currentIds: ["b"],
      orderedIds,
      action: "range",
      targetId: "d",
      via: "keyboard",
    });
    expect(fallbackAnchor.selectedIds).toEqual(["b", "c", "d"]);
    expect(fallbackAnchor.nextAnchorId).toBe("b");

    const additiveRange = computeNextSelection({
      currentIds: ["a"],
      orderedIds,
      action: "range",
      targetId: "d",
      anchorId: "c",
      additive: true,
      via: "pointer",
    });
    expect(additiveRange.selectedIds).toEqual(["a", "c", "d"]);
    expect(additiveRange.nextAnchorId).toBe("c");

    const additiveDup = computeNextSelection({
      currentIds: ["a", "b", "c"],
      orderedIds,
      action: "range",
      targetId: "b",
      anchorId: "a",
      additive: true,
      via: "pointer",
    });
    expect(additiveDup.selectedIds).toEqual(["a", "b", "c"]);
    expect(additiveDup.changed).toBe(false);

    const missingTarget = computeNextSelection({
      currentIds: ["a"],
      orderedIds,
      action: "range",
      targetId: "unknown",
      anchorId: "a",
      via: "pointer",
    });
    expect(missingTarget.selectedIds).toEqual(["unknown"]);

    const noTarget = computeNextSelection({
      currentIds: ["a"],
      orderedIds,
      action: "replace",
      via: "pointer",
    });
    expect(noTarget.selectedIds).toEqual(["a"]);
    expect(noTarget.changed).toBe(false);

    const all = computeNextSelection({
      currentIds: [],
      orderedIds,
      action: "all",
      via: "keyboard",
    });
    expect(all.selectedIds).toEqual(orderedIds);
    expect(all.nextAnchorId).toBe("a");

    const allEmpty = computeNextSelection({
      currentIds: [],
      orderedIds: [],
      action: "all",
      via: "keyboard",
    });
    expect(allEmpty.nextAnchorId).toBeNull();
    expect(allEmpty.changed).toBe(false);

    const clear = computeNextSelection({
      currentIds: ["a", "b"],
      orderedIds,
      action: "clear",
      anchorId: "a",
      via: "keyboard",
    });
    expect(clear.selectedIds).toEqual([]);
    expect(clear.nextAnchorId).toBeNull();
    expect(clear.changed).toBe(true);
  });
});

describe("batch move helpers", () => {
  const items: TimetableItem[] = [
    { id: "m1", column: "a", start: "09:00", end: "09:30" },
    { id: "m2", column: "b", start: "09:30", end: "10:00" },
    { id: "locked", column: "a", start: "10:00", end: "10:30" },
  ];
  const layout = computeLayout(items, cols, { start: "09:00", end: "11:00", step: 30 });
  const itemById = new Map(items.map((item) => [item.id, item]));
  const cardOf = (id: string) =>
    layout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === id && !p.carriedOver)!;

  it("collects movable batch members in visual order and excludes locked or carried-over primaries", () => {
    const p1 = { item: items[0]!, placement: cardOf("m1") };
    expect(collectBatchMembers(layout, itemById, p1, new Set(["m2"]))).toEqual([p1]);
    expect(
      collectBatchMembers(
        layout,
        itemById,
        { item: items[0]!, placement: { ...cardOf("m1"), carriedOver: true } },
        new Set(["m1", "m2"]),
      ),
    ).toEqual([]);

    const members = collectBatchMembers(
      layout,
      itemById,
      p1,
      new Set(["m1", "m2", "locked", "missing"]),
      (item) => item.id !== "locked",
    );
    expect(members.map((m) => m.item.id)).toEqual(["m1", "m2"]);

    const primaryOutsideLayout = collectBatchMembers(layout, new Map(), p1, new Set(["m1"]), () => true);
    expect(primaryOutsideLayout).toEqual([p1]);

    const primaryLocked = collectBatchMembers(layout, new Map(), p1, new Set(["m1"]), () => false);
    expect(primaryLocked).toEqual([]);
  });

  it("clamps batch keyboard targets so all members stay inside grid bounds", () => {
    const m1 = { item: items[0]!, placement: cardOf("m1") };
    const m2 = { item: items[1]!, placement: cardOf("m2") };
    expect(clampBatchTarget(layout, [], m1.placement, { row: 9, column: 9 })).toEqual({ row: 9, column: 9 });
    // m2 is at row 1 col 1; moving primary m1 (row 0 col 0) down to row 3 would push m2 past row 3 -> clamped to row 2.
    expect(clampBatchTarget(layout, [m1, m2], m1.placement, { row: 3, column: 2 })).toEqual({ row: 2, column: 1 });
    // Moving m2 up past row 0 would push m1 above row 0 -> clamped to row 1 col 1.
    expect(clampBatchTarget(layout, [m1, m2], m2.placement, { row: 0, column: 0 })).toEqual({ row: 1, column: 1 });
  });

  it("builds batch move events, flags out-of-bounds members, and applies updates immutably", () => {
    const m1 = { item: items[0]!, placement: cardOf("m1") };
    const m2 = { item: items[1]!, placement: cardOf("m2") };

    expect(buildBatchMove(layout, m1, [m1, m2], { row: 0, column: 0 }, "pointer")).toBeNull();
    expect(buildBatchMove(layout, m1, [], { row: 1, column: 1 }, "pointer")).toBeNull();

    const valid = buildBatchMove(layout, m1, [m1, m2], { row: 1, column: 1 }, "pointer");
    expect(valid?.outOfBounds).toBe(false);
    expect(valid?.event).toMatchObject({
      kind: "move",
      rowDelta: 1,
      columnDelta: 1,
      via: "pointer",
    });
    expect(valid?.event.primary).toMatchObject({ item: items[0], column: "b", start: 570, end: 600 });
    expect(valid?.event.changes.map((c) => [c.item.id, c.column, c.start, c.end])).toEqual([
      ["m1", "b", 570, 600],
      ["m2", "c", 600, 630],
    ]);

    const outOfBounds = buildBatchMove(layout, m1, [m1, m2], { row: 3, column: 2 }, "pointer");
    expect(outOfBounds?.outOfBounds).toBe(true);

    const applied = applyItemsMove(items, valid!.event);
    expect(applied.map((it) => [it.id, it.column, it.start, it.end])).toEqual([
      ["m1", "b", 570, 600],
      ["m2", "c", 600, 630],
      ["locked", "a", "10:00", "10:30"],
    ]);
    expect(applied[2]).toBe(items[2]);
  });
});

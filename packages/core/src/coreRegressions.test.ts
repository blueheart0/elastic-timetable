import { describe, expect, it } from "vitest";
import { applyColumnReorder, applyColumnResize, buildColumnReorder } from "./columnEdit.js";
import { flattenColumns } from "./columns.js";
import { buildChange } from "./drag.js";
import { itemSpan, moveSpan, toItemTimes } from "./edit.js";
import { createScheduleHistory } from "./history.js";
import { computeLayout } from "./layout.js";
import { buildMoveToPinnedTop, buildPinnedTopMove, buildScheduleFromPinnedTop, groupPinnedTopItems } from "./pinned.js";
import { composeCellDisabled, computeCollapsedRanges, resolveBackgroundRanges } from "./ranges.js";
import { buildBatchMove, findOverlappingItems } from "./selection.js";
import { findAvailableSlots } from "./slots.js";
import type { CardPlacement, ColumnDef, LayoutOptions, TimetableItem, TimetableLayout } from "./types.js";
import { buildGridColumnStyles, computeDragPreview, computeGuardedCanDrop } from "./view.js";

const columns = [{ id: "group", collapsible: true, children: [{ id: "a" }, { id: "b" }] }, { id: "c" }] as const;
const options = { start: 0, end: 120, step: 15, collapsedGroupIds: ["group"] };
const items = [
  { id: "one", column: "a", start: 0, end: 15 },
  { id: "two", column: "b", start: 0, end: 15 },
  { id: "three", column: "c", start: 0, end: 15 },
] as const;

function cardFor(layout: TimetableLayout, item: TimetableItem): CardPlacement {
  const card = layout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === item.id);
  if (!card) throw new Error(`Missing card for ${item.id}`);
  return card;
}

describe("collapsed group editing", () => {
  const layout = computeLayout(items, columns, options);
  const a = { item: items[0], placement: cardFor(layout, items[0]) };
  const b = { item: items[1], placement: cardFor(layout, items[1]) };
  const c = { item: items[2], placement: cardFor(layout, items[2]) };

  it("preserves child column IDs in vertical moves and rejects cross-column moves into a summary", () => {
    expect(buildChange(layout, a.item, a.placement, "move", { row: 1, column: 0 }, "keyboard")).toMatchObject({
      column: "a",
      start: 15,
    });
    expect(buildChange(layout, c.item, c.placement, "move", { row: 1, column: 0 }, "keyboard")).toBeNull();
    expect(buildChange(layout, a.item, a.placement, "move", { row: 1, column: 1 }, "keyboard")?.column).toBe("c");

    const batch = buildBatchMove<TimetableItem>(layout, a, [a, b, c], { row: 1, column: 0 }, "keyboard");
    expect(batch?.event.changes.map((change) => [change.column, change.start])).toEqual([
      ["a", 15],
      ["b", 15],
      ["c", 15],
    ]);
    expect(buildBatchMove<TimetableItem>(layout, c, [c], { row: 1, column: 0 }, "keyboard")).toBeNull();
  });

  it("uses the summary column for candidate previews and guards, including hidden child blocked ranges", () => {
    const { bands, disabledCellReasons } = resolveBackgroundRanges(
      [
        { column: "b", start: 15, end: 30, kind: "blocked", reason: "Reserved" },
        { column: ["a", "b"], start: 30, end: 45, kind: "business" },
      ],
      layout,
    );
    expect(bands.map(({ column, rowStart }) => [column, rowStart])).toEqual([
      ["group", 1],
      ["group", 2],
    ]);
    const guard = {
      ...options,
      columns,
      ...composeCellDisabled(undefined, disabledCellReasons),
      canDropItem: undefined,
    };
    const move = buildChange(layout, b.item, b.placement, "move", { row: 1, column: 0 }, "keyboard");
    if (!move) throw new Error("Expected a vertical move");
    expect(computeGuardedCanDrop(move, layout, guard)).toBe("Reserved");
    expect(
      computeDragPreview(
        {
          ...b,
          kind: "move",
          via: "keyboard",
          target: { row: 1, column: 0 },
          change: move,
          allowed: false,
          outside: false,
        },
        guard,
      )?.segments,
    ).toEqual([{ columnIndex: 0, rowStart: 1, rowEnd: 1, carriedOver: false }]);

    const otherMove = buildChange(layout, c.item, c.placement, "move", { row: 1, column: 1 }, "keyboard");
    if (!otherMove) throw new Error("Expected a move in the unrelated column");
    expect(computeGuardedCanDrop(otherMove, layout, guard)).toBe(true);
  });

  it("preserves pinned items under their original child IDs and rejects drops into the summary", () => {
    const pinnedA = { id: "pa", column: "a", order: 1 };
    const pinnedB = { id: "pb", column: "b", order: 0 };
    const pinnedC = { id: "pc", column: "c" };
    const { itemsByColumn, skipped, maxLines } = groupPinnedTopItems([pinnedA, pinnedB, pinnedC], layout.columns);
    expect(skipped).toEqual([]);
    expect(maxLines).toBe(2);
    expect(itemsByColumn.get("group")).toEqual([pinnedB, pinnedA]);
    expect(itemsByColumn.get("group")?.[1]).toBe(pinnedA);
    expect(buildMoveToPinnedTop(layout, c.item, c.placement, 0, "pointer")).toBeNull();
    expect(buildScheduleFromPinnedTop(layout, pinnedC, 1, 0, "keyboard")).toBeNull();
    expect(buildPinnedTopMove(layout.columns, itemsByColumn, pinnedC, 0, 0, "pointer")).toBeNull();
    expect(buildPinnedTopMove(layout.columns, itemsByColumn, pinnedA, 1, 0, "pointer")).toMatchObject({
      fromColumn: "a",
      column: "c",
    });
  });

  it("honors the collapsible flag in both the header depth and tree walk", () => {
    const defs: ColumnDef[] = [
      { id: "plain", children: [{ id: "fixed", collapsible: false, children: [{ id: "leaf" }] }] },
      columns[0],
    ];
    const flat = flattenColumns(defs, ["plain", "fixed", "group"]);
    expect(flat.headerRowCount).toBe(3);
    expect(flat.leaves.map(({ id, isCollapsedGroup }) => [id, isCollapsedGroup])).toEqual([
      ["leaf", undefined],
      ["group", true],
    ]);
    expect(flat.header.find((cell) => cell.id === "group")?.rowSpan).toBe(3);
  });

  it("applies resize and reorder events to the group node with its subtree intact", () => {
    const resized = applyColumnResize(columns, { columnId: "group", width: 210 });
    expect(resized[0]?.width).toBe(210);
    expect(resized[0]?.children).toBe(columns[0].children);
    const event = buildColumnReorder(layout.columns, "group", 1, "keyboard");
    if (!event) throw new Error("Expected a group reorder");
    const reordered = applyColumnReorder(resized, event);
    expect(reordered.map((node) => node.id)).toEqual(["c", "group"]);
    expect(reordered[1]).toBe(resized[0]);
    expect(flattenColumns(reordered).leaves.map((column) => column.id)).toEqual(["c", "a", "b"]);
  });
});

describe("time and occupancy regressions", () => {
  const source = { id: "overnight", column: "day1", start: "23:45", end: "00:15", bufferAfter: 15 };
  const availability = {
    columns: [
      { id: "first", children: [{ id: "day1" }] },
      { id: "second", children: [{ id: "day2" }] },
    ],
    items: [source],
    columnIds: ["day2"],
    start: 0,
    end: 45,
    step: 15,
    duration: 15,
  };
  const nextDayColumn = (id: string) => (id === "day1" ? "day2" : undefined);

  it("includes overnight carryover from columns outside the availability filter", () => {
    expect(findAvailableSlots(availability).map((slot) => slot.start)).toEqual([30]);
    expect(
      findAvailableSlots({ ...availability, nextDayColumn, includeBuffers: false }).map((slot) => slot.start),
    ).toEqual([15, 30]);
    expect(findAvailableSlots({ ...availability, nextDayColumn: false }).map((slot) => slot.start)).toEqual([
      0, 15, 30,
    ]);
  });

  it("finds overlapping overnight items in the destination column with half-open boundaries and exclusions", () => {
    const candidate = { column: "day2", start: 0, end: 15 };
    expect(findOverlappingItems([source], candidate, { nextDayColumn })).toEqual([source]);
    expect(findOverlappingItems([source], { ...candidate, start: 15, end: 30 }, { nextDayColumn })).toEqual([]);
    expect(findOverlappingItems([source], { ...candidate, id: source.id }, { nextDayColumn })).toEqual([]);
    expect(findOverlappingItems([source], candidate, { nextDayColumn: false })).toEqual([]);
  });

  it("checks the peak overlap inside the request and respects touching endpoints and buffers", () => {
    const first = { id: "first", column: "day2", start: 0, end: 15 };
    const second = { id: "second", column: "day2", start: 15, end: 30 };
    const base = { ...availability, items: [first, second], end: 30, duration: 30, maxOverlap: 1 };
    expect(findAvailableSlots(base).map((slot) => slot.start)).toEqual([0]);
    expect(findAvailableSlots({ ...base, items: [{ ...first, bufferAfter: 1 }, second] })).toEqual([]);
    expect(findAvailableSlots({ ...base, items: [first, { ...second, start: 14 }] })).toEqual([]);
    expect(findAvailableSlots({ ...base, items: [{ ...first, end: 16 }, second], end: 15, duration: 15 })).toHaveLength(
      1,
    );
  });

  it("normalizes numeric overnight blocked ranges consistently in layout and slot searches", () => {
    const defs = [{ id: "a" }];
    const axis = { start: 1320, end: 1560, step: 30 };
    const backgroundRanges = [{ start: 1380, end: 60, kind: "blocked" }] as const;
    const layout = computeLayout([], defs, axis);
    expect([...resolveBackgroundRanges(backgroundRanges, layout).disabledCellReasons.keys()]).toEqual([
      "2:0",
      "3:0",
      "4:0",
      "5:0",
    ]);
    expect(
      findAvailableSlots({ ...axis, columns: defs, items: [], backgroundRanges, duration: 30 }).map((s) => s.start),
    ).toEqual([1320, 1350, 1500, 1530]);
  });

  it.each(["start", "repeat"] as const)("keeps occupied rows with duration bars disabled in %s mode", (mode) => {
    const layout = computeLayout([{ id: "one", column: "a", start: 15, end: 60 }], [{ id: "a" }], {
      ...options,
      maxBarLanes: 0,
      mode,
    });
    const { ranges } = computeCollapsedRanges(layout, { collapseEmptyRanges: 1 });
    expect(ranges.map(({ rowStart, rowEnd }) => [rowStart, rowEnd])).toEqual([
      [0, 0],
      [4, 7],
    ]);
  });

  it.each<{ changes: Partial<LayoutOptions>; message: string }>([
    { changes: { step: Infinity }, message: "step" },
    { changes: { step: Number.NaN }, message: "step" },
    { changes: { minLines: Infinity }, message: "minLines" },
    { changes: { minLines: Number.NaN }, message: "minLines" },
    { changes: { start: Infinity, parseTime: Number }, message: "start and end must be finite" },
    { changes: { end: Number.NaN, parseTime: Number }, message: "start and end must be finite" },
    { changes: { end: 100_001, step: 1 }, message: "row count" },
    { changes: { step: Number.MIN_VALUE }, message: "row count" },
  ])("rejects invalid layout options ($message)", ({ changes, message }) => {
    expect(() => computeLayout([], columns, { ...options, ...changes })).toThrow(message);
  });

  it.each([1440, 1500, 2880])("round-trips a moved %i-minute item without truncation", (duration) => {
    const layout = computeLayout([], [{ id: "a" }], { start: 0, end: 1440, step: 15 });
    const span = { column: "a", start: 0, end: duration };
    const moved = toItemTimes(moveSpan(layout, span, 2));
    expect(moved).toMatchObject({ start: 30, end: duration + 30 });
    const stored = itemSpan(layout, { ...moved, id: "moved" });
    expect(stored.end - stored.start).toBe(duration);
  });
});

describe("style and history regressions", () => {
  it.each([";color:red", "{color:red", "}color:red"])("filters unsafe column widths containing %s", (unsafe) => {
    const { leaves } = flattenColumns([
      { id: "a", width: `minmax(20px, 1fr)${unsafe}`, minWidth: 70 },
      { id: "b", width: 120, minWidth: `1px${unsafe}` },
    ]);
    expect(buildGridColumnStyles(leaves, true)).toEqual({
      "--_et-columns": "2",
      "--_et-table-min-width": "calc(var(--_et-time-width) + 70px + 120px + 1px)",
      "grid-template-columns": "var(--_et-time-width) minmax(70px, 1fr) 120px",
    });
  });

  it("discards history from before a batch reset, including when the reset returns to the initial value", () => {
    const history = createScheduleHistory(0);
    history.push(1);
    history.batch(() => {
      history.push(2);
      history.reset(1);
    });
    expect(history.getSnapshot()).toMatchObject({ present: 1, past: [], future: [] });
  });

  it("uses the reset state as the undo baseline for later pushes in nested batches", () => {
    const history = createScheduleHistory(0);
    history.batch(() => {
      history.push(1);
      history.batch(() => history.reset(10));
      history.push(11);
      history.push(12);
    });
    expect(history.getSnapshot()).toMatchObject({ present: 12, past: [10], future: [] });
    expect(history.undo()).toBe(10);
  });
});

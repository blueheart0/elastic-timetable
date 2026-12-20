import { describe, expect, it } from "vitest";
import {
  applyItemReorder,
  buildChange,
  buildReorder,
  clampDragRow,
  type DragMessage,
  defaultDragMessage,
  dragKeyAction,
  endRowOf,
  exceedsThreshold,
  normalizeDropResult,
  previewSegments,
  reorderGapToIndex,
  reorderIndexToGap,
  resolveReorderGap,
} from "./drag.js";
import { computeLayout } from "./layout.js";
import type { CardPlacement } from "./types.js";

const item = { id: "x", column: "a", start: "09:30", end: "10:30" };
const layoutOf = (mode: "start" | "repeat") =>
  computeLayout(
    [item],
    [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
    ],
    { start: "09:00", end: "12:00", step: 30, mode },
  );
const cardOf = (layout: ReturnType<typeof layoutOf>) =>
  layout.placements.find((p): p is CardPlacement => p.kind === "card") as CardPlacement;

describe("buildChange", () => {
  it("moves by the row difference to the target column", () => {
    const layout = layoutOf("start");
    const change = buildChange(layout, item, cardOf(layout), "move", { row: 3, column: 1 }, "pointer");
    expect(change).toMatchObject({ column: "b", start: 630, end: 690, kind: "move" });
    expect(change && "edge" in change).toBe(false);
    expect(buildChange(layout, item, cardOf(layout), "move", { row: 1, column: 1 }, "pointer")).toMatchObject({
      column: "b",
      start: 570,
      end: 630,
      kind: "move",
    });
    expect(buildChange(layout, item, cardOf(layout), "move", { row: 2, column: 0 }, "pointer")).toMatchObject({
      column: "a",
      start: 600,
      end: 660,
      kind: "move",
    });
  });

  it("is null when nothing changes", () => {
    const layout = layoutOf("start");
    expect(buildChange(layout, item, cardOf(layout), "move", { row: 1, column: 0 }, "pointer")).toBeNull();
    expect(buildChange(layout, item, cardOf(layout), "resize", { row: 2, column: 0 }, "pointer")).toBeNull();
  });

  it("measures the end row from the last card in each mode", () => {
    const start = layoutOf("start");
    expect(endRowOf(start, cardOf(start))).toBe(2);
    const repeat = layoutOf("repeat");
    const last = repeat.placements.filter((p): p is CardPlacement => p.kind === "card" && p.isLast)[0] as CardPlacement;
    expect(endRowOf(repeat, last)).toBe(2);
  });

  it("does not move a carried-over part", () => {
    const layout = layoutOf("start");
    expect(
      buildChange(layout, item, { ...cardOf(layout), carriedOver: true }, "move", { row: 3, column: 0 }, "pointer"),
    ).toBeNull();
  });
});

describe("clampDragRow", () => {
  it("clamps move rows to axis bounds, including repeat mode, clippedStart, and short last rows", () => {
    const start = layoutOf("start");
    expect(clampDragRow(start, item, cardOf(start), "move", -5)).toBe(0);
    expect(clampDragRow(start, item, cardOf(start), "move", 3)).toBe(3);
    expect(clampDragRow(start, item, cardOf(start), "move", 99)).toBe(5);

    const repeat = layoutOf("repeat");
    const lastCard = repeat.placements.filter(
      (p): p is CardPlacement => p.kind === "card" && p.isLast,
    )[0] as CardPlacement;
    // Last card is at row 2 while item starts at row 1, so moving to row 0 shifts placement.row to 1.
    expect(clampDragRow(repeat, item, lastCard, "move", 0)).toBe(1);
    expect(clampDragRow(repeat, item, lastCard, "move", 99)).toBe(5);

    const clippedItem = { id: "c", column: "a", start: "08:30", end: "10:00" };
    const clippedLayout = computeLayout([clippedItem], [{ id: "a" }], { start: "09:00", end: "12:00", step: 30 });
    expect(clampDragRow(clippedLayout, clippedItem, cardOf(clippedLayout), "move", -3)).toBe(0);

    const shortLayout = computeLayout([{ id: "s", column: "a", start: "09:00", end: "09:10" }], [{ id: "a" }], {
      start: "09:00",
      end: "09:25",
      step: 10,
    });
    expect(
      clampDragRow(
        shortLayout,
        { id: "s", column: "a", start: "09:00", end: "09:10" },
        cardOf(shortLayout),
        "move",
        10,
      ),
    ).toBe(2);
  });

  it("clamps resize rows to start row, 24h cap, carriedOver, and short last rows", () => {
    const start = layoutOf("start");
    expect(clampDragRow(start, item, cardOf(start), "resize", 0)).toBe(1);
    expect(clampDragRow(start, item, cardOf(start), "resize", 99)).toBe(5);
    expect(clampDragRow(start, item, cardOf(start), "resize", 2)).toBe(2);

    const fullDayItem = { id: "d", column: "a", start: "00:00", end: "01:00" };
    const fullDay = computeLayout([fullDayItem], [{ id: "a" }], { start: "00:00", end: "24:00", step: 30 });
    expect(clampDragRow(fullDay, fullDayItem, cardOf(fullDay), "resize", 100)).toBe(46);

    const overnight = { id: "n", column: "a", start: "23:00", end: "01:00" };
    const day = computeLayout(
      [overnight],
      [
        { id: "d1", children: [{ id: "a" }] },
        { id: "d2", children: [{ id: "b" }] },
      ],
      { start: "00:00", end: "24:00", step: 60 },
    );
    const carried = day.placements.find((p): p is CardPlacement => p.kind === "card" && p.carriedOver) as CardPlacement;
    expect(clampDragRow(day, overnight, carried, "resize", -2)).toBe(0);
    expect(clampDragRow(day, overnight, carried, "resize", 2)).toBe(2);
    expect(clampDragRow(day, overnight, carried, "resize", 5, "start")).toBe(0);
  });
});

describe("previewSegments", () => {
  it("merges the card and the bar of an item into one segment per column", () => {
    const segments = previewSegments(layoutOf("start").placements);
    expect(segments).toEqual([{ columnIndex: 0, rowStart: 1, rowEnd: 2, carriedOver: false }]);
    expect(previewSegments(layoutOf("repeat").placements)).toEqual(segments);

    const overnight = computeLayout(
      [{ id: "n", column: "a", start: "23:00", end: "01:00" }],
      [
        { id: "d1", children: [{ id: "a" }] },
        { id: "d2", children: [{ id: "b" }] },
      ],
      { start: "00:00", end: "24:00", step: 60 },
    );
    expect(previewSegments(overnight.placements)).toEqual([
      { columnIndex: 1, rowStart: 0, rowEnd: 0, carriedOver: true },
      { columnIndex: 0, rowStart: 23, rowEnd: 23, carriedOver: false },
    ]);
  });
});

describe("dragKeyAction", () => {
  it("maps keys for each kind", () => {
    expect(dragKeyAction("ArrowDown", "move")).toEqual({ type: "move", rows: 1, columns: 0 });
    expect(dragKeyAction("ArrowUp", "move")).toEqual({ type: "move", rows: -1, columns: 0 });
    expect(dragKeyAction("ArrowRight", "move")).toEqual({ type: "move", rows: 0, columns: 1 });
    expect(dragKeyAction("ArrowLeft", "move")).toEqual({ type: "move", rows: 0, columns: -1 });
    expect(dragKeyAction("ArrowRight", "resize")).toEqual({ type: "ignore" });
    expect(dragKeyAction("ArrowLeft", "resize")).toEqual({ type: "ignore" });
    expect(dragKeyAction("PageDown", "move")).toEqual({ type: "move", rows: 10, columns: 0 });
    expect(dragKeyAction("PageUp", "move")).toEqual({ type: "move", rows: -10, columns: 0 });
    expect(dragKeyAction("Enter", "move")).toEqual({ type: "commit" });
    expect(dragKeyAction(" ", "move")).toEqual({ type: "commit" });
    expect(dragKeyAction("Escape", "move")).toEqual({ type: "cancel" });
    expect(dragKeyAction("Home", "move")).toEqual({ type: "ignore" });
    expect(dragKeyAction("End", "move")).toEqual({ type: "ignore" });
    expect(dragKeyAction("Tab", "move")).toBeNull();
  });
});

describe("exceedsThreshold", () => {
  it("needs a few pixels", () => {
    expect(exceedsThreshold(1, 1)).toBe(false);
    expect(exceedsThreshold(3.9, 0)).toBe(false);
    expect(exceedsThreshold(4, 0)).toBe(true);
    expect(exceedsThreshold(0, 5)).toBe(true);
  });
});

describe("defaultDragMessage", () => {
  const layout = layoutOf("start");
  const candidate = buildChange(layout, item, cardOf(layout), "move", { row: 3, column: 1 }, "keyboard");
  const message = (type: DragMessage<typeof item>["type"], extra: Partial<DragMessage<typeof item>> = {}) =>
    defaultDragMessage({
      type,
      kind: "move",
      item,
      candidate,
      allowed: true,
      column: layout.columns[1],
      label: "Talk",
      ...extra,
    });

  it("describes every step", () => {
    expect(message("instructions", { item: null })).toContain("Space");
    expect(message("pickup")).toContain("Talk picked up");
    expect(message("pickup", { kind: "resize" })).toContain("Resizing Talk");
    expect(message("over")).toBe("B, 10:30–11:30");
    expect(message("over", { column: undefined })).toBe("10:30–11:30");
    const col = layout.columns[1];
    expect(col).toBeDefined();
    expect(message("over", { column: col ? { ...col, pathLabels: ["Day 1"] } : undefined })).toBe(
      "Day 1, B, 10:30–11:30",
    );
    expect(message("over", { allowed: false })).toContain("not allowed");
    expect(message("over", { allowed: false, reason: "Lunch break" })).toBe("B, 10:30–11:30, not allowed: Lunch break");
    expect(message("over", { candidate: null })).toBe("No change");
    expect(message("drop")).toContain("moved to B");
    expect(message("drop", { kind: "resize" })).toContain("now B");
    expect(message("drop", { candidate: null })).toContain("no change");
    expect(message("cancel")).toBe("Talk: cancelled");
    expect(message("unavailable")).toContain("cannot be moved");
    expect(message("unavailable", { kind: "resize" })).toContain("cannot be resized");
  });

  it("handles normalizeDropResult booleans and strings, and start-edge buildChange/clampDragRow", () => {
    expect(normalizeDropResult(undefined)).toEqual({ allowed: true });
    expect(normalizeDropResult(true)).toEqual({ allowed: true });
    expect(normalizeDropResult(false)).toEqual({ allowed: false });
    expect(normalizeDropResult("  ")).toEqual({ allowed: false });
    expect(normalizeDropResult(" Double booked ")).toEqual({ allowed: false, reason: "Double booked" });

    const start = layoutOf("start");
    const c = cardOf(start);
    expect(buildChange(start, item, c, "resize", { row: 0, column: 0 }, "pointer", "start")).toMatchObject({
      kind: "resize",
      edge: "start",
      start: 540,
      end: 630,
    });
    expect(buildChange(start, item, c, "resize", { row: 2, column: 0 }, "pointer", "start")).toMatchObject({
      kind: "resize",
      edge: "start",
      start: 600,
      end: 630,
    });
    expect(clampDragRow(start, item, c, "resize", -2, "start")).toBe(0);
    expect(clampDragRow(start, item, c, "resize", 5, "start")).toBe(2);
    expect(clampDragRow(start, item, c, "resize", 1, "start")).toBe(1);
  });
});

describe("same-cell reorder helpers", () => {
  const stack = [
    { id: "p1", column: "a", start: "09:00", end: "09:30", order: 1, title: "One" },
    { id: "p2", column: "a", start: "09:00", end: "09:30", order: 2, title: "Two" },
    { id: "p3", column: "a", start: "09:00", end: "09:30", order: 3, title: "Three" },
    { id: "other", column: "b", start: "09:00", end: "09:30", order: 5, title: "Other" },
  ];
  const layout = computeLayout(
    stack,
    [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
    ],
    { start: "09:00", end: "10:00", step: 30 },
  );
  const cellCards = layout.placements
    .filter((p): p is CardPlacement => p.kind === "card" && p.column === "a")
    .sort((x, y) => x.line - y.line);

  it("resolves gaps and converts between gap and index", () => {
    expect(resolveReorderGap(10, [20, 60, 100])).toBe(0);
    expect(resolveReorderGap(20, [20, 60, 100])).toBe(1);
    expect(resolveReorderGap(59, [20, 60, 100])).toBe(1);
    expect(resolveReorderGap(60, [20, 60, 100])).toBe(2);
    expect(resolveReorderGap(150, [20, 60, 100])).toBe(3);
    expect(resolveReorderGap(10, [])).toBe(0);

    expect(reorderGapToIndex(0, 0, 3)).toBeNull();
    expect(reorderGapToIndex(0, 1, 3)).toBeNull();
    expect(reorderGapToIndex(0, 2, 3)).toBe(1);
    expect(reorderGapToIndex(0, 99, 3)).toBe(2);
    expect(reorderGapToIndex(2, -5, 3)).toBe(0);
    expect(reorderGapToIndex(2, 1, 3)).toBe(1);
    expect(reorderGapToIndex(0, 1, 1)).toBeNull();
    expect(reorderGapToIndex(-1, 1, 3)).toBeNull();
    expect(reorderGapToIndex(3, 1, 3)).toBeNull();

    expect(reorderIndexToGap(0, 2)).toBe(3);
    expect(reorderIndexToGap(2, 0)).toBe(0);
    expect(reorderIndexToGap(1, 2)).toBe(3);
    expect(reorderIndexToGap(2, 1)).toBe(1);
  });

  it("builds reorder events, guards invalid cases, and applies sequential order", () => {
    const p1 = stack[0]!;
    const p1Placement = cellCards[0]!;
    const p3 = stack[2]!;
    const p3Placement = cellCards[2]!;

    const down = buildReorder(layout, p1, p1Placement, cellCards, 2, "pointer");
    expect(down).toMatchObject({
      column: "a",
      columnIndex: 0,
      row: 0,
      start: 540,
      end: 570,
      fromIndex: 0,
      toIndex: 2,
      orderedIds: ["p2", "p3", "p1"],
      beforeItemId: "p3",
      afterItemId: null,
      via: "pointer",
    });

    const up = buildReorder(layout, p3, p3Placement, cellCards, 0, "keyboard");
    expect(up).toMatchObject({
      fromIndex: 2,
      toIndex: 0,
      orderedIds: ["p3", "p1", "p2"],
      beforeItemId: null,
      afterItemId: "p1",
      via: "keyboard",
    });

    expect(buildReorder(layout, p1, { ...p1Placement, carriedOver: true }, cellCards, 1, "pointer")).toBeNull();
    expect(buildReorder(layout, p1, p1Placement, [p1Placement], 0, "pointer")).toBeNull();
    expect(buildReorder(layout, p1, p1Placement, cellCards, 0, "pointer")).toBeNull();
    expect(buildReorder(layout, p1, p1Placement, cellCards, -1, "pointer")).toBeNull();
    expect(buildReorder(layout, p1, p1Placement, cellCards, 3, "pointer")).toBeNull();
    expect(buildReorder(layout, p1, { ...p1Placement, itemId: "missing" }, cellCards, 1, "pointer")).toBeNull();
    expect(buildReorder(layout, p1, { ...p1Placement, row: 99 }, cellCards, 1, "pointer")).toBeNull();

    const updated = applyItemReorder(stack, down!);
    expect(updated.map((x) => [x.id, x.order])).toEqual([
      ["p1", 2],
      ["p2", 0],
      ["p3", 1],
      ["other", 5],
    ]);
    expect(updated[3]).toBe(stack[3]);
  });

  it("formats defaultDragMessage for reorder operations", () => {
    const p1 = stack[0]!;
    const ev = buildReorder(layout, p1, cellCards[0]!, cellCards, 1, "keyboard")!;
    const msg = (type: DragMessage<typeof p1>["type"], extra: Partial<DragMessage<typeof p1>> = {}) =>
      defaultDragMessage({
        type,
        kind: "move",
        item: p1,
        candidate: null,
        reorder: ev,
        allowed: true,
        column: layout.columns[0],
        label: "One",
        ...extra,
      });

    expect(msg("instructions", { item: null, reorder: null })).toContain("Space");
    expect(msg("pickup", { reorder: null })).toBe("Reordering One. Up and Down change order, Enter confirms.");
    expect(msg("over")).toBe("position 2 of 3");
    expect(msg("over", { allowed: false })).toBe("position 2 of 3, not allowed");
    expect(msg("over", { allowed: false, reason: "VIP pinned" })).toBe("position 2 of 3, not allowed: VIP pinned");
    expect(msg("over", { reorder: null })).toBe("No change");
    expect(msg("drop")).toBe("One moved to position 2 of 3");
    expect(msg("drop", { reorder: null })).toBe("One dropped, no change");
    expect(msg("cancel")).toBe("One: cancelled");
    expect(msg("unavailable", { reorder: null })).toBe("One cannot be reordered here");
  });

  it("formats defaultDragMessage for moveToPinnedTop operations", () => {
    const p1 = stack[0] as (typeof stack)[number];
    const placement = cellCards[0] as (typeof cellCards)[number];
    const moveToPinnedTop = {
      item: p1,
      placement,
      column: "b",
      columnIndex: 1,
      previous: { column: "a", start: 540, end: 570, startOnAxis: 540, endOnAxis: 570 },
      via: "keyboard" as const,
    };
    const msg = (type: DragMessage<typeof p1>["type"], extra: Partial<DragMessage<typeof p1>> = {}) =>
      defaultDragMessage({
        type,
        kind: "move",
        item: p1,
        candidate: null,
        moveToPinnedTop,
        allowed: true,
        column: layout.columns[1],
        label: "One",
        ...extra,
      });

    expect(msg("over")).toBe("B");
    expect(msg("over", { allowed: false })).toBe("B, not allowed");
    expect(msg("over", { allowed: false, reason: "Band full" })).toBe("B, not allowed: Band full");
    expect(msg("drop")).toBe("One moved to B");
    expect(msg("over", { column: undefined })).toBe("b");
  });

  it("formats defaultDragMessage for batch multi-item move operations", () => {
    const p1 = stack[0] as (typeof stack)[number];
    const p2 = stack[1] as (typeof stack)[number];
    const primary = {
      kind: "move" as const,
      column: "b",
      start: 570,
      end: 600,
      startOnAxis: 570,
      endOnAxis: 600,
      item: p1,
      placement: cellCards[0] as CardPlacement,
      previous: { column: "a", start: 540, end: 570, startOnAxis: 540, endOnAxis: 570 },
      via: "keyboard" as const,
    };
    const batchMove = {
      kind: "move" as const,
      primary,
      changes: [primary, { ...primary, item: p2, placement: cellCards[1] as CardPlacement }],
      rowDelta: 1,
      columnDelta: 1,
      via: "keyboard" as const,
    };
    const msg = (type: DragMessage<typeof p1>["type"], extra: Partial<DragMessage<typeof p1>> = {}) =>
      defaultDragMessage({
        type,
        kind: "move",
        item: p1,
        candidate: primary,
        batchMove,
        selectedCount: 2,
        allowed: true,
        column: layout.columns[1],
        label: "One",
        ...extra,
      });

    expect(msg("pickup", { batchMove: null })).toBe("2 items picked up (One). Arrow keys move them, Enter drops them.");
    expect(msg("cancel")).toBe("2 items: cancelled");
    expect(msg("cancel", { selectedCount: 1, batchMove: null })).toBe("One: cancelled");
    expect(msg("over")).toBe("B, 09:30–10:00 (2 items)");
    expect(msg("over", { allowed: false })).toBe("B, 09:30–10:00 (2 items), not allowed");
    expect(msg("over", { allowed: false, reason: "Overlap" })).toBe("B, 09:30–10:00 (2 items), not allowed: Overlap");
    expect(msg("over", { batchMove: null })).toBe("No change");
    expect(msg("drop")).toBe("2 items moved to B, 09:30–10:00");
    expect(msg("drop", { batchMove: null })).toBe("2 items dropped, no change");
  });
});

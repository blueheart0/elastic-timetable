import { describe, expect, it } from "vitest";
import { computeLayout } from "./layout.js";
import type { CardPlacement, LeafColumn } from "./types.js";
import {
  buildFindRowEntries,
  buildGridColumnStyles,
  columnMinExpr,
  columnTrack,
  computeCardCapabilities,
  computeColumnHeaderMeta,
  computeDragPreview,
  computeGuardedCanDrop,
  computeGuardedCanDropBatch,
  computeRowsToRender,
  defaultGetCellLabel,
  defaultGetItemText,
  defaultHiddenBarsLabel,
  findRowForTime,
  formatCssLength,
  indexPlacements,
  pinnedColumnClassNames,
  sameExternalDragState,
  serializeStyleObject,
  timeRange,
} from "./view.js";

const colA: LeafColumn = {
  id: "a",
  label: "Room A",
  index: 0,
  path: ["d1", "a"],
  pathLabels: ["Day 1"],
};

const colB: LeafColumn = {
  id: "b",
  label: "Room B",
  index: 1,
  path: ["d1", "b"],
  pathLabels: ["Day 1"],
};

describe("view helpers", () => {
  it("formats default text, labels, time ranges, and css lengths", () => {
    const withTitle = { id: "1", column: "a", start: "09:00", end: "09:10", title: "Kim" };
    const badTitle = { id: "2", column: "a", start: "09:00", end: "09:10", title: 123 };
    expect(defaultGetItemText(withTitle)).toBe("Kim");
    expect(defaultGetItemText(badTitle)).toBe("2");
    expect(defaultGetCellLabel({ column: "a", row: 0, start: 540, end: 550 }, colA)).toBe("Day 1, Room A, 09:00");
    expect(timeRange({ id: "1", column: "a", start: "09:00", end: "09:30" })).toBe("09:00–09:30");
    expect(formatCssLength(120)).toBe("120px");
    expect(formatCssLength("12rem")).toBe("12rem");
  });

  it("finds rows including axes crossing midnight", () => {
    const layout = computeLayout([], [colA], { start: "22:00", end: "02:00", step: 60 });
    expect(findRowForTime(layout.rows, "22:30")).toBe(0);
    expect(findRowForTime(layout.rows, "00:30")).toBe(2);
    expect(findRowForTime(layout.rows, "12:00")).toBe(-1);
  });

  it("builds column tracks, min expressions, and grid column styles", () => {
    expect(columnTrack(colA)).toBe("minmax(var(--_et-column-min-width), 1fr)");
    expect(columnTrack({ ...colA, width: 180 })).toBe("180px");
    expect(columnTrack({ ...colA, width: 180, minWidth: 120 })).toBe("minmax(120px, 180px)");
    expect(columnTrack({ ...colA, width: "minmax(100px, 2fr)" })).toBe("minmax(100px, 2fr)");
    expect(columnTrack({ ...colA, width: "2fr" })).toBe("minmax(var(--_et-column-min-width), 2fr)");
    expect(columnTrack({ ...colA, width: "16rem", minWidth: "10rem" })).toBe("minmax(10rem, 16rem)");
    expect(columnTrack({ ...colA, width: "auto" })).toBe("auto");

    expect(columnMinExpr(colA)).toBe("var(--_et-column-min-width)");
    expect(columnMinExpr({ ...colA, minWidth: 140 })).toBe("140px");
    expect(columnMinExpr({ ...colA, width: 200 })).toBe("200px");
    expect(columnMinExpr({ ...colA, width: "15rem" })).toBe("15rem");
    expect(columnMinExpr({ ...colA, width: "2fr" })).toBe("var(--_et-column-min-width)");
    expect(columnMinExpr({ ...colA, width: "50%" })).toBe("var(--_et-column-min-width)");
    expect(columnMinExpr({ ...colA, width: "max-content" })).toBe("var(--_et-column-min-width)");

    expect(buildGridColumnStyles([colA, colB], false)).toEqual({
      "--_et-columns": "2",
      "grid-template-columns": "var(--_et-time-width) repeat(2, minmax(var(--_et-column-min-width), 1fr))",
    });
    expect(buildGridColumnStyles([{ ...colA, width: 200 }, colB], true)).toEqual({
      "--_et-columns": "2",
      "--_et-table-min-width": "calc(var(--_et-time-width) + 200px + var(--_et-column-min-width) + 1px)",
      "grid-template-columns": "var(--_et-time-width) 200px minmax(var(--_et-column-min-width), 1fr)",
    });
  });

  it("indexes placements, computes rows to render, and computes card capabilities", () => {
    const items = [
      { id: "1", column: "a", start: "09:00", end: "09:30", order: 2, title: "Second" },
      { id: "2", column: "a", start: "09:00", end: "09:10", order: 1, title: "First" },
    ];
    const layout = computeLayout(items, [colA, colB], { start: "09:00", end: "10:00", step: 10, mode: "start" });
    const indexed = indexPlacements(layout);
    expect(indexed.cardsByCell.get("0:0")?.map((p) => p.itemId)).toEqual(["2", "1"]);
    expect(indexed.cardsByRow.get(0)).toHaveLength(2);
    expect([...(indexed.rowsByItem.get("1") ?? [])]).toEqual([0]);
    expect(indexed.bars).toHaveLength(1);

    const repeatLayout = computeLayout([items[0]!], [colA, colB], {
      start: "09:00",
      end: "10:00",
      step: 10,
      mode: "repeat",
    });
    expect([...(indexPlacements(repeatLayout).rowsByItem.get("1") ?? [])]).toEqual([0, 1, 2]);

    const overnightLayout = computeLayout(
      [{ id: "ov", column: "a", start: "22:00", end: "02:00" }],
      [
        {
          id: "d1",
          label: "Day 1",
          children: [{ id: "a", label: "A" }],
        },
        {
          id: "d2",
          label: "Day 2",
          children: [{ id: "b", label: "B" }],
        },
      ],
      { start: "00:00", end: "24:00", step: 120 },
    );
    expect([...(indexPlacements(overnightLayout).rowsByItem.get("ov") ?? [])].sort((x, y) => x - y)).toEqual([0, 11]);

    expect(computeRowsToRender(5, 10, 2, 12)).toEqual([2, 5, 6, 7, 8, 9, 12]);
    expect(computeRowsToRender(5, 8, 6, 6)).toEqual([5, 6, 7]);

    const card = indexed.cardsByCell.get("0:0")?.[1] as CardPlacement;
    expect(computeCardCapabilities(card, items[0]!, true, true, "both")).toEqual({
      canMove: true,
      canReorder: false,
      canResizeStart: true,
      canResizeEnd: true,
    });
    expect(computeCardCapabilities(card, items[0]!, true, true, "end", () => false)).toEqual({
      canMove: false,
      canReorder: false,
      canResizeStart: false,
      canResizeEnd: false,
    });
    expect(computeCardCapabilities({ ...card, carriedOver: true }, items[0]!, true, true, "both")).toEqual({
      canMove: false,
      canReorder: false,
      canResizeStart: false,
      canResizeEnd: true,
    });
    expect(computeCardCapabilities(card, items[0]!, false, false, "end", undefined, true, 1)).toEqual({
      canMove: false,
      canReorder: false,
      canResizeStart: false,
      canResizeEnd: false,
    });
    expect(computeCardCapabilities(card, items[0]!, false, false, "end", undefined, true, 2)).toEqual({
      canMove: false,
      canReorder: true,
      canResizeStart: false,
      canResizeEnd: false,
    });
    expect(
      computeCardCapabilities({ ...card, carriedOver: true }, items[0]!, false, false, "end", undefined, true, 2),
    ).toEqual({
      canMove: false,
      canReorder: false,
      canResizeStart: false,
      canResizeEnd: false,
    });
    expect(computeCardCapabilities(card, items[0]!, false, false, "end", () => false, true, 2)).toEqual({
      canMove: false,
      canReorder: false,
      canResizeStart: false,
      canResizeEnd: false,
    });
  });

  it("computes column header meta across leaf and nested groups and formats hidden-bar labels", () => {
    const columns = [
      {
        id: "d1",
        label: "Day 1",
        children: [
          { id: "a", label: "Room A" },
          { id: "b", label: "Room B" },
        ],
      },
      { id: "d2", label: "Day 2", children: [{ id: "c", label: "Room C" }] },
    ];
    const items = [
      { id: "1", column: "a", start: "09:00", end: "10:00" },
      { id: "2", column: "a", start: "09:00", end: "10:00" },
      { id: "3", column: "a", start: "09:10", end: "10:00" },
      { id: "4", column: "b", start: "09:00", end: "09:30" },
    ];
    const capped = computeLayout(items, columns, {
      start: "09:00",
      end: "11:00",
      step: 10,
      mode: "start",
      maxBarLanes: 1,
    });
    const meta = computeColumnHeaderMeta(capped);
    expect(meta.get("a")).toEqual({ barLanes: 1, hiddenBars: 2, itemCount: 3, totalMinutes: 170, occupancy: 0.5 });
    expect(meta.get("b")).toEqual({ barLanes: 1, hiddenBars: 0, itemCount: 1, totalMinutes: 30, occupancy: 0.25 });
    expect(meta.get("c")).toEqual({ barLanes: 0, hiddenBars: 0, itemCount: 0, totalMinutes: 0, occupancy: 0 });
    expect(meta.get("d1")).toEqual({ barLanes: 2, hiddenBars: 2, itemCount: 4, totalMinutes: 200, occupancy: 0.375 });
    expect(meta.get("d2")).toEqual({ barLanes: 0, hiddenBars: 0, itemCount: 0, totalMinutes: 0, occupancy: 0 });

    const repeat = computeLayout(
      [
        { id: "r1", column: "a", start: "09:00", end: "09:30" },
        { id: "ov", column: "b", start: "23:00", end: "01:00" },
      ],
      [
        { id: "d1", children: [{ id: "a" }, { id: "b" }] },
        { id: "d2", children: [{ id: "c" }, { id: "d" }] },
      ],
      { start: "00:00", end: "24:00", step: 15, mode: "repeat" },
    );
    const repeatMeta = computeColumnHeaderMeta(repeat);
    expect(repeatMeta.get("a")?.itemCount).toBe(1);
    expect(repeatMeta.get("a")?.totalMinutes).toBe(30);
    expect(repeatMeta.get("a")?.occupancy).toBeCloseTo(2 / 96);
    expect(repeatMeta.get("b")?.itemCount).toBe(1);
    expect(repeatMeta.get("b")?.totalMinutes).toBe(60);
    expect(repeatMeta.get("d")?.itemCount).toBe(1);
    expect(repeatMeta.get("d")?.totalMinutes).toBe(60);
    expect(repeatMeta.get("d1")?.itemCount).toBe(2);
    expect(repeatMeta.get("d1")?.totalMinutes).toBe(90);
    expect(repeatMeta.get("d2")?.itemCount).toBe(1);

    const flat = computeLayout([], [{ id: "solo" }], { start: "09:00", end: "10:00", step: 30 });
    expect(computeColumnHeaderMeta(flat).get("solo")).toEqual({
      barLanes: 0,
      hiddenBars: 0,
      itemCount: 0,
      totalMinutes: 0,
      occupancy: 0,
    });

    expect(defaultHiddenBarsLabel(1)).toBe("+1 hidden duration bar");
    expect(defaultHiddenBarsLabel(3)).toBe("+3 hidden duration bars");
    expect(pinnedColumnClassNames(undefined, false, false)).toEqual([]);
    expect(pinnedColumnClassNames("start", false, false)).toEqual(["et-col--pinned-start"]);
    expect(pinnedColumnClassNames("start", true, false)).toEqual(["et-col--pinned-start", "et-col--pinned-start-edge"]);
    expect(pinnedColumnClassNames("end", false, false)).toEqual(["et-col--pinned-end"]);
    expect(pinnedColumnClassNames("end", false, true)).toEqual(["et-col--pinned-end", "et-col--pinned-end-edge"]);
  });

  it("guards drops against clipped ends and disabled cells, and builds drag previews", () => {
    const item = { id: "1", column: "a", start: "09:00", end: "09:30", title: "Task" };
    const options = {
      columns: [colA, colB],
      start: "09:00",
      end: "10:00",
      step: 10,
      mode: "start" as const,
      isCellDisabled: undefined,
      canDropItem: undefined,
    };
    const layout = computeLayout([item], [colA, colB], options);
    const placement = layout.placements.find((p): p is CardPlacement => p.kind === "card")!;

    const clippedMove = {
      kind: "move" as const,
      column: "a",
      start: 580,
      end: 610,
      startOnAxis: 580,
      endOnAxis: 610,
      item,
      placement,
      previous: { column: "a", start: 540, end: 570, startOnAxis: 540, endOnAxis: 570 },
      via: "pointer" as const,
    };
    expect(computeGuardedCanDrop(clippedMove, layout, options)).toBe(false);

    const allowedMove = { ...clippedMove, start: 550, end: 580, startOnAxis: 550, endOnAxis: 580 };
    expect(computeGuardedCanDrop(allowedMove, layout, options)).toBe(true);
    expect(
      computeGuardedCanDrop(allowedMove, layout, {
        ...options,
        isCellDisabled: (cell) => cell.row === 2,
      }),
    ).toBe(false);
    expect(
      computeGuardedCanDrop(allowedMove, layout, {
        ...options,
        canDropItem: () => "Busy",
      }),
    ).toBe("Busy");

    expect(computeDragPreview(null, options)).toBeNull();
    expect(
      computeDragPreview(
        {
          kind: "move",
          via: "pointer",
          item,
          placement,
          target: { row: 1, column: 0 },
          change: allowedMove,
          allowed: false,
          reason: "Blocked",
          outside: false,
        },
        options,
      ),
    ).toEqual({
      segments: [{ columnIndex: 0, rowStart: 1, rowEnd: 3, carriedOver: false }],
      labelIndex: 0,
      allowed: false,
      reason: "Blocked",
      label: "09:10–09:40",
    });
  });

  it("builds find-in-page entries, compares external drag states, and serializes styles", () => {
    const items = [
      { id: "1", column: "a", start: "09:00", end: "09:10", title: "Alpha" },
      { id: "2", column: "b", start: "09:00", end: "09:10", title: "Beta" },
    ];
    const layout = computeLayout(items, [colA, colB], { start: "09:00", end: "09:20", step: 10 });
    const indexed = indexPlacements(layout);
    const itemById = new Map(items.map((item) => [item.id, item]));
    const entries = buildFindRowEntries(layout, 0, 1, 0, 1, false, indexed.cardsByRow, itemById, defaultGetItemText);
    expect(entries).toHaveLength(2);
    expect(entries[0]?.rendered).toBe(true);
    expect(entries[0]?.byColumn).toEqual([[1, "Beta"]]);
    expect(entries[1]?.rendered).toBe(false);
    expect(entries[1]?.gridRow).toBe(3);

    const offsetEntries = buildFindRowEntries(
      layout,
      0,
      1,
      0,
      1,
      false,
      indexed.cardsByRow,
      itemById,
      defaultGetItemText,
      1,
    );
    expect(offsetEntries[1]?.gridRow).toBe(4);

    const s1 = { columnIndex: 0, rowStart: 0, rowEnd: 1, start: 540, end: 560, allowed: true };
    expect(sameExternalDragState(null, null)).toBe(true);
    expect(sameExternalDragState(s1, { ...s1 })).toBe(true);
    expect(sameExternalDragState(s1, { ...s1, allowed: false })).toBe(false);

    expect(serializeStyleObject({ "--_et-columns": 2, "grid-row": "1 / span 2", top: undefined })).toBe(
      "--_et-columns: 2; grid-row: 1 / span 2",
    );
  });

  it("guards batch moves and aggregates multi-item drag previews", () => {
    const first = { id: "1", column: "a", start: "09:00", end: "09:20", title: "One" };
    const second = { id: "2", column: "b", start: "09:10", end: "09:30", title: "Two" };
    const options = {
      columns: [colA, colB],
      start: "09:00",
      end: "10:00",
      step: 10,
      mode: "start" as const,
      isCellDisabled: undefined,
      canDropItem: undefined,
    };
    const layout = computeLayout([first, second], [colA, colB], options);
    const p1 = layout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === "1")!;
    const p2 = layout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === "2")!;
    const c1 = {
      kind: "move" as const,
      column: "a",
      start: 550,
      end: 570,
      startOnAxis: 550,
      endOnAxis: 570,
      item: first,
      placement: p1,
      previous: { column: "a", start: 540, end: 560, startOnAxis: 540, endOnAxis: 560 },
      via: "pointer" as const,
    };
    const c2 = {
      kind: "move" as const,
      column: "b",
      start: 560,
      end: 580,
      startOnAxis: 560,
      endOnAxis: 580,
      item: second,
      placement: p2,
      previous: { column: "b", start: 550, end: 570, startOnAxis: 550, endOnAxis: 570 },
      via: "pointer" as const,
    };
    const batch = {
      kind: "move" as const,
      primary: c1,
      changes: [c1, c2],
      rowDelta: 1,
      columnDelta: 0,
      via: "pointer" as const,
    };

    expect(computeGuardedCanDropBatch(batch, true, layout, options)).toBe(false);
    expect(computeGuardedCanDropBatch(batch, false, layout, options)).toBe(true);
    expect(
      computeGuardedCanDropBatch(batch, false, layout, {
        ...options,
        isCellDisabled: (cell) => cell.column === "b" && cell.row === 2,
      }),
    ).toBe(false);
    expect(
      computeGuardedCanDropBatch(batch, false, layout, {
        ...options,
        canDropItem: (ev) => (ev.item.id === "2" ? "Locked slot" : true),
      }),
    ).toBe("Locked slot");
    expect(
      computeGuardedCanDropBatch(batch, false, layout, {
        ...options,
        canDropItems: () => "Overlap",
      }),
    ).toBe("Overlap");

    const preview = computeDragPreview(
      {
        kind: "move",
        via: "pointer",
        item: first,
        placement: p1,
        target: { row: 1, column: 0 },
        change: c1,
        batchMove: batch,
        allowed: false,
        reason: "Overlap",
        outside: false,
      },
      options,
    );
    expect(preview).toEqual({
      segments: [
        { columnIndex: 0, rowStart: 1, rowEnd: 2, carriedOver: false },
        { columnIndex: 1, rowStart: 2, rowEnd: 3, carriedOver: false },
      ],
      labelIndex: 0,
      allowed: false,
      reason: "Overlap",
      label: "09:10–09:30 (2 items)",
    });
  });

  it("omits pinned columns from find-in-page placeholders on rendered rows", () => {
    const pinnedLayout = computeLayout(
      [
        { id: "p", column: "s", start: "09:00", end: "09:10" },
        { id: "m", column: "mid", start: "09:00", end: "09:10" },
        { id: "h", column: "off", start: "09:00", end: "09:10" },
      ],
      [{ id: "s", pinned: "start" }, { id: "mid" }, { id: "off" }],
      { start: "09:00", end: "09:20", step: 10 },
    );
    const idx = indexPlacements(pinnedLayout);
    const items = new Map([
      ["p", { id: "p", column: "s", start: "09:00", end: "09:10", title: "Pinned" }],
      ["m", { id: "m", column: "mid", start: "09:00", end: "09:10", title: "Visible" }],
      ["h", { id: "h", column: "off", start: "09:00", end: "09:10", title: "Hidden" }],
    ]);
    const entries = buildFindRowEntries(pinnedLayout, 0, 1, 1, 2, false, idx.cardsByRow, items, defaultGetItemText);
    expect(entries).toHaveLength(2);
    expect(entries[0]?.byColumn).toEqual([[2, "Hidden"]]);
  });
});

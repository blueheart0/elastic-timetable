import { describe, expect, it } from "vitest";
import {
  applyColumnReorder,
  applyColumnResize,
  buildColumnReorder,
  clampColumnWidth,
  computeColumnReorderTarget,
  computeResizedWidth,
  DEFAULT_COLUMN_RESIZE_MIN,
  findReorderableSiblings,
  resolveColumnDropResult,
} from "./columnEdit.js";
import { flattenColumns } from "./columns.js";
import type { ColumnDef } from "./types.js";
import { buildGridColumnStyles } from "./view.js";

describe("columnEdit", () => {
  it("clamps and computes resized widths in LTR and RTL", () => {
    expect(clampColumnWidth(20)).toBe(DEFAULT_COLUMN_RESIZE_MIN);
    expect(clampColumnWidth(120.6)).toBe(121);
    expect(clampColumnWidth(10, 0)).toBe(10);
    expect(clampColumnWidth(500, 80, 300)).toBe(300);
    expect(clampColumnWidth(50, 100, 60)).toBe(100);
    expect(computeResizedWidth(160, 40, false)).toBe(200);
    expect(computeResizedWidth(160, 40, true)).toBe(120);
    expect(computeResizedWidth(160, -200, false, 90)).toBe(90);
    expect(computeResizedWidth(160, 200, false, 90, 240)).toBe(240);
  });

  it("immutably applies column resize across flat and nested trees", () => {
    const defs: ColumnDef[] = [
      { id: "a", label: "A", width: 120 },
      {
        id: "g",
        label: "Group",
        children: [
          { id: "g1", label: "G1" },
          { id: "g2", label: "G2" },
        ],
      },
    ];
    const resizedNested = applyColumnResize(defs, { columnId: "g2", width: 210 });
    expect(resizedNested[0]).toBe(defs[0]);
    expect(resizedNested[1]?.children?.[1]?.width).toBe(210);
    expect(defs[1]?.children?.[1]?.width).toBeUndefined();

    const resizedFlat = applyColumnResize(defs, { columnId: "a", width: 180 });
    expect(resizedFlat[0]?.width).toBe(180);
    expect(resizedFlat[1]).toBe(defs[1]);

    const unchanged = applyColumnResize(defs, { columnId: "missing", width: 200 });
    expect(unchanged).toBe(defs);
  });

  it("finds reorderable siblings within matching path and pin region", () => {
    const { leaves } = flattenColumns([
      { id: "s1", pinned: "start" },
      { id: "s2", pinned: "start" },
      { id: "m1" },
      { id: "m2" },
      { id: "g", children: [{ id: "g1" }, { id: "g2" }] },
      { id: "e1", pinned: "end" },
    ]);
    expect(findReorderableSiblings(leaves, "missing")).toBeNull();
    expect(findReorderableSiblings(leaves, "s1")?.siblings.map((c) => c.id)).toEqual(["s1", "s2"]);
    expect(findReorderableSiblings(leaves, "m2")?.parentId).toBeNull();
    expect(findReorderableSiblings(leaves, "m2")?.fromIndex).toBe(1);
    expect(findReorderableSiblings(leaves, "g1")?.parentId).toBe("g");
    expect(findReorderableSiblings(leaves, "g1")?.siblings.map((c) => c.id)).toEqual(["g1", "g2"]);
    expect(findReorderableSiblings(leaves, "e1")?.siblings.map((c) => c.id)).toEqual(["e1"]);
  });

  it("computes reorder drop targets for LTR and RTL and handles no-op positions", () => {
    const { leaves } = flattenColumns([{ id: "a" }, { id: "b" }, { id: "c" }]);
    const rects = [
      { left: 0, right: 100 },
      { left: 100, right: 200 },
      { left: 200, right: 300 },
    ];
    expect(computeColumnReorderTarget([leaves[0]!], [rects[0]!], 50, false, 0)).toBeNull();
    expect(computeColumnReorderTarget(leaves, rects.slice(0, 2), 50, false, 0)).toBeNull();
    expect(computeColumnReorderTarget(leaves, rects, 20, false, 0)).toBeNull();
    expect(computeColumnReorderTarget(leaves, rects, 120, false, 0)).toBeNull();
    expect(computeColumnReorderTarget(leaves, rects, 180, false, 0)).toEqual({
      toIndex: 1,
      targetColumnIndex: 2,
      edge: "start",
    });
    expect(computeColumnReorderTarget(leaves, rects, 280, false, 0)).toEqual({
      toIndex: 2,
      targetColumnIndex: 2,
      edge: "end",
    });
    expect(computeColumnReorderTarget(leaves, rects, 20, false, 2)).toEqual({
      toIndex: 0,
      targetColumnIndex: 0,
      edge: "start",
    });
    // RTL: right-most is index 0
    const rtlRects = [
      { left: 200, right: 300 },
      { left: 100, right: 200 },
      { left: 0, right: 100 },
    ];
    expect(computeColumnReorderTarget(leaves, rtlRects, 280, true, 0)).toBeNull();
    expect(computeColumnReorderTarget(leaves, rtlRects, 20, true, 0)).toEqual({
      toIndex: 2,
      targetColumnIndex: 2,
      edge: "end",
    });
    expect(computeColumnReorderTarget(leaves, rtlRects, 280, true, 2)).toEqual({
      toIndex: 0,
      targetColumnIndex: 0,
      edge: "start",
    });
  });

  it("builds and applies sibling column reorder immutably across flat, pinned, and nested trees", () => {
    const defs: ColumnDef[] = [
      { id: "p1", pinned: "start" },
      { id: "m1" },
      { id: "g", children: [{ id: "g1" }, { id: "g2" }, { id: "g3" }] },
      { id: "m2" },
      { id: "m3" },
    ];
    const { leaves } = flattenColumns(defs);
    expect(buildColumnReorder(leaves, "p1", 1, "keyboard")).toBeNull();
    expect(buildColumnReorder(leaves, "m1", 0, "keyboard")).toBeNull();

    const flatEv = buildColumnReorder(leaves, "m1", 2, "pointer");
    expect(flatEv).toMatchObject({
      columnId: "m1",
      parentId: null,
      fromIndex: 0,
      toIndex: 2,
      orderedIds: ["m2", "m3", "m1"],
      via: "pointer",
    });
    const reorderedFlat = applyColumnReorder(defs, flatEv!);
    expect(reorderedFlat.map((c) => c.id)).toEqual(["p1", "m2", "g", "m3", "m1"]);

    const nestedEv = buildColumnReorder(leaves, "g3", 0, "keyboard");
    expect(nestedEv).toMatchObject({
      columnId: "g3",
      parentId: "g",
      fromIndex: 2,
      toIndex: 0,
      orderedIds: ["g3", "g1", "g2"],
    });
    const reorderedNested = applyColumnReorder(defs, nestedEv!);
    expect(reorderedNested[2]?.children?.map((c) => c.id)).toEqual(["g3", "g1", "g2"]);
    expect(defs[2]?.children?.map((c) => c.id)).toEqual(["g1", "g2", "g3"]);

    expect(applyColumnReorder(defs, { parentId: "missing", orderedIds: ["x"] })).toEqual(defs);
    expect(applyColumnReorder(defs, { parentId: null, orderedIds: ["missing"] })).toEqual(defs);
    expect(
      applyColumnReorder([{ id: "outer", children: [{ id: "inner", children: [{ id: "x" }, { id: "y" }] }] }], {
        parentId: "inner",
        orderedIds: ["y", "x"],
      })[0]?.children?.[0]?.children?.map((c) => c.id),
    ).toEqual(["y", "x"]);

    expect(resolveColumnDropResult(flatEv!)).toEqual({ allowed: true });
    expect(resolveColumnDropResult(flatEv!, () => false)).toEqual({ allowed: false });
    expect(resolveColumnDropResult(flatEv!, () => "Locked")).toEqual({ allowed: false, reason: "Locked" });
  });

  it("applies widthOverrides in buildGridColumnStyles", () => {
    const { leaves } = flattenColumns([{ id: "a" }, { id: "b" }]);
    expect(buildGridColumnStyles(leaves, false, new Map([["a", 210]]))).toEqual({
      "--_et-columns": "2",
      "--_et-table-min-width": "calc(var(--_et-time-width) + 210px + var(--_et-column-min-width) + 1px)",
      "grid-template-columns": "var(--_et-time-width) 210px minmax(var(--_et-column-min-width), 1fr)",
    });
  });
});

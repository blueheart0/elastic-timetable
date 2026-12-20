import { describe, expect, it } from "vitest";
import { computePinnedColumnEdges, computePinnedOffsets, flattenColumns, nextDayColumns } from "./columns.js";

describe("flattenColumns", () => {
  it("returns flat columns as leaves with a single header row", () => {
    const { leaves, header, headerRowCount } = flattenColumns([{ id: "a", label: "A" }, { id: "b" }]);
    expect(headerRowCount).toBe(1);
    expect(leaves.map((l) => [l.id, l.label, l.index])).toEqual([
      ["a", "A", 0],
      ["b", "b", 1],
    ]);
    expect(header.every((h) => h.isLeaf && h.rowSpan === 1)).toBe(true);
  });

  it("nests groups (e.g. dates) over leaves (e.g. rooms)", () => {
    const { leaves, header, headerRowCount } = flattenColumns([
      { id: "mon", label: "Mon", children: [{ id: "mon/r1" }, { id: "mon/r2" }] },
      { id: "tue", label: "Tue", children: [{ id: "tue/r1" }] },
    ]);
    expect(headerRowCount).toBe(2);
    expect(leaves.map((l) => [l.id, l.path])).toEqual([
      ["mon/r1", ["mon"]],
      ["mon/r2", ["mon"]],
      ["tue/r1", ["tue"]],
    ]);
    expect(header.map((h) => [h.id, h.headerRow, h.columnStart, h.columnSpan, h.rowSpan, h.isLeaf])).toEqual([
      ["mon", 0, 0, 2, 1, false],
      ["tue", 0, 2, 1, 1, false],
      ["mon/r1", 1, 0, 1, 1, true],
      ["mon/r2", 1, 1, 1, 1, true],
      ["tue/r1", 1, 2, 1, 1, true],
    ]);
  });

  it("lets a shallow leaf span the remaining header rows", () => {
    const { header } = flattenColumns([{ id: "solo" }, { id: "g", children: [{ id: "g/x" }] }]);
    expect(header.find((h) => h.id === "solo")).toMatchObject({ headerRow: 0, rowSpan: 2 });

    const reversed = flattenColumns([{ id: "g", children: [{ id: "g/x" }] }, { id: "solo" }]);
    expect(reversed.headerRowCount).toBe(2);
    expect(reversed.header.find((h) => h.id === "solo")).toMatchObject({ headerRow: 0, rowSpan: 2 });
  });

  it("treats a column with empty children as a leaf", () => {
    const { leaves, header, headerRowCount } = flattenColumns([{ id: "empty", children: [] }]);
    expect(headerRowCount).toBe(1);
    expect(leaves.map((l) => l.id)).toEqual(["empty"]);
    expect(header[0]).toMatchObject({ id: "empty", isLeaf: true, rowSpan: 1 });
  });

  it("rejects duplicate ids", () => {
    expect(() => flattenColumns([{ id: "a" }, { id: "a" }])).toThrow(/Duplicate column id/);
  });

  it("preserves optional width and minWidth on leaf columns", () => {
    const { leaves } = flattenColumns([
      { id: "a", width: 240, minWidth: 120 },
      { id: "b", width: "2fr", minWidth: "8rem" },
      { id: "c" },
    ]);
    expect(leaves[0]).toMatchObject({ width: 240, minWidth: 120 });
    expect(leaves[1]).toMatchObject({ width: "2fr", minWidth: "8rem" });
    expect("width" in (leaves[2] ?? {})).toBe(false);
    expect("minWidth" in (leaves[2] ?? {})).toBe(false);
  });

  it("stably partitions top-level pinned start/end columns, inherits group pin, and keeps leaf override", () => {
    const { leaves, header } = flattenColumns([
      { id: "mid1" },
      { id: "end1", pinned: "end" },
      { id: "start1", pinned: "start" },
      {
        id: "g-start",
        pinned: "start",
        children: [{ id: "gs1" }, { id: "gs2" }],
      },
      {
        id: "g-mixed",
        pinned: "start",
        children: [{ id: "gm1" }, { id: "gm2", pinned: "end" }],
      },
      { id: "mid2" },
      { id: "end2", pinned: "end" },
    ]);
    expect(leaves.map((l) => [l.id, l.index, l.pinned])).toEqual([
      ["start1", 0, "start"],
      ["gs1", 1, "start"],
      ["gs2", 2, "start"],
      ["gm1", 3, "start"],
      ["gm2", 4, "end"],
      ["mid1", 5, undefined],
      ["mid2", 6, undefined],
      ["end1", 7, "end"],
      ["end2", 8, "end"],
    ]);
    expect(header.find((h) => h.id === "g-start")?.pinned).toBe("start");
    expect(header.find((h) => h.id === "g-mixed")?.pinned).toBeUndefined();
    expect("pinned" in (header.find((h) => h.id === "mid1") ?? {})).toBe(false);
  });
});

describe("pinned column edges and offsets", () => {
  it("finds start/end boundary indices", () => {
    const unpinned = flattenColumns([{ id: "a" }, { id: "b" }]).leaves;
    expect(computePinnedColumnEdges(unpinned)).toEqual({
      startEdgeIndex: -1,
      endEdgeIndex: -1,
      hasPinned: false,
    });

    const startOnly = flattenColumns([{ id: "a", pinned: "start" }, { id: "b" }]).leaves;
    expect(computePinnedColumnEdges(startOnly)).toEqual({
      startEdgeIndex: 0,
      endEdgeIndex: -1,
      hasPinned: true,
    });

    const endOnly = flattenColumns([{ id: "a" }, { id: "b", pinned: "end" }]).leaves;
    expect(computePinnedColumnEdges(endOnly)).toEqual({
      startEdgeIndex: -1,
      endEdgeIndex: 1,
      hasPinned: true,
    });

    const both = flattenColumns([
      { id: "s1", pinned: "start" },
      { id: "s2", pinned: "start" },
      { id: "m" },
      { id: "e1", pinned: "end" },
      { id: "e2", pinned: "end" },
    ]).leaves;
    expect(computePinnedColumnEdges(both)).toEqual({
      startEdgeIndex: 1,
      endEdgeIndex: 3,
      hasPinned: true,
    });
  });

  it("computes start and end sticky offsets from column widths", () => {
    expect(computePinnedOffsets([], [], 72)).toEqual({
      startOffsets: new Map(),
      endOffsets: new Map(),
      pinnedStartWidth: 0,
      pinnedEndWidth: 0,
    });

    const { leaves } = flattenColumns([
      { id: "s1", pinned: "start" },
      { id: "s2", pinned: "start" },
      { id: "m" },
      { id: "e1", pinned: "end" },
      { id: "e2", pinned: "end" },
    ]);
    const offsets = computePinnedOffsets([100, 120, 150, 90, 110], leaves, 72);
    expect([...offsets.startOffsets.entries()]).toEqual([
      [0, 72],
      [1, 172],
    ]);
    expect([...offsets.endOffsets.entries()]).toEqual([
      [4, 0],
      [3, 110],
    ]);
    expect(offsets.pinnedStartWidth).toBe(220);
    expect(offsets.pinnedEndWidth).toBe(200);

    const missingWidths = computePinnedOffsets([100], leaves, 60);
    expect(missingWidths.startOffsets.get(0)).toBe(60);
    expect(missingWidths.startOffsets.get(1)).toBe(160);
    expect(missingWidths.endOffsets.get(4)).toBe(0);
    expect(missingWidths.endOffsets.get(3)).toBe(0);
  });
});

describe("nextDayColumns", () => {
  it("omits leaves with no matching position in the next group", () => {
    const { leaves } = flattenColumns([
      { id: "solo" },
      { id: "d1", children: [{ id: "d1/r1" }, { id: "d1/r2" }] },
      { id: "d2", children: [{ id: "d2/r1" }] },
      { id: "d3", children: [{ id: "d3/r1" }, { id: "d3/r2" }] },
    ]);
    const map = nextDayColumns(leaves);
    expect([...map.entries()]).toEqual([
      ["d1/r1", "d2/r1"],
      ["d2/r1", "d3/r1"],
    ]);
    expect(map.has("d1/r2")).toBe(false);
    expect(map.has("solo")).toBe(false);
  });
});

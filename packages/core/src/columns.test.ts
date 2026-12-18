import { describe, expect, it } from "vitest";
import { flattenColumns } from "./columns.js";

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
    expect(header.map((h) => [h.id, h.headerRow, h.columnStart, h.columnSpan, h.rowSpan])).toEqual([
      ["mon", 0, 0, 2, 1],
      ["tue", 0, 2, 1, 1],
      ["mon/r1", 1, 0, 1, 1],
      ["mon/r2", 1, 1, 1, 1],
      ["tue/r1", 1, 2, 1, 1],
    ]);
  });

  it("lets a shallow leaf span the remaining header rows", () => {
    const { header } = flattenColumns([{ id: "solo" }, { id: "g", children: [{ id: "g/x" }] }]);
    expect(header.find((h) => h.id === "solo")).toMatchObject({ headerRow: 0, rowSpan: 2 });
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
});

import { describe, expect, it } from "vitest";
import { flattenColumns } from "./columns.js";
import { computeLayout, getGroupId } from "./layout.js";
import { enMessages, jaMessages, koMessages, resolveMessages } from "./messages.js";

const defs = [
  {
    id: "mon",
    label: "Mon",
    collapsible: true,
    children: [
      { id: "mon/r1", label: "R1" },
      { id: "mon/r2", label: "R2" },
    ],
  },
  { id: "tue", label: "Tue", children: [{ id: "tue/r1", label: "R1" }] },
];

describe("collapsible column groups", () => {
  it("flattens a collapsed group into one summary leaf and header cell", () => {
    const { leaves, header, headerRowCount } = flattenColumns(
      [
        {
          id: "d1",
          label: "Day 1",
          collapsible: true,
          pinned: "start",
          width: 100,
          minWidth: 60,
          children: [
            { id: "d1/r1", label: "R1" },
            { id: "d1/sub", children: [{ id: "d1/r2" }, { id: "d1/r3" }] },
          ],
        },
        { id: "d2", label: "Day 2", children: [{ id: "d2/r1" }] },
      ],
      ["d1"],
    );
    expect(headerRowCount).toBe(2);
    expect(leaves.map((l) => l.id)).toEqual(["d1", "d2/r1"]);
    expect(leaves[0]).toMatchObject({
      id: "d1",
      label: "Day 1",
      index: 0,
      path: [],
      pathLabels: [],
      isCollapsedGroup: true,
      collapsedChildIds: ["d1/r1", "d1/r2", "d1/r3"],
      pinned: "start",
      width: 100,
      minWidth: 60,
    });
    expect(header.find((h) => h.id === "d1")).toMatchObject({
      headerRow: 0,
      rowSpan: 2,
      columnStart: 0,
      columnSpan: 1,
      isLeaf: true,
      collapsible: true,
      collapsed: true,
      collapsedChildCount: 3,
      pinned: "start",
    });
    expect(header.find((h) => h.id === "d1/sub")).toBeUndefined();
  });

  it("rejects duplicate ids hidden under a collapsed group", () => {
    expect(() =>
      flattenColumns(
        [
          { id: "a", children: [{ id: "dupe" }] },
          { id: "g", children: [{ id: "dupe" }] },
        ],
        ["g"],
      ),
    ).toThrow(/Duplicate column id/);
  });

  it("marks an expanded collapsible group header without changing plain groups", () => {
    const expanded = flattenColumns(defs).header;
    expect(expanded.find((h) => h.id === "mon")).toMatchObject({
      collapsible: true,
      collapsed: false,
      isLeaf: false,
    });
    expect("collapsible" in (expanded.find((h) => h.id === "tue") ?? {})).toBe(false);
    const collapsed = flattenColumns(defs, ["mon"]).header;
    expect(collapsed.find((h) => h.id === "mon")).toMatchObject({ collapsed: true, collapsedChildCount: 2 });
    expect(flattenColumns(defs, [])).toEqual(flattenColumns(defs));
  });

  it("routes items from hidden child columns into the collapsed summary column", () => {
    const layout = computeLayout(
      [
        { id: "a", column: "mon/r1", start: 540, end: 600 },
        { id: "b", column: "mon/r2", start: 600, end: 720 },
        { id: "c", column: "tue/r1", start: 540, end: 600 },
      ],
      defs,
      { start: 540, end: 720, step: 30, collapsedGroupIds: ["mon"] },
    );
    expect(layout.columns.map((c) => c.id)).toEqual(["mon", "tue/r1"]);
    const cards = layout.placements.filter((p) => p.kind === "card").map((p) => [p.itemId, p.column, p.columnIndex]);
    expect(cards).toEqual([
      ["a", "mon", 0],
      ["c", "tue/r1", 1],
      ["b", "mon", 0],
    ]);
    expect(layout.skipped).toEqual([]);
  });

  it("normalizes bufferBefore/bufferAfter on card and bar placements", () => {
    const layout = computeLayout(
      [
        { id: "a", column: "mon/r1", start: 540, end: 600, bufferBefore: 15, bufferAfter: 20 },
        { id: "b", column: "mon/r2", start: 600, end: 660, bufferBefore: 0, bufferAfter: -5 },
        { id: "c", column: "tue/r1", start: 540, end: 600, bufferBefore: Number.NaN, bufferAfter: Infinity },
      ],
      defs,
      { start: 540, end: 720, step: 30 },
    );
    const expectedBuffers = { bufferBefore: 15, bufferBeforeRows: 1, bufferAfter: 20, bufferAfterRows: 1 };
    const aCards = layout.placements.filter((p) => p.kind === "card" && p.itemId === "a");
    expect(aCards[0]).toMatchObject(expectedBuffers);
    const bar = layout.placements.find((p) => p.kind === "bar" && p.itemId === "a");
    expect(bar).toMatchObject(expectedBuffers);
    for (const id of ["b", "c"]) {
      const placement = layout.placements.find((p) => p.kind === "card" && p.itemId === id);
      expect(placement).toBeDefined();
      expect("bufferBefore" in (placement ?? {})).toBe(false);
      expect("bufferAfter" in (placement ?? {})).toBe(false);
      expect("bufferBeforeRows" in (placement ?? {})).toBe(false);
      expect("bufferAfterRows" in (placement ?? {})).toBe(false);
    }
  });

  it("returns the linked reservation group id", () => {
    expect(getGroupId({ groupId: "res-1" })).toBe("res-1");
    expect(getGroupId({})).toBeUndefined();
  });

  it("provides localized collapse/expand group labels", () => {
    expect(enMessages.collapseGroupLabel("Mon")).toBe("Collapse Mon");
    expect(enMessages.expandGroupLabel("Mon", 3)).toBe("Expand Mon (3 columns)");
    expect(koMessages.collapseGroupLabel("월")).toBe("월 접기");
    expect(koMessages.expandGroupLabel("월", 3)).toBe("월 펼치기 (3열)");
    expect(jaMessages.collapseGroupLabel("月")).toBe("月を折りたたむ");
    expect(jaMessages.expandGroupLabel("月", 3)).toBe("月を展開 (3列)");
    const custom = resolveMessages({ collapseGroupLabel: (l) => `hide ${l}` });
    expect(custom.collapseGroupLabel("Mon")).toBe("hide Mon");
    expect(resolveMessages().expandGroupLabel("Mon", 2)).toBe(enMessages.expandGroupLabel("Mon", 2));
  });
});

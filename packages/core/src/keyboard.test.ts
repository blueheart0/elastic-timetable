import { describe, expect, it } from "vitest";
import { clampPosition, type GridShape, nextPosition, parsePosition, positionKey, targetCount } from "./keyboard.js";

// 3 rows × 2 columns. Cell (0,0) has 3 targets, (1,0) has none, everything else 1.
const shape: GridShape = {
  rowCount: 3,
  columnCount: 2,
  pageSize: 2,
  targets: (row, column) => (row === 0 && column === 0 ? 3 : row === 1 && column === 0 ? 0 : 1),
};
const at = (row: number, column: number, index = 0) => ({ row, column, index });
const press = (
  from: ReturnType<typeof at>,
  key: string,
  mods: { ctrlKey?: boolean; metaKey?: boolean; rtl?: boolean } = {},
) => nextPosition(from, { key, ...mods }, shape);

describe("targetCount", () => {
  it("counts the cell button first, then the cards", () => {
    expect(targetCount(2, true, true)).toBe(3);
    expect(targetCount(2, false, true)).toBe(2);
    expect(targetCount(2, true, false)).toBe(1);
    expect(targetCount(2, false, false)).toBe(0);
  });
});

describe("nextPosition", () => {
  it("walks down through a cell's targets, then into the cell below", () => {
    expect(press(at(0, 0, 0), "ArrowDown")).toEqual(at(0, 0, 1));
    expect(press(at(0, 0, 2), "ArrowDown")).toEqual(at(1, 0));
    expect(press(at(2, 0), "ArrowDown")).toBeNull();
  });

  it("walks up into the last target of the cell above", () => {
    expect(press(at(0, 0, 2), "ArrowUp")).toEqual(at(0, 0, 1));
    expect(press(at(1, 0), "ArrowUp")).toEqual(at(0, 0, 2));
    expect(press(at(2, 0), "ArrowUp")).toEqual(at(1, 0, 0));
    expect(press(at(0, 1), "ArrowUp")).toBeNull();
  });

  it("moves sideways to the first target of the neighbouring column", () => {
    expect(press(at(0, 0, 2), "ArrowRight")).toEqual(at(0, 1));
    expect(press(at(0, 1), "ArrowLeft")).toEqual(at(0, 0));
    expect(press(at(0, 1), "ArrowRight")).toBeNull();
    expect(press(at(0, 0), "ArrowLeft")).toBeNull();
  });

  it("reverses ArrowLeft / ArrowRight when rtl is true", () => {
    expect(press(at(0, 0, 2), "ArrowLeft", { rtl: true })).toEqual(at(0, 1));
    expect(press(at(0, 1), "ArrowRight", { rtl: true })).toEqual(at(0, 0));
    expect(press(at(0, 1), "ArrowLeft", { rtl: true })).toBeNull();
    expect(press(at(0, 0), "ArrowRight", { rtl: true })).toBeNull();
    // Home / End stay logical start / end columns.
    expect(press(at(1, 1), "Home", { rtl: true })).toEqual(at(1, 0));
    expect(press(at(1, 0), "End", { rtl: true })).toEqual(at(1, 1));
  });

  it("jumps with Home / End, and to the table's corners with Ctrl or Cmd", () => {
    expect(press(at(1, 1), "Home")).toEqual(at(1, 0));
    expect(press(at(1, 0), "End")).toEqual(at(1, 1));
    expect(press(at(1, 1), "Home", { ctrlKey: true })).toEqual(at(0, 0));
    expect(press(at(0, 0), "End", { metaKey: true })).toEqual(at(2, 1));
    expect(press(at(1, 0), "Home")).toBeNull();
  });

  it("pages by pageSize rows and stops at the edges", () => {
    expect(press(at(0, 1), "PageDown")).toEqual(at(2, 1));
    expect(press(at(2, 1), "PageDown")).toBeNull();
    expect(press(at(2, 1), "PageUp")).toEqual(at(0, 1));
    expect(nextPosition(at(2, 1), { key: "PageUp" }, { ...shape, pageSize: 1 })).toEqual(at(1, 1));
  });

  it("ignores other keys", () => {
    expect(press(at(0, 0), "Enter")).toBeNull();
    expect(press(at(0, 0), "a")).toBeNull();
  });
});

describe("clampPosition", () => {
  it("keeps a position that still exists", () => {
    const pos = at(0, 0, 2);
    expect(clampPosition(pos, shape)).toBe(pos);
  });

  it("pulls a position back inside after the layout shrank", () => {
    expect(clampPosition(at(9, 9, 9), shape)).toEqual(at(2, 1, 0));
    expect(clampPosition(at(0, 9, 0), shape)).toEqual(at(0, 1, 0));
    expect(clampPosition(at(0, 0, 9), shape)).toEqual(at(0, 0, 2));
  });

  it("returns null for an empty grid", () => {
    expect(clampPosition(at(0, 0), { ...shape, rowCount: 0 })).toBeNull();
    expect(clampPosition(at(0, 0), { ...shape, columnCount: 0 })).toBeNull();
  });
});

describe("positionKey / parsePosition", () => {
  it("round-trips and rejects anything else", () => {
    expect(parsePosition(positionKey(3, 1, 2))).toEqual(at(3, 1, 2));
    expect(parsePosition("0:0:0")).toEqual(at(0, 0, 0));
    expect(parsePosition(undefined)).toBeNull();
    expect(parsePosition("1:2")).toBeNull();
    expect(parsePosition("1:x:2")).toBeNull();
    expect(parsePosition("-1:0:0")).toBeNull();
  });
});

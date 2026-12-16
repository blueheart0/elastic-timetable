import { type CardPlacement, computeLayout } from "@blueheart0/elastic-timetable";
import { describe, expect, it } from "vitest";
import {
  buildChange,
  type DragMessage,
  defaultDragMessage,
  dragKeyAction,
  endRowOf,
  exceedsThreshold,
  previewSegments,
} from "./drag.js";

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

describe("previewSegments", () => {
  it("merges the card and the bar of an item into one segment per column", () => {
    const segments = previewSegments(layoutOf("start").placements);
    expect(segments).toEqual([{ columnIndex: 0, rowStart: 1, rowEnd: 2, carriedOver: false }]);
    expect(previewSegments(layoutOf("repeat").placements)).toEqual(segments);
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
    expect(dragKeyAction("Tab", "move")).toBeNull();
  });
});

describe("exceedsThreshold", () => {
  it("needs a few pixels", () => {
    expect(exceedsThreshold(1, 1)).toBe(false);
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
    expect(message("over", { allowed: false })).toContain("not allowed");
    expect(message("over", { candidate: null })).toBe("No change");
    expect(message("drop")).toContain("moved to B");
    expect(message("drop", { kind: "resize" })).toContain("now B");
    expect(message("drop", { candidate: null })).toContain("no change");
    expect(message("cancel")).toBe("Talk: cancelled");
    expect(message("unavailable")).toContain("cannot be moved");
    expect(message("unavailable", { kind: "resize" })).toContain("cannot be resized");
  });
});

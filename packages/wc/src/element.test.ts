import { computeGuardedCanDrop } from "@blueheart0/elastic-timetable/dom";
import { expect, it, vi } from "vitest";
import { defineElasticTimetableElement, ELASTIC_TIMETABLE_TAG, ElasticTimetableElement, toMinutes } from "./index.js";
import { attributes, booleanAttribute, defaults, numberAttribute, timeAttribute } from "./options.js";
import { createModel } from "./view.js";

it("imports the element and core exports without a DOM or registration side effects", () => {
  expect(typeof HTMLElement).toBe("undefined");
  expect(ELASTIC_TIMETABLE_TAG).toBe("elastic-timetable");
  expect(typeof ElasticTimetableElement).toBe("function");
  expect(toMinutes("08:30")).toBe(510);
  expect(defineElasticTimetableElement()).toBe(false);
});

it("skips an existing definition", () => {
  const define = vi.fn();
  vi.stubGlobal("customElements", { get: () => class {}, define });
  try {
    expect(defineElasticTimetableElement()).toBe(false);
    expect(define).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("coerces HTML options and falls back for invalid values", () => {
  expect(["", "  ", "5", "1.5", "0", "-1", "NaN", "Infinity"].map((value) => numberAttribute(value, 1))).toEqual([
    undefined,
    undefined,
    5,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
  ]);
  expect(numberAttribute("Infinity", 0, true)).toBe(Infinity);
  expect(numberAttribute("0", 0, true)).toBe(0);
  expect(["", "true", "FALSE", " false "].map(booleanAttribute)).toEqual([true, true, false, false]);
  expect([" ", " 540 ", "09:00", "2026-01-01T08:30"].map(timeAttribute)).toEqual([
    undefined,
    540,
    "09:00",
    "2026-01-01T08:30",
  ]);
  expect(attributes.step[1]("0.5")).toBe(0.5);
  expect(attributes.step[1]("0")).toBeUndefined();
  expect(attributes.step[1]("Infinity")).toBeUndefined();
  expect(attributes["min-lines"][1]("0")).toBe(0);
  expect(attributes.mode[1]("start")).toBe("start");
  expect(attributes.mode[1]("invalid")).toBeUndefined();
  expect(attributes["now-indicator"][1]("row")).toBe("row");
  expect(attributes["now-indicator"][1]("invalid")).toBeUndefined();
  expect(attributes.virtualize[1]("auto")).toBe("auto");
  expect(attributes.virtualize[1]("false")).toBe(false);
  expect(attributes["collapse-empty-ranges"][1]("3")).toBe(3);
  expect(attributes["collapse-empty-ranges"][1]("false")).toBe(false);
});

it("validates the first model before mounting and tolerates disconnect after validation fails", () => {
  const table = new ElasticTimetableElement();
  table.start = 540;
  table.end = 540;
  expect(() => table.connectedCallback()).toThrow("end must be after start");
  expect(() => table.disconnectedCallback()).not.toThrow();

  table.end = 600;
  const item = { id: "one", column: "a", start: 540, end: 550 };
  table.items = [item, item];
  expect(() => table.connectedCallback()).toThrow("Duplicate item id");
  expect(() => table.disconnectedCallback()).not.toThrow();
});

it("checks candidate drop geometry with the same collapsed groups as the rendered layout", () => {
  const item = { id: "late", column: "a", start: 1380, end: 1410 };
  const model = createModel(
    {
      ...defaults,
      items: [item],
      columns: [
        { id: "d1", label: "Day 1", children: [{ id: "a", label: "Room A" }] },
        { id: "d2", label: "Day 2", collapsible: true, children: [{ id: "b", label: "Room A" }] },
      ],
      collapsedGroupIds: ["d2"],
      isCellDisabled: (_cell, column) => column.isCollapsedGroup === true,
      nextDayColumn: () => "d2",
    },
    new Set(),
  );
  const placement = model.layout.placements.find((entry) => entry.kind === "card");
  if (!placement) throw new Error("Missing original card");
  const candidate = {
    column: "a",
    start: 1425,
    end: 1455,
    startOnAxis: 1425,
    endOnAxis: 1455,
    item,
    placement,
    previous: { ...item, startOnAxis: item.start, endOnAxis: item.end },
    kind: "move",
    via: "keyboard",
  } as const;
  // The candidate can only carry over into d2 if the second day's summary column exists.
  expect(computeGuardedCanDrop(candidate, model.layout, model.guardOptions)).toBe(false);
  expect(
    computeGuardedCanDrop(candidate, model.layout, {
      ...model.guardOptions,
      isCellDisabled: () => false,
    }),
  ).toBe(true);
});

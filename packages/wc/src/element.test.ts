import { expect, it, vi } from "vitest";
import { defineElasticTimetableElement, ELASTIC_TIMETABLE_TAG, ElasticTimetableElement, toMinutes } from "./index.js";
import { attributes, booleanAttribute, numberAttribute, timeAttribute } from "./options.js";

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

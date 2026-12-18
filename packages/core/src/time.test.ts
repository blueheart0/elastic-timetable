import { addMinutes, format, startOfDay } from "date-fns";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import { describe, expect, it } from "vitest";
import { computeLayout } from "./layout.js";
import { formatMinutes, minutesToDate, splitMinutes, toMinutes } from "./time.js";

dayjs.extend(utc);

describe("date libraries", () => {
  it("reads dayjs objects in their own time zone mode", () => {
    expect(toMinutes(dayjs.utc("2026-12-01T09:30:15Z"))).toBe(570.25);
    expect(toMinutes(dayjs("2026-12-01T14:20:00"))).toBe(860);
  });

  it("reads date-fns results, which are plain Dates", () => {
    expect(toMinutes(addMinutes(startOfDay(new Date(2026, 11, 1)), 615))).toBe(615);
  });

  it("places items given as dayjs objects and Dates", () => {
    const layout = computeLayout(
      [
        { id: "d", column: "a", start: dayjs("2026-12-01T09:30:00"), end: dayjs("2026-12-01T10:00:00") },
        { id: "x", column: "a", start: new Date(2026, 11, 1, 10, 0), end: new Date(2026, 11, 1, 10, 30) },
      ],
      [{ id: "a" }],
      { start: "09:00", end: "11:00", step: 30 },
    );
    const rows = layout.placements.filter((p) => p.kind === "card").map((p) => (p.kind === "card" ? p.row : -1));
    expect(rows).toEqual([1, 2]);
  });
});

describe("converting back", () => {
  it("splits minutes into hour and minute, wrapping past midnight", () => {
    expect(splitMinutes(570)).toEqual({ hour: 9, minute: 30 });
    expect(splitMinutes(1470)).toEqual({ hour: 0, minute: 30 });
    expect(dayjs("2026-12-01").hour(splitMinutes(615).hour).minute(splitMinutes(615).minute).format("HH:mm")).toBe(
      "10:15",
    );
  });

  it("makes a Date on a given day, rolling past midnight into the next day", () => {
    const day = new Date(2026, 11, 1, 18, 45);
    expect(format(minutesToDate(day, 570), "yyyy-MM-dd HH:mm")).toBe("2026-12-01 09:30");
    expect(format(minutesToDate(day, 1470), "yyyy-MM-dd HH:mm")).toBe("2026-12-02 00:30");
    expect(minutesToDate(day, 570.5).getSeconds()).toBe(30);
  });
});

describe("toMinutes", () => {
  it("accepts minutes, time strings and ISO date-times", () => {
    expect(toMinutes(570)).toBe(570);
    expect(toMinutes("09:30")).toBe(570);
    expect(toMinutes("9:05")).toBe(545);
    expect(toMinutes("09:30:30")).toBe(570.5);
    expect(toMinutes("09:30:15.125")).toBeCloseTo(570 + 15.125 / 60, 10);
    expect(toMinutes("09:30:00+0900")).toBe(570);
    expect(toMinutes("09:30:00+09")).toBe(570);
    expect(toMinutes("24:00")).toBe(1440);
    expect(toMinutes("2026-12-01T13:40:00+09:00")).toBe(820);
  });

  it("uses the local wall-clock time of a Date including seconds", () => {
    expect(toMinutes(new Date(2026, 11, 1, 14, 20))).toBe(860);
    expect(toMinutes(new Date(2026, 11, 1, 14, 20, 30))).toBe(860.5);
  });

  it("accepts Temporal objects (or anything with hour and minute)", () => {
    expect(toMinutes({ hour: 8, minute: 15 })).toBe(495);
    const T = (globalThis as { Temporal?: { PlainTime: { from(s: string): { hour: number; minute: number } } } })
      .Temporal;
    if (T) expect(toMinutes(T.PlainTime.from("10:10"))).toBe(610);
  });

  it("rejects invalid input and out-of-range time parts", () => {
    expect(() => toMinutes("noon")).toThrow(/Invalid time string: "noon"/);
    expect(() => toMinutes("24:00:01")).toThrow(RangeError);
    expect(() => toMinutes("24:01")).toThrow('Invalid time: "24:01"');
    expect(() => toMinutes("25:00")).toThrow(RangeError);
    expect(() => toMinutes(Number.NaN)).toThrow(/Invalid time: NaN/);
    expect(() => toMinutes(new Date("nope"))).toThrow("Invalid Date");
    expect(() => toMinutes({ hour: 1.5, minute: 0 })).toThrow(RangeError);
    expect(() => toMinutes({ hour: 9, minute: 1.5 })).toThrow(RangeError);
    expect(() => toMinutes({ hour: 9, minute: 0, second: Number.NaN })).toThrow(RangeError);
    expect(() => toMinutes({ hour: -1, minute: 0 })).toThrow(RangeError);
    expect(() => toMinutes({ hour: 9, minute: -1 })).toThrow(RangeError);
    expect(() => toMinutes({ hour: 9, minute: 60 })).toThrow('Invalid time: {"hour":9,"minute":60}');
    expect(() => toMinutes({ hour: 9, minute: 0, second: -1 })).toThrow(RangeError);
    expect(() => toMinutes({ hour: 9, minute: 0, second: 60 })).toThrow(RangeError);
    expect(() => toMinutes(null as never)).toThrow(TypeError);
    expect(() => toMinutes(null as never)).toThrow(/Unsupported time input: null/);
    expect(() => toMinutes({} as never)).toThrow(TypeError);
    expect(() => toMinutes({ hour: 9 } as never)).toThrow(TypeError);
    expect(() => toMinutes(true as never)).toThrow(TypeError);
  });
});

describe("formatMinutes", () => {
  it("formats and wraps past midnight", () => {
    expect(formatMinutes(570)).toBe("09:30");
    expect(formatMinutes(0)).toBe("00:00");
    expect(formatMinutes(1450)).toBe("00:10");
  });
});

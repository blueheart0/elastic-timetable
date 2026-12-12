import { describe, expect, it } from "vitest";
import { formatMinutes, toMinutes } from "./time.js";

describe("toMinutes", () => {
  it("accepts minutes, time strings and ISO date-times", () => {
    expect(toMinutes(570)).toBe(570);
    expect(toMinutes("09:30")).toBe(570);
    expect(toMinutes("9:05")).toBe(545);
    expect(toMinutes("09:30:30")).toBe(570.5);
    expect(toMinutes("2026-12-01T13:40:00+09:00")).toBe(820);
  });

  it("uses the local wall-clock time of a Date", () => {
    expect(toMinutes(new Date(2026, 11, 1, 14, 20))).toBe(860);
  });

  it("accepts Temporal objects (or anything with hour and minute)", () => {
    expect(toMinutes({ hour: 8, minute: 15 })).toBe(495);
    const T = (globalThis as { Temporal?: { PlainTime: { from(s: string): { hour: number; minute: number } } } })
      .Temporal;
    if (T) expect(toMinutes(T.PlainTime.from("10:10"))).toBe(610);
  });

  it("rejects invalid input", () => {
    expect(() => toMinutes("noon")).toThrow(RangeError);
    expect(() => toMinutes(Number.NaN)).toThrow(RangeError);
    expect(() => toMinutes(new Date("nope"))).toThrow(RangeError);
  });
});

describe("formatMinutes", () => {
  it("formats and wraps past midnight", () => {
    expect(formatMinutes(570)).toBe("09:30");
    expect(formatMinutes(0)).toBe("00:00");
    expect(formatMinutes(1450)).toBe("00:10");
  });
});

import { describe, expect, it } from "vitest";
import { itemSpan } from "./edit.js";
import { computeLayout } from "./layout.js";
import { buildBatchMove, findOverlappingItems } from "./selection.js";
import { toMinutes } from "./time.js";
import {
  createIntlTimeAdapter,
  defaultTimeAdapter,
  type IntlTimeAdapterOptions,
  resolveTimeAdapter,
  type TimeAdapter,
} from "./timeAdapter.js";
import type { CardPlacement, ColumnDef, TimeInput, TimetableItem } from "./types.js";

const spaces = (text: string) => text.replace(/\s/g, " ");
const intl = (locale?: string | readonly string[], options?: IntlTimeAdapterOptions) =>
  resolveTimeAdapter(createIntlTimeAdapter(locale, options));
const utc = (hour: number, minute: number) => new Date(Date.UTC(2000, 0, 1, hour, minute));
const nativeFormat = (locale: string, options: Intl.DateTimeFormatOptions = {}) =>
  new Intl.DateTimeFormat(locale, { timeZone: "UTC", hour: "2-digit", minute: "2-digit", ...options });

describe("defaultTimeAdapter and resolveTimeAdapter", () => {
  it("formats and parses like the built-in helpers", () => {
    expect(defaultTimeAdapter.formatTime(570)).toBe("09:30");
    expect(defaultTimeAdapter.formatTimeRange(1380, 1500)).toBe("23:00–01:00");
    expect(defaultTimeAdapter.parseTime("09:30")).toBe(570);
    expect(resolveTimeAdapter()).toBe(defaultTimeAdapter);
    expect(resolveTimeAdapter(undefined)).toBe(defaultTimeAdapter);
  });

  it("fills missing methods from formatTime and toMinutes", () => {
    const resolved = resolveTimeAdapter({ formatTime: (m) => `t${m}` });
    expect(resolved.formatTime(5)).toBe("t5");
    expect(resolved.formatTimeRange(5, 9)).toBe("t5–t9");
    expect(resolved.parseTime("01:00")).toBe(60);
  });

  it("uses every provided method and keeps `this`", () => {
    class Adapter implements TimeAdapter {
      private readonly tag = "x";
      formatTime(minutes: number) {
        return `${this.tag}${minutes}`;
      }
      formatTimeRange(start: number, end: number) {
        return `${this.tag}${start}..${end}`;
      }
      parseTime(input: TimeInput) {
        return this.tag.length + toMinutes(input);
      }
    }
    const resolved = resolveTimeAdapter(new Adapter());
    expect(resolved.formatTime(1)).toBe("x1");
    expect(resolved.formatTimeRange(1, 2)).toBe("x1..2");
    expect(resolved.parseTime(10)).toBe(11);
  });
});

describe("createIntlTimeAdapter", () => {
  it("formats en-US 12-hour time without depending on the host time zone", () => {
    const adapter = intl("en-US");
    expect(spaces(adapter.formatTime(540))).toBe("09:00 AM");
    expect(spaces(adapter.formatTime(1470))).toBe("12:30 AM");
    expect(adapter.formatTimeRange(540, 630)).toBe(nativeFormat("en-US").formatRange(utc(9, 0), utc(10, 30)));
  });

  it("does not provide parseTime", () => {
    expect(createIntlTimeAdapter().parseTime).toBeUndefined();
  });

  it("applies hour, minute, hour12 and hourCycle options", () => {
    expect(spaces(intl("en-US", { hour: "numeric" }).formatTime(540))).toBe("9:00 AM");
    expect(intl("en-US", { minute: "numeric", hour12: false }).formatTime(545)).toBe(
      nativeFormat("en-US", { minute: "numeric", hour12: false }).format(utc(9, 5)),
    );
    expect(intl("en-US", { hour12: false }).formatTime(780)).toBe("13:00");
    expect(intl("en-US", { hourCycle: "h23" }).formatTime(0)).toBe("00:00");
    expect(intl("en-US", { hourCycle: "h24" }).formatTime(0)).toBe("24:00");
  });

  it("formats ko-KR and ar-SA with Arabic digits", () => {
    expect(intl("ko-KR").formatTime(810)).toContain("오후");
    const arabic = intl("ar-SA", { numberingSystem: "arab" });
    expect(arabic.formatTime(570)).toContain("٠٩:٣٠");
    expect(arabic.formatTimeRange(540, 600)).toMatch(/[٠-٩]/);
    expect(intl("ar-SA", { numberingSystem: "latn" }).formatTime(570)).toContain("09:30");
  });

  it("accepts a locale list", () => {
    expect(intl(["ko-KR", "en-US"] as const).formatTime(810)).toContain("오후");
  });

  it("joins ranges with rangeSeparator, even an empty one", () => {
    expect(intl("en-GB", { rangeSeparator: " to " }).formatTimeRange(540, 600)).toBe("09:00 to 10:00");
    expect(intl("en-GB", { rangeSeparator: "" }).formatTimeRange(540, 600)).toBe("09:0010:00");
  });

  it.each([
    ["overnight", 1320, 60, "22:00–01:00"],
    ["overnight on the axis", 1320, 1500, "22:00–01:00"],
    ["ending at 24:00", 1380, 1440, "23:00–00:00"],
    ["empty", 540, 540, "09:00–09:00"],
    ["longer than a day", 540, 2040, "09:00–10:00"],
  ])("joins %s ranges by hand", (_name, start, end, expected) => {
    expect(intl("en-US", { hourCycle: "h23" }).formatTimeRange(start, end)).toBe(expected);
  });

  it("uses the locale range format after midnight on the same day", () => {
    const options = { hourCycle: "h23" } as const;
    expect(intl("en-US", options).formatTimeRange(1470, 1500)).toBe(
      nativeFormat("en-US", options).formatRange(utc(0, 30), utc(1, 0)),
    );
  });

  it("falls back when formatRange is unavailable", () => {
    const proto = Intl.DateTimeFormat.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, "formatRange") as PropertyDescriptor;
    Object.defineProperty(proto, "formatRange", { configurable: true, value: undefined });
    try {
      expect(intl("en-US", { hourCycle: "h23" }).formatTimeRange(540, 600)).toBe("09:00–10:00");
    } finally {
      Object.defineProperty(proto, "formatRange", descriptor);
    }
  });
});

describe("custom parseTime in core helpers", () => {
  // Stands in for a dayjs or Luxon based parser: "9h30" plus the plain numbers that events report.
  const parseTime = (input: TimeInput): number => {
    if (typeof input !== "string") return toMinutes(input);
    const [hour, minute] = input.split("h");
    return Number(hour) * 60 + Number(minute);
  };
  const columns: ColumnDef[] = [{ id: "a" }, { id: "b" }];
  const items: TimetableItem[] = [{ id: "1", column: "a", start: "9h00", end: "9h30" }];
  const layout = computeLayout(items, columns, { start: "9h00", end: "11h00", step: 30, parseTime });
  const item = items[0] as TimetableItem;

  it("reads axis and item times", () => {
    expect(layout.rows).toHaveLength(4);
    expect(layout.rows[0]?.start).toBe(540);
    expect(itemSpan(layout, item, parseTime)).toEqual({ column: "a", start: 540, end: 570 });
  });

  it("detects overlaps with and without an axis", () => {
    const candidate = { column: "a", start: "9h15", end: "9h45" };
    expect(findOverlappingItems(items, candidate, { parseTime })).toEqual(items);
    expect(findOverlappingItems(items, candidate, { parseTime, axisStart: "9h00", axisEnd: "11h00" })).toEqual(items);
  });

  it("builds batch moves", () => {
    const placement = layout.placements.find((p): p is CardPlacement => p.kind === "card") as CardPlacement;
    const member = { item, placement };
    const built = buildBatchMove(layout, member, [member], { row: 1, column: 1 }, "keyboard", parseTime);
    expect(built?.event.primary).toMatchObject({ column: "b", start: 570, end: 600 });
  });
});

/**
 * Dependency-injectable time formatting and parsing, so apps can plug in `Intl`, dayjs, Luxon and the like
 * without the library depending on any of them.
 */
import { formatMinutes, splitMinutes, toMinutes } from "./time.js";
import type { TimeInput } from "./types.js";

const MINUTES_PER_DAY = 24 * 60;

export interface TimeAdapter {
  /** Formats minutes since 00:00 (may be 1440 or more on an axis past midnight). */
  readonly formatTime: (minutes: number) => string;
  /** Formats a range. Defaults to two {@link TimeAdapter.formatTime} results joined with an en dash. */
  readonly formatTimeRange?: (startMinutes: number, endMinutes: number) => string;
  /**
   * Converts a {@link TimeInput} to minutes since 00:00. Defaults to `toMinutes`. Move and resize events report
   * plain numbers, so a custom parser must keep accepting `number` input.
   */
  readonly parseTime?: (input: TimeInput) => number;
}

/** A {@link TimeAdapter} with every method filled in. */
export interface ResolvedTimeAdapter {
  readonly formatTime: (minutes: number) => string;
  readonly formatTimeRange: (startMinutes: number, endMinutes: number) => string;
  readonly parseTime: (input: TimeInput) => number;
}

/** `"HH:mm"` formatting and the built-in `toMinutes` parser. */
export const defaultTimeAdapter: ResolvedTimeAdapter = {
  formatTime: formatMinutes,
  formatTimeRange: (startMinutes, endMinutes) => `${formatMinutes(startMinutes)}–${formatMinutes(endMinutes)}`,
  parseTime: toMinutes,
};

/** Fills the optional methods of `adapter`, or returns {@link defaultTimeAdapter} when there is none. */
export function resolveTimeAdapter(adapter?: TimeAdapter): ResolvedTimeAdapter {
  if (!adapter) return defaultTimeAdapter;
  // Methods are called on the adapter so that class instances keep their `this`.
  return {
    formatTime: (minutes) => adapter.formatTime(minutes),
    formatTimeRange: (startMinutes, endMinutes) =>
      adapter.formatTimeRange
        ? adapter.formatTimeRange(startMinutes, endMinutes)
        : `${adapter.formatTime(startMinutes)}–${adapter.formatTime(endMinutes)}`,
    parseTime: (input) => (adapter.parseTime ? adapter.parseTime(input) : toMinutes(input)),
  };
}

export interface IntlTimeAdapterOptions {
  readonly hour12?: boolean;
  readonly hourCycle?: "h11" | "h12" | "h23" | "h24";
  readonly numberingSystem?: string;
  /** Defaults to `"2-digit"`. */
  readonly hour?: "numeric" | "2-digit";
  /** Defaults to `"2-digit"`. */
  readonly minute?: "numeric" | "2-digit";
  /** Text between start and end. When omitted, the locale's own range format is used where possible. */
  readonly rangeSeparator?: string;
}

/** A {@link TimeAdapter} backed by `Intl.DateTimeFormat`, showing wall-clock time in any host time zone. */
export function createIntlTimeAdapter(
  locale?: string | readonly string[],
  options?: IntlTimeAdapterOptions,
): TimeAdapter {
  const formatOptions: Intl.DateTimeFormatOptions & { numberingSystem?: string } = {
    timeZone: "UTC",
    hour: options?.hour ?? "2-digit",
    minute: options?.minute ?? "2-digit",
    ...(options?.hour12 === undefined ? {} : { hour12: options.hour12 }),
    ...(options?.hourCycle === undefined ? {} : { hourCycle: options.hourCycle }),
    ...(options?.numberingSystem === undefined ? {} : { numberingSystem: options.numberingSystem }),
  };
  const formatter = new Intl.DateTimeFormat(locale as string | string[] | undefined, formatOptions);
  const separator = options?.rangeSeparator;

  const toDate = (minutes: number): Date => {
    const { hour, minute } = splitMinutes(minutes);
    return new Date(Date.UTC(2000, 0, 1, hour, minute));
  };
  const formatTime = (minutes: number): string => formatter.format(toDate(minutes));

  return {
    formatTime,
    formatTimeRange: (startMinutes, endMinutes) => {
      if (separator !== undefined) return `${formatTime(startMinutes)}${separator}${formatTime(endMinutes)}`;
      const start = toDate(startMinutes);
      const end = toDate(endMinutes);
      // `formatRange` only knows one day, so ranges over midnight or a full day are joined by hand.
      const sameDay = start.getTime() < end.getTime() && endMinutes - startMinutes < MINUTES_PER_DAY;
      if (sameDay && typeof formatter.formatRange === "function") return formatter.formatRange(start, end);
      return `${formatTime(startMinutes)}–${formatTime(endMinutes)}`;
    },
  };
}

import type { TimeInput } from "./types.js";

const MINUTES_PER_DAY = 24 * 60;
// "HH:mm" or "HH:mm:ss(.sss)", optionally followed by an ISO offset ("Z", "+09:00") or a bracketed zone.
const TIME_RE = /^(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?(?:Z|[+-]\d{2}(?::?\d{2})?)?(?:\[[^\]]+\])?$/;

function fromParts(hour: number, minute: number, second: number, input: unknown): number {
  const valid =
    Number.isInteger(hour) &&
    Number.isInteger(minute) &&
    Number.isFinite(second) &&
    hour >= 0 &&
    minute >= 0 &&
    minute < 60 &&
    second >= 0 &&
    second < 60 &&
    // 24:00 is allowed as the end of a day, nothing past it.
    (hour < 24 || (hour === 24 && minute === 0 && second === 0));
  if (!valid) throw new RangeError(`Invalid time: ${typeof input === "string" ? `"${input}"` : JSON.stringify(input)}`);
  return hour * 60 + minute + second / 60;
}

/** Converts a {@link TimeInput} to minutes since 00:00. Seconds become a fraction of a minute. */
export function toMinutes(input: TimeInput): number {
  if (typeof input === "number") {
    if (!Number.isFinite(input)) throw new RangeError(`Invalid time: ${input}`);
    return input;
  }
  if (typeof input === "string") {
    const timePart = input.includes("T") ? input.slice(input.indexOf("T") + 1) : input;
    const match = TIME_RE.exec(timePart);
    if (!match) throw new RangeError(`Invalid time string: "${input}"`);
    const [, h, m, s] = match;
    return fromParts(Number(h), Number(m), s ? Number(s) : 0, input);
  }
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) throw new RangeError("Invalid Date");
    return input.getHours() * 60 + input.getMinutes() + input.getSeconds() / 60;
  }
  if (typeof input === "object" && input !== null && "hour" in input && "minute" in input) {
    // Temporal and Luxon have `hour` / `minute` as numbers; dayjs and Moment have them as methods, which also
    // respect the object's own time zone or UTC mode.
    const read = (value: unknown): number =>
      typeof value === "function" ? (value as () => number).call(input) : (value as number);
    const { second } = input as { second?: unknown };
    return fromParts(read(input.hour), read(input.minute), second === undefined ? 0 : read(second), input);
  }
  throw new TypeError(`Unsupported time input: ${String(input)}`);
}

/** Normalizes a time interval on an axis that may extend past midnight. */
export function normalizeTimeInterval(
  start: TimeInput,
  end: TimeInput,
  axisStart: number,
  axisEnd: number,
  parseTime: (input: TimeInput) => number,
): [number, number] {
  let s = parseTime(start);
  let e = parseTime(end);
  if (s < axisStart && s + MINUTES_PER_DAY < axisEnd) {
    s += MINUTES_PER_DAY;
    e += MINUTES_PER_DAY;
  }
  if (e < s) e += MINUTES_PER_DAY;
  return [s, e];
}

/**
 * Splits minutes since 00:00 into `{ hour, minute }` (wrapping past midnight), the shape that `Temporal.PlainTime`,
 * Luxon's `set` and dayjs / date-fns setters take, e.g. `dayjs(day).hour(h).minute(m)`.
 */
export function splitMinutes(minutes: number): { hour: number; minute: number } {
  const total = Math.round(minutes);
  const wrapped = ((total % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return { hour: Math.floor(wrapped / 60), minute: wrapped % 60 };
}

/**
 * Turns minutes on the axis into a `Date` on a given day, in local wall-clock time: `minutesToDate(day, 570)` is
 * 09:30 on that day, `1470` is 00:30 on the next day (use `startOnAxis` / `endOnAxis` of a move or resize event).
 * Only the year, month and day of `day` are used.
 */
export function minutesToDate(day: Date, minutes: number): Date {
  // The Date constructor rolls minutes over into later days, and counts wall-clock time across a DST change.
  const whole = Math.floor(minutes);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, whole, Math.round((minutes - whole) * 60));
}

/** Formats minutes since 00:00 as `"HH:mm"`. Values of 24:00 or more wrap past midnight. */
export function formatMinutes(minutes: number): string {
  const total = Math.round(minutes);
  const wrapped = ((total % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

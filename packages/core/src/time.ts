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
    const second = (input as { second?: number }).second ?? 0;
    return fromParts(input.hour, input.minute, second, input);
  }
  throw new TypeError(`Unsupported time input: ${String(input)}`);
}

/** Formats minutes since 00:00 as `"HH:mm"`. Values of 24:00 or more wrap past midnight. */
export function formatMinutes(minutes: number): string {
  const total = Math.round(minutes);
  const wrapped = ((total % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

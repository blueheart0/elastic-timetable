import type { TimeInput } from "./types";

const MINUTES_PER_DAY = 24 * 60;
const TIME_RE = /(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?/;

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
    return Number(h) * 60 + Number(m) + (s ? Number(s) / 60 : 0);
  }
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) throw new RangeError("Invalid Date");
    return input.getHours() * 60 + input.getMinutes() + input.getSeconds() / 60;
  }
  if (typeof input === "object" && input !== null && "hour" in input && "minute" in input) {
    const second = (input as { second?: number }).second ?? 0;
    return input.hour * 60 + input.minute + second / 60;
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

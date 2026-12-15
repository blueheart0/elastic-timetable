import type { ColumnDef } from "@blueheart0/elastic-timetable-react";
import type { TitledItem } from "./helpers";

const NAMES = ["Kim", "Lee", "Park", "Choi", "Jung", "Kang", "Cho", "Yoon", "Jang", "Lim", "Han", "Oh"];
const TASKS = ["Check-in", "Fitting", "Recording", "Review", "Shoot", "Consult", "Setup", "Wrap-up"];

/** Small deterministic PRNG so stories look the same on every load. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function roomColumns(count: number): ColumnDef[] {
  return Array.from({ length: count }, (_, i) => ({ id: `room-${i + 1}`, label: `Room ${i + 1}` }));
}

export function dayRoomColumns(days: number, roomsPerDay: number): ColumnDef[] {
  return Array.from({ length: days }, (_, d) => ({
    id: `day-${d + 1}`,
    label: `Day ${d + 1}`,
    children: Array.from({ length: roomsPerDay }, (_, r) => ({
      id: `day-${d + 1}/room-${r + 1}`,
      label: `Room ${r + 1}`,
    })),
  }));
}

export function leafIds(defs: readonly ColumnDef[]): string[] {
  return defs.flatMap((d) => (d.children && d.children.length > 0 ? leafIds(d.children) : [d.id]));
}

export interface BookingOptions {
  /** Axis in minutes. */
  readonly from: number;
  readonly to: number;
  readonly perColumn: number;
  /** Longer titles that wrap when cards are allowed to wrap. */
  readonly longTitles?: boolean;
  readonly seed?: number;
}

/** Bookings spread over the axis, with bursts of concurrent ones and some long sessions. */
export function makeBookings(columnIds: readonly string[], options: BookingOptions): TitledItem[] {
  const { from, to, perColumn, longTitles = false, seed = 11 } = options;
  const rand = mulberry32(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)] as T;
  const slots = Math.floor((to - from) / 10);
  const items: TitledItem[] = [];
  let order = 0;
  for (const column of columnIds) {
    for (let i = 0; i < perColumn; i++) {
      const burst = rand() < 0.3;
      const slot = burst ? Math.floor(slots / 3) + Math.floor(rand() * 4) * 3 : Math.floor(rand() * slots);
      const start = from + slot * 10;
      const duration = rand() < 0.15 ? 40 + Math.floor(rand() * 5) * 10 : 10 + Math.floor(rand() * 3) * 10;
      const end = Math.min(start + duration, to);
      const title = longTitles
        ? `${pick(NAMES)} · ${pick(TASKS)} with ${pick(NAMES)} and ${pick(NAMES)} — bring the signed form`
        : `${pick(NAMES)} · ${pick(TASKS)}`;
      items.push({ id: `${column}#${i}`, column, start, end, order: order++, title });
    }
  }
  return items;
}

/** A unique word to search for with Ctrl+F / Cmd+F. */
export const NEEDLE = "Zebra-7731";

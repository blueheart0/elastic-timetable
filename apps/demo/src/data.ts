import type { ColumnDef, TimetableItem } from "@blueheart0/elastic-timetable-react";

export type Status = "booked" | "in-progress" | "done";

export interface Booking extends TimetableItem {
  readonly title: string;
  readonly status: Status;
}

const ROOMS = ["Studio A", "Studio B", "Studio C", "Booth 1", "Booth 2"];
const NAMES = ["Kim", "Lee", "Park", "Choi", "Jung", "Kang", "Cho", "Yoon", "Jang", "Lim", "Han", "Oh"];
const TASKS = ["Check-in", "Fitting", "Recording", "Review", "Shoot", "Consult", "Setup", "Wrap-up"];

/** Small deterministic PRNG so the demo looks the same on every load. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DAYS = ["Mon 12/1", "Tue 12/2", "Wed 12/3"];

export function roomColumns(): ColumnDef[] {
  return ROOMS.map((room) => ({ id: room, label: room }));
}

export function dayRoomColumns(): ColumnDef[] {
  return DAYS.map((day) => ({
    id: day,
    label: day,
    children: ROOMS.slice(0, 3).map((room) => ({ id: `${day}/${room}`, label: room })),
  }));
}

/** Generates dense bookings: short slots, bursts of concurrent ones, and a few long sessions. */
export function makeBookings(columnIds: readonly string[], perColumn: number, nowMinutes: number, seed = 7): Booking[] {
  const rand = mulberry32(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)] as T;
  const bookings: Booking[] = [];
  let order = 0;
  for (const column of columnIds) {
    for (let i = 0; i < perColumn; i++) {
      const burst = rand() < 0.35; // pile several bookings into the same busy slot
      const slot = burst ? 18 + Math.floor(rand() * 4) * 3 : Math.floor(rand() * 54);
      const start = 9 * 60 + slot * 10;
      const duration = rand() < 0.15 ? 40 + Math.floor(rand() * 5) * 10 : 10 + Math.floor(rand() * 3) * 10;
      const end = Math.min(start + duration, 18 * 60);
      const status: Status = end <= nowMinutes ? "done" : start <= nowMinutes ? "in-progress" : "booked";
      bookings.push({
        id: `${column}#${i}`,
        column,
        start,
        end,
        order: order++,
        title: `${pick(NAMES)} · ${pick(TASKS)}`,
        status,
      });
    }
  }
  return bookings;
}

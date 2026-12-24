import type { ColumnDef, PinnedTopItem, TimetableItem } from "@blueheart0/elastic-timetable-svelte";

import { inBothLanguages, type Lang, type LocalizedText } from "./i18n";

type Status = "booked" | "in-progress" | "done";

export interface Booking extends TimetableItem {
  readonly title: LocalizedText;
  readonly status: Status;
}

export interface QueueItem extends PinnedTopItem {
  readonly title: LocalizedText;
}

const rooms = new Map([
  ["Studio A", "스튜디오 A"],
  ["Studio B", "스튜디오 B"],
  ["Studio C", "스튜디오 C"],
  ["Booth 1", "부스 1"],
  ["Booth 2", "부스 2"],
]);
const days = new Map([
  ["Mon 12/1", "12/1 (월)"],
  ["Tue 12/2", "12/2 (화)"],
  ["Wed 12/3", "12/3 (수)"],
]);
const names = [
  { en: "Kim", ko: "김" },
  { en: "Lee", ko: "이" },
  { en: "Park", ko: "박" },
  { en: "Choi", ko: "최" },
  { en: "Jung", ko: "정" },
  { en: "Kang", ko: "강" },
  { en: "Cho", ko: "조" },
  { en: "Yoon", ko: "윤" },
  { en: "Jang", ko: "장" },
  { en: "Lim", ko: "임" },
  { en: "Han", ko: "한" },
  { en: "Oh", ko: "오" },
];
const tasks = [
  { en: "Check-in", ko: "접수" },
  { en: "Fitting", ko: "피팅" },
  { en: "Recording", ko: "녹음" },
  { en: "Review", ko: "검토" },
  { en: "Shoot", ko: "촬영" },
  { en: "Consult", ko: "상담" },
  { en: "Setup", ko: "준비" },
  { en: "Wrap-up", ko: "마무리" },
];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeColumns(layout: "rooms" | "days"): ColumnDef[] {
  const roomIds = [...rooms.keys()];
  if (layout === "rooms") return roomIds.map((id) => ({ id, label: id }));
  return [...days.keys()].map((day) => ({
    id: day,
    label: day,
    children: roomIds.slice(0, 3).map((room) => ({ id: `${day}/${room}`, label: room })),
  }));
}

export function columnLabel(id: string, lang: Lang): string {
  const labelKo = days.get(id) ?? rooms.get(id);
  if (labelKo) return lang === "ko" ? labelKo : id;

  const separator = id.lastIndexOf("/");
  const day = id.slice(0, separator);
  const room = id.slice(separator + 1);
  const dayKo = days.get(day);
  const roomKo = rooms.get(room);
  if (!dayKo || !roomKo) return id;
  return lang === "ko" ? `${dayKo} / ${roomKo}` : `${day} / ${room}`;
}

export function localizeColumns(columns: readonly ColumnDef[], lang: Lang): ColumnDef[] {
  return columns.map((column) => ({
    ...column,
    label: columnLabel(column.label ?? column.id, lang),
    ...(column.children ? { children: localizeColumns(column.children, lang) } : {}),
  }));
}

export function makeQueueItems(columnIds: readonly string[]): QueueItem[] {
  const first = columnIds[0] ?? "Studio A";
  const second = columnIds[1] ?? first;
  return [
    { id: "queue-1", column: first, order: 0, duration: 20, title: { en: "All-day VIP hold", ko: "VIP 종일 확보" } },
    { id: "queue-2", column: first, order: 1, duration: 30, title: { en: "Walk-in consult", ko: "현장 방문 상담" } },
    { id: "queue-3", column: second, order: 0, duration: 20, title: { en: "Equipment check", ko: "장비 점검" } },
  ];
}

export function leafIds(defs: readonly ColumnDef[]): string[] {
  return defs.flatMap((d) => (d.children && d.children.length > 0 ? leafIds(d.children) : [d.id]));
}

export function makeBookings(columnIds: readonly string[], perColumn: number, nowMinutes: number, seed = 7): Booking[] {
  const rand = mulberry32(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)] as T;
  const bookings: Booking[] = [];
  let order = 0;
  for (const column of columnIds) {
    for (let i = 0; i < perColumn; i++) {
      const burst = rand() < 0.35;
      const slot = burst ? 18 + Math.floor(rand() * 4) * 3 : Math.floor(rand() * 54);
      const start = 9 * 60 + slot * 10;
      const duration = rand() < 0.15 ? 40 + Math.floor(rand() * 5) * 10 : 10 + Math.floor(rand() * 3) * 10;
      const end = Math.min(start + duration, 18 * 60);
      const status: Status = end <= nowMinutes ? "done" : start <= nowMinutes ? "in-progress" : "booked";
      const name = pick(names);
      const task = pick(tasks);
      bookings.push({
        id: `${column}#${i}`,
        column,
        start,
        end,
        order: order++,
        title: inBothLanguages((lang) => `${name[lang]} · ${task[lang]}`),
        status,
      });
    }
  }
  return bookings;
}

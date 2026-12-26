import { describe, expect, it } from "vitest";
import { type FindAvailableSlotsOptions, findAvailableSlots } from "./slots.js";
import { toMinutes } from "./time.js";
import type { ColumnDef, TimetableItem } from "./types.js";

const cols: ColumnDef[] = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];

const item = (partial: Partial<TimetableItem> & Pick<TimetableItem, "id" | "column">): TimetableItem => ({
  start: "10:00",
  end: "10:30",
  ...partial,
});

describe("findAvailableSlots", () => {
  it("returns non-overlapping slots in time-major order with labels", () => {
    const slots = findAvailableSlots({
      columns: cols,
      items: [],
      start: "09:00",
      end: "11:00",
      step: 30,
      duration: 60,
    });

    expect(slots).toEqual([
      { columnId: "a", start: 540, end: 600, startLabel: "09:00", endLabel: "10:00" },
      { columnId: "b", start: 540, end: 600, startLabel: "09:00", endLabel: "10:00" },
      { columnId: "a", start: 570, end: 630, startLabel: "09:30", endLabel: "10:30" },
      { columnId: "b", start: 570, end: 630, startLabel: "09:30", endLabel: "10:30" },
      { columnId: "a", start: 600, end: 660, startLabel: "10:00", endLabel: "11:00" },
      { columnId: "b", start: 600, end: 660, startLabel: "10:00", endLabel: "11:00" },
    ]);
  });

  it("respects existing item buffers by default and ignores them with includeBuffers: false", () => {
    const items = [item({ id: "x", column: "a", start: "10:00", end: "10:30", bufferBefore: 15, bufferAfter: 15 })];
    const base: FindAvailableSlotsOptions = {
      columns: [{ id: "a", label: "Room A" }],
      items,
      start: "09:00",
      end: "12:00",
      step: 30,
      duration: 30,
    };

    expect(findAvailableSlots(base).map((slot) => slot.start)).toEqual([540, 660, 690]);
    expect(findAvailableSlots({ ...base, includeBuffers: false }).map((slot) => slot.start)).toEqual([
      540, 570, 630, 660, 690,
    ]);
  });

  it("applies requestBufferBefore and requestBufferAfter to conflict checks", () => {
    const base: FindAvailableSlotsOptions = {
      columns: [{ id: "a", label: "Room A" }],
      items: [item({ id: "x", column: "a", start: "10:00", end: "11:00" })],
      start: "09:00",
      end: "12:00",
      step: 30,
      duration: 30,
    };

    const starts = (options: Partial<FindAvailableSlotsOptions>) =>
      findAvailableSlots({ ...base, ...options }).map((slot) => slot.start);

    expect(starts({})).toEqual([540, 570, 660, 690]);
    expect(starts({ requestBufferBefore: 15, requestBufferAfter: 15 })).toEqual([540, 690]);
    expect(starts({ requestBufferBefore: 15 })).toEqual([540, 570, 690]);
    expect(starts({ requestBufferAfter: 15 })).toEqual([540, 660, 690]);
    expect(starts({ requestBufferBefore: -10, requestBufferAfter: Number.NaN })).toEqual([540, 570, 660, 690]);
  });

  it("blocks slots covered by blocked background ranges and honors disabled overrides", () => {
    const slots = findAvailableSlots({
      columns: cols,
      items: [],
      start: "09:00",
      end: "11:00",
      step: 30,
      duration: 30,
      backgroundRanges: [
        { column: "a", start: "10:00", end: "10:30", kind: "blocked" },
        { column: "b", start: "10:00", end: "10:30", kind: "break" },
        { column: "b", start: "09:00", end: "09:30", kind: "custom", disabled: true },
        { column: "b", start: "10:30", end: "11:00", kind: "blocked", disabled: false },
        { column: "a", start: "09:00", end: "09:00", kind: "blocked" },
      ],
    });

    expect(slots.map((slot) => `${slot.columnId}:${slot.start}`)).toEqual([
      "a:540",
      "a:570",
      "b:570",
      "b:600",
      "a:630",
      "b:630",
    ]);
  });

  it("supports custom blockedKinds", () => {
    const base: FindAvailableSlotsOptions = {
      columns: [{ id: "a", label: "Room A" }],
      items: [],
      start: "09:00",
      end: "10:00",
      step: 30,
      duration: 30,
      backgroundRanges: [{ start: "09:30", end: "10:00", kind: "break" }],
    };

    expect(findAvailableSlots(base).map((slot) => slot.start)).toEqual([540, 570]);
    expect(findAvailableSlots({ ...base, blockedKinds: ["break"] }).map((slot) => slot.start)).toEqual([540]);
  });

  it("handles overnight axes and column-scoped background ranges", () => {
    const slots = findAvailableSlots({
      columns: cols,
      items: [],
      start: "22:00",
      end: "02:00",
      step: 30,
      duration: 30,
      backgroundRanges: [
        { column: ["a", "missing"], start: "23:00", end: "01:00", kind: "blocked" },
        { column: "missing", start: "22:00", end: "23:00", kind: "blocked" },
        { start: "00:30", end: "01:00", kind: "blocked" },
      ],
    });

    expect(slots.filter((slot) => slot.columnId === "a").map((slot) => slot.start)).toEqual([1320, 1350, 1500, 1530]);
    expect(slots.filter((slot) => slot.columnId === "b").map((slot) => slot.start)).toEqual([
      1320, 1350, 1380, 1410, 1440, 1500, 1530,
    ]);
  });

  it("rejects slots whose requested interval touches a disabled cell", () => {
    const calls: [string, number][] = [];
    const slots = findAvailableSlots({
      columns: [{ id: "a", label: "Room A" }],
      items: [],
      start: "09:00",
      end: "11:00",
      step: 30,
      duration: 30,
      isCellDisabled: (column, rowMinutes) => {
        calls.push([column.label, rowMinutes]);
        return rowMinutes === 600;
      },
    });

    expect(slots.map((slot) => slot.start)).toEqual([540, 570, 630]);
    expect(calls).toEqual([
      ["Room A", 540],
      ["Room A", 570],
      ["Room A", 600],
      ["Room A", 630],
    ]);
  });

  it("includes request buffers when checking disabled cells", () => {
    const base: FindAvailableSlotsOptions = {
      columns: [{ id: "a", label: "Room A" }],
      items: [],
      start: "09:00",
      end: "11:00",
      step: 30,
      duration: 30,
      isCellDisabled: (_column, rowMinutes) => rowMinutes === 600,
    };

    expect(findAvailableSlots({ ...base, requestBufferAfter: 30 }).map((slot) => slot.start)).toEqual([540, 630]);
    expect(
      findAvailableSlots({
        ...base,
        requestBufferBefore: 15,
        isCellDisabled: (_column, rowMinutes) => rowMinutes === 540,
      }).map((slot) => slot.start),
    ).toEqual([600, 630]);
  });

  it("allows up to maxOverlap overlapping items and ignores zero-length items", () => {
    const base: FindAvailableSlotsOptions = {
      columns: [{ id: "a", label: "Room A" }],
      items: [
        item({ id: "long", column: "a", start: "10:00", end: "11:00" }),
        item({ id: "short", column: "a", start: "10:00", end: "10:30" }),
        item({ id: "zero", column: "a", start: "09:00", end: "09:00" }),
      ],
      start: "09:00",
      end: "11:00",
      step: 30,
      duration: 30,
    };

    const starts = (options: Partial<FindAvailableSlotsOptions>) =>
      findAvailableSlots({ ...base, ...options }).map((slot) => slot.start);

    expect(starts({})).toEqual([540, 570]);
    expect(starts({ maxOverlap: 1 })).toEqual([540, 570, 630]);
    expect(starts({ maxOverlap: 2 })).toEqual([540, 570, 600, 630]);
    expect(starts({ maxOverlap: Number.POSITIVE_INFINITY })).toEqual([540, 570, 600, 630]);
    expect(starts({ maxOverlap: Number.NaN })).toEqual([540, 570]);
    expect(starts({ maxOverlap: -1 })).toEqual([540, 570]);
  });

  it("filters by columnIds, ignores unknown columns, and skips items in unknown columns", () => {
    const columns: ColumnDef[] = [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
      { id: "c", label: "C" },
    ];
    const base: FindAvailableSlotsOptions = {
      columns,
      items: [item({ id: "unknown", column: "missing", start: "09:00", end: "10:00" })],
      start: "09:00",
      end: "10:00",
      step: 30,
      duration: 30,
    };

    expect(findAvailableSlots(base).map((slot) => `${slot.columnId}:${slot.start}`)).toEqual([
      "a:540",
      "b:540",
      "c:540",
      "a:570",
      "b:570",
      "c:570",
    ]);
    expect(
      findAvailableSlots({ ...base, columnIds: ["c", "a"] }).map((slot) => `${slot.columnId}:${slot.start}`),
    ).toEqual(["a:540", "c:540", "a:570", "c:570"]);
    expect(findAvailableSlots({ ...base, columnIds: ["missing"] })).toEqual([]);
    expect(findAvailableSlots({ ...base, columnIds: [] })).toEqual([]);
  });

  it("enforces the after lower bound, including on overnight axes", () => {
    const base: FindAvailableSlotsOptions = {
      columns: [{ id: "a", label: "A" }],
      items: [],
      start: "09:00",
      end: "11:00",
      step: 30,
      duration: 30,
    };
    const starts = (options: Partial<FindAvailableSlotsOptions>) =>
      findAvailableSlots({ ...base, ...options }).map((slot) => slot.start);

    expect(starts({ after: "10:00" })).toEqual([600, 630]);
    expect(starts({ after: "10:15" })).toEqual([630]);
    expect(starts({ after: "08:00" })).toEqual([540, 570, 600, 630]);
    expect(starts({ after: "12:00" })).toEqual([]);

    const overnight = findAvailableSlots({
      columns: [{ id: "a", label: "A" }],
      items: [],
      start: "22:00",
      end: "02:00",
      step: 30,
      duration: 30,
      after: "01:00",
    });
    expect(overnight.map((slot) => [slot.startLabel, slot.endLabel])).toEqual([
      ["01:00", "01:30"],
      ["01:30", "02:00"],
    ]);
  });

  it("limits the number of returned slots", () => {
    const base: FindAvailableSlotsOptions = {
      columns: cols,
      items: [],
      start: "09:00",
      end: "11:00",
      step: 30,
      duration: 30,
    };
    const keys = (options: Partial<FindAvailableSlotsOptions>) =>
      findAvailableSlots({ ...base, ...options }).map((slot) => `${slot.columnId}:${slot.start}`);

    expect(keys({ limit: 3 })).toEqual(["a:540", "b:540", "a:570"]);
    expect(keys({ limit: 1 })).toEqual(["a:540"]);
    expect(keys({ limit: 0 })).toEqual([]);
    expect(keys({ limit: -1 })).toEqual([]);
    expect(keys({ limit: Number.NaN })).toEqual([]);
    expect(keys({ limit: Number.POSITIVE_INFINITY })).toHaveLength(8);
  });

  it("rejects invalid durations, steps, and empty axes", () => {
    const base: FindAvailableSlotsOptions = {
      columns: cols,
      items: [],
      start: "09:00",
      end: "11:00",
      step: 30,
      duration: 30,
    };

    for (const duration of [0, -15, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => findAvailableSlots({ ...base, duration })).toThrow(RangeError);
    }
    for (const step of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => findAvailableSlots({ ...base, step })).toThrow(RangeError);
    }
    expect(() => findAvailableSlots({ ...base, start: "09:00", end: "09:00" })).toThrow(RangeError);
  });

  it("blocks slots around overnight items, including items starting after midnight", () => {
    const overnight = findAvailableSlots({
      columns: [{ id: "a", label: "A" }],
      items: [item({ id: "night", column: "a", start: "23:00", end: "01:00" })],
      start: "22:00",
      end: "02:00",
      step: 30,
      duration: 60,
    });
    expect(overnight.map((slot) => [slot.startLabel, slot.endLabel])).toEqual([
      ["22:00", "23:00"],
      ["01:00", "02:00"],
    ]);

    const afterMidnight = findAvailableSlots({
      columns: [{ id: "a", label: "A" }],
      items: [item({ id: "late", column: "a", start: "01:00", end: "02:00" })],
      start: "22:00",
      end: "02:00",
      step: 30,
      duration: 30,
    });
    expect(afterMidnight.map((slot) => slot.start)).toEqual([1320, 1350, 1380, 1410, 1440, 1470]);
  });

  it("uses custom parseTime and formatTime", () => {
    const slots = findAvailableSlots({
      columns: [{ id: "a", label: "A" }],
      items: [{ id: "x", column: "a", start: 10, end: 10.5 }],
      start: "09:00",
      end: "11:00",
      step: 30,
      duration: 30,
      parseTime: (input) => (typeof input === "number" ? input * 60 : toMinutes(input)),
      formatTime: (minutes) => `${minutes}min`,
    });

    expect(slots).toEqual([
      { columnId: "a", start: 540, end: 570, startLabel: "540min", endLabel: "570min" },
      { columnId: "a", start: 570, end: 600, startLabel: "570min", endLabel: "600min" },
      { columnId: "a", start: 630, end: 660, startLabel: "630min", endLabel: "660min" },
    ]);
  });
});

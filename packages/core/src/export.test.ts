import { describe, expect, it } from "vitest";
import { exportToCsv, exportToIcs } from "./export.js";
import { toMinutes } from "./time.js";
import type { ColumnDef, TimetableItem } from "./types.js";

const cols: ColumnDef[] = [{ id: "a", label: "Room A" }];

describe("exportToIcs", () => {
  it("exports a minimal VCALENDAR/VEVENT with CRLF line endings", () => {
    const ics = exportToIcs([{ id: "e1", column: "a", start: "09:00", end: "10:00" }], cols);

    expect(ics).toBe(
      [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//elastic-timetable//EN",
        "CALSCALE:GREGORIAN",
        "BEGIN:VEVENT",
        "UID:e1@elastic-timetable",
        "DTSTAMP:19700101T000000Z",
        "DTSTART:19700101T090000",
        "DTEND:19700101T100000",
        "SUMMARY:e1",
        "LOCATION:Room A",
        "END:VEVENT",
        "END:VCALENDAR",
      ].join("\r\n") + "\r\n",
    );
  });

  it("supports custom metadata, dates, buffers, and RFC 5545 text escaping", () => {
    const item: TimetableItem = {
      id: "e1",
      column: "a",
      start: "09:00",
      end: "10:30",
      bufferBefore: 15,
      bufferAfter: 30,
    };
    const options = {
      prodId: "-//ACME; Inc,//EN",
      date: "2026-12-01",
      getSummary: () => "Haircut",
      getDescription: () => "Line 1\nLine 2; with, comma \\ slash",
      getLocation: () => "Room, A; floor 2",
    };
    const ics = exportToIcs([item], cols, options);

    expect(ics).toContain("PRODID:-//ACME\\; Inc\\,//EN\r\n");
    expect(ics).toContain("DTSTART:20261201T090000\r\n");
    expect(ics).toContain("DTEND:20261201T103000\r\n");
    expect(ics).toContain("SUMMARY:Haircut\r\n");
    expect(ics).toContain("DESCRIPTION:Line 1\\nLine 2\\; with\\, comma \\\\ slash\r\n");
    expect(ics).toContain("LOCATION:Room\\, A\\; floor 2\r\n");
    expect(ics).toContain("X-ET-BUFFER-BEFORE:15\r\n");
    expect(ics).toContain("X-ET-BUFFER-AFTER:30\r\n");
    expect(ics.split("\r\n").every((line) => !line.includes("\n"))).toBe(true);

    const withoutBuffers = exportToIcs([item], cols, { ...options, includeBuffers: false });
    expect(withoutBuffers).not.toContain("X-ET-BUFFER-BEFORE");
    expect(withoutBuffers).not.toContain("X-ET-BUFFER-AFTER");

    const withoutInvalidBuffers = exportToIcs(
      [{ id: "e2", column: "a", start: "09:00", end: "10:00", bufferBefore: 0, bufferAfter: Number.NaN }],
      cols,
    );
    expect(withoutInvalidBuffers).not.toContain("X-ET-BUFFER-BEFORE");
    expect(withoutInvalidBuffers).not.toContain("X-ET-BUFFER-AFTER");
  });

  it("supports a per-column date function, overnight events, and fallback columns", () => {
    const seen: string[] = [];
    const ics = exportToIcs(
      [
        { id: "a1", column: "a", start: "23:00", end: "01:00" },
        { id: "b1", column: "b", start: "09:00", end: "09:00" },
        { id: "u1", column: "missing", start: "09:30:30", end: "10:00" },
        { id: "n1", column: "a", start: 1380, end: 1500 },
      ],
      [
        { id: "a", label: "Room A" },
        { id: "b", label: "Room B" },
      ],
      {
        date: (column) => {
          seen.push(column.id);
          if (column.id === "a") return "2026-12-31";
          if (column.id === "b") return "2026-01-01";
          return "2026-02-03";
        },
      },
    );

    expect(seen).toEqual(["a", "b", "missing", "a"]);
    expect(ics).toContain("UID:a1@elastic-timetable\r\n");
    expect(ics).toContain("DTSTART:20261231T230000\r\n");
    expect(ics).toContain("DTEND:20270101T010000\r\n");
    expect(ics).toContain("DTSTART:20260101T090000\r\n");
    expect(ics).not.toContain("DTEND:20260102T090000\r\n");
    expect(ics).toContain("UID:u1@elastic-timetable\r\n");
    expect(ics).toContain("DTSTART:20260203T093030\r\n");
    expect(ics).toContain("DTEND:20260203T100000\r\n");
    expect(ics).toContain("LOCATION:missing\r\n");
    expect(ics).toContain("UID:n1@elastic-timetable\r\n");
    expect(ics).toContain("DTSTART:20261231T230000\r\n");
    expect(ics).toContain("DTEND:20270101T010000\r\n");
  });

  it("omits empty optional fields and falls back to item ids", () => {
    const item: TimetableItem = { id: "e1", column: "a", start: "09:00", end: "10:00" };
    const empty = exportToIcs([item], cols, {
      getSummary: () => "",
      getDescription: () => "",
      getLocation: () => "",
    });
    expect(empty).not.toContain("SUMMARY:");
    expect(empty).not.toContain("DESCRIPTION:");
    expect(empty).not.toContain("LOCATION:");

    const fallback = exportToIcs([item], cols, { getSummary: () => undefined });
    expect(fallback).toContain("SUMMARY:e1\r\n");
  });

  it("uses custom parseTime", () => {
    const ics = exportToIcs([{ id: "e1", column: "a", start: 9, end: 10.5 }], cols, {
      parseTime: (input) => (typeof input === "number" ? input * 60 : toMinutes(input)),
    });
    expect(ics).toContain("DTSTART:19700101T090000\r\n");
    expect(ics).toContain("DTEND:19700101T103000\r\n");
  });

  it("throws RangeError for invalid dates", () => {
    const item: TimetableItem = { id: "e1", column: "a", start: "09:00", end: "10:00" };
    for (const date of ["2026/01/01", "2026-13-01", "2026-02-30"]) {
      expect(() => exportToIcs([item], cols, { date })).toThrow(RangeError);
    }
    expect(() => exportToIcs([item], cols, { date: () => "bad" })).toThrow(RangeError);
  });

  it("supports custom UIDs and normalizes overnight axis times", () => {
    const ics = exportToIcs([{ id: "e1", column: "a", start: "01:00", end: "02:00" }], cols, {
      date: "2026-12-01",
      axisStart: "22:00",
      axisEnd: "06:00",
      getUid: (_item, column, startDate) => `custom-${column.id}-${startDate},1`,
    });
    expect(ics).toContain("UID:custom-a-20261202\\,1\r\n");
    expect(ics).toContain("DTSTART:20261202T010000\r\n");
    expect(ics).toContain("DTEND:20261202T020000\r\n");
  });

  it("strips disallowed controls and folds UTF-8 lines to at most 75 octets", () => {
    const ics = exportToIcs([{ id: "e1", column: "a", start: "09:00", end: "10:00" }], cols, {
      getSummary: () => `${"한글🙂".repeat(30)}\u0001tail`,
    });
    expect(ics).not.toContain("\u0001");
    for (const line of ics.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(ics).toContain("\r\n ");
  });

  it("omits DTEND for zero-duration events", () => {
    const ics = exportToIcs([{ id: "same", column: "a", start: "09:00", end: "09:00" }], cols);
    expect(ics).toContain("DTSTART:19700101T090000\r\n");
    expect(ics).not.toContain("DTEND:");
  });
});

describe("exportToCsv", () => {
  it("exports header and rows with defaults and CRLF line endings", () => {
    const csv = exportToCsv(
      [
        {
          id: "e1",
          column: "a",
          start: "09:00",
          end: "10:30",
          bufferBefore: 15,
          bufferAfter: 5,
          groupId: "g1",
          order: 2,
        },
        { id: "e2", column: "a", start: "09:00", end: "10:00" },
      ],
      cols,
    );

    expect(csv).toBe(
      [
        "id,columnId,column,start,end,duration,bufferBefore,bufferAfter,groupId,order",
        "e1,a,Room A,09:00,10:30,90,15,5,g1,2",
        "e2,a,Room A,09:00,10:00,60,,,,",
      ].join("\r\n"),
    );
  });

  it("escapes RFC 4180 fields and supports extraColumns via value and getValue", () => {
    const csv = exportToCsv(
      [{ id: 'x,"y"', column: "a", start: "09:00", end: "10:00", groupId: "g,1", order: 3 }],
      [{ id: "a", label: 'Room, "A"' }],
      {
        extraColumns: [
          { header: "title", value: (_item, column) => `at ${column.label}` },
          { header: "note", getValue: (item) => `id=${item.id}` },
          { header: "empty", value: () => undefined },
          { header: "num", value: () => 42 },
          { header: "flag", value: () => true },
          { header: "nil", value: () => null },
          { header: "none" },
          { header: "quoted,header", value: () => 'a,b"c' },
          { header: "lines", value: () => "one\ntwo" },
        ],
      },
    );

    const [header, row] = csv.split("\r\n");
    expect(header).toBe(
      'id,columnId,column,start,end,duration,bufferBefore,bufferAfter,groupId,order,title,note,empty,num,flag,nil,none,"quoted,header",lines',
    );
    expect(row).toBe(
      '"x,""y""",a,"Room, ""A""",09:00,10:00,60,,,"g,1",3,"at Room, ""A""","id=x,""y""",,42,true,,,"a,b""c","one\ntwo"',
    );
  });

  it("optionally adds a UTF-8 BOM", () => {
    const item: TimetableItem = { id: "e1", column: "a", start: "09:00", end: "10:00" };
    expect(exportToCsv([item], cols, { bom: true })).toBe(
      "\uFEFFid,columnId,column,start,end,duration,bufferBefore,bufferAfter,groupId,order\r\ne1,a,Room A,09:00,10:00,60,,,,",
    );
    expect(exportToCsv([item], cols).startsWith("id,")).toBe(true);
  });

  it("handles overnight items, fallback columns, and custom parseTime/formatTime", () => {
    const csv = exportToCsv(
      [
        { id: "night", column: "a", start: "23:00", end: "01:00" },
        { id: "same", column: "a", start: "09:00", end: "09:00" },
        { id: "missing", column: "nope", start: 10, end: 11 },
      ],
      cols,
      {
        parseTime: (input) => (typeof input === "number" ? input * 60 : toMinutes(input)),
        formatTime: (minutes) => `${minutes}m`,
      },
    );

    expect(csv).toBe(
      [
        "id,columnId,column,start,end,duration,bufferBefore,bufferAfter,groupId,order",
        "night,a,Room A,1380m,1500m,120,,,,",
        "same,a,Room A,540m,540m,0,,,,",
        "missing,nope,nope,600m,660m,60,,,,",
      ].join("\r\n"),
    );
  });

  it("exports only the header when there are no items", () => {
    expect(exportToCsv([], cols)).toBe("id,columnId,column,start,end,duration,bufferBefore,bufferAfter,groupId,order");
  });

  it("sanitizes formula strings in headers and rows while preserving negative numbers", () => {
    const csv = exportToCsv([{ id: "=SUM(A1:A2)", column: "a", start: "09:00", end: "10:00" }], cols, {
      extraColumns: [
        { header: "=header", value: () => "+formula" },
        { header: "negative", value: () => -42 },
        { header: "tab", value: () => "\tcmd" },
        { header: "carriage", value: () => "\rcmd" },
      ],
    });
    expect(csv).toContain("'=SUM(A1:A2)");
    expect(csv.split("\r\n")[0]).toContain("'=header");
    expect(csv.split("\r\n")[1]).toContain("'+formula,-42,'\tcmd,\"'\rcmd\"");
  });

  it("allows formula strings when sanitizeFormulas is false", () => {
    const csv = exportToCsv([{ id: "=SUM(A1:A2)", column: "a", start: "09:00", end: "10:00" }], cols, {
      sanitizeFormulas: false,
      extraColumns: [{ header: "=header", value: () => "@formula" }],
    });
    expect(csv).toContain("=header");
    expect(csv).toContain("=SUM(A1:A2)");
    expect(csv).toContain("@formula");
  });

  it("normalizes item times relative to an overnight axis and keeps same times at zero duration", () => {
    const csv = exportToCsv(
      [
        { id: "early", column: "a", start: "01:00", end: "02:00" },
        { id: "same", column: "a", start: "23:00", end: "23:00" },
      ],
      cols,
      { axisStart: "22:00", axisEnd: "06:00" },
    );
    expect(csv).toContain("early,a,Room A,01:00,02:00,60,,,,");
    expect(csv).toContain("same,a,Room A,23:00,23:00,0,,,,");
  });
});

import { flattenColumns } from "./columns.js";
import { formatMinutes, toMinutes } from "./time.js";
import type { ColumnDef, LeafColumn, TimeInput, TimetableItem } from "./types.js";

const MINUTES_PER_DAY = 24 * 60;
const SECONDS_PER_DAY = MINUTES_PER_DAY * 60;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface ExportIcsOptions<T extends TimetableItem = TimetableItem> {
  readonly prodId?: string;
  readonly date?: string | ((column: LeafColumn) => string);
  readonly getSummary?: (item: T, column: LeafColumn) => string | undefined;
  readonly getDescription?: (item: T, column: LeafColumn) => string | undefined;
  readonly getLocation?: (item: T, column: LeafColumn) => string | undefined;
  readonly includeBuffers?: boolean;
  readonly parseTime?: (input: TimeInput) => number;
}

export type CsvCellValue = string | number | boolean | null | undefined;

export interface CsvExtraColumn<T extends TimetableItem = TimetableItem> {
  readonly header: string;
  readonly value?: (item: T, column: LeafColumn) => CsvCellValue;
  readonly getValue?: (item: T, column: LeafColumn) => CsvCellValue;
  readonly get?: (item: T, column: LeafColumn) => CsvCellValue;
}

export interface ExportCsvOptions<T extends TimetableItem = TimetableItem> {
  readonly bom?: boolean;
  readonly extraColumns?: readonly CsvExtraColumn<T>[];
  readonly parseTime?: (input: TimeInput) => number;
  readonly formatTime?: (minutes: number) => string;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function parseIcsDate(input: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
  if (!match) throw new RangeError(`Invalid date: "${input}"`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const date = new Date(ms);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new RangeError(`Invalid date: "${input}"`);
  }
  return ms;
}

function formatIcsDate(ms: number): string {
  const date = new Date(ms);
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

function splitIcsTime(minutes: number): { dayOffset: number; time: string } {
  const totalSeconds = Math.round(minutes * 60);
  const dayOffset = Math.floor(totalSeconds / SECONDS_PER_DAY);
  const seconds = totalSeconds - dayOffset * SECONDS_PER_DAY;
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return { dayOffset, time: `${pad(hours)}${pad(mins)}${pad(secs)}` };
}

function fallbackColumn(id: string): LeafColumn {
  return { id, label: id, index: -1, path: [], pathLabels: [] };
}

function positiveBuffer(value: number | undefined): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
}

/** Serializes timetable items to an RFC 5545 iCalendar (`VCALENDAR`) string. */
export function exportToIcs<T extends TimetableItem>(
  items: readonly T[],
  columns: readonly ColumnDef[],
  options: ExportIcsOptions<T> = {},
): string {
  const parseTime = options.parseTime ?? toMinutes;
  const { leaves } = flattenColumns(columns);
  const columnById = new Map(leaves.map((column) => [column.id, column]));
  const prodId = options.prodId ?? "-//elastic-timetable//EN";
  const dateOption = options.date ?? "1970-01-01";
  const staticDate = typeof dateOption === "function" ? undefined : parseIcsDate(dateOption);
  const includeBuffers = options.includeBuffers ?? true;

  const lines: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:${escapeIcsText(prodId)}`, "CALSCALE:GREGORIAN"];

  for (const item of items) {
    const column = columnById.get(item.column) ?? fallbackColumn(item.column);
    const baseMs = staticDate ?? parseIcsDate(typeof dateOption === "function" ? dateOption(column) : dateOption);
    const start = parseTime(item.start);
    let end = parseTime(item.end);
    if (end <= start) end += MINUTES_PER_DAY;
    const startTime = splitIcsTime(start);
    const endTime = splitIcsTime(end);
    const startDate = formatIcsDate(baseMs + startTime.dayOffset * DAY_MS);
    const endDate = formatIcsDate(baseMs + endTime.dayOffset * DAY_MS);
    const summary = options.getSummary?.(item, column) ?? item.id;
    const description = options.getDescription?.(item, column);
    const location = options.getLocation ? options.getLocation(item, column) : column.label;

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${escapeIcsText(item.id)}@elastic-timetable`);
    lines.push("DTSTAMP:19700101T000000Z");
    lines.push(`DTSTART:${startDate}T${startTime.time}`);
    lines.push(`DTEND:${endDate}T${endTime.time}`);
    if (summary !== "") lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    if (description) lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
    if (location) lines.push(`LOCATION:${escapeIcsText(location)}`);
    if (includeBuffers) {
      const bufferBefore = positiveBuffer(item.bufferBefore);
      const bufferAfter = positiveBuffer(item.bufferAfter);
      if (bufferBefore !== undefined) lines.push(`X-ET-BUFFER-BEFORE:${bufferBefore}`);
      if (bufferAfter !== undefined) lines.push(`X-ET-BUFFER-AFTER:${bufferAfter}`);
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

function escapeCsvField(value: CsvCellValue): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Serializes timetable items to RFC 4180 CSV with CRLF line endings. */
export function exportToCsv<T extends TimetableItem>(
  items: readonly T[],
  columns: readonly ColumnDef[],
  options: ExportCsvOptions<T> = {},
): string {
  const parseTime = options.parseTime ?? toMinutes;
  const formatTime = options.formatTime ?? formatMinutes;
  const { leaves } = flattenColumns(columns);
  const columnById = new Map(leaves.map((column) => [column.id, column]));
  const extraColumns = options.extraColumns ?? [];

  const header: CsvCellValue[] = [
    "id",
    "columnId",
    "column",
    "start",
    "end",
    "duration",
    "bufferBefore",
    "bufferAfter",
    "groupId",
    "order",
    ...extraColumns.map((column) => column.header),
  ];
  const lines: string[] = [header.map(escapeCsvField).join(",")];

  for (const item of items) {
    const column = columnById.get(item.column) ?? fallbackColumn(item.column);
    const start = parseTime(item.start);
    let end = parseTime(item.end);
    if (end <= start) end += MINUTES_PER_DAY;
    const row: CsvCellValue[] = [
      item.id,
      item.column,
      column.label,
      formatTime(start),
      formatTime(end),
      end - start,
      item.bufferBefore ?? "",
      item.bufferAfter ?? "",
      item.groupId ?? "",
      item.order ?? "",
      ...extraColumns.map((extra) => (extra.value ?? extra.getValue ?? extra.get)?.(item, column)),
    ];
    lines.push(row.map(escapeCsvField).join(","));
  }

  return `${options.bom ? "\uFEFF" : ""}${lines.join("\r\n")}`;
}

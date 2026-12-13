// Automated accessibility checks (axe-core) on the rendered table in a real browser, in every mode that
// changes the markup: read-only table, interactive grid, nested headers, virtualized.
import type { ColumnDef, TimetableItem } from "@elastic-timetable/core";
import axe from "axe-core";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { ElasticTimetable } from "./ElasticTimetable.js";

const nested: ColumnDef[] = [
  {
    id: "d1",
    label: "Mon",
    children: [
      { id: "a", label: "Room A" },
      { id: "b", label: "Room B" },
    ],
  },
  {
    id: "d2",
    label: "Tue",
    children: [
      { id: "c", label: "Room A" },
      { id: "d", label: "Room B" },
    ],
  },
];
const items: (TimetableItem & { title: string })[] = [
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2 },
  { id: "3", column: "c", start: "23:30", end: "00:30", title: "Night shift" },
];

async function violations(ui: ReactNode) {
  await render(<main>{ui}</main>);
  const result = await axe.run(document.querySelector(".et") as HTMLElement, {
    // Includes colour contrast of the default theme (light, as the test browser does not prefer dark).
    rules: { "color-contrast": { enabled: true } },
  });
  return result.violations.map(
    (v) =>
      `${v.id}: ${v.nodes.length} × ${v.help} ${v.nodes.map((n) => n.html + (n.any[0]?.message ?? "")).join(" | ")}`,
  );
}

afterEach(() => cleanup());

describe("accessibility (axe-core)", () => {
  const base = { items, columns: nested, start: "09:00", end: "12:00", step: 10 } as const;

  it("read-only table", async () => {
    expect(await violations(<ElasticTimetable {...base} now="09:15" />)).toEqual([]);
  });

  it("interactive grid with clickable cells and cards", async () => {
    expect(await violations(<ElasticTimetable {...base} onCellClick={() => {}} onItemClick={() => {}} />)).toEqual([]);
  });

  it("grid with only clickable cards (empty cells take focus)", async () => {
    expect(await violations(<ElasticTimetable {...base} onItemClick={() => {}} />)).toEqual([]);
  });

  it("repeat mode", async () => {
    expect(await violations(<ElasticTimetable {...base} mode="repeat" />)).toEqual([]);
  });

  it("virtualized table", async () => {
    const columns: ColumnDef[] = Array.from({ length: 40 }, (_, i) => ({ id: `c${i}`, label: `Col ${i}` }));
    expect(
      await violations(
        <div style={{ height: 300, overflow: "auto" }}>
          <ElasticTimetable
            items={[{ id: "x", column: "c0", start: "00:00", end: "01:00", title: "Long" }]}
            columns={columns}
            start="00:00"
            end="24:00"
            step={5}
            onCellClick={() => {}}
          />
        </div>,
      ),
    ).toEqual([]);
  });
});

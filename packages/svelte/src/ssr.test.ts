import type { ColumnDef, TimetableItem } from "@blueheart0/elastic-timetable";
import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import { ElasticTimetable } from "./index.js";

describe("Svelte ElasticTimetable SSR", () => {
  it("renders table semantics, headers, time labels, and cards on the server", () => {
    const columns: ColumnDef[] = [
      { id: "a", label: "Room A" },
      { id: "b", label: "Room B" },
    ];
    const items: (TimetableItem & { title: string })[] = [
      { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Consult" },
      { id: "2", column: "b", start: "09:10", end: "09:20", title: "Lee · Review" },
    ];
    const { body } = render(ElasticTimetable, {
      props: {
        items,
        columns,
        start: "09:00",
        end: "10:00",
        step: 10,
        now: "09:15",
        "aria-label": "Clinic schedule",
      },
    });
    expect(body).toContain('role="table"');
    expect(body).toContain('aria-label="Clinic schedule"');
    expect(body).toContain("Room A");
    expect(body).toContain("Kim · Consult");
    expect(body).toContain("09:00");
    expect(body).toContain("et-time--now");
  });
});

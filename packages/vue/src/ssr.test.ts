import type { ColumnDef, TimetableItem } from "@blueheart0/elastic-timetable";
import { describe, expect, it } from "vitest";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { ElasticTimetable } from "./ElasticTimetable.js";

describe("Vue ElasticTimetable SSR", () => {
  it("renders table semantics, headers, time labels, and cards on the server", async () => {
    const columns: ColumnDef[] = [
      { id: "a", label: "Room A" },
      { id: "b", label: "Room B" },
    ];
    const items: (TimetableItem & { title: string })[] = [
      { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Consult" },
      { id: "2", column: "b", start: "09:10", end: "09:20", title: "Lee · Review" },
    ];
    const app = createSSRApp({
      render: () =>
        h(ElasticTimetable, {
          items,
          columns,
          start: "09:00",
          end: "10:00",
          step: 10,
          now: "09:15",
          "aria-label": "Clinic schedule",
        }),
    });
    const html = await renderToString(app);
    expect(html).toContain('role="table"');
    expect(html).toContain('aria-label="Clinic schedule"');
    expect(html).toContain("Room A");
    expect(html).toContain("Kim · Consult");
    expect(html).toContain("09:00");
    expect(html).toContain("et-time--now");
  });
});

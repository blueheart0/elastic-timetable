// Pinned start/end columns, sticky footer summary, header stats, RTL, and accessibility in real Chromium.

import type { ColumnDef, ElasticTimetableHandle, TimetableItem } from "@blueheart0/elastic-timetable";
import axe from "axe-core";
import { createRef } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { ElasticTimetable } from "./ElasticTimetable.js";

interface Booking extends TimetableItem {
  readonly title: string;
}

const columns: ColumnDef[] = [
  { id: "c0", label: "Pinned Start", pinned: "start", width: 140 },
  { id: "c1", label: "Room 1", width: 160 },
  { id: "c2", label: "Room 2", width: 160 },
  { id: "c3", label: "Room 3", width: 160 },
  { id: "c4", label: "Room 4", width: 160 },
  { id: "c5", label: "Pinned End", pinned: "end", width: 140 },
];

const items: Booking[] = [
  { id: "s1", column: "c0", start: "09:00", end: "10:00", title: "Start Span" },
  { id: "m1", column: "c2", start: "09:30", end: "10:00", title: "Middle" },
  { id: "e1", column: "c5", start: "09:00", end: "09:30", title: "End Span" },
];

const settle = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

afterEach(() => {
  cleanup();
});

describe("pinned columns and column footer", () => {
  it("keeps pinned start/end headers, cells, bars, and footer cells sticky on horizontal scroll", async () => {
    const ref = createRef<ElasticTimetableHandle>();
    render(
      <div className="scroller" style={{ width: 500, height: 320, overflow: "auto" }}>
        <ElasticTimetable
          ref={ref}
          items={items}
          columns={columns}
          start="09:00"
          end="11:00"
          step={30}
          columnFooterLabel="Total"
          renderColumnFooter={(col, meta) => (
            <span data-footer-summary={col.id}>
              {meta.itemCount}/{meta.totalMinutes}m/{Math.round(meta.occupancy * 100)}%
            </span>
          )}
        />
      </div>,
    );
    await settle();

    const root = document.querySelector(".et") as HTMLElement;
    const scroller = document.querySelector(".scroller") as HTMLElement;
    expect(root.getAttribute("aria-rowcount")).toBe("6"); // 1 header + 4 body + 1 footer
    expect(document.querySelector(".et-footer-label")?.textContent).toBe("Total");
    expect(document.querySelector('[data-footer-summary="c0"]')?.textContent).toBe("1/60m/50%");
    expect(document.querySelector('[data-footer-summary="c5"]')?.textContent).toBe("1/30m/25%");
    expect(document.querySelector('[data-footer-summary="c1"]')?.textContent).toBe("0/0m/0%");

    const startHeader = document.querySelector('.et-header[data-column="c0"]') as HTMLElement;
    const endHeader = document.querySelector('.et-header[data-column="c5"]') as HTMLElement;
    const startCell = document.querySelector('.et-cell[data-column="c0"][data-row="0"]') as HTMLElement;
    const endCell = document.querySelector('.et-cell[data-column="c5"][data-row="0"]') as HTMLElement;
    const startFooter = document.querySelector('.et-footer-cell[data-footer-column="c0"]') as HTMLElement;
    const endFooter = document.querySelector('.et-footer-cell[data-footer-column="c5"]') as HTMLElement;
    const startBar = document.querySelector('.et-bar[data-item="s1"]') as HTMLElement;

    expect(startHeader.classList.contains("et-col--pinned-start-edge")).toBe(true);
    expect(endHeader.classList.contains("et-col--pinned-end-edge")).toBe(true);
    expect(startBar.classList.contains("et-bar--pinned-start")).toBe(true);

    const before = {
      startHeader: startHeader.getBoundingClientRect().left,
      endHeader: endHeader.getBoundingClientRect().right,
      startCell: startCell.getBoundingClientRect().left,
      endCell: endCell.getBoundingClientRect().right,
      startFooter: startFooter.getBoundingClientRect().left,
      endFooter: endFooter.getBoundingClientRect().right,
      startBar: startBar.getBoundingClientRect().left,
    };

    scroller.scrollLeft = 260;
    await settle();

    expect(Math.abs(startHeader.getBoundingClientRect().left - before.startHeader)).toBeLessThanOrEqual(2);
    expect(Math.abs(endHeader.getBoundingClientRect().right - before.endHeader)).toBeLessThanOrEqual(2);
    expect(Math.abs(startCell.getBoundingClientRect().left - before.startCell)).toBeLessThanOrEqual(2);
    expect(Math.abs(endCell.getBoundingClientRect().right - before.endCell)).toBeLessThanOrEqual(2);
    expect(Math.abs(startFooter.getBoundingClientRect().left - before.startFooter)).toBeLessThanOrEqual(2);
    expect(Math.abs(endFooter.getBoundingClientRect().right - before.endFooter)).toBeLessThanOrEqual(2);
    expect(Math.abs(startBar.getBoundingClientRect().left - before.startBar)).toBeLessThanOrEqual(2);

    // scrollToColumn on pinned column returns true without crashing.
    expect(ref.current?.scrollToColumn("c0")).toBe(true);
    expect(ref.current?.scrollToColumn("c5")).toBe(true);
    expect(ref.current?.scrollToColumn("c3", { inline: "start" })).toBe(true);
    await settle();

    const a11y = await axe.run(root, { rules: { "color-contrast": { enabled: false } } });
    expect(a11y.violations).toEqual([]);
  });

  it("keeps pinned columns mounted during horizontal virtualization", async () => {
    const manyCols: ColumnDef[] = [
      { id: "pin-s", label: "Start", pinned: "start", width: 120 },
      ...Array.from({ length: 18 }, (_, i) => ({ id: `m${i}`, label: `Col ${i}`, width: 150 })),
      { id: "pin-e", label: "End", pinned: "end", width: 120 },
    ];
    render(
      <div className="scroller" style={{ width: 640, height: 320, overflow: "auto" }}>
        <ElasticTimetable
          items={[
            { id: "ps", column: "pin-s", start: "09:00", end: "10:00", title: "Pinned Start Bar" },
            { id: "pe", column: "pin-e", start: "09:00", end: "10:00", title: "Pinned End Bar" },
          ]}
          columns={manyCols}
          start="09:00"
          end="12:00"
          step={30}
          virtualize={true}
        />
      </div>,
    );
    await settle();

    const scroller = document.querySelector(".scroller") as HTMLElement;
    scroller.scrollLeft = 1000;
    await settle();
    await settle();

    expect(document.querySelector('.et-cell[data-column="pin-s"][data-row="0"]')).not.toBeNull();
    expect(document.querySelector('.et-cell[data-column="pin-e"][data-row="0"]')).not.toBeNull();
    expect(document.querySelector('.et-bar[data-item="ps"]')).not.toBeNull();
    expect(document.querySelector('.et-bar[data-item="pe"]')).not.toBeNull();
  });

  it("mirrors pinned start/end edges in RTL", async () => {
    render(
      <div dir="rtl" className="scroller" style={{ width: 500, height: 300, overflow: "auto" }}>
        <ElasticTimetable
          items={items}
          columns={columns}
          start="09:00"
          end="10:30"
          step={30}
          renderColumnFooter={(col, meta) => `${col.id}:${meta.itemCount}`}
        />
      </div>,
    );
    await settle();

    const startHeader = document.querySelector('.et-header[data-column="c0"]') as HTMLElement;
    const endHeader = document.querySelector('.et-header[data-column="c5"]') as HTMLElement;
    expect(startHeader.getBoundingClientRect().right).toBeGreaterThan(endHeader.getBoundingClientRect().right);
    expect(document.querySelector(".et-footer-label .et-sr-only")?.textContent).toBe("Summary");
  });
});

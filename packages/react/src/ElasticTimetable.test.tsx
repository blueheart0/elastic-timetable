import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ElasticTimetable } from "./ElasticTimetable.js";

const items = [
  { id: "a1", column: "a", start: "09:00", end: "09:30", title: "Long", order: 1 },
  { id: "a2", column: "a", start: "09:00", end: "09:10", title: "Short", order: 2 },
  { id: "b1", column: "b", start: "09:10", end: "09:20", title: "Other" },
];

const render = (extra: Partial<Parameters<typeof ElasticTimetable>[0]> = {}) =>
  renderToStaticMarkup(
    <ElasticTimetable
      items={items}
      columns={[
        { id: "a", label: "Room A" },
        { id: "b", label: "Room B" },
      ]}
      start="09:00"
      end="10:00"
      step={10}
      {...extra}
    />,
  );

describe("ElasticTimetable", () => {
  it("renders a table with headers, time labels and cards", () => {
    const html = render();
    expect(html).toContain('role="table"');
    expect(html).toContain("Room A");
    expect(html).toContain("09:00");
    expect(html).toContain("09:50");
    expect(html).toContain(">Long<");
    expect(html).toContain(">Other<");
  });

  it("stacks concurrent items in the same cell in order", () => {
    const html = render();
    const cell = html.match(/data-column="a" data-row="0"[^>]*>(.*?)<\/div><div role="cell"/)?.[1] ?? "";
    expect(cell.indexOf("Long")).toBeGreaterThan(-1);
    expect(cell.indexOf("Long")).toBeLessThan(cell.indexOf("Short"));
  });

  it("passes the row's line count to every cell in that row", () => {
    const html = render();
    const row0 = [...html.matchAll(/data-column="[^"]*" data-row="0" style="([^"]*)"/g)].map((m) => m[1]);
    expect(row0).toHaveLength(2);
    expect(row0.every((s) => s?.includes("--et-lines:2"))).toBe(true);
  });

  it("draws a duration bar in start mode and repeats cards in repeat mode", () => {
    expect(render()).toContain('class="et-bar"');
    const repeated = render({ mode: "repeat" });
    expect(repeated).not.toContain('class="et-bar"');
    expect(repeated.match(/data-item="a1"/g)).toHaveLength(3);
  });

  it("adds itemClassName to an item's cards and duration bar", () => {
    const kind = (item: { id: string }) => (item.id === "a1" ? "kind-long" : undefined);
    const start = render({ itemClassName: kind });
    expect(start).toContain('class="et-card kind-long" data-item="a1"');
    expect(start).toContain('class="et-card" data-item="a2"');
    expect(start).toContain('class="et-bar kind-long"');
    const repeat = render({ itemClassName: kind, mode: "repeat" });
    expect(repeat.match(/class="et-card( et-card--continue[sd])* kind-long"/g)).toHaveLength(3);
  });

  it("highlights the current row", () => {
    expect(render({ now: "09:15" })).toMatch(/class="et-cell et-cell--now"[^>]*data-row="1"/);
  });

  it("highlights the current row after midnight on an axis past midnight", () => {
    const html = render({ items: [], start: "22:00", end: "02:00", step: 60, now: "01:00" });
    expect(html).toMatch(/class="et-cell et-cell--now"[^>]*data-row="3"/);
  });

  it("gives screen readers the time range without hiding the card's own content", () => {
    const html = render();
    expect(html).toContain('<span class="et-sr-only">09:00–09:30 </span>Long');
    expect(html).not.toMatch(/class="et-card[^"]*"[^>]*aria-label=/);
  });

  it("uses real buttons only when items or cells are clickable", () => {
    expect(render()).not.toContain("<button");
    const clickable = render({ onItemClick: () => {}, onCellClick: () => {} });
    expect(clickable).toMatch(/<button type="button" class="et-card"[^>]*data-item="a1"/);
    expect(clickable).toMatch(/<button type="button" class="et-cell-hit" aria-label="Room B, 09:10"/);
  });

  it("becomes a grid with a single tab stop when anything is clickable", () => {
    expect(render()).toContain('role="table"');
    expect(render()).not.toContain("tabindex");
    const html = render({ onItemClick: () => {}, onCellClick: () => {} });
    expect(html).toContain('role="grid"');
    expect(html).toContain('role="gridcell"');
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    // The first cell's own button is the tab stop; its cards follow it in the arrow-key order.
    expect(html).toMatch(/class="et-cell-hit" aria-label="Room A, 09:00" tabindex="0" data-et-pos="0:0:0"/);
    expect(html).toMatch(/data-item="a1"[^>]*tabindex="-1" data-et-pos="0:0:1"/);
  });

  it("starts the tab stop at the current row", () => {
    const html = render({ onCellClick: () => {}, now: "09:25" });
    expect(html).toMatch(/aria-label="Room A, 09:20" tabindex="0" data-et-pos="2:0:0"/);
  });

  it("focuses an empty cell itself when only cards are clickable", () => {
    const html = render({ onItemClick: () => {}, now: "09:50" });
    expect(html).toMatch(/role="gridcell"[^>]*tabindex="0" data-et-pos="5:0:0"/);
  });

  it("names cell buttons with their group labels, or with getCellLabel", () => {
    const nested = renderToStaticMarkup(
      <ElasticTimetable
        items={[]}
        columns={[{ id: "d1", label: "Mon", children: [{ id: "a", label: "Room A" }] }]}
        start="09:00"
        end="09:10"
        step={10}
        onCellClick={() => {}}
      />,
    );
    expect(nested).toContain('aria-label="Mon, Room A, 09:00"');
    const custom = render({ onCellClick: () => {}, getCellLabel: (cell, column) => `${column.label} ${cell.row}행` });
    expect(custom).toContain('aria-label="Room A 0행"');
  });

  it("renders every row and column unless virtualized", () => {
    expect(render().match(/role="cell"/g)).toHaveLength(12);
    expect(render()).not.toContain("et--virtual");
  });

  describe("virtualize", () => {
    const many = (rows: number, cols: number) =>
      renderToStaticMarkup(
        <ElasticTimetable
          items={[]}
          columns={Array.from({ length: cols }, (_, i) => ({ id: `c${i}` }))}
          start={0}
          end={rows * 10}
          step={10}
        />,
      );

    it("turns on by itself for large tables and renders only the first rows and columns", () => {
      const small = many(100, 14); // 1,400 cells
      expect(small).not.toContain("et--virtual");
      expect(small.match(/role="cell"/g)).toHaveLength(1400);

      const large = many(200, 30); // 6,000 cells
      expect(large).toContain("et--virtual");
      expect(large.match(/role="cell"/g)).toHaveLength(40 * 16);
      // Every row keeps a grid track; rows not rendered get a size computed from their lines.
      expect(large).toContain("repeat(40, auto) repeat(160, calc(1 * var(--_et-line-height)");
      // Structure stays announced for the whole table.
      expect(large).toContain('aria-rowcount="201"');
      expect(large).toContain('aria-colindex="2"');
    });

    it("can be forced on or off", () => {
      expect(render({ virtualize: true })).toContain("et--virtual");
      const off = renderToStaticMarkup(
        <ElasticTimetable
          virtualize={false}
          items={[]}
          columns={Array.from({ length: 30 }, (_, i) => ({ id: `c${i}` }))}
          start={0}
          end={2000}
          step={10}
        />,
      );
      expect(off).not.toContain("et--virtual");
      expect(off.match(/role="cell"/g)).toHaveLength(6000);
    });

    it("leaves the find-in-page text out of the first render", () => {
      // It is added in a background render after mount, so it never delays the first paint.
      expect(many(200, 30)).not.toContain("et-find");
    });

    it("follows a custom threshold", () => {
      expect(render({ virtualizeThreshold: 12 })).toContain("et--virtual");
      expect(render({ virtualizeThreshold: 13 })).not.toContain("et--virtual");
    });
  });

  it("gives nested column header rows sticky top offsets without SSR warnings", () => {
    const html = renderToStaticMarkup(
      <ElasticTimetable
        items={[]}
        columns={[{ id: "d1", label: "Mon", children: [{ id: "a", label: "Room A" }] }]}
        start="09:00"
        end="10:00"
        step={30}
      />,
    );
    expect(html).toContain('data-et-header-row="0"');
    expect(html).toContain("top:var(--_et-header-top-1, 0px)");
  });

  it("caps bar lanes when maxBarLanes is set", () => {
    const busy = [
      { id: "1", column: "a", start: "09:00", end: "09:40" },
      { id: "2", column: "a", start: "09:00", end: "09:40" },
      { id: "3", column: "a", start: "09:10", end: "09:40" },
    ];
    const html = render({ items: busy, maxBarLanes: 1 });
    expect(html).toContain("--et-bar-lanes:1");
    expect(html.match(/class="et-bar"/g)).toHaveLength(1);
  });

  it("applies cellClassName and marks disabled cells with aria-disabled without using the HTML disabled attribute", () => {
    const html = render({
      onCellClick: () => {},
      cellClassName: (cell) => (cell.row === 1 ? "slot-break" : undefined),
      isCellDisabled: (cell, column) => column.id === "b" && cell.row === 2,
    });
    expect(html).toContain('class="et-cell slot-break"');
    expect(html).toMatch(/class="et-cell et-cell--disabled"[^>]*aria-disabled="true"[^>]*data-disabled=""/);
    expect(html).toMatch(/class="et-cell-hit" aria-label="Room B, 09:20" aria-disabled="true"/);
    expect(html).not.toMatch(/<button[^>]*\sdisabled(?:=|[\s>])/);
  });

  it("renders start/both/end resize handles and grid semantics for range selection and external drop without SSR issues", () => {
    const twoRows = [{ id: "1", column: "a", start: "09:00", end: "09:20" }];
    const startHtml = render({ items: twoRows, onItemResize: () => {}, resizeEdges: "start" });
    expect(startHtml).toContain('data-et-resize="start"');
    expect(startHtml).not.toContain('data-et-resize="end"');

    const bothHtml = render({ items: twoRows, onItemResize: () => {}, resizeEdges: "both" });
    expect(bothHtml).toContain("et-card--resize-both");
    expect(bothHtml).toContain('data-et-resize="start"');
    expect(bothHtml).toContain('data-et-resize="end"');

    const rangeHtml = render({ onRangeSelect: () => {}, onExternalDrop: () => {} });
    expect(rangeHtml).toContain('role="grid"');
  });

  it("writes per-column CSS Grid tracks and --_et-table-min-width when ColumnDef width or minWidth is set", () => {
    const html = render({
      columns: [
        { id: "fixed", width: 220 },
        { id: "flex", width: "2fr", minWidth: "10rem" },
        { id: "bounded", width: 300, minWidth: 160 },
        { id: "mm", width: "minmax(120px, 1fr)" },
        { id: "rem", width: "15rem" },
        { id: "plain", minWidth: 140 },
      ],
    });
    expect(html).toContain(
      "grid-template-columns:var(--_et-time-width) 220px minmax(10rem, 2fr) minmax(160px, 300px) minmax(120px, 1fr) 15rem minmax(140px, 1fr)",
    );
    expect(html).toContain(
      "--_et-table-min-width:calc(var(--_et-time-width) + 220px + 10rem + 160px + var(--_et-column-min-width) + 15rem + 140px + 1px)",
    );
  });

  it("renders activeItemId, hiddenBars header badges, clickable headers, and double-click targets", () => {
    const busy = [
      { id: "1", column: "a", start: "09:00", end: "09:40", title: "One" },
      { id: "2", column: "a", start: "09:00", end: "09:40", title: "Two" },
      { id: "3", column: "a", start: "09:10", end: "09:40", title: "Three" },
    ];
    const uncapped = render({ items: busy, activeItemId: "1" });
    expect(uncapped).toContain("et-card--active");
    expect(uncapped).toContain("et-bar--active");
    expect(uncapped).not.toContain("et-header-badge");

    const capped = render({ items: busy, maxBarLanes: 1 });
    expect(capped).toContain('class="et-header-badge" data-hidden-bars="2"');
    expect(capped).toContain("+2");

    const hdrOnly = render({ onHeaderClick: () => {} });
    expect(hdrOnly).toContain('role="table"');
    expect(hdrOnly).toContain("et-header--clickable");
    expect(hdrOnly).toContain('class="et-header-button"');

    const cellDblOnly = render({ onCellDoubleClick: () => {} });
    expect(cellDblOnly).toContain('role="grid"');
    expect(cellDblOnly).toContain("et-cell-hit");

    const itemDblOnly = render({ onItemDoubleClick: () => {} });
    expect(itemDblOnly).toContain('role="grid"');
    expect(itemDblOnly).toMatch(/<button type="button" class="et-card"[^>]*data-item="a1"/);
  });

  it("renders sticky pinned top band in SSR only when pinnedTopItems is provided", () => {
    const withoutBand = render({});
    expect(withoutBand).not.toContain("et-row--pinned-top");
    expect(withoutBand).not.toContain("et-pinned-cell");

    const cols = [
      { id: "a", label: "Room A" },
      { id: "b", label: "Room B" },
    ];
    const withBand = renderToStaticMarkup(
      <ElasticTimetable
        items={items}
        columns={cols}
        start="09:00"
        end="10:00"
        step={10}
        pinnedTopItems={[{ id: "pt1", column: "a", title: "All day seminar" }]}
        pinnedTopLabel="Unscheduled"
      />,
    );
    expect(withBand).toContain("et-row--pinned-top");
    expect(withBand).toContain('role="rowheader"');
    expect(withBand).toContain("Unscheduled");
    expect(withBand).toContain('data-pinned-column="a"');
    expect(withBand).toContain('data-pinned-item="pt1"');
    expect(withBand).toContain('role="table"');
    expect(withBand).toContain('aria-rowcount="8"');

    const withPinnedClickOnly = renderToStaticMarkup(
      <ElasticTimetable
        items={items}
        columns={cols}
        start="09:00"
        end="10:00"
        step={10}
        pinnedTopItems={[{ id: "pt1", column: "a", title: "Waitlist" }]}
        onPinnedTopItemClick={() => {}}
      />,
    );
    expect(withPinnedClickOnly).toContain('role="table"');
    expect(withPinnedClickOnly).toMatch(
      /<button type="button" class="et-card et-pinned-card"[^>]*data-pinned-item="pt1"/,
    );
  });

  it("renders backgroundRanges, collapsed summary rows, and nowIndicator line in SSR", () => {
    const html = renderToStaticMarkup(
      <ElasticTimetable
        items={[{ id: "m1", column: "a", start: "09:00", end: "09:30", title: "Morning" }]}
        columns={[
          { id: "a", label: "Room A" },
          { id: "b", label: "Room B" },
        ]}
        start="09:00"
        end="12:00"
        step={30}
        now="11:45"
        nowIndicator="line"
        collapseEmptyRanges
        backgroundRanges={[
          { id: "biz", start: "09:00", end: "12:00", kind: "business", label: "Open" },
          { id: "lunch", start: "10:00", end: "11:00", kind: "break", label: "Lunch", collapsible: true },
          { column: "b", start: "09:00", end: "09:30", kind: "blocked", reason: "Maintenance" },
        ]}
      />,
    );
    expect(html).toContain('class="et-bg-range et-bg-range--business"');
    expect(html).toContain('data-range-kind="blocked"');
    expect(html).toContain("et-row--collapsed");
    expect(html).toContain('data-collapsed-range="2:3"');
    expect(html).toContain("10:00–11:00 · Lunch");
    expect(html).toContain('class="et-now-line"');
    expect(html).toContain('data-now-row="5"');
    expect(html).toContain("--et-now-offset:50.0000%");
    expect(html).not.toContain("et-cell--now");
    expect(html).toContain('aria-current="time"');
    expect(html).toContain("0px");
  });

  it("renders multi-selection attributes cleanly in SSR for read-only and interactive modes", () => {
    const busy = [
      { id: "s1", column: "a", start: "09:00", end: "09:40", title: "One" },
      { id: "s2", column: "b", start: "09:00", end: "09:20", title: "Two" },
    ];
    const readOnly = render({ items: busy, selectedIds: ["s1"] });
    expect(readOnly).toContain('role="table"');
    expect(readOnly).not.toContain("aria-multiselectable");
    expect(readOnly).not.toContain("aria-pressed");
    expect(readOnly).toContain("et-card--selected");
    expect(readOnly).toContain('data-selected=""');
    expect(readOnly).toContain("et-bar--selected");

    const interactiveHtml = render({
      items: busy,
      selectedIds: ["s1"],
      onSelectionChange: () => {},
    });
    expect(interactiveHtml).toContain('role="grid"');
    expect(interactiveHtml).toContain('aria-multiselectable="true"');
    expect(interactiveHtml).toMatch(/<button type="button"[^>]*data-item="s1"[^>]*aria-pressed="true"/);
    expect(interactiveHtml).toMatch(/<button type="button"[^>]*data-item="s2"[^>]*aria-pressed="false"/);
  });
});

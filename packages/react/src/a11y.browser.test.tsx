// Automated accessibility checks (axe-core) on the rendered table in a real browser, in every mode that
// changes the markup: read-only table, interactive grid, nested headers, virtualized.
import type { ColumnDef, TimetableItem } from "@blueheart0/elastic-timetable";
import axe from "axe-core";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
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

  it("editable grid (idle and while dragging)", async () => {
    await render(
      <main>
        <ElasticTimetable
          {...base}
          onItemClick={() => {}}
          onItemContextMenu={() => {}}
          onItemMove={() => {}}
          onItemResize={() => {}}
        />
      </main>,
    );
    const root = document.querySelector(".et") as HTMLElement;
    const idleResult = await axe.run(root, { rules: { "color-contrast": { enabled: true } } });
    expect(idleResult.violations).toEqual([]);

    const card = document.querySelector(".et-card") as HTMLElement;
    const a = card.getBoundingClientRect();
    const target = document.querySelector('.et-cell[data-column="b"][data-row="2"]') as HTMLElement;
    const b = target.getBoundingClientRect();
    card.dispatchEvent(
      new PointerEvent("pointerdown", {
        pointerId: 1,
        isPrimary: true,
        bubbles: true,
        clientX: a.left + a.width / 2,
        clientY: a.top + a.height / 2,
        button: 0,
      }),
    );
    window.dispatchEvent(
      new PointerEvent("pointermove", {
        pointerId: 1,
        isPrimary: true,
        bubbles: true,
        clientX: b.left + b.width / 2,
        clientY: b.top + b.height / 2,
        button: 0,
      }),
    );
    await vi.waitFor(() => expect(document.querySelector(".et-drop")).not.toBeNull());
    const dragResult = await axe.run(root, { rules: { "color-contrast": { enabled: false } } });
    expect(dragResult.violations).toEqual([]);
    const labelContrast = await axe.run(
      { include: [root], exclude: [[".et-card--dragging"]] },
      { rules: { "color-contrast": { enabled: true } } },
    );
    expect(labelContrast.violations).toEqual([]);
    window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, isPrimary: true, bubbles: true, button: 0 }));
  });

  it("table with disabled cells in light and dark mode", async () => {
    const isBreak = (cell: { row: number }) => cell.row === 2;
    expect(
      await violations(
        <ElasticTimetable {...base} isCellDisabled={isBreak} onCellClick={() => {}} onItemClick={() => {}} />,
      ),
    ).toEqual([]);
    await cleanup();
    expect(
      await violations(
        <ElasticTimetable
          {...base}
          className="et--dark"
          isCellDisabled={isBreak}
          onCellClick={() => {}}
          onItemClick={() => {}}
        />,
      ),
    ).toEqual([]);
  });

  it("keeps focus scroll margins clear of sticky headers and columns (SC 2.4.11)", async () => {
    await render(
      <main>
        <ElasticTimetable {...base} onItemClick={() => {}} />
      </main>,
    );
    const root = document.querySelector(".et") as HTMLElement;
    for (const prop of ["--_et-focus-scroll-top", "--_et-focus-scroll-start"]) {
      const value = root.style.getPropertyValue(prop);
      expect(value).toMatch(/^\d+(\.\d+)?px$/);
      expect(Number.parseFloat(value)).toBeGreaterThan(0);
    }
    for (const selector of [".et-card", ".et-cell"]) {
      const style = getComputedStyle(document.querySelector(selector) as HTMLElement);
      expect(Number.parseFloat(style.scrollMarginBlockStart)).toBeGreaterThan(0);
      expect(Number.parseFloat(style.scrollMarginInlineStart)).toBeGreaterThan(0);
    }
  });

  it("exposes column resize bounds and reorderable headers and passes axe-core", async () => {
    const resizableColumns: ColumnDef[] = [
      { id: "a", label: "Room A", minWidth: 120, width: 200 },
      { id: "b", label: "Room B" },
    ];
    expect(
      await violations(
        <ElasticTimetable
          items={[{ id: "1", column: "a", start: "09:00", end: "09:30" }]}
          columns={resizableColumns}
          start="09:00"
          end="10:00"
          step={30}
          resizableColumns
          onColumnResize={() => {}}
          onColumnReorder={() => {}}
        />,
      ),
    ).toEqual([]);
    const reorderable = [...document.querySelectorAll<HTMLElement>(".et-header--reorderable")];
    expect(reorderable.map((header) => header.dataset.column)).toEqual(["a", "b"]);
    const separator = document.querySelector('.et-header[data-column="a"] [role="separator"]') as HTMLElement;
    expect(separator.getAttribute("aria-valuemin")).toBe("120");
    expect(separator.getAttribute("aria-valuenow")).toBe("200");
    expect(separator.getAttribute("aria-valuemax")).toBe("1200");
  });

  it("describes draggable pinned cards without body drag callbacks and passes axe-core", async () => {
    const pinned = [{ id: "p1", column: "a", title: "All day", duration: 20 }];
    expect(
      await violations(<ElasticTimetable {...base} pinnedTopItems={pinned} onPinnedTopItemMove={() => {}} />),
    ).toEqual([]);
    const button = document.querySelector('.et-pinned-card[data-pinned-item="p1"]') as HTMLElement;
    expect(button.tagName).toBe("BUTTON");
    const describedBy = button.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    const description = describedBy ? document.getElementById(describedBy) : null;
    expect(description).not.toBeNull();
    expect(description?.textContent?.trim()).not.toBe("");
  });
});

/**
 * Screen readers (VoiceOver with Safari, checked through the macOS accessibility API) place a cell by its
 * position among the row's cells plus the aria-colspan / aria-rowspan of the cells before and above it; they
 * do not use aria-colindex or the CSS grid placement for this. So the column a cell is announced under is the
 * one these spans add up to, and it must be the column its aria-colindex / grid column says.
 */
function columnsBySpans(): Map<Element, number> {
  const taken = new Map<string, true>(); // "row:column" of cells covered by a rowspan from above
  const out = new Map<Element, number>();
  [...document.querySelectorAll(".et [role=row]")].forEach((row, r) => {
    let column = 1;
    for (const cell of row.children) {
      if (!cell.getAttribute("role")) continue;
      while (taken.has(`${r}:${column}`)) column++;
      out.set(cell, column);
      const colspan = Number(cell.getAttribute("aria-colspan") ?? 1);
      const rowspan = Number(cell.getAttribute("aria-rowspan") ?? 1);
      for (let dr = 1; dr < rowspan; dr++)
        for (let dc = 0; dc < colspan; dc++) taken.set(`${r + dr}:${column + dc}`, true);
      column += colspan;
    }
  });
  return out;
}

/** Every cell's column by spans, checked against the column it is drawn in. */
function misplacedCells(): string[] {
  const out: string[] = [];
  for (const [cell, column] of columnsBySpans()) {
    const drawn = Number.parseInt(getComputedStyle(cell).gridColumnStart, 10);
    if (column !== drawn)
      out.push(`${cell.textContent || cell.getAttribute("aria-label") || cell.className}: ${column} ≠ ${drawn}`);
  }
  return out;
}

const frames = (n = 3) =>
  new Promise<void>((resolve) => {
    const step = (left: number) => (left === 0 ? resolve() : requestAnimationFrame(() => step(left - 1)));
    step(n);
  });

describe("table structure screen readers read", () => {
  it("nested headers span their columns, the time header spans the header rows", async () => {
    await render(<ElasticTimetable items={items} columns={nested} start="09:00" end="10:00" step={10} />);
    expect(misplacedCells()).toEqual([]);
    const rows = [...document.querySelectorAll(".et [role=row]")].map((r) => r.getAttribute("aria-rowindex"));
    expect(rows.slice(0, 3)).toEqual(["1", "2", "3"]);
  });

  it("a virtualized row scrolled sideways keeps each cell under its own column", async () => {
    const columns: ColumnDef[] = Array.from({ length: 6 }, (_, d) => ({
      id: `d${d}`,
      label: `Day ${d + 1}`,
      children: Array.from({ length: 6 }, (_, r) => ({ id: `d${d}r${r}`, label: `Room ${r + 1}` })),
    }));
    await render(
      <div data-testid="frame" style={{ height: 300, width: 600, overflow: "auto" }}>
        <ElasticTimetable items={[]} columns={columns} start="00:00" end="24:00" step={5} onCellClick={() => {}} />
      </div>,
    );
    await frames();
    const frame = document.querySelector<HTMLElement>("[data-testid=frame]") as HTMLElement;
    frame.scrollTo({ left: frame.scrollWidth / 2, top: frame.scrollHeight / 2, behavior: "instant" });
    await frames(6);
    expect(document.querySelectorAll(".et-gap").length).toBeGreaterThan(0); // columns on the left are left out
    expect(misplacedCells()).toEqual([]);
  });

  it("marks the row of the current time", async () => {
    await render(<ElasticTimetable items={items} columns={nested} start="09:00" end="10:00" step={10} now="09:15" />);
    const current = [...document.querySelectorAll("[aria-current=time]")];
    expect(current.map((e) => e.getAttribute("role"))).toEqual(["rowheader", "cell", "cell", "cell", "cell"]);
    expect(current[0]?.textContent).toBe("09:10");
  });

  it("passes axe-core with resizeEdges='both', onRangeSelect, and dir='rtl'", async () => {
    expect(
      await violations(
        <div dir="rtl">
          <ElasticTimetable
            items={items}
            columns={nested}
            start="09:00"
            end="12:00"
            step={10}
            now="09:15"
            onItemMove={() => {}}
            onItemResize={() => {}}
            resizeEdges="both"
            onRangeSelect={() => {}}
          />
        </div>,
      ),
    ).toEqual([]);
  });

  it("passes axe-core with activeItemId, hiddenBars badge, clickable headers, and double-click callbacks in light and dark mode", async () => {
    const busy = [
      { id: "1", column: "a", start: "09:00", end: "09:50", title: "One" },
      { id: "2", column: "a", start: "09:00", end: "09:50", title: "Two" },
      { id: "3", column: "a", start: "09:10", end: "09:50", title: "Three" },
    ];
    expect(
      await violations(
        <ElasticTimetable
          items={busy}
          columns={nested}
          start="09:00"
          end="10:00"
          step={10}
          maxBarLanes={1}
          activeItemId="1"
          onHeaderClick={() => {}}
          onCellDoubleClick={() => {}}
          onItemDoubleClick={() => {}}
        />,
      ),
    ).toEqual([]);
    await cleanup();
    expect(
      await violations(
        <ElasticTimetable
          items={busy}
          columns={nested}
          start="09:00"
          end="10:00"
          step={10}
          maxBarLanes={1}
          activeItemId="1"
          className="et--dark"
          onHeaderClick={() => {}}
          onCellDoubleClick={() => {}}
          onItemDoubleClick={() => {}}
        />,
      ),
    ).toEqual([]);
  });

  it("passes axe-core with pinnedTopItems in table and grid modes (light and dark)", async () => {
    const pinned = [
      { id: "p1", column: "a", title: "All day", duration: 20 },
      { id: "p2", column: "b", title: "Queue", duration: 20 },
    ];
    // Static table with clickable pinned top cards keeps role="table".
    expect(
      await violations(
        <ElasticTimetable
          items={items}
          columns={nested}
          pinnedTopItems={pinned}
          pinnedTopLabel="All day"
          start="09:00"
          end="10:00"
          step={10}
          onPinnedTopItemClick={() => {}}
        />,
      ),
    ).toEqual([]);
    expect(document.querySelector(".et")?.getAttribute("role")).toBe("table");
    await cleanup();

    // Interactive grid with empty pinned band and bidirectional drag keeps role="grid".
    expect(
      await violations(
        <ElasticTimetable
          items={items}
          columns={nested}
          pinnedTopItems={[]}
          pinnedTopLabel="Queue"
          start="09:00"
          end="10:00"
          step={10}
          className="et--dark"
          onItemMove={() => {}}
          onItemMoveToPinnedTop={() => {}}
          onPinnedTopItemSchedule={() => {}}
          onPinnedTopItemMove={() => {}}
        />,
      ),
    ).toEqual([]);
    expect(document.querySelector(".et")?.getAttribute("role")).toBe("grid");
    await cleanup();

    expect(
      await violations(
        <ElasticTimetable
          items={items}
          columns={nested}
          pinnedTopItems={pinned}
          pinnedTopLabel="Queue"
          start="09:00"
          end="10:00"
          step={10}
          className="et--dark"
          onItemMove={() => {}}
          onItemMoveToPinnedTop={() => {}}
          onPinnedTopItemSchedule={() => {}}
          onPinnedTopItemMove={() => {}}
        />,
      ),
    ).toEqual([]);
  });

  it("passes axe-core with backgroundRanges, collapseEmptyRanges, and nowIndicator line (light and dark)", async () => {
    const backgroundRanges = [
      { id: "biz", start: "09:00", end: "12:00", kind: "business" as const, label: "Open" },
      { id: "lunch", start: "10:00", end: "11:00", kind: "break" as const, label: "Lunch", collapsible: true },
      { column: "b", start: "09:30", end: "10:00", kind: "blocked" as const, label: "Blocked", reason: "Maintenance" },
    ];
    for (const cls of [undefined, "et--dark"]) {
      expect(
        await violations(
          <ElasticTimetable
            items={items}
            columns={nested}
            start="09:00"
            end="12:00"
            step={30}
            now="11:45"
            nowIndicator="line"
            collapseEmptyRanges
            backgroundRanges={backgroundRanges}
            {...(cls ? { className: cls } : {})}
            onCellClick={() => {}}
            onItemClick={() => {}}
          />,
        ),
      ).toEqual([]);
      await cleanup();
    }
  });

  it("passes axe-core with multi-selection and batch drag enabled (light and dark)", async () => {
    for (const cls of [undefined, "et--dark"]) {
      expect(
        await violations(
          <ElasticTimetable
            items={items}
            columns={nested}
            start="09:00"
            end="10:00"
            step={10}
            selectedIds={["1", "2"]}
            onSelectionChange={() => {}}
            onItemsMove={() => {}}
            {...(cls ? { className: cls } : {})}
          />,
        ),
      ).toEqual([]);
      await cleanup();
    }
  });
});

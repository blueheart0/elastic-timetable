import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { expect } from "vitest";
import { computePinnedColumnEdges, computePinnedOffsets, flattenColumns, nextDayColumns } from "../columns.js";
import { computeLayout } from "../layout.js";
import { formatMinutes, toMinutes } from "../time.js";
import type { BarPlacement, CardPlacement, ColumnDef, TimeInput, TimetableItem, TimetableLayout } from "../types.js";
import { computeColumnHeaderMeta } from "../view.js";

const feature = await loadFeature("./layout-rules.feature");

type TableRow = Record<string, string>;

const parseColumns = (csv: string): ColumnDef[] =>
  csv
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((id) => ({ id }));

const parseItems = (rows: TableRow[]): TimetableItem[] =>
  rows.map((r) => {
    const orderText = (r.order ?? "").trim();
    const base: TimetableItem = {
      id: r.id ?? "",
      column: r.column ?? "",
      start: r.start ?? "00:00",
      end: r.end ?? "00:00",
    };
    return orderText === "" ? base : { ...base, order: Number(orderText) };
  });

const groupedDays = (roomsCsv: string): ColumnDef[] => {
  const rooms = roomsCsv.split(",").map((s) => s.trim());
  return [
    { id: "d1", label: "Day 1", children: rooms.map((r) => ({ id: `d1/${r}`, label: r })) },
    { id: "d2", label: "Day 2", children: rooms.map((r) => ({ id: `d2/${r}`, label: r })) },
  ];
};

const cardsOf = (layout: TimetableLayout): CardPlacement[] =>
  layout.placements.filter((p): p is CardPlacement => p.kind === "card");

const barsOf = (layout: TimetableLayout): BarPlacement[] =>
  layout.placements.filter((p): p is BarPlacement => p.kind === "bar");

const cardsAt = (layout: TimetableLayout, row: number, column: string): CardPlacement[] =>
  cardsOf(layout)
    .filter((c) => c.row === row && c.column === column)
    .sort((a, b) => a.line - b.line);

describeFeature(feature, ({ Rule }) => {
  Rule("Rows and the time axis (R1-R4)", ({ RuleScenario, RuleScenarioOutline }) => {
    RuleScenario("R1 divides the axis into fixed steps with a shorter final row", ({ Given, When, Then }) => {
      let columns: ColumnDef[] = [];
      let layout: TimetableLayout;

      Given('columns "a, b"', () => {
        columns = parseColumns("a, b");
      });
      When('layout is computed from "09:00" to "09:25" with step 10', () => {
        layout = computeLayout([], columns, { start: "09:00", end: "09:25", step: 10 });
      });
      Then("row starts and ends are:", (_ctx, table: TableRow[]) => {
        const expected = table.map((r) => ({ start: Number(r.start), end: Number(r.end) }));
        expect(layout.rows.map((r) => ({ start: r.start, end: r.end }))).toEqual(expected);
      });
    });

    RuleScenario("R2 shares the busiest cell height across every column", ({ Given, And, When, Then }) => {
      let columns: ColumnDef[] = [];
      let items: TimetableItem[] = [];
      let layout: TimetableLayout;

      Given('columns "a, b"', () => {
        columns = parseColumns("a, b");
      });
      And("items:", (_ctx, table: TableRow[]) => {
        items = parseItems(table);
      });
      When('layout is computed from "09:00" to "10:00" with step 10', () => {
        layout = computeLayout(items, columns, { start: "09:00", end: "10:00", step: 10 });
      });
      Then('row lines are "3, 1, 1, 1, 1, 1"', () => {
        expect(layout.rows.map((r) => r.lines)).toEqual([3, 1, 1, 1, 1, 1]);
      });
      And('cell at row 0 column "a" has cards "a1"', () => {
        expect(cardsAt(layout, 0, "a").map((c) => c.itemId)).toEqual(["a1"]);
      });
    });

    RuleScenario("R3 enforces minLines as a floor and collapses empty rows at 0", ({ Given, And, When, Then }) => {
      let columns: ColumnDef[] = [];
      let items: TimetableItem[] = [];
      let layout: TimetableLayout;

      Given('columns "a, b"', () => {
        columns = parseColumns("a, b");
      });
      And("items:", (_ctx, table: TableRow[]) => {
        items = parseItems(table);
      });
      When('layout is computed from "09:00" to "09:30" with step 10 and minLines 2', () => {
        layout = computeLayout(items, columns, { start: "09:00", end: "09:30", step: 10, minLines: 2 });
      });
      Then('row lines are "3, 2, 2"', () => {
        expect(layout.rows.map((r) => r.lines)).toEqual([3, 2, 2]);
      });
      When('layout is computed from "09:00" to "09:30" with step 10 and minLines 0', () => {
        layout = computeLayout(items, columns, { start: "09:00", end: "09:30", step: 10, minLines: 0 });
      });
      Then('row lines are "3, 0, 0"', () => {
        expect(layout.rows.map((r) => r.lines)).toEqual([3, 0, 0]);
      });
    });

    RuleScenario(
      "R4 wraps a string axis past midnight and places after-midnight items",
      ({ Given, And, When, Then }) => {
        let columns: ColumnDef[] = [];
        let items: TimetableItem[] = [];
        let layout: TimetableLayout;

        Given('columns "a"', () => {
          columns = parseColumns("a");
        });
        And("items:", (_ctx, table: TableRow[]) => {
          items = parseItems(table);
        });
        When('layout is computed from "22:00" to "02:00" with step 60', () => {
          layout = computeLayout(items, columns, { start: "22:00", end: "02:00", step: 60 });
        });
        Then('row labels are "22:00, 23:00, 00:00, 01:00"', () => {
          expect(layout.rows.map((r) => formatMinutes(r.start))).toEqual(["22:00", "23:00", "00:00", "01:00"]);
        });
        And("cards are placed at:", (_ctx, table: TableRow[]) => {
          const expected = table.map((r) => [r.itemId, Number(r.row), r.clippedStart === "true"]);
          expect(cardsOf(layout).map((c) => [c.itemId, c.row, c.clippedStart])).toEqual(expected);
        });
      },
    );

    RuleScenarioOutline("R4 rejects invalid numeric or equal axes", ({ Given, When, Then }, vars) => {
      let columns: ColumnDef[] = [];
      let act: () => void = () => {};

      Given('columns "a"', () => {
        columns = parseColumns("a");
      });
      When("computing invalid layout with start <start> end <end> step <step>", () => {
        act = () =>
          computeLayout([], columns, { start: Number(vars.start), end: Number(vars.end), step: Number(vars.step) });
      });
      Then("it throws RangeError", () => {
        expect(act).toThrow(RangeError);
      });
    });
  });

  Rule("Which rows an item occupies (P1-P7)", ({ RuleScenario, RuleScenarioOutline }) => {
    RuleScenarioOutline(
      "P1-P3 snap start mid-row, exclude exact end boundary, and keep zero-length items",
      ({ Given, And, When, Then }, vars) => {
        let columns: ColumnDef[] = [];
        let items: TimetableItem[] = [];
        let layout: TimetableLayout;

        Given('columns "a"', () => {
          columns = parseColumns("a");
        });
        And('item "x" in column "a" from "<start>" to "<end>"', () => {
          items = [{ id: "x", column: "a", start: vars.start ?? "09:00", end: vars.end ?? "09:10" }];
        });
        When('layout is computed from "09:00" to "10:00" with step 10', () => {
          layout = computeLayout(items, columns, { start: "09:00", end: "10:00", step: 10 });
        });
        Then('card "x" sits at row <row> with rowSpan <rowSpan>', () => {
          const card = cardsOf(layout).find((c) => c.itemId === "x");
          expect(card?.row).toBe(Number(vars.row));
          expect(card?.rowSpan).toBe(Number(vars.rowSpan));
        });
      },
    );

    RuleScenario("P4 clips overhanging items and skips out-of-range items", ({ Given, And, When, Then }) => {
      let columns: ColumnDef[] = [];
      let items: TimetableItem[] = [];
      let layout: TimetableLayout;

      Given('columns "a"', () => {
        columns = parseColumns("a");
      });
      And("items:", (_ctx, table: TableRow[]) => {
        items = parseItems(table);
      });
      When('layout is computed from "09:00" to "10:00" with step 10', () => {
        layout = computeLayout(items, columns, { start: "09:00", end: "10:00", step: 10 });
      });
      Then('card "span" sits at row 0 with rowSpan 6 and clippedStart true clippedEnd true', () => {
        expect(cardsOf(layout)).toEqual([
          expect.objectContaining({ itemId: "span", row: 0, rowSpan: 6, clippedStart: true, clippedEnd: true }),
        ]);
      });
      And("skipped items are:", (_ctx, table: TableRow[]) => {
        expect(layout.skipped).toEqual(table.map((r) => ({ itemId: r.itemId, reason: r.reason })));
      });
    });

    RuleScenario("P5 skips items targeting a group or unknown column", ({ Given, And, When, Then }) => {
      let columns: ColumnDef[] = [];
      let items: TimetableItem[] = [];
      let layout: TimetableLayout;

      Given('grouped columns for two days with rooms "r1, r2"', () => {
        columns = groupedDays("r1, r2");
      });
      And("items:", (_ctx, table: TableRow[]) => {
        items = parseItems(table);
      });
      When('layout is computed from "09:00" to "10:00" with step 10', () => {
        layout = computeLayout(items, columns, { start: "09:00", end: "10:00", step: 10 });
      });
      Then("skipped items are:", (_ctx, table: TableRow[]) => {
        expect(layout.skipped).toEqual(table.map((r) => ({ itemId: r.itemId, reason: r.reason })));
      });
    });

    RuleScenario("P6 clips an overnight item on a midnight-ending axis", ({ Given, And, When, Then }) => {
      let columns: ColumnDef[] = [];
      let items: TimetableItem[] = [];
      let layout: TimetableLayout;

      Given('columns "a"', () => {
        columns = parseColumns("a");
      });
      And("items:", (_ctx, table: TableRow[]) => {
        items = parseItems(table);
      });
      When('layout is computed from "22:00" to "24:00" with step 30', () => {
        layout = computeLayout(items, columns, { start: "22:00", end: "24:00", step: 30 });
      });
      Then('card "night" sits at row 3 with rowSpan 1 and clippedStart false clippedEnd true', () => {
        expect(cardsOf(layout)).toEqual([
          expect.objectContaining({ itemId: "night", row: 3, rowSpan: 1, clippedStart: false, clippedEnd: true }),
        ]);
      });
    });

    RuleScenario(
      "P7 carries overnight items into the next day column unless disabled",
      ({ Given, And, When, Then }) => {
        let columns: ColumnDef[] = [];
        let items: TimetableItem[] = [];
        let layout: TimetableLayout;

        Given('grouped columns for two days with rooms "r1, r2"', () => {
          columns = groupedDays("r1, r2");
        });
        And("items:", (_ctx, table: TableRow[]) => {
          items = parseItems(table);
        });
        When('layout is computed from "00:00" to "24:00" with step 30', () => {
          layout = computeLayout(items, columns, { start: "00:00", end: "24:00", step: 30 });
        });
        Then('carried-over card "night" appears in column "d2/r2" starting at row 0 with rowSpan 2', () => {
          expect(cardsOf(layout).filter((c) => c.carriedOver)).toEqual([
            expect.objectContaining({
              itemId: "night",
              column: "d2/r2",
              row: 0,
              rowSpan: 2,
              clippedStart: true,
              carriedOver: true,
            }),
          ]);
        });
        When('layout is computed from "00:00" to "24:00" with step 30 and nextDayColumn disabled', () => {
          layout = computeLayout(items, columns, { start: "00:00", end: "24:00", step: 30, nextDayColumn: false });
        });
        Then("no card is carried over", () => {
          expect(cardsOf(layout).filter((c) => c.carriedOver)).toHaveLength(0);
        });
        When('layout is computed from "00:00" to "24:00" with step 30 and custom nextDayColumn to "d2/r1"', () => {
          layout = computeLayout(items, columns, {
            start: "00:00",
            end: "24:00",
            step: 30,
            nextDayColumn: (id) => (id === "d1/r2" ? "d2/r1" : undefined),
          });
        });
        Then('carried-over card "night" appears in column "d2/r1" starting at row 0 with rowSpan 2', () => {
          expect(cardsOf(layout).filter((c) => c.carriedOver)).toEqual([
            expect.objectContaining({ itemId: "night", column: "d2/r1", row: 0, rowSpan: 2, carriedOver: true }),
          ]);
        });
      },
    );
  });

  Rule("Stacking inside a cell (S1-S4)", ({ RuleScenario }) => {
    RuleScenario("S1-S3 stack cards by order then input order without gaps", ({ Given, And, When, Then }) => {
      let columns: ColumnDef[] = [];
      let items: TimetableItem[] = [];
      let layout: TimetableLayout;

      Given('columns "a"', () => {
        columns = parseColumns("a");
      });
      And("items:", (_ctx, table: TableRow[]) => {
        items = parseItems(table);
      });
      When('layout is computed from "09:00" to "09:30" with step 10', () => {
        layout = computeLayout(items, columns, { start: "09:00", end: "09:30", step: 10 });
      });
      Then('cell at row 0 column "a" has cards "o1, o2, o2b, u1, u2"', () => {
        expect(cardsAt(layout, 0, "a").map((c) => c.itemId)).toEqual(["o1", "o2", "o2b", "u1", "u2"]);
      });
      And('card lines in row 0 column "a" are consecutive from 0', () => {
        expect(cardsAt(layout, 0, "a").map((c) => c.line)).toEqual([0, 1, 2, 3, 4]);
      });
    });

    RuleScenario("S4 re-packs lines per row in repeat mode", ({ Given, And, When, Then }) => {
      let columns: ColumnDef[] = [];
      let items: TimetableItem[] = [];
      let layout: TimetableLayout;

      Given('columns "a"', () => {
        columns = parseColumns("a");
      });
      And("items:", (_ctx, table: TableRow[]) => {
        items = parseItems(table);
      });
      When('layout is computed from "09:00" to "09:30" with step 10 in "repeat" mode', () => {
        layout = computeLayout(items, columns, { start: "09:00", end: "09:30", step: 10, mode: "repeat" });
      });
      Then('cell at row 0 column "a" has cards "short, long"', () => {
        expect(cardsAt(layout, 0, "a").map((c) => c.itemId)).toEqual(["short", "long"]);
      });
      And('cell at row 1 column "a" has cards "long"', () => {
        expect(cardsAt(layout, 1, "a").map((c) => c.itemId)).toEqual(["long"]);
      });
      And('card "long" line at row 0 is 1 and at row 1 is 0', () => {
        expect(cardsAt(layout, 0, "a").find((c) => c.itemId === "long")?.line).toBe(1);
        expect(cardsAt(layout, 1, "a").find((c) => c.itemId === "long")?.line).toBe(0);
      });
    });
  });

  Rule("Items that cover several rows (M1-M4)", ({ RuleScenario, RuleScenarioOutline }) => {
    RuleScenario("M1-M2 draw one card and assign lowest free bar lanes in start mode", ({ Given, And, When, Then }) => {
      let columns: ColumnDef[] = [];
      let items: TimetableItem[] = [];
      let layout: TimetableLayout;

      Given('columns "a"', () => {
        columns = parseColumns("a");
      });
      And("items:", (_ctx, table: TableRow[]) => {
        items = parseItems(table);
      });
      When('layout is computed from "09:00" to "09:40" with step 10 in "start" mode', () => {
        layout = computeLayout(items, columns, { start: "09:00", end: "09:40", step: 10, mode: "start" });
      });
      Then('row lines are "1, 1, 1, 1"', () => {
        expect(layout.rows.map((r) => r.lines)).toEqual([1, 1, 1, 1]);
      });
      And('bar lanes for column "a" is 2', () => {
        expect(layout.barLanes.a).toBe(2);
      });
      And('bars in column "a" are:', (_ctx, table: TableRow[]) => {
        const expected = table.map((r) => ({
          itemId: r.itemId,
          rowStart: Number(r.rowStart),
          rowEnd: Number(r.rowEnd),
          lane: Number(r.lane),
        }));
        expect(
          barsOf(layout).map((b) => ({ itemId: b.itemId, rowStart: b.rowStart, rowEnd: b.rowEnd, lane: b.lane })),
        ).toEqual(expected);
      });
    });

    RuleScenario("M3 marks first and last cards in repeat mode with no bars", ({ Given, And, When, Then }) => {
      let columns: ColumnDef[] = [];
      let items: TimetableItem[] = [];
      let layout: TimetableLayout;

      Given('columns "a"', () => {
        columns = parseColumns("a");
      });
      And("items:", (_ctx, table: TableRow[]) => {
        items = parseItems(table);
      });
      When('layout is computed from "09:00" to "09:30" with step 10 in "repeat" mode', () => {
        layout = computeLayout(items, columns, { start: "09:00", end: "09:30", step: 10, mode: "repeat" });
      });
      Then('repeat cards for "long" have flags:', (_ctx, table: TableRow[]) => {
        const expected = table.map((r) => ({
          row: Number(r.row),
          isFirst: r.isFirst === "true",
          isLast: r.isLast === "true",
        }));
        expect(cardsOf(layout).map((c) => ({ row: c.row, isFirst: c.isFirst, isLast: c.isLast }))).toEqual(expected);
      });
      And("there are 0 bars", () => {
        expect(barsOf(layout)).toHaveLength(0);
      });
    });

    RuleScenario("M4 caps bar lanes and counts hiddenBars", ({ Given, And, When, Then }) => {
      let columns: ColumnDef[] = [];
      let items: TimetableItem[] = [];
      let layout: TimetableLayout;

      Given('columns "a"', () => {
        columns = parseColumns("a");
      });
      And("items:", (_ctx, table: TableRow[]) => {
        items = parseItems(table);
      });
      When('layout is computed from "09:00" to "09:30" with step 10 and maxBarLanes 2', () => {
        layout = computeLayout(items, columns, { start: "09:00", end: "09:30", step: 10, maxBarLanes: 2 });
      });
      Then('bar lanes for column "a" is 2', () => {
        expect(layout.barLanes.a).toBe(2);
      });
      And('hidden bars for column "a" is 1', () => {
        expect(layout.hiddenBars.a).toBe(1);
      });
      When('layout is computed from "09:00" to "09:30" with step 10 and maxBarLanes 0', () => {
        layout = computeLayout(items, columns, { start: "09:00", end: "09:30", step: 10, maxBarLanes: 0 });
      });
      Then('bar lanes for column "a" is 0', () => {
        expect(layout.barLanes.a).toBe(0);
      });
      And('hidden bars for column "a" is 3', () => {
        expect(layout.hiddenBars.a).toBe(3);
      });
    });

    RuleScenarioOutline("M4 rejects invalid maxBarLanes values", ({ Given, When, Then }, vars) => {
      let columns: ColumnDef[] = [];
      let act: () => void = () => {};

      Given('columns "a"', () => {
        columns = parseColumns("a");
      });
      When("computing layout with maxBarLanes <value>", () => {
        act = () =>
          computeLayout([], columns, { start: "09:00", end: "10:00", step: 10, maxBarLanes: Number(vars.value) });
      });
      Then("it throws RangeError", () => {
        expect(act).toThrow(RangeError);
      });
    });
  });

  Rule("Columns (C1-C6)", ({ RuleScenario }) => {
    RuleScenario(
      "C1-C5 flatten nested headers, treat empty children as leaves, reject duplicate ids, and keep widths",
      ({ Given, When, Then, And }) => {
        let defs: ColumnDef[] = [];
        let result: ReturnType<typeof flattenColumns>;
        let dupAct: () => void = () => {};

        Given("nested columns with empty group and widths", () => {
          defs = [
            { id: "flat", label: "Flat" },
            {
              id: "d1",
              label: "Day 1",
              children: [
                { id: "d1/r1", label: "Room 1", width: 160, minWidth: "12rem" },
                { id: "d1/r2", label: "Room 2" },
              ],
            },
            { id: "empty", label: "Empty", children: [] },
          ];
        });
        When("columns are flattened", () => {
          result = flattenColumns(defs);
        });
        Then('headerRowCount is 2 and leaf ids are "flat, d1/r1, d1/r2, empty"', () => {
          expect(result.headerRowCount).toBe(2);
          expect(result.leaves.map((l) => l.id)).toEqual(["flat", "d1/r1", "d1/r2", "empty"]);
        });
        And('header cell ids are "flat, d1, empty, d1/r1, d1/r2"', () => {
          expect(result.header.map((h) => h.id)).toEqual(["flat", "d1", "empty", "d1/r1", "d1/r2"]);
        });
        And('header cell "flat" has rowSpan 2 and columnSpan 1', () => {
          expect(result.header.find((h) => h.id === "flat")).toMatchObject({ rowSpan: 2, columnSpan: 1, isLeaf: true });
        });
        And('header cell "d1" is a group spanning 2 columns at row 0', () => {
          expect(result.header.find((h) => h.id === "d1")).toMatchObject({
            label: "Day 1",
            headerRow: 0,
            rowSpan: 1,
            columnStart: 1,
            columnSpan: 2,
            isLeaf: false,
          });
          expect(result.header.find((h) => h.id === "d1/r1")).toMatchObject({
            headerRow: 1,
            rowSpan: 1,
            isLeaf: true,
          });
        });
        And('leaf "d1/r1" keeps width 160, minWidth "12rem", and pathLabels "Day 1"', () => {
          expect(result.leaves.find((l) => l.id === "d1/r1")).toMatchObject({
            width: 160,
            minWidth: "12rem",
            path: ["d1"],
            pathLabels: ["Day 1"],
          });
        });
        And('leaf "empty" omits width and minWidth', () => {
          const emptyLeaf = result.leaves.find((l) => l.id === "empty");
          expect(emptyLeaf).toBeDefined();
          expect("width" in (emptyLeaf ?? {})).toBe(false);
          expect("minWidth" in (emptyLeaf ?? {})).toBe(false);
        });
        And("nextDayColumns omits flat and unmatched leaves", () => {
          const { leaves } = flattenColumns([
            { id: "flat" },
            { id: "d1", children: [{ id: "d1/r1" }, { id: "d1/r2" }] },
            { id: "d2", children: [{ id: "d2/r1" }] },
          ]);
          const map = nextDayColumns(leaves);
          expect([...map.entries()]).toEqual([["d1/r1", "d2/r1"]]);
          expect(map.has("d1/r2")).toBe(false);
          expect(map.has("flat")).toBe(false);
        });
        When('flattening columns with duplicate id "dup"', () => {
          dupAct = () => flattenColumns([{ id: "dup", children: [{ id: "dup" }] }]);
        });
        Then('it throws an error matching "Duplicate column id"', () => {
          expect(dupAct).toThrow(/Duplicate column id/);
        });
      },
    );

    RuleScenario(
      "C6 partitions pinned start/end columns, inherits group pin, and aggregates header stats",
      ({ Given, When, Then, And }) => {
        let defs: ColumnDef[] = [];
        let flattened: ReturnType<typeof flattenColumns>;

        Given("columns with pinned start, unpinned middle, pinned end, and a pinned group", () => {
          defs = [
            { id: "mid" },
            { id: "end", pinned: "end" },
            { id: "start", pinned: "start" },
            { id: "grp", pinned: "start", children: [{ id: "g1" }, { id: "g2", pinned: "end" }] },
          ];
        });
        When("columns are flattened", () => {
          flattened = flattenColumns(defs);
        });
        Then("leaf order places start before unpinned before end", () => {
          expect(flattened.leaves.map((l) => [l.id, l.pinned])).toEqual([
            ["start", "start"],
            ["g1", "start"],
            ["g2", "end"],
            ["mid", undefined],
            ["end", "end"],
          ]);
          expect(flattened.header.find((h) => h.id === "grp")?.pinned).toBeUndefined();
          expect(flattened.header.find((h) => h.id === "start")?.pinned).toBe("start");
          expect(flattened.header.find((h) => h.id === "end")?.pinned).toBe("end");
          const uniformGroup = flattenColumns([{ id: "ug", pinned: "end", children: [{ id: "u1" }, { id: "u2" }] }]);
          expect(uniformGroup.header.find((h) => h.id === "ug")?.pinned).toBe("end");
        });
        And("pinned column edges and offsets are computed accurately", () => {
          expect(computePinnedColumnEdges(flattened.leaves)).toEqual({
            startEdgeIndex: 1,
            endEdgeIndex: 2,
            hasPinned: true,
          });
          expect(computePinnedColumnEdges(flattenColumns([{ id: "only" }]).leaves)).toEqual({
            startEdgeIndex: -1,
            endEdgeIndex: -1,
            hasPinned: false,
          });
          const offsets = computePinnedOffsets([100, 120, 90, 150, 110], flattened.leaves, 72);
          expect([...offsets.startOffsets.entries()]).toEqual([
            [0, 72],
            [1, 172],
          ]);
          expect([...offsets.endOffsets.entries()]).toEqual([
            [4, 0],
            [2, 110],
          ]);
          expect(offsets.pinnedStartWidth).toBe(220);
          expect(offsets.pinnedEndWidth).toBe(200);
          const partial = computePinnedOffsets([80], flattened.leaves, 60);
          expect(partial.startOffsets.get(1)).toBe(140);
          expect(partial.endOffsets.get(2)).toBe(0);
        });
        And("header statistics compute totalMinutes and occupancy across start and repeat modes", () => {
          const items: TimetableItem[] = [
            { id: "a", column: "start", start: "09:00", end: "09:30" },
            { id: "b", column: "start", start: "09:10", end: "09:20" },
          ];
          const startLayout = computeLayout(items, defs, { start: "09:00", end: "10:00", step: 10, mode: "start" });
          const repeatLayout = computeLayout(items, defs, { start: "09:00", end: "10:00", step: 10, mode: "repeat" });
          const startMeta = computeColumnHeaderMeta(startLayout).get("start");
          const repeatMeta = computeColumnHeaderMeta(repeatLayout).get("start");
          expect(startMeta).toEqual({ barLanes: 1, hiddenBars: 0, itemCount: 2, totalMinutes: 40, occupancy: 0.5 });
          expect(repeatMeta).toEqual({ barLanes: 0, hiddenBars: 0, itemCount: 2, totalMinutes: 40, occupancy: 0.5 });
        });
      },
    );
  });

  Rule("Time input and validation (T1-T3, I1-I2)", ({ RuleScenario, RuleScenarioOutline }) => {
    RuleScenarioOutline("T1-T2 parse time inputs to minutes since midnight", ({ When, Then }, vars) => {
      let actual = 0;

      When('parsing time input "<kind>" value "<value>"', () => {
        const value = vars.value ?? "";
        let input: TimeInput;
        switch (vars.kind) {
          case "date": {
            const [dPart = "2026-12-01", tPart = "00:00:00"] = value.split("T");
            const [y = 2026, m = 12, d = 1] = dPart.split("-").map(Number);
            const [hh = 0, mm = 0, ss = 0] = tPart.split(":").map(Number);
            input = new Date(y, m - 1, d, hh, mm, ss);
            break;
          }
          case "temporal": {
            const [hh = 0, mm = 0, ss = 0] = value.split(":").map(Number);
            input = { hour: hh, minute: mm, second: ss };
            break;
          }
          case "dayjs": {
            const [hh = 0, mm = 0, ss = 0] = value.split(":").map(Number);
            input = { hour: () => hh, minute: () => mm, second: () => ss };
            break;
          }
          default:
            input = value;
        }
        actual = toMinutes(input);
      });
      Then("minutes equal <expected>", () => {
        expect(actual).toBe(Number(vars.expected));
      });
    });

    RuleScenarioOutline("T3 rejects malformed or out-of-range time strings", ({ When, Then }, vars) => {
      let act: () => void = () => {};

      When('parsing invalid time string "<value>"', () => {
        act = () => toMinutes(vars.value ?? "");
      });
      Then("it throws RangeError", () => {
        expect(act).toThrow(RangeError);
      });
    });

    RuleScenario("I1-I2 reject duplicate item ids and non-finite order", ({ Given, When, Then }) => {
      let columns: ColumnDef[] = [];
      let dupAct: () => void = () => {};
      let nanAct: () => void = () => {};
      let infAct: () => void = () => {};

      Given('columns "a"', () => {
        columns = parseColumns("a");
      });
      When('computing layout with duplicate item id "x"', () => {
        dupAct = () =>
          computeLayout(
            [
              { id: "x", column: "a", start: "09:00", end: "09:10" },
              { id: "x", column: "a", start: "09:10", end: "09:20" },
            ],
            columns,
            { start: "09:00", end: "10:00", step: 10 },
          );
      });
      Then('it throws an error matching "Duplicate item id"', () => {
        expect(dupAct).toThrow(/Duplicate item id/);
      });
      When('computing layout with non-finite order "NaN"', () => {
        nanAct = () =>
          computeLayout([{ id: "x", column: "a", start: "09:00", end: "09:10", order: Number.NaN }], columns, {
            start: "09:00",
            end: "10:00",
            step: 10,
          });
      });
      Then("the NaN order throws RangeError", () => {
        expect(nanAct).toThrow(RangeError);
      });
      When('computing layout with non-finite order "Infinity"', () => {
        infAct = () =>
          computeLayout(
            [{ id: "x", column: "a", start: "09:00", end: "09:10", order: Number.POSITIVE_INFINITY }],
            columns,
            { start: "09:00", end: "10:00", step: 10 },
          );
      });
      Then("the Infinity order throws RangeError", () => {
        expect(infAct).toThrow(RangeError);
      });
    });
  });
});

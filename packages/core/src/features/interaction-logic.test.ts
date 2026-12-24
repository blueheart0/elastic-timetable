import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { expect } from "vitest";
import { applyColumnReorder, applyColumnResize, buildColumnReorder, computeResizedWidth } from "../columnEdit.js";
import { flattenColumns } from "../columns.js";
import {
  applyItemReorder,
  buildChange,
  buildReorder,
  clampDragRow,
  type DropResult,
  defaultDragMessage,
  dragKeyAction,
  type ItemChangeEvent,
  type ItemReorderEvent,
  normalizeDropResult,
  previewSegments,
  reorderGapToIndex,
  reorderIndexToGap,
  resolveReorderGap,
} from "../drag.js";
import {
  applyItemChange,
  type CardPlacement,
  computeLayout,
  createScheduleHistory,
  historyKeyAction,
  type LeafColumn,
  type Row,
  type TimetableItem,
  type TimetableLayout,
} from "../index.js";
import { clampPosition, type GridShape, nextPosition, parsePosition } from "../keyboard.js";
import {
  arMessages,
  enMessages,
  jaMessages,
  koMessages,
  resolveMessages,
  type TimetableMessages,
} from "../messages.js";
import {
  applyPinnedTopMove,
  buildMoveToPinnedTop,
  buildPinnedTopMove,
  buildScheduleFromPinnedTop,
  groupPinnedTopItems,
  type PinnedTopItem,
} from "../pinned.js";
import {
  composeCellDisabled,
  computeCollapsedRanges,
  computeNowIndicator,
  defaultCollapsedRangeLabel,
  resolveBackgroundRanges,
} from "../ranges.js";
import {
  applyItemsMove,
  buildBatchMove,
  collectBatchMembers,
  computeNextSelection,
  findOverlappingItems,
  orderedItemIds,
} from "../selection.js";
import { toMinutes } from "../time.js";
import { createIntlTimeAdapter, type ResolvedTimeAdapter, resolveTimeAdapter } from "../timeAdapter.js";
import type { ColumnDef } from "../types.js";
import {
  computeColumnHeaderMeta,
  computeDragPreview,
  computeGuardedCanDropBatch,
  defaultGetCellLabel,
  defaultHiddenBarsLabel,
  findRowForTime,
  indexPlacements,
  timeRange,
} from "../view.js";
import {
  bodyRowTracks,
  DEFAULT_METRICS,
  rowSizes,
  shouldVirtualize,
  type VirtualizeOption,
  visibleColumns,
  visibleRows,
} from "../virtual.js";

const feature = await loadFeature("./interaction-logic.feature");

describeFeature(feature, ({ Rule }) => {
  Rule("Drag result normalization and change calculation (drag.ts)", ({ RuleScenario, RuleScenarioOutline }) => {
    RuleScenarioOutline("normalizeDropResult maps return values to allowed flag and reason", ({ When, Then }, vars) => {
      let actual: ReturnType<typeof normalizeDropResult>;

      When('normalizing drop result "<input>"', () => {
        let input: DropResult | undefined;
        if (vars.input === "undefined") input = undefined;
        else if (vars.input === "true") input = true;
        else if (vars.input === "false") input = false;
        else if (vars.input === "spaces") input = "   ";
        else input = vars.input;
        actual = normalizeDropResult(input);
      });
      Then('allowed is <allowed> and reason is "<reason>"', () => {
        const expected = vars.reason
          ? { allowed: vars.allowed === "true", reason: vars.reason }
          : { allowed: vars.allowed === "true" };
        expect(actual).toEqual(expected);
      });
    });

    RuleScenario(
      "buildChange builds move and two-edge resize events and blocks carriedOver move",
      ({ Given, And, When, Then }) => {
        let layout: TimetableLayout;
        let item: TimetableItem;
        let placement: CardPlacement;
        let change: ItemChangeEvent<TimetableItem> | null;

        Given('a timetable layout from "09:00" to "11:00" with step 30 and columns "a, b"', () => {
          layout = computeLayout([], [{ id: "a" }, { id: "b" }], { start: "09:00", end: "11:00", step: 30 });
        });
        And('an item "e1" in column "a" from "09:30" to "10:30"', () => {
          item = { id: "e1", column: "a", start: "09:30", end: "10:30" };
          placement = {
            kind: "card",
            itemId: "e1",
            column: "a",
            columnIndex: 0,
            row: 1,
            line: 0,
            rowSpan: 2,
            isFirst: true,
            isLast: true,
            clippedStart: false,
            clippedEnd: false,
            carriedOver: false,
          };
        });
        When('building a "move" change to row 0 column 1', () => {
          change = buildChange(layout, item, placement, "move", { row: 0, column: 1 }, "pointer");
        });
        Then('change has kind "move" column "b" start 540 end 600', () => {
          expect(change).toMatchObject({ kind: "move", column: "b", start: 540, end: 600 });
        });
        When('building a "resize" change on edge "start" to row 0 column 0', () => {
          change = buildChange(layout, item, placement, "resize", { row: 0, column: 0 }, "pointer", "start");
        });
        Then('change has kind "resize" edge "start" column "a" start 540 end 630', () => {
          expect(change).toMatchObject({ kind: "resize", edge: "start", column: "a", start: 540, end: 630 });
        });
        When('building a "resize" change on edge "end" to row 3 column 0', () => {
          change = buildChange(layout, item, placement, "resize", { row: 3, column: 0 }, "keyboard", "end");
        });
        Then('change has kind "resize" edge "end" column "a" start 570 end 660', () => {
          expect(change).toMatchObject({ kind: "resize", edge: "end", column: "a", start: 570, end: 660 });
        });
        When('building a "move" change for a carriedOver placement', () => {
          change = buildChange(
            layout,
            item,
            { ...placement, carriedOver: true, clippedStart: true },
            "move",
            { row: 0, column: 1 },
            "pointer",
          );
        });
        Then("change is null", () => {
          expect(change).toBeNull();
        });
      },
    );

    RuleScenario(
      "clampDragRow, previewSegments, dragKeyAction, and defaultDragMessage stay consistent",
      ({ Given, And, When, Then }) => {
        let layout: TimetableLayout;
        let item: TimetableItem;
        let placement: CardPlacement;
        let clamped = 0;
        let segments: ReturnType<typeof previewSegments> = [];
        let moveAction: ReturnType<typeof dragKeyAction>;
        let resizeAction: ReturnType<typeof dragKeyAction>;
        let message = "";

        Given('a timetable layout from "09:00" to "11:00" with step 30 and columns "a, b"', () => {
          layout = computeLayout([], [{ id: "a" }, { id: "b" }], { start: "09:00", end: "11:00", step: 30 });
        });
        And('an item "e2" in column "a" from "09:30" to "10:30"', () => {
          item = { id: "e2", column: "a", start: "09:30", end: "10:30" };
          placement = {
            kind: "card",
            itemId: "e2",
            column: "a",
            columnIndex: 0,
            row: 1,
            line: 0,
            rowSpan: 2,
            isFirst: true,
            isLast: true,
            clippedStart: false,
            clippedEnd: false,
            carriedOver: false,
          };
        });
        When('clamping drag row to 20 for "move"', () => {
          clamped = clampDragRow(layout, item, placement, "move", 20);
        });
        Then("clamped row is 3", () => {
          expect(clamped).toBe(3);
        });
        When("grouping preview segments for a card and bar in column 0", () => {
          segments = previewSegments([
            placement,
            {
              kind: "bar",
              itemId: "e2",
              column: "a",
              columnIndex: 0,
              rowStart: 1,
              rowEnd: 3,
              lane: 0,
              carriedOver: false,
            },
          ]);
        });
        Then("there is 1 segment covering rows 1 to 3", () => {
          expect(segments).toEqual([{ columnIndex: 0, rowStart: 1, rowEnd: 3, carriedOver: false }]);
        });
        When('mapping drag key "ArrowLeft" in "move" mode', () => {
          moveAction = dragKeyAction("ArrowLeft", "move");
        });
        Then('key action type is "move" with columns -1', () => {
          expect(moveAction).toEqual({ type: "move", rows: 0, columns: -1 });
        });
        When('mapping drag key "ArrowLeft" in "resize" mode', () => {
          resizeAction = dragKeyAction("ArrowLeft", "resize");
        });
        Then('key action type is "ignore"', () => {
          expect(resizeAction).toEqual({ type: "ignore" });
        });
        When('formatting refused drag message with reason "Closed room"', () => {
          const candidate = buildChange(layout, item, placement, "move", { row: 0, column: 1 }, "keyboard");
          message = defaultDragMessage({
            type: "over",
            kind: "move",
            item,
            candidate,
            allowed: false,
            reason: "Closed room",
            column: layout.columns[1],
            label: "Booking",
          });
        });
        Then('message contains "not allowed: Closed room"', () => {
          expect(message).toContain("not allowed: Closed room");
        });
      },
    );

    RuleScenario(
      "same-cell reorder helpers compute gaps, events, order updates, and messages",
      ({ Given, And, When, Then }) => {
        let layout: TimetableLayout;
        let stacked: TimetableItem[] = [];
        let cellCards: CardPlacement[] = [];
        let gap = -1;
        let targetIndex: number | null = null;
        let visualGap = -1;
        let reorderEvent: ItemReorderEvent<TimetableItem> | null = null;
        let updated: TimetableItem[] = [];
        let msgs: string[] = [];

        Given('a timetable layout from "09:00" to "10:00" with step 30 and columns "a, b"', () => {
          layout = computeLayout([], [{ id: "a" }, { id: "b" }], { start: "09:00", end: "10:00", step: 30 });
        });
        And('stacked items "p1, p2, p3" in column "a" at "09:00" to "09:30"', () => {
          stacked = ["p1", "p2", "p3"].map((id, order) => ({
            id,
            column: "a",
            start: "09:00",
            end: "09:30",
            order,
          }));
          layout = computeLayout(stacked, [{ id: "a" }, { id: "b" }], { start: "09:00", end: "10:00", step: 30 });
          cellCards = layout.placements
            .filter((p): p is CardPlacement => p.kind === "card" && p.column === "a")
            .sort((x, y) => x.line - y.line);
        });
        When('resolving reorder gap at pointer Y 45 for midpoints "20, 60, 100"', () => {
          gap = resolveReorderGap(45, [20, 60, 100]);
        });
        Then("reorder gap is 1", () => {
          expect(gap).toBe(1);
        });
        When("converting gap 3 from index 0 with 3 cards to target index", () => {
          targetIndex = reorderGapToIndex(0, 3, 3);
        });
        Then("target reorder index is 2", () => {
          expect(targetIndex).toBe(2);
        });
        When("converting target index 2 from index 0 back to visual gap", () => {
          visualGap = reorderIndexToGap(0, 2);
        });
        Then("visual gap is 3", () => {
          expect(visualGap).toBe(3);
        });
        When('building a reorder event moving "p1" to index 2 via "keyboard"', () => {
          const item = stacked[0];
          const placement = cellCards[0];
          reorderEvent = item && placement ? buildReorder(layout, item, placement, cellCards, 2, "keyboard") : null;
        });
        Then('ordered ids are "p2, p3, p1" with before "p3" and after null', () => {
          expect(reorderEvent?.orderedIds).toEqual(["p2", "p3", "p1"]);
          expect(reorderEvent?.beforeItemId).toBe("p3");
          expect(reorderEvent?.afterItemId).toBeNull();
        });
        When("applying the reorder event to the stacked items", () => {
          updated = reorderEvent ? applyItemReorder(stacked, reorderEvent) : [];
        });
        Then('item orders match "p2:0, p3:1, p1:2"', () => {
          const summary = updated
            .map((it) => `${it.id}:${it.order}`)
            .sort((a, b) => Number(a.split(":")[1]) - Number(b.split(":")[1]))
            .join(", ");
          expect(summary).toBe("p2:0, p3:1, p1:2");
        });
        When(
          'formatting reorder messages for pickup, allowed over, refused over with reason "Locked", and drop',
          () => {
            const item = stacked[0] ?? null;
            msgs = [
              defaultDragMessage({
                type: "pickup",
                kind: "move",
                item,
                candidate: null,
                reorder: null,
                allowed: true,
                column: layout.columns[0],
                label: "First",
              }),
              defaultDragMessage({
                type: "over",
                kind: "move",
                item,
                candidate: null,
                reorder: reorderEvent,
                allowed: true,
                column: layout.columns[0],
                label: "First",
              }),
              defaultDragMessage({
                type: "over",
                kind: "move",
                item,
                candidate: null,
                reorder: reorderEvent,
                allowed: false,
                reason: "Locked",
                column: layout.columns[0],
                label: "First",
              }),
              defaultDragMessage({
                type: "drop",
                kind: "move",
                item,
                candidate: null,
                reorder: reorderEvent,
                allowed: true,
                column: layout.columns[0],
                label: "First",
              }),
            ];
          },
        );
        Then("reorder messages describe the reorder operation accurately", () => {
          expect(msgs[0]).toContain("Reordering First");
          expect(msgs[1]).toBe("position 3 of 3");
          expect(msgs[2]).toBe("position 3 of 3, not allowed: Locked");
          expect(msgs[3]).toBe("First moved to position 3 of 3");
        });
      },
    );
  });

  Rule("Grid keyboard navigation (keyboard.ts)", ({ RuleScenario }) => {
    RuleScenario("nextPosition mirrors Left and Right in RTL mode and walks cell targets", ({ Given, When, Then }) => {
      let shape: GridShape;
      let next: ReturnType<typeof nextPosition>;

      Given("a 4x3 grid with pageSize 2 and 2 targets in row 0 column 0", () => {
        shape = {
          rowCount: 4,
          columnCount: 3,
          pageSize: 2,
          targets: (row, col) => (row === 0 && col === 0 ? 2 : 1),
        };
      });
      When('pressing "ArrowDown" from row 0 column 0 index 0', () => {
        next = nextPosition({ row: 0, column: 0, index: 0 }, { key: "ArrowDown" }, shape);
      });
      Then("next position is row 0 column 0 index 1", () => {
        expect(next).toEqual({ row: 0, column: 0, index: 1 });
      });
      When('pressing "ArrowRight" from row 0 column 0 index 0 in LTR', () => {
        next = nextPosition({ row: 0, column: 0, index: 0 }, { key: "ArrowRight", rtl: false }, shape);
      });
      Then("next position is row 0 column 1 index 0", () => {
        expect(next).toEqual({ row: 0, column: 1, index: 0 });
      });
      When('pressing "ArrowRight" from row 0 column 1 index 0 in RTL', () => {
        next = nextPosition({ row: 0, column: 1, index: 0 }, { key: "ArrowRight", rtl: true }, shape);
      });
      Then("next position is row 0 column 0 index 0", () => {
        expect(next).toEqual({ row: 0, column: 0, index: 0 });
      });
      When('pressing "End" with ctrl from row 0 column 0 index 0', () => {
        next = nextPosition({ row: 0, column: 0, index: 0 }, { key: "End", ctrlKey: true }, shape);
      });
      Then("next position is row 3 column 2 index 0", () => {
        expect(next).toEqual({ row: 3, column: 2, index: 0 });
      });
      When('pressing "PageDown" from row 0 column 0 index 0', () => {
        next = nextPosition({ row: 0, column: 0, index: 0 }, { key: "PageDown" }, shape);
      });
      Then("next position is row 2 column 0 index 0", () => {
        expect(next).toEqual({ row: 2, column: 0, index: 0 });
      });
    });

    RuleScenario("clampPosition and parsePosition guard invalid values", ({ Given, When, Then }) => {
      let shape: GridShape;
      let clamped: ReturnType<typeof clampPosition>;
      let parsed: ReturnType<typeof parsePosition>;
      let bad: ReturnType<typeof parsePosition>;

      Given("a 4x3 grid with pageSize 2 and 2 targets in row 0 column 0", () => {
        shape = {
          rowCount: 4,
          columnCount: 3,
          pageSize: 2,
          targets: (row, col) => (row === 0 && col === 0 ? 2 : 1),
        };
      });
      When("clamping position row 9 column 9 index 5", () => {
        clamped = clampPosition({ row: 9, column: 9, index: 5 }, shape);
      });
      Then("clamped position is row 3 column 2 index 0", () => {
        expect(clamped).toEqual({ row: 3, column: 2, index: 0 });
      });
      When('parsing position string "1:2:0"', () => {
        parsed = parsePosition("1:2:0");
      });
      Then("parsed position is row 1 column 2 index 0", () => {
        expect(parsed).toEqual({ row: 1, column: 2, index: 0 });
      });
      When('parsing position string "1:-1:0"', () => {
        bad = parsePosition("1:-1:0");
      });
      Then("parsed position is null", () => {
        expect(bad).toBeNull();
      });
    });
  });

  Rule("Virtualization window math (virtual.ts)", ({ RuleScenario, RuleScenarioOutline }) => {
    RuleScenarioOutline("shouldVirtualize respects auto threshold and explicit overrides", ({ When, Then }, vars) => {
      let actual = false;

      When('checking shouldVirtualize with option "<option>" rows <rows> cols <cols> threshold 1500', () => {
        const opt: VirtualizeOption = vars.option === "auto" ? "auto" : vars.option === "true";
        actual = shouldVirtualize(opt, Number(vars.rows), Number(vars.cols), 1500);
      });
      Then("virtualized is <expected>", () => {
        expect(actual).toBe(vars.expected === "true");
      });
    });

    RuleScenario(
      "rowSizes, visibleRows, visibleColumns, and bodyRowTracks compute tracks accurately",
      ({ Given, When, Then }) => {
        let rows: Row[] = [];
        let sizes: ReturnType<typeof rowSizes>;
        let rowRangeResult: [number, number] = [0, 0];
        let colRangeResult: [number, number] = [0, 0];
        let tracks = "";

        Given('default theme metrics and 6 rows with lines "1, 2, 1, 1, 1, 1"', () => {
          rows = [1, 2, 1, 1, 1, 1].map((lines, index) => ({
            index,
            start: 540 + index * 10,
            end: 550 + index * 10,
            lines,
          }));
        });
        When("computing rowSizes with row 0 measured at 66 px", () => {
          const measured = new Float64Array(rows.length).fill(Number.NaN);
          measured[0] = 66;
          sizes = rowSizes(rows, DEFAULT_METRICS, measured);
        });
        Then("rowSizes ratio is 2", () => {
          expect(sizes.ratio).toBe(2);
        });
        When("computing visibleRows for viewport 0 to 120 with overscan 0", () => {
          rowRangeResult = visibleRows(sizes.offsets, 0, 120, 0);
        });
        Then("visible range is 0 to 2", () => {
          expect(rowRangeResult).toEqual([0, 2]);
        });
        When('computing visibleColumns with custom offsets "0, 100, 300, 500" for 120 to 320 overscan 0', () => {
          colRangeResult = visibleColumns(3, 572, 120, 320, DEFAULT_METRICS, 0, new Float64Array([0, 100, 300, 500]));
        });
        Then("visible column range is 1 to 3", () => {
          expect(colRangeResult).toEqual([1, 3]);
        });
        When("formatting bodyRowTracks for rendered rows 2 to 4", () => {
          tracks = bodyRowTracks(rows, 2, 4);
        });
        Then(
          'tracks string equals "calc(1 * var(--_et-line-height) + 0 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px) calc(2 * var(--_et-line-height) + 1 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px) repeat(2, auto) repeat(2, calc(1 * var(--_et-line-height) + 0 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px))"',
          () => {
            expect(tracks).toBe(
              "calc(1 * var(--_et-line-height) + 0 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px) calc(2 * var(--_et-line-height) + 1 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px) repeat(2, auto) repeat(2, calc(1 * var(--_et-line-height) + 0 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px))",
            );
          },
        );
      },
    );
  });

  Rule("Header metadata and item row indexing (view.ts)", ({ RuleScenario }) => {
    RuleScenario(
      "computeColumnHeaderMeta aggregates lanes, hidden bars, and distinct items across nested headers",
      ({ Given, When, Then, And }) => {
        let layout: TimetableLayout;
        let indexed: ReturnType<typeof indexPlacements>;
        let meta: ReturnType<typeof computeColumnHeaderMeta>;

        Given("a nested layout with maxBarLanes 1 and overlapping items in day 1 rooms", () => {
          layout = computeLayout(
            [
              { id: "i1", column: "a", start: "09:00", end: "10:00" },
              { id: "i2", column: "a", start: "09:00", end: "10:00" },
              { id: "i3", column: "a", start: "09:10", end: "10:00" },
              { id: "i4", column: "b", start: "09:00", end: "09:30" },
            ],
            [
              {
                id: "d1",
                label: "Day 1",
                children: [
                  { id: "a", label: "Room A" },
                  { id: "b", label: "Room B" },
                ],
              },
            ],
            { start: "09:00", end: "11:00", step: 10, maxBarLanes: 1 },
          );
        });
        When("indexing placements and computing header metadata", () => {
          indexed = indexPlacements(layout);
          meta = computeColumnHeaderMeta(layout);
        });
        Then('leaf "a" has barLanes 1 hiddenBars 2 itemCount 3', () => {
          expect(meta.get("a")).toMatchObject({ barLanes: 1, hiddenBars: 2, itemCount: 3 });
        });
        And('group "d1" has barLanes 2 hiddenBars 2 itemCount 4', () => {
          expect(meta.get("d1")).toMatchObject({ barLanes: 2, hiddenBars: 2, itemCount: 4 });
        });
        And('rowsByItem for "i1" contains row 0', () => {
          expect([...(indexed.rowsByItem.get("i1") ?? [])]).toEqual([0]);
        });
        And("defaultHiddenBarsLabel formats singular and plural counts", () => {
          expect(defaultHiddenBarsLabel(1)).toBe("+1 hidden duration bar");
          expect(defaultHiddenBarsLabel(2)).toBe("+2 hidden duration bars");
        });
      },
    );
  });

  Rule("Pinned top band grouping and bidirectional move helpers (pinned.ts)", ({ RuleScenario }) => {
    RuleScenario(
      "groupPinnedTopItems, buildMoveToPinnedTop, buildScheduleFromPinnedTop, and applyPinnedTopMove behave consistently",
      ({ Given, When, Then }) => {
        let layout: TimetableLayout;
        let pinned: (PinnedTopItem & { title: string })[];
        let grouped: ReturnType<typeof groupPinnedTopItems<PinnedTopItem & { title: string }>>;
        let moveToTop: ReturnType<typeof buildMoveToPinnedTop<TimetableItem>>;
        let scheduled: ReturnType<typeof buildScheduleFromPinnedTop<PinnedTopItem & { title: string }>>;
        let applied: (PinnedTopItem & { title: string })[];

        Given('leaf columns "a, b" and pinned top items with mixed order and an unknown column', () => {
          layout = computeLayout(
            [{ id: "b1", column: "a", start: "09:00", end: "09:20" }],
            [{ id: "a" }, { id: "b" }],
            {
              start: "09:00",
              end: "10:00",
              step: 10,
            },
          );
          pinned = [
            { id: "p2", column: "a", order: 2, title: "Second" },
            { id: "p1", column: "a", order: 1, duration: 25, title: "First" },
            { id: "q1", column: "b", order: 0, title: "Queued" },
            { id: "miss", column: "unknown", title: "Skipped" },
          ];
        });
        When("grouping pinned top items", () => {
          grouped = groupPinnedTopItems(pinned, layout.columns);
        });
        Then('column "a" is ordered "p1, p2" with maxLines 2 and "miss" is skipped', () => {
          expect(grouped.itemsByColumn.get("a")?.map((x) => x.id)).toEqual(["p1", "p2"]);
          expect(grouped.maxLines).toBe(2);
          expect(grouped.skipped).toEqual([{ itemId: "miss", reason: "unknown-column" }]);
        });
        When('moving body item "b1" into column "b" of the pinned top band', () => {
          const card = layout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === "b1");
          moveToTop = card
            ? buildMoveToPinnedTop(layout, { id: "b1", column: "a", start: "09:00", end: "09:20" }, card, 1, "pointer")
            : null;
        });
        Then('the moveToPinnedTop event targets column "b" with previous start 540', () => {
          expect(moveToTop?.column).toBe("b");
          expect(moveToTop?.previous.start).toBe(540);
        });
        When('scheduling pinned item "p1" with duration 25 into row 1 of column "b"', () => {
          const p1 = pinned[1];
          scheduled = p1 ? buildScheduleFromPinnedTop(layout, p1, 1, 1, "pointer") : null;
        });
        Then("the schedule event spans 550 to 580", () => {
          expect(scheduled?.start).toBe(550);
          expect(scheduled?.end).toBe(580);
        });
        When('moving pinned item "p1" to index 0 of column "b" and applying the move', () => {
          const p1 = pinned[1];
          const ev = p1 ? buildPinnedTopMove(layout.columns, grouped.itemsByColumn, p1, 1, 0, "keyboard") : null;
          applied = ev ? applyPinnedTopMove(pinned, ev) : [];
        });
        Then('column "b" order places "p1" at 0 and existing "q1" at 1', () => {
          expect(applied.find((x) => x.id === "p1")).toMatchObject({ column: "b", order: 0 });
          expect(applied.find((x) => x.id === "q1")).toMatchObject({ column: "b", order: 1 });
        });
      },
    );
  });

  Rule("Background ranges, collapsed empty ranges, and proportional now indicator (ranges.ts)", ({ RuleScenario }) => {
    RuleScenario(
      "resolveBackgroundRanges, composeCellDisabled, computeCollapsedRanges, and computeNowIndicator work together",
      ({ Given, When, Then, And }) => {
        let layout: TimetableLayout;
        let resolved: ReturnType<typeof resolveBackgroundRanges>;
        let collapsed: ReturnType<typeof computeCollapsedRanges>;

        Given('columns "a, b" from "09:00" to "12:00" step 30 with an item at "09:00" to "09:30"', () => {
          layout = computeLayout(
            [{ id: "m1", column: "a", start: "09:00", end: "09:30" }],
            [{ id: "a" }, { id: "b" }],
            { start: "09:00", end: "12:00", step: 30 },
          );
        });
        When("resolving business, collapsible lunch break, and blocked maintenance ranges", () => {
          resolved = resolveBackgroundRanges(
            [
              { start: "09:00", end: "12:00", kind: "business", label: "Open" },
              { start: "10:00", end: "11:00", kind: "break", label: "Lunch", collapsible: true },
              { column: "b", start: "09:00", end: "09:30", kind: "blocked", reason: "Maintenance" },
            ],
            layout,
          );
        });
        Then('cell "0, 1" is disabled with reason "Maintenance"', () => {
          const composed = composeCellDisabled(undefined, resolved.disabledCellReasons);
          const colB = layout.columns[1];
          expect(colB).toBeDefined();
          if (!colB) return;
          expect(composed.isCellDisabled?.({ column: "b", row: 0, start: 540, end: 570 }, colB)).toBe(true);
          expect(composed.getCellDisabledReason?.({ column: "b", row: 0, start: 540, end: 570 }, colB)).toBe(
            "Maintenance",
          );
        });
        And('collapsing with now at "11:45" hides only row 3 under summary "10:00–11:00"', () => {
          const nowPos = computeNowIndicator(layout.rows, "11:45");
          collapsed = computeCollapsedRanges(layout, {
            backgroundRanges: resolved.bands,
            nowRow: nowPos?.row,
          });
          expect([...collapsed.hiddenRows]).toEqual([3]);
          const firstRange = collapsed.ranges[0];
          expect(firstRange).toBeDefined();
          if (firstRange) expect(defaultCollapsedRangeLabel(firstRange)).toBe("10:00–11:00 · Lunch");
        });
        And('computeNowIndicator places "11:45" at row 5 with offset 0.5', () => {
          expect(computeNowIndicator(layout.rows, "11:45")).toEqual({ row: 5, offset: 0.5, minutes: 705 });
        });
      },
    );
  });

  Rule("Overlap detection, multi-selection, and batch drag move (selection.ts)", ({ RuleScenario }) => {
    RuleScenario(
      "findOverlappingItems, computeNextSelection, buildBatchMove, applyItemsMove, and computeGuardedCanDropBatch work together",
      ({ Given, When, Then }) => {
        let items: TimetableItem[];
        let layout: TimetableLayout;
        let overlaps: TimetableItem[];
        let selected: readonly string[];
        let moved: TimetableItem[];
        let guardAllowed: boolean | string;
        let guardOob: boolean | string;
        const columns = [
          { id: "a", label: "Room A" },
          { id: "b", label: "Room B" },
          { id: "c", label: "Room C" },
        ];

        Given('columns "a, b, c" from "09:00" to "11:00" step 30 with items "i1, i2, i3"', () => {
          items = [
            { id: "i1", column: "a", start: "09:00", end: "09:30" },
            { id: "i2", column: "b", start: "09:30", end: "10:00" },
            { id: "i3", column: "a", start: "09:30", end: "10:00" },
          ];
          layout = computeLayout(items, columns, { start: "09:00", end: "11:00", step: 30 });
        });
        When('finding items overlapping "09:00" to "09:45" in column "a" excluding "i1"', () => {
          overlaps = findOverlappingItems(items, { column: "a", start: "09:00", end: "09:45" }, { excludeIds: ["i1"] });
        });
        Then('the overlapping item ids are "i3"', () => {
          expect(overlaps.map((entry) => entry.id)).toEqual(["i3"]);
        });
        When('toggling "i2" after selecting "i1" and requesting an additive range to "i3"', () => {
          const ordered = orderedItemIds(layout);
          const first = computeNextSelection({
            currentIds: ["i1"],
            orderedIds: ordered,
            action: "toggle",
            targetId: "i2",
            via: "pointer",
          });
          const second = computeNextSelection({
            currentIds: first.selectedIds,
            orderedIds: ordered,
            action: "range",
            targetId: "i3",
            anchorId: "i1",
            additive: true,
            via: "pointer",
          });
          selected = second.selectedIds;
        });
        Then('the selection contains "i1, i2, i3"', () => {
          expect(selected).toEqual(["i1", "i2", "i3"]);
        });
        When('moving selected items "i1, i2" by delta row 1 column 1 and guarding with overlap check', () => {
          const itemById = new Map(items.map((it) => [it.id, it]));
          const card = layout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === "i1");
          const i1 = items[0];
          if (!card || !i1) throw new Error("Missing i1 placement");
          const primary = { item: i1, placement: card };
          const members = collectBatchMembers(layout, itemById, primary, new Set(["i1", "i2"]));
          const built = buildBatchMove(layout, primary, members, { row: 1, column: 1 }, "pointer");
          if (!built) throw new Error("Expected batch move");
          const excluded = new Set(built.event.changes.map((c) => c.item.id));
          guardAllowed = computeGuardedCanDropBatch(built.event, built.outOfBounds, layout, {
            columns,
            start: "09:00",
            end: "11:00",
            step: 30,
            mode: "start",
            isCellDisabled: undefined,
            canDropItem: undefined,
            canDropItems: (ev) =>
              ev.changes.every(
                (change) =>
                  findOverlappingItems(
                    items,
                    { id: change.item.id, column: change.column, start: change.start, end: change.end },
                    { excludeIds: excluded },
                  ).length === 0,
              ),
          });
          moved = applyItemsMove(items, built.event);
        });
        Then("the batch move is allowed and applies updated times immutably", () => {
          expect(guardAllowed).toBe(true);
          expect(moved.map((it) => [it.id, it.column, it.start, it.end])).toEqual([
            ["i1", "b", 570, 600],
            ["i2", "c", 600, 630],
            ["i3", "a", "09:30", "10:00"],
          ]);
          expect(moved[2]).toBe(items[2]);
        });
        When("guarding a batch move that falls out of bounds", () => {
          const itemById = new Map(items.map((it) => [it.id, it]));
          const card = layout.placements.find((p): p is CardPlacement => p.kind === "card" && p.itemId === "i1");
          const i1 = items[0];
          if (!card || !i1) throw new Error("Missing i1 placement");
          const primary = { item: i1, placement: card };
          const members = collectBatchMembers(layout, itemById, primary, new Set(["i1", "i2"]));
          const built = buildBatchMove(layout, primary, members, { row: 3, column: 2 }, "pointer");
          if (!built) throw new Error("Expected out-of-bounds batch move");
          guardOob = computeGuardedCanDropBatch(built.event, built.outOfBounds, layout, {
            columns,
            start: "09:00",
            end: "11:00",
            step: 30,
            mode: "start",
            isCellDisabled: undefined,
            canDropItem: undefined,
          });
        });
        Then("computeGuardedCanDropBatch returns false", () => {
          expect(guardOob).toBe(false);
        });
      },
    );
  });

  Rule("Interactive column resizing and sibling reordering", ({ RuleScenario }) => {
    RuleScenario(
      "Column resize clamps width and sibling reorder preserves pin and group boundaries",
      ({ Given, When, Then }) => {
        let defs: ColumnDef[] = [];
        let ltrWidth = 0;
        let rtlWidth = 0;
        let reordered: ColumnDef[] = [];

        Given("columns with pinned start, unpinned siblings, and a nested group", () => {
          defs = [
            { id: "p", pinned: "start", width: 120 },
            { id: "a", width: 150, minWidth: 80 },
            { id: "b", width: 150 },
            { id: "g", children: [{ id: "g1" }, { id: "g2" }] },
          ];
        });
        When('resizing column "a" by delta 40 in LTR and RTL', () => {
          ltrWidth = computeResizedWidth(150, 40, false, 80);
          rtlWidth = computeResizedWidth(150, 40, true, 80);
        });
        Then("resized widths respect direction and minimum bounds", () => {
          expect(ltrWidth).toBe(190);
          expect(rtlWidth).toBe(110);
          expect(applyColumnResize(defs, { columnId: "a", width: ltrWidth })[1]?.width).toBe(190);
          expect(defs[1]?.width).toBe(150);
        });
        When('reordering column "a" to sibling index 1', () => {
          const { leaves } = flattenColumns(defs);
          const ev = buildColumnReorder(leaves, "a", 1, "keyboard");
          if (!ev) throw new Error("Expected column reorder event");
          reordered = applyColumnReorder(defs, ev);
        });
        Then("applyColumnReorder swaps only the targeted sibling slots immutably", () => {
          expect(reordered.map((c) => c.id)).toEqual(["p", "b", "a", "g"]);
          expect(defs.map((c) => c.id)).toEqual(["p", "a", "b", "g"]);
        });
      },
    );
  });

  Rule("Built-in i18n message presets (messages.ts)", ({ RuleScenario }) => {
    RuleScenario(
      "enMessages, koMessages, jaMessages, and resolveMessages format localized labels and announcements",
      ({ When, Then }) => {
        let resolved: TimetableMessages = enMessages;
        let samples: { en: string[]; ko: string[]; ja: string[] } = { en: [], ko: [], ja: [] };

        When('resolving messages with koMessages and an explicit tableLabel override "Custom Board"', () => {
          resolved = resolveMessages({ ...koMessages, tableLabel: "Custom Board" });
        });
        Then("resolved messages keep the override and localize remaining labels and announcements", () => {
          expect(resolved.tableLabel).toBe("Custom Board");
          expect(resolved.timeColumnLabel).toBe(koMessages.timeColumnLabel);
          expect(resolved.pinnedTopLabel).toBe(koMessages.pinnedTopLabel);
          expect(resolved.columnFooterLabel).toBe(koMessages.columnFooterLabel);
          expect(resolved.columnResized("Room A", 180)).toContain("180");
        });
        When(
          "formatting hidden bars, resize labels, and drag messages in enMessages, koMessages, and jaMessages",
          () => {
            const item: TimetableItem = { id: "x", column: "a", start: "09:00", end: "09:30" };
            const col = { id: "a", label: "Room A", index: 0, path: ["a"], pathLabels: [] };
            const fmt = (m: TimetableMessages) => [
              m.hiddenBarsLabel(2),
              m.resizeColumnLabel("Room A"),
              m.batchItemsCount(3),
              m.dragMessage({
                type: "cancel",
                kind: "move",
                item,
                candidate: null,
                allowed: true,
                column: col,
                label: "Standup",
              }),
            ];
            samples = { en: fmt(enMessages), ko: fmt(koMessages), ja: fmt(jaMessages) };
          },
        );
        Then("each preset returns distinct localized strings for its locale", () => {
          expect(samples.en[0]).toContain("hidden duration bars");
          expect(samples.ko[0]).toContain("숨겨진");
          expect(samples.ja[0]).toContain("非表示");
          expect(new Set([samples.en[1], samples.ko[1], samples.ja[1]]).size).toBe(3);
          expect(new Set([samples.en[2], samples.ko[2], samples.ja[2]]).size).toBe(3);
          expect(new Set([samples.en[3], samples.ko[3], samples.ja[3]]).size).toBe(3);
        });
      },
    );

    RuleScenario("arMessages formats Arabic labels and announcements with an injected time range", ({ When, Then }) => {
      let announcement = "";
      let collapsed = "";

      When("formatting a move and a collapsed range with arMessages and an Arabic digit time adapter", () => {
        const { formatTimeRange } = resolveTimeAdapter(
          createIntlTimeAdapter("ar-SA", { numberingSystem: "arab", rangeSeparator: " - " }),
        );
        const item: TimetableItem = { id: "x", column: "a", start: "09:00", end: "09:30" };
        const layout = computeLayout([item], [{ id: "a" }], { start: "09:00", end: "10:00", step: 30 });
        const placement = layout.placements.find((p): p is CardPlacement => p.kind === "card") as CardPlacement;
        const candidate = buildChange(layout, item, placement, "move", { row: 1, column: 0 }, "keyboard");
        announcement = arMessages.dragMessage({
          type: "drop",
          kind: "move",
          item,
          candidate,
          allowed: true,
          column: layout.columns[0],
          label: "Standup",
          formatTimeRange,
        });
        collapsed = arMessages.collapsedRangeLabel(
          { rowStart: 0, rowEnd: 1, start: 540, end: 600, rowCount: 2 },
          formatTimeRange,
        );
      });
      Then("the Arabic announcements contain Arabic text and Arabic digits", () => {
        expect(announcement).toContain("تم نقل Standup");
        expect(announcement).toContain("٠٩:٣٠");
        expect(collapsed).toContain("الفترات الفارغة");
        expect(collapsed).toContain("١٠:٠٠");
      });
    });
  });

  Rule("Dependency-injected time adapters (timeAdapter.ts)", ({ RuleScenario }) => {
    RuleScenario("createIntlTimeAdapter formats 12-hour and Arabic digit wall-clock times", ({ When, Then, And }) => {
      const english = resolveTimeAdapter(createIntlTimeAdapter("en-US"));
      let englishRange = "";
      let arabicTime = "";

      When("formatting 570 to 630 with en-US and ar-SA Intl adapters", () => {
        englishRange = english.formatTimeRange(570, 630);
        arabicTime = resolveTimeAdapter(createIntlTimeAdapter("ar-SA", { numberingSystem: "arab" })).formatTime(570);
      });
      Then("the en-US range is in 12-hour form and the ar-SA time uses Arabic digits", () => {
        expect(englishRange).toMatch(/0?9:30/);
        expect(englishRange).toContain("10:30");
        expect(englishRange).toContain("AM");
        expect(arabicTime).toContain("٠٩:٣٠");
      });
      And("overnight 1320 to 1500 is joined with an en dash", () => {
        expect(english.formatTimeRange(1320, 1500)).toBe(`${english.formatTime(1320)}–${english.formatTime(60)}`);
      });
    });

    RuleScenario(
      "A custom parseTime and formatTimeRange drive layout, ranges, and previews",
      ({ Given, When, Then }) => {
        let adapter: ResolvedTimeAdapter;
        let layout: TimetableLayout;
        const results: unknown[] = [];

        Given("a custom adapter that reads hour-letter times and writes from-to ranges", () => {
          adapter = resolveTimeAdapter({
            formatTime: (m) => `@${m}`,
            formatTimeRange: (s, e) => `${s}-${e}`,
            parseTime: (input) => {
              if (typeof input !== "string") return toMinutes(input);
              const [hour, minute] = input.split("h");
              return Number(hour) * 60 + Number(minute);
            },
          });
        });
        When("laying out and previewing items written in that form", () => {
          const { parseTime, formatTime, formatTimeRange } = adapter;
          const item: TimetableItem = { id: "x", column: "a", start: "9h00", end: "9h30" };
          const options = { start: "9h00", end: "11h00", step: 30, parseTime };
          layout = computeLayout([item], [{ id: "a" }], options);
          const placement = layout.placements.find((p): p is CardPlacement => p.kind === "card") as CardPlacement;
          const change = buildChange(
            layout,
            item,
            placement,
            "move",
            { row: 1, column: 0 },
            "keyboard",
            "end",
            parseTime,
          );
          const preview = computeDragPreview(
            {
              kind: "move",
              via: "keyboard",
              item,
              placement,
              target: { row: 1, column: 0 },
              change,
              allowed: true,
              outside: false,
            },
            { ...options, columns: [{ id: "a" }], isCellDisabled: undefined, canDropItem: undefined },
            undefined,
            formatTimeRange,
          );
          const column = layout.columns[0] as LeafColumn;
          results.push(
            resolveBackgroundRanges([{ start: "10h00", end: "10h30" }], layout, parseTime).bands[0]?.rowStart,
            computeNowIndicator(layout.rows, "9h45", parseTime),
            findRowForTime(layout.rows, "10h30", parseTime),
            timeRange(item, formatTimeRange, parseTime),
            preview?.label,
            defaultGetCellLabel({ column: "a", row: 0, start: 540, end: 570 }, column, formatTime),
            defaultCollapsedRangeLabel({ rowStart: 2, rowEnd: 3, start: 600, end: 660, rowCount: 2 }, formatTimeRange),
          );
        });
        Then("rows, ranges, the now indicator, and labels follow the adapter", () => {
          expect(layout.rows).toHaveLength(4);
          expect(results).toEqual([
            2,
            { row: 1, offset: 0.5, minutes: 585 },
            3,
            "540-570",
            "570-600",
            "a, @540",
            "600-660 · 2 empty slots",
          ]);
        });
      },
    );
  });
  Rule("Schedule edits can be undone and redone (history.ts)", ({ RuleScenario }) => {
    RuleScenario("Move, resize, and group schedule edits in history", ({ Given, When, Then }) => {
      const appointment: TimetableItem = { id: "appointment", column: "a", start: 540, end: 570 };
      const history = createScheduleHistory([appointment]);
      const edit = (column: string, start: number, end: number, label: string) =>
        history.push((items) => applyItemChange(items, { item: appointment, column, start, end }), label);
      const expectPosition = (column: string, start: number, end: number) =>
        expect(history.getSnapshot().present).toEqual([{ id: appointment.id, column, start, end }]);

      Given("an appointment in room a from 09:00 to 09:30", () => {
        expectPosition("a", 540, 570);
        expect(history.getSnapshot()).toStrictEqual({
          present: [appointment],
          past: [],
          future: [],
          canUndo: false,
          canRedo: false,
        });
      });
      When("moving the appointment to room b at 09:30", () => {
        edit("b", 570, 600, "move");
      });
      Then("the appointment is in room b from 09:30 to 10:00", () => {
        expectPosition("b", 570, 600);
        expect(history.getSnapshot().canUndo).toBe(true);
        expect(history.getSnapshot().label).toBe("move");
      });
      When("resizing the appointment to end at 10:30", () => {
        edit("b", 570, 630, "resize");
      });
      Then("the appointment is in room b from 09:30 to 10:30", () => {
        expectPosition("b", 570, 630);
      });
      When("moving and resizing the appointment in one batch", () => {
        history.batch(() => {
          edit("a", 570, 630, "move");
          edit("a", 600, 660, "resize");
        }, "grouped edit");
      });
      Then("the batch adds one undo entry and ends in room a from 10:00 to 11:00", () => {
        expectPosition("a", 600, 660);
        expect(history.getSnapshot().past).toEqual([
          [appointment],
          [{ id: appointment.id, column: "b", start: 570, end: 600 }],
          [{ id: appointment.id, column: "b", start: 570, end: 630 }],
        ]);
        expect(history.getSnapshot().label).toBe("grouped edit");
      });
      When("undoing with Ctrl+Z", () => {
        const action = historyKeyAction({ key: "Z", ctrlKey: true });
        expect(action).toBe("undo");
        if (action) history[action]();
      });
      Then("the appointment is restored to room b from 09:30 to 10:30", () => {
        expectPosition("b", 570, 630);
        expect(history.getSnapshot().label).toBe("resize");
        expect(history.getSnapshot().canRedo).toBe(true);
      });
      When("redoing with Cmd+Shift+Z", () => {
        const action = historyKeyAction({ key: "Z", metaKey: true, shiftKey: true });
        expect(action).toBe("redo");
        if (action) history[action]();
      });
      Then("the batched appointment is restored to room a from 10:00 to 11:00", () => {
        expectPosition("a", 600, 660);
        expect(history.getSnapshot().future).toEqual([]);
        expect(history.getSnapshot().label).toBe("grouped edit");
      });
      When("undoing again and moving the appointment to room c", () => {
        history.undo();
        edit("c", 570, 630, "new move");
      });
      Then("the new move clears redo history and leaves the appointment in room c", () => {
        expectPosition("c", 570, 630);
        expect(history.getSnapshot().canRedo).toBe(false);
        expect(history.getSnapshot().future).toEqual([]);
        expect(history.redo()).toBeUndefined();
      });
    });

    RuleScenario("Discard speculative edits and start a fresh schedule", ({ Given, When, Then }) => {
      const initial: TimetableItem = { id: "appointment", column: "a", start: 540, end: 570 };
      const history = createScheduleHistory(initial, {
        limit: 2,
        isEqual: (a, b) => a.column === b.column && a.start === b.start && a.end === b.end,
      });
      const notifications: ReturnType<typeof history.getSnapshot>[] = [];
      const listener = (snapshot: ReturnType<typeof history.getSnapshot>) => notifications.push(snapshot);
      let before: ReturnType<typeof history.getSnapshot>;

      Given("a schedule with a two-entry history and a move available to redo", () => {
        history.push({ ...initial, start: 570, end: 600 });
        history.push({ ...initial, column: "b", start: 570, end: 600 }, "first move");
        const last = history.push((current) => ({ ...current, start: 600, end: 630 }), "last move");
        expect(history.getSnapshot().past).toHaveLength(2);
        history.undo();
        before = history.getSnapshot();
        expect(before).toMatchObject({
          present: { column: "b", start: 570 },
          past: [{ column: "a", start: 570 }],
          future: [last],
          canUndo: true,
          canRedo: true,
          label: "first move",
        });
        history.subscribe(listener);
      });
      When("a tentative batch fails after replacing and pushing appointments", () => {
        const failure = new Error("overlap");
        expect(() =>
          history.batch(() => {
            const updated = history.replace((current) => ({ ...current, end: 615 }), "preview");
            expect(updated.end).toBe(615);
            expect(history.getSnapshot().future).toEqual(before.future);
            history.push({ ...updated, column: "c" });
            throw failure;
          }),
        ).toThrow(failure);
      });
      When("applying a batch that ends at its starting appointment", () => {
        history.batch(() => {
          history.batch(() => history.push({ ...before.present, column: "c" }));
          history.push({ ...before.present }, "discarded preview");
        });
      });
      When("using a redo shortcut without a command modifier", () => {
        for (const event of [
          { key: "y" },
          { key: "z", ctrlKey: true, altKey: true },
          { key: "y", metaKey: true },
          { key: "y", ctrlKey: true, shiftKey: true },
          { key: "y", ctrlKey: true, metaKey: true },
        ]) {
          expect(historyKeyAction(event)).toBeNull();
        }
      });
      const expectUnchanged = () => {
        expect(history.getSnapshot()).toBe(before);
        expect(history.getSnapshot().future).toHaveLength(1);
        expect(notifications).toEqual([]);
      };
      Then("the same snapshot and redo entry are still available", expectUnchanged);
      Then("the finished batch keeps the original history", expectUnchanged);
      Then("ignored shortcuts keep the original history", expectUnchanged);
      When("using Ctrl+Y", () => {
        const action = historyKeyAction({ key: "Y", ctrlKey: true });
        expect(action).toBe("redo");
        if (action) expect(history[action]()).toEqual({ ...initial, column: "b", start: 600, end: 630 });
      });
      Then("the last move is restored", () => {
        const snapshot = history.getSnapshot();
        expect(snapshot).toMatchObject({ present: { column: "b", start: 600 }, future: [], label: "last move" });
        expect(notifications).toEqual([snapshot]);
      });
      When("clearing the history", () => {
        history.clear();
        const cleared = history.getSnapshot();
        history.clear();
        expect(history.getSnapshot()).toBe(cleared);
      });
      Then("both stacks are empty and the last move is still present", () => {
        expect(history.getSnapshot()).toStrictEqual({
          present: { ...initial, column: "b", start: 600, end: 630 },
          past: [],
          future: [],
          canUndo: false,
          canRedo: false,
          label: "last move",
        });
        expect(history.undo()).toBeUndefined();
        expect(notifications).toHaveLength(2);
      });
      When("loading a new appointment in room c", () => {
        expect(history.reset({ ...initial, id: "new", column: "c" })).toEqual({
          ...initial,
          id: "new",
          column: "c",
        });
      });
      Then("only the newly loaded appointment is present", () => {
        expect(history.getSnapshot()).toStrictEqual({
          present: { ...initial, id: "new", column: "c" },
          past: [],
          future: [],
          canUndo: false,
          canRedo: false,
        });
        expect(notifications).toHaveLength(3);
      });
    });
  });
});

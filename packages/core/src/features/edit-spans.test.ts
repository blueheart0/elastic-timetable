import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { expect } from "vitest";
import { type ItemSpan, itemSpan, moveSpan, resizeSpan, toItemTimes } from "../edit.js";
import { computeLayout, rowRange } from "../layout.js";
import type { TimetableLayout } from "../types.js";

const feature = await loadFeature("./edit-spans.feature");

describeFeature(feature, ({ Background, Scenario }) => {
  let layout: TimetableLayout;

  Background(({ Given }) => {
    Given('a day timetable from "09:00" to "12:00" with step 30 and columns "a, b"', () => {
      layout = computeLayout([], [{ id: "a" }, { id: "b" }], { start: "09:00", end: "12:00", step: 30 });
    });
  });

  Scenario(
    "moveSpan preserves duration and in-row offset while moving across rows and columns",
    ({ Given, When, Then, And }) => {
      let span: ItemSpan;
      let next: ItemSpan;

      Given('item "m1" in column "a" from "09:10" to "09:40"', () => {
        span = itemSpan(layout, { id: "m1", column: "a", start: "09:10", end: "09:40" });
      });
      When('moving the span by 2 rows to column "b"', () => {
        next = moveSpan(layout, span, 2, "b");
      });
      Then('the resulting span is column "b" start 610 end 640', () => {
        expect(next).toEqual({ column: "b", start: 610, end: 640 });
      });
      And("toItemTimes produces start 610 end 640 startOnAxis 610 endOnAxis 640", () => {
        expect(toItemTimes(next)).toEqual({
          column: "b",
          start: 610,
          end: 640,
          startOnAxis: 610,
          endOnAxis: 640,
        });
      });
    },
  );

  Scenario("moveSpan clamps the start inside the visible axis without shrinking duration", ({ Given, When, Then }) => {
    let span: ItemSpan;
    let next: ItemSpan;

    Given('item "m2" in column "a" from "09:05" to "09:35"', () => {
      span = itemSpan(layout, { id: "m2", column: "a", start: "09:05", end: "09:35" });
    });
    When("moving the span by -5 rows", () => {
      next = moveSpan(layout, span, -5);
    });
    Then('the resulting span is column "a" start 545 end 575', () => {
      expect(next).toEqual({ column: "a", start: 545, end: 575 });
    });
    When("moving the span by 20 rows", () => {
      next = moveSpan(layout, span, 20);
    });
    Then('the resulting span is column "a" start 695 end 725', () => {
      expect(next).toEqual({ column: "a", start: 695, end: 725 });
    });
  });

  Scenario(
    "resizeSpan adjusts the end edge to row boundaries and enforces one-row minimum",
    ({ Given, When, Then }) => {
      let span: ItemSpan;
      let next: ItemSpan;

      Given('item "r1" in column "a" from "09:00" to "09:30"', () => {
        span = itemSpan(layout, { id: "r1", column: "a", start: "09:00", end: "09:30" });
      });
      When('resizing the "end" edge by 2 rows', () => {
        next = resizeSpan(layout, span, 2, { edge: "end" });
      });
      Then('the resulting span is column "a" start 540 end 630', () => {
        expect(next).toEqual({ column: "a", start: 540, end: 630 });
      });
      When('resizing the "end" edge by -5 rows', () => {
        next = resizeSpan(layout, span, -5, { edge: "end" });
      });
      Then("the resulting span is unchanged", () => {
        expect(next).toBe(span);
      });
    },
  );

  Scenario("resizeSpan adjusts the start edge and keeps it before the end row", ({ Given, When, Then }) => {
    let span: ItemSpan;
    let next: ItemSpan;

    Given('item "r2" in column "a" from "10:00" to "11:00"', () => {
      span = itemSpan(layout, { id: "r2", column: "a", start: "10:00", end: "11:00" });
    });
    When('resizing the "start" edge by -1 rows', () => {
      next = resizeSpan(layout, span, -1, { edge: "start" });
    });
    Then('the resulting span is column "a" start 570 end 660', () => {
      expect(next).toEqual({ column: "a", start: 570, end: 660 });
    });
    When('resizing the "start" edge by 10 rows', () => {
      next = resizeSpan(layout, span, 10, { edge: "start" });
    });
    Then('the resulting span is column "a" start 630 end 660', () => {
      expect(next).toEqual({ column: "a", start: 630, end: 660 });
    });
  });

  Scenario("resizeSpan caps duration strictly under 24 hours on a full-day axis", ({ Given, And, When, Then }) => {
    let fullLayout: TimetableLayout;
    let span: ItemSpan;
    let next: ItemSpan;

    Given('a 24-hour timetable with step 60 and columns "a"', () => {
      fullLayout = computeLayout([], [{ id: "a" }], { start: "00:00", end: "24:00", step: 60 });
    });
    And('item "full" in column "a" from "00:00" to "01:00"', () => {
      span = itemSpan(fullLayout, { id: "full", column: "a", start: "00:00", end: "01:00" });
    });
    When('resizing the "end" edge by 30 rows', () => {
      next = resizeSpan(fullLayout, span, 30, { edge: "end" });
    });
    Then('the resulting span is column "a" start 0 end 1380', () => {
      expect(next).toEqual({ column: "a", start: 0, end: 1380 });
    });
  });

  Scenario("resizeSpan handles carriedOver overnight spans", ({ Given, And, When, Then }) => {
    let nightLayout: TimetableLayout;
    let span: ItemSpan;
    let next: ItemSpan;

    Given('an overnight timetable from "00:00" to "04:00" with step 30 and columns "d1, d2"', () => {
      nightLayout = computeLayout([], [{ id: "d1" }, { id: "d2" }], { start: "00:00", end: "04:00", step: 30 });
    });
    And('a carried-over span in column "d2" from 1380 to 1500', () => {
      span = { column: "d2", start: 1380, end: 1500 };
    });
    When('resizing the carried-over "start" edge by 1 rows', () => {
      next = resizeSpan(nightLayout, span, 1, { carriedOver: true, edge: "start" });
    });
    Then("the resulting span is unchanged", () => {
      expect(next).toBe(span);
    });
    When('resizing the carried-over "end" edge by 2 rows', () => {
      next = resizeSpan(nightLayout, span, 2, { carriedOver: true, edge: "end" });
    });
    Then('the resulting span is column "d2" start 1380 end 1560', () => {
      expect(next).toEqual({ column: "d2", start: 1380, end: 1560 });
    });
  });

  Scenario("toItemTimes wraps overnight end times and keeps 24:00 as 1440", ({ Given, When, Then }) => {
    let first: ItemSpan;
    let second: ItemSpan;
    let firstTimes: ReturnType<typeof toItemTimes>;
    let secondTimes: ReturnType<typeof toItemTimes>;

    Given('an overnight item spanning 1410 to 1470 in column "a"', () => {
      first = { column: "a", start: 1410, end: 1470 };
    });
    When("converting the span with toItemTimes", () => {
      firstTimes = toItemTimes(first);
    });
    Then("toItemTimes produces start 1410 end 30 startOnAxis 1410 endOnAxis 1470", () => {
      expect(firstTimes).toEqual({
        column: "a",
        start: 1410,
        end: 30,
        startOnAxis: 1410,
        endOnAxis: 1470,
      });
    });
    Given('an overnight item spanning 1380 to 1440 in column "a"', () => {
      second = { column: "a", start: 1380, end: 1440 };
    });
    When("converting the midnight-ending span with toItemTimes", () => {
      secondTimes = toItemTimes(second);
    });
    Then("toItemTimes produces start 1380 end 1440 startOnAxis 1380 endOnAxis 1440", () => {
      expect(secondTimes).toEqual({
        column: "a",
        start: 1380,
        end: 1440,
        startOnAxis: 1380,
        endOnAxis: 1440,
      });
    });
  });

  Scenario("rowRange returns bounds for valid rows and throws for invalid rows", ({ When, Then }) => {
    let range: { start: number; end: number };
    let badAct: () => void = () => {};

    When("reading rowRange for row 1", () => {
      range = rowRange(layout, 1);
    });
    Then("rowRange returns start 570 end 600", () => {
      expect(range).toEqual({ start: 570, end: 600 });
    });
    When("reading rowRange for row 99", () => {
      badAct = () => rowRange(layout, 99);
    });
    Then("it throws RangeError", () => {
      expect(badAct).toThrow(RangeError);
    });
  });
});

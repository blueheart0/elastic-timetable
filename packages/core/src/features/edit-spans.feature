Feature: Editing item spans
  Pure span calculation contract for itemSpan, moveSpan, resizeSpan, toItemTimes, and rowRange.

  Background:
    Given a day timetable from "09:00" to "12:00" with step 30 and columns "a, b"

  Scenario: moveSpan preserves duration and in-row offset while moving across rows and columns
    Given item "m1" in column "a" from "09:10" to "09:40"
    When moving the span by 2 rows to column "b"
    Then the resulting span is column "b" start 610 end 640
    And toItemTimes produces start 610 end 640 startOnAxis 610 endOnAxis 640

  Scenario: moveSpan clamps the start inside the visible axis without shrinking duration
    Given item "m2" in column "a" from "09:05" to "09:35"
    When moving the span by -5 rows
    Then the resulting span is column "a" start 545 end 575
    When moving the span by 20 rows
    Then the resulting span is column "a" start 695 end 725

  Scenario: resizeSpan adjusts the end edge to row boundaries and enforces one-row minimum
    Given item "r1" in column "a" from "09:00" to "09:30"
    When resizing the "end" edge by 2 rows
    Then the resulting span is column "a" start 540 end 630
    When resizing the "end" edge by -5 rows
    Then the resulting span is unchanged

  Scenario: resizeSpan adjusts the start edge and keeps it before the end row
    Given item "r2" in column "a" from "10:00" to "11:00"
    When resizing the "start" edge by -1 rows
    Then the resulting span is column "a" start 570 end 660
    When resizing the "start" edge by 10 rows
    Then the resulting span is column "a" start 630 end 660

  Scenario: resizeSpan caps duration strictly under 24 hours on a full-day axis
    Given a 24-hour timetable with step 60 and columns "a"
    And item "full" in column "a" from "00:00" to "01:00"
    When resizing the "end" edge by 30 rows
    Then the resulting span is column "a" start 0 end 1380

  Scenario: resizeSpan handles carriedOver overnight spans
    Given an overnight timetable from "00:00" to "04:00" with step 30 and columns "d1, d2"
    And a carried-over span in column "d2" from 1380 to 1500
    When resizing the carried-over "start" edge by 1 rows
    Then the resulting span is unchanged
    When resizing the carried-over "end" edge by 2 rows
    Then the resulting span is column "d2" start 1380 end 1560

  Scenario: toItemTimes wraps overnight end times and keeps 24:00 as 1440
    Given an overnight item spanning 1410 to 1470 in column "a"
    When converting the span with toItemTimes
    Then toItemTimes produces start 1410 end 30 startOnAxis 1410 endOnAxis 1470
    Given an overnight item spanning 1380 to 1440 in column "a"
    When converting the midnight-ending span with toItemTimes
    Then toItemTimes produces start 1380 end 1440 startOnAxis 1380 endOnAxis 1440

  Scenario: rowRange returns bounds for valid rows and throws for invalid rows
    When reading rowRange for row 1
    Then rowRange returns start 570 end 600
    When reading rowRange for row 99
    Then it throws RangeError

Feature: Elastic timetable layout rules
  Core layout contract from docs/behavior.md (R1-R4, P1-P7, S1-S4, M1-M4, C1-C5, T1-T3, I1-I2).

  Rule: Rows and the time axis (R1-R4)

    Scenario: R1 divides the axis into fixed steps with a shorter final row
      Given columns "a, b"
      When layout is computed from "09:00" to "09:25" with step 10
      Then row starts and ends are:
        | start | end |
        | 540   | 550 |
        | 550   | 560 |
        | 560   | 565 |

    Scenario: R2 shares the busiest cell height across every column
      Given columns "a, b"
      And items:
        | id | column | start | end   | order |
        | a1 | a      | 09:00 | 09:10 |       |
        | b1 | b      | 09:00 | 09:10 |       |
        | b2 | b      | 09:00 | 09:10 |       |
        | b3 | b      | 09:00 | 09:10 |       |
      When layout is computed from "09:00" to "10:00" with step 10
      Then row lines are "3, 1, 1, 1, 1, 1"
      And cell at row 0 column "a" has cards "a1"

    Scenario: R3 enforces minLines as a floor and collapses empty rows at 0
      Given columns "a, b"
      And items:
        | id | column | start | end   | order |
        | 1  | a      | 09:00 | 09:10 |       |
        | 2  | a      | 09:00 | 09:10 |       |
        | 3  | a      | 09:00 | 09:10 |       |
      When layout is computed from "09:00" to "09:30" with step 10 and minLines 2
      Then row lines are "3, 2, 2"
      When layout is computed from "09:00" to "09:30" with step 10 and minLines 0
      Then row lines are "3, 0, 0"

    Scenario: R4 wraps a string axis past midnight and places after-midnight items
      Given columns "a"
      And items:
        | id     | column | start | end   | order |
        | before | a      | 21:00 | 22:30 |       |
        | late   | a      | 23:00 | 23:30 |       |
        | early  | a      | 00:30 | 01:00 |       |
      When layout is computed from "22:00" to "02:00" with step 60
      Then row labels are "22:00, 23:00, 00:00, 01:00"
      And cards are placed at:
        | itemId | row | clippedStart |
        | before | 0   | true         |
        | late   | 1   | false        |
        | early  | 2   | false        |

    Scenario Outline: R4 rejects invalid numeric or equal axes
      Given columns "a"
      When computing invalid layout with start <start> end <end> step <step>
      Then it throws RangeError

      Examples:
        | start | end   | step |
        | 600   | 540   | 10   |
        | 600   | 600   | 10   |
        | 540   | 600   | 0    |
        | 540   | 600   | -10  |

  Rule: Which rows an item occupies (P1-P7)

    Scenario Outline: P1-P3 snap start mid-row, exclude exact end boundary, and keep zero-length items
      Given columns "a"
      And item "x" in column "a" from "<start>" to "<end>"
      When layout is computed from "09:00" to "10:00" with step 10
      Then card "x" sits at row <row> with rowSpan <rowSpan>

      Examples:
        | start | end   | row | rowSpan |
        | 09:15 | 09:18 | 1   | 1       |
        | 09:00 | 09:20 | 0   | 2       |
        | 09:00 | 09:21 | 0   | 3       |
        | 09:20 | 09:20 | 2   | 1       |

    Scenario: P4 clips overhanging items and skips out-of-range items
      Given columns "a"
      And items:
        | id     | column | start | end   | order |
        | span   | a      | 08:00 | 11:00 |       |
        | before | a      | 08:50 | 09:00 |       |
        | after  | a      | 10:00 | 10:10 |       |
      When layout is computed from "09:00" to "10:00" with step 10
      Then card "span" sits at row 0 with rowSpan 6 and clippedStart true clippedEnd true
      And skipped items are:
        | itemId | reason       |
        | before | out-of-range |
        | after  | out-of-range |

    Scenario: P5 skips items targeting a group or unknown column
      Given grouped columns for two days with rooms "r1, r2"
      And items:
        | id    | column | start | end   | order |
        | group | d1     | 09:00 | 09:10 |       |
        | miss  | ghost  | 09:00 | 09:10 |       |
      When layout is computed from "09:00" to "10:00" with step 10
      Then skipped items are:
        | itemId | reason         |
        | group  | unknown-column |
        | miss   | unknown-column |

    Scenario: P6 clips an overnight item on a midnight-ending axis
      Given columns "a"
      And items:
        | id    | column | start | end   | order |
        | night | a      | 23:30 | 00:30 |       |
      When layout is computed from "22:00" to "24:00" with step 30
      Then card "night" sits at row 3 with rowSpan 1 and clippedStart false clippedEnd true

    Scenario: P7 carries overnight items into the next day column unless disabled
      Given grouped columns for two days with rooms "r1, r2"
      And items:
        | id    | column | start | end   | order |
        | night | d1/r2  | 23:30 | 01:00 |       |
      When layout is computed from "00:00" to "24:00" with step 30
      Then carried-over card "night" appears in column "d2/r2" starting at row 0 with rowSpan 2
      When layout is computed from "00:00" to "24:00" with step 30 and nextDayColumn disabled
      Then no card is carried over
      When layout is computed from "00:00" to "24:00" with step 30 and custom nextDayColumn to "d2/r1"
      Then carried-over card "night" appears in column "d2/r1" starting at row 0 with rowSpan 2

  Rule: Stacking inside a cell (S1-S4)

    Scenario: S1-S3 stack cards by order then input order without gaps
      Given columns "a"
      And items:
        | id | column | start | end   | order |
        | u1 | a      | 09:00 | 09:10 |       |
        | o2 | a      | 09:00 | 09:10 | 2     |
        | o1 | a      | 09:05 | 09:15 | 1     |
        | o2b| a      | 09:00 | 09:10 | 2     |
        | u2 | a      | 09:00 | 09:10 |       |
      When layout is computed from "09:00" to "09:30" with step 10
      Then cell at row 0 column "a" has cards "o1, o2, o2b, u1, u2"
      And card lines in row 0 column "a" are consecutive from 0

    Scenario: S4 re-packs lines per row in repeat mode
      Given columns "a"
      And items:
        | id    | column | start | end   | order |
        | short | a      | 09:00 | 09:10 | 1     |
        | long  | a      | 09:00 | 09:30 | 2     |
      When layout is computed from "09:00" to "09:30" with step 10 in "repeat" mode
      Then cell at row 0 column "a" has cards "short, long"
      And cell at row 1 column "a" has cards "long"
      And card "long" line at row 0 is 1 and at row 1 is 0

  Rule: Items that cover several rows (M1-M4)

    Scenario: M1-M2 draw one card and assign lowest free bar lanes in start mode
      Given columns "a"
      And items:
        | id | column | start | end   | order |
        | b1 | a      | 09:00 | 09:20 | 1     |
        | b2 | a      | 09:10 | 09:30 | 2     |
        | b3 | a      | 09:20 | 09:40 | 3     |
      When layout is computed from "09:00" to "09:40" with step 10 in "start" mode
      Then row lines are "1, 1, 1, 1"
      And bar lanes for column "a" is 2
      And bars in column "a" are:
        | itemId | rowStart | rowEnd | lane |
        | b1     | 0        | 1      | 0    |
        | b2     | 1        | 2      | 1    |
        | b3     | 2        | 3      | 0    |

    Scenario: M3 marks first and last cards in repeat mode with no bars
      Given columns "a"
      And items:
        | id   | column | start | end   | order |
        | long | a      | 09:00 | 09:30 |       |
      When layout is computed from "09:00" to "09:30" with step 10 in "repeat" mode
      Then repeat cards for "long" have flags:
        | row | isFirst | isLast |
        | 0   | true    | false  |
        | 1   | false   | false  |
        | 2   | false   | true   |
      And there are 0 bars

    Scenario: M4 caps bar lanes and counts hiddenBars
      Given columns "a"
      And items:
        | id | column | start | end   | order |
        | b1 | a      | 09:00 | 09:30 | 1     |
        | b2 | a      | 09:00 | 09:30 | 2     |
        | b3 | a      | 09:00 | 09:30 | 3     |
      When layout is computed from "09:00" to "09:30" with step 10 and maxBarLanes 2
      Then bar lanes for column "a" is 2
      And hidden bars for column "a" is 1
      When layout is computed from "09:00" to "09:30" with step 10 and maxBarLanes 0
      Then bar lanes for column "a" is 0
      And hidden bars for column "a" is 3

    Scenario Outline: M4 rejects invalid maxBarLanes values
      Given columns "a"
      When computing layout with maxBarLanes <value>
      Then it throws RangeError

      Examples:
        | value |
        | -1    |
        | 1.5   |

  Rule: Columns (C1-C6)

    Scenario: C1-C5 flatten nested headers, treat empty children as leaves, reject duplicate ids, and keep widths
      Given nested columns with empty group and widths
      When columns are flattened
      Then headerRowCount is 2 and leaf ids are "flat, d1/r1, d1/r2, empty"
      And header cell ids are "flat, d1, empty, d1/r1, d1/r2"
      And header cell "flat" has rowSpan 2 and columnSpan 1
      And header cell "d1" is a group spanning 2 columns at row 0
      And leaf "d1/r1" keeps width 160, minWidth "12rem", and pathLabels "Day 1"
      And leaf "empty" omits width and minWidth
      And nextDayColumns omits flat and unmatched leaves
      When flattening columns with duplicate id "dup"
      Then it throws an error matching "Duplicate column id"

    Scenario: C6 partitions pinned start/end columns, inherits group pin, and aggregates header stats
      Given columns with pinned start, unpinned middle, pinned end, and a pinned group
      When columns are flattened
      Then leaf order places start before unpinned before end
      And pinned column edges and offsets are computed accurately
      And header statistics compute totalMinutes and occupancy across start and repeat modes

  Rule: Time input and validation (T1-T3, I1-I2)

    Scenario Outline: T1-T2 parse time inputs to minutes since midnight
      When parsing time input "<kind>" value "<value>"
      Then minutes equal <expected>

      Examples:
        | kind     | value                      | expected |
        | string   | 09:30                      | 570      |
        | string   | 24:00                      | 1440     |
        | iso      | 2026-12-01T09:30:30+09:00  | 570.5    |
        | date     | 2026-12-01T08:15:30        | 495.5    |
        | temporal | 10:45:00                   | 645      |
        | dayjs    | 11:20:30                   | 680.5    |

    Scenario Outline: T3 rejects malformed or out-of-range time strings
      When parsing invalid time string "<value>"
      Then it throws RangeError

      Examples:
        | value    |
        | 25:00    |
        | 09:60    |
        | 24:01    |
        | 9:30abc  |

    Scenario: I1-I2 reject duplicate item ids and non-finite order
      Given columns "a"
      When computing layout with duplicate item id "x"
      Then it throws an error matching "Duplicate item id"
      When computing layout with non-finite order "NaN"
      Then the NaN order throws RangeError
      When computing layout with non-finite order "Infinity"
      Then the Infinity order throws RangeError

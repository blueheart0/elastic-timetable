Feature: React interaction, keyboard navigation, and virtualization logic
  Pure logic modules backing ElasticTimetable: drag.ts, keyboard.ts, and virtual.ts.

  Rule: Drag result normalization and change calculation (drag.ts)

    Scenario Outline: normalizeDropResult maps return values to allowed flag and reason
      When normalizing drop result "<input>"
      Then allowed is <allowed> and reason is "<reason>"

      Examples:
        | input        | allowed | reason      |
        | undefined    | true    |             |
        | true         | true    |             |
        | false        | false   |             |
        | Closed room  | false   | Closed room |
        | spaces       | false   |             |

    Scenario: buildChange builds move and two-edge resize events and blocks carriedOver move
      Given a timetable layout from "09:00" to "11:00" with step 30 and columns "a, b"
      And an item "e1" in column "a" from "09:30" to "10:30"
      When building a "move" change to row 0 column 1
      Then change has kind "move" column "b" start 540 end 600
      When building a "resize" change on edge "start" to row 0 column 0
      Then change has kind "resize" edge "start" column "a" start 540 end 630
      When building a "resize" change on edge "end" to row 3 column 0
      Then change has kind "resize" edge "end" column "a" start 570 end 660
      When building a "move" change for a carriedOver placement
      Then change is null

    Scenario: clampDragRow, previewSegments, dragKeyAction, and defaultDragMessage stay consistent
      Given a timetable layout from "09:00" to "11:00" with step 30 and columns "a, b"
      And an item "e2" in column "a" from "09:30" to "10:30"
      When clamping drag row to 20 for "move"
      Then clamped row is 3
      When grouping preview segments for a card and bar in column 0
      Then there is 1 segment covering rows 1 to 3
      When mapping drag key "ArrowLeft" in "move" mode
      Then key action type is "move" with columns -1
      When mapping drag key "ArrowLeft" in "resize" mode
      Then key action type is "ignore"
      When formatting refused drag message with reason "Closed room"
      Then message contains "not allowed: Closed room"

    Scenario: same-cell reorder helpers compute gaps, events, order updates, and messages
      Given a timetable layout from "09:00" to "10:00" with step 30 and columns "a, b"
      And stacked items "p1, p2, p3" in column "a" at "09:00" to "09:30"
      When resolving reorder gap at pointer Y 45 for midpoints "20, 60, 100"
      Then reorder gap is 1
      When converting gap 3 from index 0 with 3 cards to target index
      Then target reorder index is 2
      When converting target index 2 from index 0 back to visual gap
      Then visual gap is 3
      When building a reorder event moving "p1" to index 2 via "keyboard"
      Then ordered ids are "p2, p3, p1" with before "p3" and after null
      When applying the reorder event to the stacked items
      Then item orders match "p2:0, p3:1, p1:2"
      When formatting reorder messages for pickup, allowed over, refused over with reason "Locked", and drop
      Then reorder messages describe the reorder operation accurately

  Rule: Grid keyboard navigation (keyboard.ts)

    Scenario: nextPosition mirrors Left and Right in RTL mode and walks cell targets
      Given a 4x3 grid with pageSize 2 and 2 targets in row 0 column 0
      When pressing "ArrowDown" from row 0 column 0 index 0
      Then next position is row 0 column 0 index 1
      When pressing "ArrowRight" from row 0 column 0 index 0 in LTR
      Then next position is row 0 column 1 index 0
      When pressing "ArrowRight" from row 0 column 1 index 0 in RTL
      Then next position is row 0 column 0 index 0
      When pressing "End" with ctrl from row 0 column 0 index 0
      Then next position is row 3 column 2 index 0
      When pressing "PageDown" from row 0 column 0 index 0
      Then next position is row 2 column 0 index 0

    Scenario: clampPosition and parsePosition guard invalid values
      Given a 4x3 grid with pageSize 2 and 2 targets in row 0 column 0
      When clamping position row 9 column 9 index 5
      Then clamped position is row 3 column 2 index 0
      When parsing position string "1:2:0"
      Then parsed position is row 1 column 2 index 0
      When parsing position string "1:-1:0"
      Then parsed position is null

  Rule: Virtualization window math (virtual.ts)

    Scenario Outline: shouldVirtualize respects auto threshold and explicit overrides
      When checking shouldVirtualize with option "<option>" rows <rows> cols <cols> threshold 1500
      Then virtualized is <expected>

      Examples:
        | option | rows | cols | expected |
        | auto   | 100  | 15   | true     |
        | auto   | 100  | 14   | false    |
        | true   | 2    | 2    | true     |
        | false  | 200  | 20   | false    |

    Scenario: rowSizes, visibleRows, visibleColumns, and bodyRowTracks compute tracks accurately
      Given default theme metrics and 6 rows with lines "1, 2, 1, 1, 1, 1"
      When computing rowSizes with row 0 measured at 66 px
      Then rowSizes ratio is 2
      When computing visibleRows for viewport 0 to 120 with overscan 0
      Then visible range is 0 to 2
      When computing visibleColumns with custom offsets "0, 100, 300, 500" for 120 to 320 overscan 0
      Then visible column range is 1 to 3
      When formatting bodyRowTracks for rendered rows 2 to 4
      Then tracks string equals "calc(1 * var(--_et-line-height) + 0 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px) calc(2 * var(--_et-line-height) + 1 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px) repeat(2, auto) repeat(2, calc(1 * var(--_et-line-height) + 0 * var(--_et-line-gap) + 2 * var(--_et-cell-padding) + 1px))"

  Rule: Header metadata and item row indexing (view.ts)

    Scenario: computeColumnHeaderMeta aggregates lanes, hidden bars, and distinct items across nested headers
      Given a nested layout with maxBarLanes 1 and overlapping items in day 1 rooms
      When indexing placements and computing header metadata
      Then leaf "a" has barLanes 1 hiddenBars 2 itemCount 3
      And group "d1" has barLanes 2 hiddenBars 2 itemCount 4
      And rowsByItem for "i1" contains row 0
      And defaultHiddenBarsLabel formats singular and plural counts

  Rule: Pinned top band grouping and bidirectional move helpers (pinned.ts)

    Scenario: groupPinnedTopItems, buildMoveToPinnedTop, buildScheduleFromPinnedTop, and applyPinnedTopMove behave consistently
      Given leaf columns "a, b" and pinned top items with mixed order and an unknown column
      When grouping pinned top items
      Then column "a" is ordered "p1, p2" with maxLines 2 and "miss" is skipped
      When moving body item "b1" into column "b" of the pinned top band
      Then the moveToPinnedTop event targets column "b" with previous start 540
      When scheduling pinned item "p1" with duration 25 into row 1 of column "b"
      Then the schedule event spans 550 to 580
      When moving pinned item "p1" to index 0 of column "b" and applying the move
      Then column "b" order places "p1" at 0 and existing "q1" at 1

  Rule: Background ranges, collapsed empty ranges, and proportional now indicator (ranges.ts)

    Scenario: resolveBackgroundRanges, composeCellDisabled, computeCollapsedRanges, and computeNowIndicator work together
      Given columns "a, b" from "09:00" to "12:00" step 30 with an item at "09:00" to "09:30"
      When resolving business, collapsible lunch break, and blocked maintenance ranges
      Then cell "0, 1" is disabled with reason "Maintenance"
      And collapsing with now at "11:45" hides only row 3 under summary "10:00–11:00"
      And computeNowIndicator places "11:45" at row 5 with offset 0.5

  Rule: Overlap detection, multi-selection, and batch drag move (selection.ts)

    Scenario: findOverlappingItems, computeNextSelection, buildBatchMove, applyItemsMove, and computeGuardedCanDropBatch work together
      Given columns "a, b, c" from "09:00" to "11:00" step 30 with items "i1, i2, i3"
      When finding items overlapping "09:00" to "09:45" in column "a" excluding "i1"
      Then the overlapping item ids are "i3"
      When toggling "i2" after selecting "i1" and requesting an additive range to "i3"
      Then the selection contains "i1, i2, i3"
      When moving selected items "i1, i2" by delta row 1 column 1 and guarding with overlap check
      Then the batch move is allowed and applies updated times immutably
      When guarding a batch move that falls out of bounds
      Then computeGuardedCanDropBatch returns false

  Rule: Interactive column resizing and sibling reordering

    Scenario: Column resize clamps width and sibling reorder preserves pin and group boundaries
      Given columns with pinned start, unpinned siblings, and a nested group
      When resizing column "a" by delta 40 in LTR and RTL
      Then resized widths respect direction and minimum bounds
      When reordering column "a" to sibling index 1
      Then applyColumnReorder swaps only the targeted sibling slots immutably

  Rule: Built-in i18n message presets (messages.ts)

    Scenario: enMessages, koMessages, jaMessages, and resolveMessages format localized labels and announcements
      When resolving messages with koMessages and an explicit tableLabel override "Custom Board"
      Then resolved messages keep the override and localize remaining labels and announcements
      When formatting hidden bars, resize labels, and drag messages in enMessages, koMessages, and jaMessages
      Then each preset returns distinct localized strings for its locale

    Scenario: arMessages formats Arabic labels and announcements with an injected time range
      When formatting a move and a collapsed range with arMessages and an Arabic digit time adapter
      Then the Arabic announcements contain Arabic text and Arabic digits

  Rule: Dependency-injected time adapters (timeAdapter.ts)

    Scenario: createIntlTimeAdapter formats 12-hour and Arabic digit wall-clock times
      When formatting 570 to 630 with en-US and ar-SA Intl adapters
      Then the en-US range is in 12-hour form and the ar-SA time uses Arabic digits
      And overnight 1320 to 1500 is joined with an en dash

    Scenario: A custom parseTime and formatTimeRange drive layout, ranges, and previews
      Given a custom adapter that reads hour-letter times and writes from-to ranges
      When laying out and previewing items written in that form
      Then rows, ranges, the now indicator, and labels follow the adapter

  Rule: Schedule edits can be undone and redone (history.ts)

    Scenario: Move, resize, and group schedule edits in history
      Given an appointment in room a from 09:00 to 09:30
      When moving the appointment to room b at 09:30
      Then the appointment is in room b from 09:30 to 10:00
      When resizing the appointment to end at 10:30
      Then the appointment is in room b from 09:30 to 10:30
      When moving and resizing the appointment in one batch
      Then the batch adds one undo entry and ends in room a from 10:00 to 11:00
      When undoing with Ctrl+Z
      Then the appointment is restored to room b from 09:30 to 10:30
      When redoing with Cmd+Shift+Z
      Then the batched appointment is restored to room a from 10:00 to 11:00
      When undoing again and moving the appointment to room c
      Then the new move clears redo history and leaves the appointment in room c

    Scenario: Discard speculative edits and start a fresh schedule
      Given a schedule with a two-entry history and a move available to redo
      When a tentative batch fails after replacing and pushing appointments
      Then the same snapshot and redo entry are still available
      When applying a batch that ends at its starting appointment
      Then the finished batch keeps the original history
      When using a redo shortcut without a command modifier
      Then ignored shortcuts keep the original history
      When using Ctrl+Y
      Then the last move is restored
      When clearing the history
      Then both stacks are empty and the last move is still present
      When loading a new appointment in room c
      Then only the newly loaded appointment is present

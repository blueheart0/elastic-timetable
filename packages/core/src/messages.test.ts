import { describe, expect, it } from "vitest";
import type { DragMessage } from "./drag.js";
import {
  arMessages,
  enMessages,
  jaMessages,
  koMessages,
  type PinnedAnnouncement,
  resolveMessages,
} from "./messages.js";
import type { CollapsedRangeSummary } from "./ranges.js";
import type { LeafColumn, TimetableItem } from "./types.js";

const col: LeafColumn = {
  id: "mon/a",
  label: "Room A",
  index: 0,
  path: ["mon", "mon/a"],
  pathLabels: ["Mon"],
};

const baseItem: TimetableItem = { id: "1", column: "mon/a", start: "09:00", end: "09:30" };

const candidate = {
  kind: "move" as const,
  item: baseItem,
  placement: {
    kind: "card" as const,
    itemId: "1",
    column: "mon/a",
    columnIndex: 0,
    row: 0,
    line: 0,
    rowSpan: 1,
    isFirst: true,
    isLast: true,
    carriedOver: false,
    clippedStart: false,
    clippedEnd: false,
  },
  column: "mon/a",
  start: 540,
  end: 570,
  startOnAxis: 540,
  endOnAxis: 570,
  previous: { column: "mon/a", start: 540, end: 570, startOnAxis: 540, endOnAxis: 570 },
  via: "keyboard" as const,
};

const reorder = {
  item: baseItem,
  placement: candidate.placement,
  column: "mon/a",
  columnIndex: 0,
  row: 0,
  start: 540,
  end: 570,
  fromIndex: 0,
  toIndex: 1,
  orderedIds: ["2", "1", "3"],
  beforeItemId: "2",
  afterItemId: "3",
  via: "keyboard" as const,
};

const batchMove = {
  kind: "move" as const,
  primary: candidate,
  changes: [candidate, { ...candidate, item: { ...baseItem, id: "2" } }],
  rowDelta: 0,
  columnDelta: 0,
  via: "keyboard" as const,
};

const moveToPinnedTop = {
  item: baseItem,
  placement: candidate.placement,
  column: "mon/a",
  columnIndex: 0,
  previous: candidate.previous,
  via: "keyboard" as const,
};

const collapsedUnlabeled: CollapsedRangeSummary = {
  rowStart: 0,
  rowEnd: 2,
  rowCount: 3,
  start: 540,
  end: 630,
};

const collapsedSingle: CollapsedRangeSummary = {
  rowStart: 0,
  rowEnd: 0,
  rowCount: 1,
  start: 540,
  end: 570,
};

const collapsedLabeled: CollapsedRangeSummary = {
  ...collapsedUnlabeled,
  label: "Lunch",
};

const msg = (
  type: DragMessage<TimetableItem>["type"],
  overrides: Partial<DragMessage<TimetableItem>> = {},
): DragMessage<TimetableItem> => ({
  type,
  kind: "move",
  item: baseItem,
  candidate: null,
  label: "Check-in",
  allowed: true,
  column: col,
  ...overrides,
});

describe("built-in i18n message presets", () => {
  it("resolves defaults and merges partial overrides without mutating presets", () => {
    expect(resolveMessages()).toBe(enMessages);
    expect(resolveMessages(undefined)).toBe(enMessages);
    const custom = resolveMessages({ tableLabel: "Clinic schedule", timeColumnLabel: "Hour" });
    expect(custom.tableLabel).toBe("Clinic schedule");
    expect(custom.timeColumnLabel).toBe("Hour");
    expect(custom.pinnedTopLabel).toBe("All day");
    expect(enMessages.tableLabel).toBe("Timetable");
  });

  it("provides exact English defaults matching legacy behavior", () => {
    expect(enMessages.tableLabel).toBe("Timetable");
    expect(enMessages.timeColumnLabel).toBe("Time");
    expect(enMessages.pinnedTopLabel).toBe("All day");
    expect(enMessages.columnFooterLabel).toBe("Summary");
    expect(enMessages.hiddenBarsLabel(1)).toBe("+1 hidden duration bar");
    expect(enMessages.hiddenBarsLabel(3)).toBe("+3 hidden duration bars");
    expect(enMessages.collapsedRangeLabel(collapsedUnlabeled)).toBe("09:00–10:30 · 3 empty slots");
    expect(enMessages.collapsedRangeLabel(collapsedSingle)).toBe("09:00–09:30 · 1 empty slot");
    expect(enMessages.collapsedRangeLabel(collapsedLabeled)).toBe("09:00–10:30 · Lunch");
    expect(enMessages.resizeColumnLabel("Room A")).toBe("Resize Room A");
    expect(enMessages.columnResized("Room A", 210)).toBe("Room A resized to 210px");
    expect(enMessages.columnReordered("Room A", 2, 3)).toBe("Room A moved to position 2 of 3");
    expect(enMessages.columnReorderRefused()).toBe("Cannot move column");
    expect(enMessages.columnReorderRefused("Pinned")).toBe("Cannot move column: Pinned");
    expect(enMessages.batchItemsCount(4)).toBe("4 items");
  });

  it("provides exact Korean defaults matching legacy behavior", () => {
    expect(koMessages.tableLabel).toBe("시간표");
    expect(koMessages.timeColumnLabel).toBe("시간");
    expect(koMessages.pinnedTopLabel).toBe("종일");
    expect(koMessages.columnFooterLabel).toBe("요약");
    expect(koMessages.hiddenBarsLabel(2)).toBe("숨겨진 기간 막대 2개");
    expect(koMessages.collapsedRangeLabel(collapsedUnlabeled)).toBe("09:00–10:30 · 빈 슬롯 3개");
    expect(koMessages.collapsedRangeLabel(collapsedLabeled)).toBe("09:00–10:30 · Lunch");
    expect(koMessages.resizeColumnLabel("진료실 A")).toBe("진료실 A 너비 조절");
    expect(koMessages.columnResized("진료실 A", 220)).toBe("진료실 A 너비 220px로 변경됨");
    expect(koMessages.columnReordered("진료실 A", 2, 4)).toBe("진료실 A 열을 4개 중 2번째 위치로 이동함");
    expect(koMessages.columnReorderRefused()).toBe("열을 이동할 수 없음");
    expect(koMessages.columnReorderRefused("고정됨")).toBe("열을 이동할 수 없음: 고정됨");
    expect(koMessages.batchItemsCount(3)).toBe("3개 항목");
  });

  it("provides exact Japanese defaults matching legacy behavior", () => {
    expect(jaMessages.tableLabel).toBe("タイムテーブル");
    expect(jaMessages.timeColumnLabel).toBe("時刻");
    expect(jaMessages.pinnedTopLabel).toBe("終日");
    expect(jaMessages.columnFooterLabel).toBe("集計");
    expect(jaMessages.hiddenBarsLabel(2)).toBe("非表示の期間バー 2件");
    expect(jaMessages.collapsedRangeLabel(collapsedUnlabeled)).toBe("09:00–10:30 · 空き枠 3件");
    expect(jaMessages.collapsedRangeLabel(collapsedLabeled)).toBe("09:00–10:30 · Lunch");
    expect(jaMessages.resizeColumnLabel("Room A")).toBe("Room Aの幅を変更");
    expect(jaMessages.columnResized("Room A", 180)).toBe("Room Aの幅を180pxに変更しました");
    expect(jaMessages.columnReordered("Room A", 1, 3)).toBe("Room Aを3列中1番目に移動しました");
    expect(jaMessages.columnReorderRefused()).toBe("列を移動できません");
    expect(jaMessages.columnReorderRefused("固定")).toBe("列を移動できません: 固定");
    expect(jaMessages.batchItemsCount(2)).toBe("2件");
  });

  it("provides collapse/expand group labels across locales", () => {
    expect(enMessages.collapseGroupLabel("Mon")).toBe("Collapse Mon");
    expect(enMessages.expandGroupLabel("Mon", 3)).toBe("Expand Mon (3 columns)");
    expect(koMessages.collapseGroupLabel("월")).toBe("월 접기");
    expect(koMessages.expandGroupLabel("월", 3)).toBe("월 펼치기 (3열)");
    expect(jaMessages.collapseGroupLabel("月")).toBe("月を折りたたむ");
    expect(jaMessages.expandGroupLabel("月", 3)).toBe("月を展開 (3列)");
    const custom = resolveMessages({ collapseGroupLabel: (l) => `hide ${l}` });
    expect(custom.collapseGroupLabel("Mon")).toBe("hide Mon");
    expect(resolveMessages().expandGroupLabel("Mon", 2)).toBe(enMessages.expandGroupLabel("Mon", 2));
  });

  it("provides exact Arabic defaults matching legacy behavior", () => {
    const ar = arMessages;
    expect(ar.tableLabel).toBe("الجدول الزمني");
    expect(ar.timeColumnLabel).toBe("الوقت");
    expect(ar.pinnedTopLabel).toBe("طوال اليوم");
    expect(ar.columnFooterLabel).toBe("الملخص");
    expect(ar.hiddenBarsLabel(2)).toBe("أشرطة المدة المخفية: 2");
    expect(ar.collapsedRangeLabel(collapsedUnlabeled)).toBe("09:00–10:30 · الفترات الفارغة: 3");
    expect(ar.collapsedRangeLabel(collapsedLabeled)).toBe("09:00–10:30 · Lunch");
    expect(ar.resizeColumnLabel("A")).toBe("تغيير عرض A");
    expect(ar.columnResized("A", 180)).toBe("تم تغيير عرض A إلى 180 بكسل");
    expect(ar.columnReordered("A", 2, 3)).toBe("تم نقل A إلى الموضع 2 من 3");
    expect(ar.columnReorderRefused()).toBe("تعذّر نقل العمود");
    expect(ar.columnReorderRefused("مثبت")).toBe("تعذّر نقل العمود: مثبت");
    expect(ar.batchItemsCount(3)).toBe("عدد العناصر: 3");
  });

  it("formats every Korean message preset branch accurately", () => {
    expect(koMessages.tableLabel).toBe("시간표");
    expect(koMessages.timeColumnLabel).toBe("시간");
    expect(koMessages.pinnedTopLabel).toBe("종일");
    expect(koMessages.columnFooterLabel).toBe("요약");
    expect(koMessages.hiddenBarsLabel(2)).toBe("숨겨진 기간 막대 2개");
    expect(koMessages.collapsedRangeLabel(collapsedUnlabeled)).toBe("09:00–10:30 · 빈 슬롯 3개");
    expect(koMessages.collapsedRangeLabel(collapsedLabeled)).toBe("09:00–10:30 · Lunch");
    expect(koMessages.resizeColumnLabel("진료실 A")).toBe("진료실 A 너비 조절");
    expect(koMessages.columnResized("진료실 A", 220)).toBe("진료실 A 너비 220px로 변경됨");
    expect(koMessages.columnReordered("진료실 A", 2, 4)).toBe("진료실 A 열을 4개 중 2번째 위치로 이동함");
    expect(koMessages.columnReorderRefused()).toBe("열을 이동할 수 없음");
    expect(koMessages.columnReorderRefused("고정됨")).toBe("열을 이동할 수 없음: 고정됨");
    expect(koMessages.batchItemsCount(3)).toBe("3개 항목");

    const d = koMessages.dragMessage;
    expect(d(msg("instructions"))).toContain("Shift+Space");
    expect(d(msg("cancel"))).toBe("Check-in: 취소됨");
    expect(d(msg("cancel", { selectedCount: 3 }))).toBe("3개 항목: 취소됨");

    // moveToPinnedTop
    expect(d(msg("over", { moveToPinnedTop, allowed: true }))).toBe("Mon, Room A");
    expect(d(msg("over", { moveToPinnedTop, column: undefined, allowed: true }))).toBe("mon/a");
    expect(d(msg("over", { moveToPinnedTop, allowed: false }))).toBe("Mon, Room A, 이동 불가");
    expect(d(msg("over", { moveToPinnedTop, allowed: false, reason: "가득 참" }))).toBe(
      "Mon, Room A, 이동 불가: 가득 참",
    );
    expect(d(msg("drop", { moveToPinnedTop }))).toBe("Check-in 항목을 Mon, Room A(으)로 이동함");

    // reorder
    expect(d(msg("pickup", { reorder }))).toContain("순서 변경 중");
    expect(d(msg("unavailable", { reorder: null }))).toBe("Check-in 항목은 여기서 순서를 바꿀 수 없습니다");
    expect(d(msg("over", { reorder: null }))).toBe("변경 없음");
    expect(d(msg("over", { reorder, allowed: true }))).toBe("3개 중 2번째 위치");
    expect(d(msg("over", { reorder, allowed: false }))).toBe("3개 중 2번째 위치, 이동 불가");
    expect(d(msg("over", { reorder, allowed: false, reason: "잠김" }))).toBe("3개 중 2번째 위치, 이동 불가: 잠김");
    expect(d(msg("drop", { reorder }))).toBe("Check-in 항목을 3개 중 2번째 위치로 이동함");
    expect(d(msg("drop", { reorder: null }))).toBe("Check-in 놓음, 변경 없음");

    // batch
    expect(d(msg("pickup", { selectedCount: 2 }))).toContain("2개 항목 선택 집기");
    expect(d(msg("over", { selectedCount: 2 }))).toBe("변경 없음");
    expect(d(msg("over", { batchMove, allowed: true }))).toBe("Mon, Room A, 09:00–09:30 (2개 항목)");
    expect(d(msg("over", { batchMove, allowed: false }))).toBe("Mon, Room A, 09:00–09:30 (2개 항목), 이동 불가");
    expect(d(msg("over", { batchMove, allowed: false, reason: "겹침" }))).toBe(
      "Mon, Room A, 09:00–09:30 (2개 항목), 이동 불가: 겹침",
    );
    expect(d(msg("drop", { batchMove }))).toBe("2개 항목을 Mon, Room A, 09:00–09:30(으)로 이동함");
    expect(d(msg("drop", { selectedCount: 2 }))).toBe("2개 항목 놓음, 변경 없음");

    // single move/resize
    expect(d(msg("pickup", { kind: "move" }))).toContain("집음");
    expect(d(msg("pickup", { kind: "resize" }))).toContain("길이 조절 중");
    expect(d(msg("over"))).toBe("변경 없음");
    expect(d(msg("over", { candidate, allowed: true }))).toBe("Mon, Room A, 09:00–09:30");
    expect(d(msg("over", { candidate, allowed: false }))).toBe("Mon, Room A, 09:00–09:30, 이동 불가");
    expect(d(msg("over", { candidate, allowed: false, reason: "점심" }))).toBe(
      "Mon, Room A, 09:00–09:30, 이동 불가: 점심",
    );
    expect(d(msg("drop", { kind: "move", candidate }))).toBe("Check-in 항목을 Mon, Room A, 09:00–09:30(으)로 이동함");
    expect(d(msg("drop", { kind: "resize", candidate }))).toBe("Check-in 길이를 Mon, Room A, 09:00–09:30(으)로 변경함");
    expect(d(msg("drop"))).toBe("Check-in 놓음, 변경 없음");
    expect(d(msg("unavailable", { kind: "move" }))).toBe("Check-in 항목은 여기서 이동할 수 없습니다");
    expect(d(msg("unavailable", { kind: "resize" }))).toBe("Check-in 항목은 여기서 길이를 조절할 수 없습니다");
  });

  it("formats every Japanese message preset branch accurately", () => {
    expect(jaMessages.tableLabel).toBe("タイムテーブル");
    expect(jaMessages.timeColumnLabel).toBe("時刻");
    expect(jaMessages.pinnedTopLabel).toBe("終日");
    expect(jaMessages.columnFooterLabel).toBe("集計");
    expect(jaMessages.hiddenBarsLabel(2)).toBe("非表示の期間バー 2件");
    expect(jaMessages.collapsedRangeLabel(collapsedUnlabeled)).toBe("09:00–10:30 · 空き枠 3件");
    expect(jaMessages.collapsedRangeLabel(collapsedLabeled)).toBe("09:00–10:30 · Lunch");
    expect(jaMessages.resizeColumnLabel("Room A")).toBe("Room Aの幅を変更");
    expect(jaMessages.columnResized("Room A", 180)).toBe("Room Aの幅を180pxに変更しました");
    expect(jaMessages.columnReordered("Room A", 1, 3)).toBe("Room Aを3列中1番目に移動しました");
    expect(jaMessages.columnReorderRefused()).toBe("列を移動できません");
    expect(jaMessages.columnReorderRefused("固定")).toBe("列を移動できません: 固定");
    expect(jaMessages.batchItemsCount(2)).toBe("2件");

    const d = jaMessages.dragMessage;
    expect(d(msg("instructions"))).toContain("Shift+Space");
    expect(d(msg("cancel"))).toBe("Check-in: キャンセルしました");
    expect(d(msg("cancel", { selectedCount: 2 }))).toBe("2件: キャンセルしました");

    // moveToPinnedTop
    expect(d(msg("over", { moveToPinnedTop, allowed: true }))).toBe("Mon, Room A");
    expect(d(msg("over", { moveToPinnedTop, column: undefined, allowed: true }))).toBe("mon/a");
    expect(d(msg("over", { moveToPinnedTop, allowed: false }))).toBe("Mon, Room A、移動不可");
    expect(d(msg("over", { moveToPinnedTop, allowed: false, reason: "満枠" }))).toBe("Mon, Room A、移動不可: 満枠");
    expect(d(msg("drop", { moveToPinnedTop }))).toBe("Check-inをMon, Room Aに移動しました");

    // reorder
    expect(d(msg("pickup", { reorder }))).toContain("並び替え中");
    expect(d(msg("unavailable", { reorder: null }))).toBe("Check-inはここで並び替えできません");
    expect(d(msg("over", { reorder: null }))).toBe("変更なし");
    expect(d(msg("over", { reorder, allowed: true }))).toBe("3件中2番目");
    expect(d(msg("over", { reorder, allowed: false }))).toBe("3件中2番目、移動不可");
    expect(d(msg("over", { reorder, allowed: false, reason: "固定" }))).toBe("3件中2番目、移動不可: 固定");
    expect(d(msg("drop", { reorder }))).toBe("Check-inを3件中2番目に移動しました");
    expect(d(msg("drop", { reorder: null }))).toBe("Check-inを配置しました、変更なし");

    // batch
    expect(d(msg("pickup", { selectedCount: 2 }))).toContain("2件を持ち上げました");
    expect(d(msg("over", { selectedCount: 2 }))).toBe("変更なし");
    expect(d(msg("over", { batchMove, allowed: true }))).toBe("Mon, Room A, 09:00–09:30 (2件)");
    expect(d(msg("over", { batchMove, allowed: false }))).toBe("Mon, Room A, 09:00–09:30 (2件)、移動不可");
    expect(d(msg("over", { batchMove, allowed: false, reason: "重複" }))).toBe(
      "Mon, Room A, 09:00–09:30 (2件)、移動不可: 重複",
    );
    expect(d(msg("drop", { batchMove }))).toBe("2件をMon, Room A, 09:00–09:30に移動しました");
    expect(d(msg("drop", { selectedCount: 2 }))).toBe("2件を配置しました、変更なし");

    // single move/resize
    expect(d(msg("pickup", { kind: "move" }))).toContain("持ち上げました");
    expect(d(msg("pickup", { kind: "resize" }))).toContain("長さ変更中");
    expect(d(msg("over"))).toBe("変更なし");
    expect(d(msg("over", { candidate, allowed: true }))).toBe("Mon, Room A, 09:00–09:30");
    expect(d(msg("over", { candidate, allowed: false }))).toBe("Mon, Room A, 09:00–09:30、移動不可");
    expect(d(msg("over", { candidate, allowed: false, reason: "昼休み" }))).toBe(
      "Mon, Room A, 09:00–09:30、移動不可: 昼休み",
    );
    expect(d(msg("drop", { kind: "move", candidate }))).toBe("Check-inをMon, Room A, 09:00–09:30に移動しました");
    expect(d(msg("drop", { kind: "resize", candidate }))).toBe("Check-inをMon, Room A, 09:00–09:30に変更しました");
    expect(d(msg("drop"))).toBe("Check-inを配置しました、変更なし");
    expect(d(msg("unavailable", { kind: "move" }))).toBe("Check-inはここで移動できません");
    expect(d(msg("unavailable", { kind: "resize" }))).toBe("Check-inはここで長さを変更できません");
  });

  it("formats pinned-top announcements across en, ko, and ja presets", () => {
    const cases: readonly PinnedAnnouncement[] = [
      { type: "pickup", label: "Walk-in" },
      { type: "scheduled", label: "Walk-in", column: "Room A" },
      { type: "moved", label: "Walk-in", column: "Room B" },
      { type: "reordered", label: "Walk-in", position: 2, total: 3 },
      { type: "noChange", label: "Walk-in" },
      { type: "cancelled", label: "Walk-in" },
      { type: "pinnedBand", label: "Walk-in" },
      { type: "overColumn", label: "Walk-in", target: "Room B", allowed: true },
      { type: "overColumn", label: "Walk-in", target: "Room B", allowed: false },
      { type: "overColumn", label: "Walk-in", target: "Room B", allowed: false, reason: "Closed" },
      { type: "overPosition", label: "Walk-in", position: 1, total: 2, allowed: true },
      { type: "overPosition", label: "Walk-in", position: 1, total: 2, allowed: false },
      { type: "overPosition", label: "Walk-in", position: 1, total: 2, allowed: false, reason: "Pinned" },
    ];
    expect(cases.map((c) => enMessages.pinnedMoveMessage(c))).toEqual([
      "Walk-in picked up. Arrow keys move it, Enter drops it.",
      "Walk-in scheduled in Room A",
      "Walk-in moved to Room B",
      "Walk-in moved to position 2 of 3",
      "Walk-in dropped, no change",
      "Walk-in: cancelled",
      "Walk-in: pinned band",
      "Walk-in: Room B",
      "Room B, not allowed",
      "Room B, not allowed: Closed",
      "Walk-in position 1 of 2",
      "Not allowed",
      "Not allowed: Pinned",
    ]);
    expect(cases.map((c) => koMessages.pinnedMoveMessage(c))).toEqual([
      "Walk-in 집음. 방향키로 이동하고 Enter로 놓습니다.",
      "Walk-in 항목을 Room A에 배정함",
      "Walk-in 항목을 Room B(으)로 이동함",
      "Walk-in 항목을 3개 중 2번째 위치로 이동함",
      "Walk-in 놓음, 변경 없음",
      "Walk-in: 취소됨",
      "Walk-in: 상단 고정 영역",
      "Walk-in: Room B",
      "Room B, 이동 불가",
      "Room B, 이동 불가: Closed",
      "Walk-in 2개 중 1번째 위치",
      "이동 불가",
      "이동 불가: Pinned",
    ]);
    expect(cases.map((c) => jaMessages.pinnedMoveMessage(c))).toEqual([
      "Walk-inを持ち上げました。矢印キーで移動し、Enterで配置します。",
      "Walk-inをRoom Aに予定しました",
      "Walk-inをRoom Bに移動しました",
      "Walk-inを3件中2番目に移動しました",
      "Walk-inを配置しました、変更なし",
      "Walk-in: キャンセルしました",
      "Walk-in: 終日エリア",
      "Walk-in: Room B",
      "Room B、移動不可",
      "Room B、移動不可: Closed",
      "Walk-in 2件中1番目",
      "移動不可",
      "移動不可: Pinned",
    ]);
  });
});

describe("Arabic preset", () => {
  it("provides every label", () => {
    const ar = arMessages;
    expect(ar.tableLabel).toBe("الجدول الزمني");
    expect(ar.timeColumnLabel).toBe("الوقت");
    expect(ar.pinnedTopLabel).toBe("طوال اليوم");
    expect(ar.columnFooterLabel).toBe("الملخص");
    expect(ar.hiddenBarsLabel(2)).toBe("أشرطة المدة المخفية: 2");
    expect(ar.collapsedRangeLabel(collapsedUnlabeled)).toBe("09:00–10:30 · الفترات الفارغة: 3");
    expect(ar.collapsedRangeLabel(collapsedLabeled)).toBe("09:00–10:30 · Lunch");
    expect(ar.resizeColumnLabel("A")).toBe("تغيير عرض A");
    expect(ar.columnResized("A", 180)).toBe("تم تغيير عرض A إلى 180 بكسل");
    expect(ar.columnReordered("A", 2, 3)).toBe("تم نقل A إلى الموضع 2 من 3");
    expect(ar.columnReorderRefused()).toBe("تعذّر نقل العمود");
    expect(ar.columnReorderRefused("مثبت")).toBe("تعذّر نقل العمود: مثبت");
    expect(ar.batchItemsCount(3)).toBe("عدد العناصر: 3");
  });

  it("formats every drag message branch", () => {
    const d = arMessages.dragMessage;
    const where = "Mon, Room A, 09:00–09:30";
    const pos = "الموضع 2 من 3";
    expect(d(msg("instructions"))).toContain("Shift");
    expect(d(msg("cancel"))).toBe("Check-in: أُلغيت العملية");
    expect(d(msg("cancel", { selectedCount: 1 }))).toBe("Check-in: أُلغيت العملية");
    expect(d(msg("cancel", { selectedCount: 3 }))).toBe("عدد العناصر 3: أُلغيت العملية");

    expect(d(msg("over", { moveToPinnedTop }))).toBe("Mon, Room A");
    expect(d(msg("over", { moveToPinnedTop, allowed: false }))).toBe("Mon, Room A، غير مسموح");
    expect(d(msg("over", { moveToPinnedTop, allowed: false, reason: "ممتلئ" }))).toBe("Mon, Room A، غير مسموح: ممتلئ");
    expect(d(msg("drop", { moveToPinnedTop }))).toBe("تم نقل Check-in إلى Mon, Room A");
    expect(d(msg("drop", { moveToPinnedTop: null, candidate }))).toBe(`تم نقل Check-in إلى ${where}`);

    expect(d(msg("pickup", { reorder }))).toContain("تغيير ترتيب Check-in");
    expect(d(msg("unavailable", { reorder: null }))).toBe("لا يمكن تغيير ترتيب Check-in هنا");
    expect(d(msg("over", { reorder: null }))).toBe("لا تغيير");
    expect(d(msg("over", { reorder }))).toBe(pos);
    expect(d(msg("over", { reorder, allowed: false }))).toBe(`${pos}، غير مسموح`);
    expect(d(msg("over", { reorder, allowed: false, reason: "مقفل" }))).toBe(`${pos}، غير مسموح: مقفل`);
    expect(d(msg("drop", { reorder }))).toBe(`تم نقل Check-in إلى ${pos}`);
    expect(d(msg("drop", { reorder: null }))).toBe("تم إفلات Check-in دون تغيير");

    const batchWhere = `${where} (عدد العناصر: 2)`;
    expect(d(msg("pickup", { selectedCount: 2 }))).toContain("وعددها 2 (Check-in)");
    expect(d(msg("over", { selectedCount: 2 }))).toBe("لا تغيير");
    expect(d(msg("over", { batchMove }))).toBe(batchWhere);
    expect(d(msg("over", { batchMove, allowed: false }))).toBe(`${batchWhere}، غير مسموح`);
    expect(d(msg("over", { batchMove, allowed: false, reason: "تداخل" }))).toBe(`${batchWhere}، غير مسموح: تداخل`);
    expect(d(msg("drop", { batchMove }))).toBe(`تم نقل العناصر وعددها 2 إلى ${where}`);
    expect(d(msg("drop", { selectedCount: 2 }))).toBe("تم إفلات العناصر وعددها 2 دون تغيير");
    expect(d(msg("unavailable", { selectedCount: 2 }))).toBe("لا يمكن نقل Check-in هنا");

    expect(d(msg("pickup"))).toContain("تم التقاط Check-in");
    expect(d(msg("pickup", { kind: "resize" }))).toContain("تغيير مدة Check-in");
    expect(d(msg("over"))).toBe("لا تغيير");
    expect(d(msg("over", { candidate }))).toBe(where);
    expect(d(msg("over", { candidate, allowed: false }))).toBe(`${where}، غير مسموح`);
    expect(d(msg("over", { candidate, allowed: false, reason: "استراحة" }))).toBe(`${where}، غير مسموح: استراحة`);
    expect(d(msg("drop", { kind: "resize", candidate }))).toBe(`تم تغيير مدة Check-in: ${where}`);
    expect(d(msg("drop"))).toBe("تم إفلات Check-in دون تغيير");
    expect(d(msg("unavailable"))).toBe("لا يمكن نقل Check-in هنا");
    expect(d(msg("unavailable", { kind: "resize" }))).toBe("لا يمكن تغيير مدة Check-in هنا");
  });

  it("formats every pinned announcement branch", () => {
    const label = "X";
    const over = { type: "overColumn", label, target: "B" } as const;
    const position = { type: "overPosition", label, position: 1, total: 2 } as const;
    const cases: readonly (readonly [PinnedAnnouncement, string])[] = [
      [{ type: "pickup", label }, "تم التقاط X. حرّك بمفاتيح الأسهم ثم اضغط Enter للإفلات."],
      [{ type: "scheduled", label, column: "A" }, "تمت جدولة X في A"],
      [{ type: "moved", label, column: "B" }, "تم نقل X إلى B"],
      [{ type: "reordered", label, position: 2, total: 3 }, "تم نقل X إلى الموضع 2 من 3"],
      [{ type: "noChange", label }, "تم إفلات X دون تغيير"],
      [{ type: "cancelled", label }, "X: أُلغيت العملية"],
      [{ type: "pinnedBand", label }, "X: الشريط المثبت"],
      [{ ...over, allowed: true }, "X: B"],
      [{ ...over, allowed: false }, "B، غير مسموح"],
      [{ ...over, allowed: false, reason: "مغلق" }, "B، غير مسموح: مغلق"],
      [{ ...position, allowed: true }, "X في الموضع 1 من 2"],
      [{ ...position, allowed: false }, "غير مسموح"],
      [{ ...position, allowed: false, reason: "مثبت" }, "غير مسموح: مثبت"],
    ];
    for (const [event, expected] of cases) expect(arMessages.pinnedMoveMessage(event)).toBe(expected);
  });
});

describe("custom formatTimeRange", () => {
  const formatTimeRange = (start: number, end: number) => `${start}~${end}`;

  it.each([
    ["en", enMessages],
    ["ko", koMessages],
    ["ja", jaMessages],
    ["ar", arMessages],
  ])("is used by the %s drag message and collapsed range label", (_locale, preset) => {
    expect(preset.dragMessage(msg("over", { candidate, formatTimeRange }))).toContain("540~570");
    expect(preset.dragMessage(msg("over", { batchMove, formatTimeRange }))).toContain("540~570");
    expect(preset.collapsedRangeLabel(collapsedUnlabeled, formatTimeRange)).toContain("540~630");
    expect(preset.collapsedRangeLabel(collapsedLabeled, formatTimeRange)).toBe("540~630 · Lunch");
  });
});

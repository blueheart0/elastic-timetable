import { type DragMessage, defaultDragMessage } from "./drag.js";
import { type CollapsedRangeSummary, defaultCollapsedRangeLabel } from "./ranges.js";
import { formatMinutes } from "./time.js";
import type { TimetableItem } from "./types.js";

/** Event payload describing a pinned-top band keyboard or pointer announcement. */
export type PinnedAnnouncement =
  | { readonly type: "pickup"; readonly label: string }
  | { readonly type: "scheduled"; readonly label: string; readonly column: string }
  | { readonly type: "moved"; readonly label: string; readonly column: string }
  | { readonly type: "reordered"; readonly label: string; readonly position: number; readonly total: number }
  | { readonly type: "noChange"; readonly label: string }
  | { readonly type: "cancelled"; readonly label: string }
  | { readonly type: "pinnedBand"; readonly label: string }
  | {
      readonly type: "overColumn";
      readonly label: string;
      readonly target: string;
      readonly allowed: boolean;
      readonly reason?: string;
    }
  | {
      readonly type: "overPosition";
      readonly label: string;
      readonly position: number;
      readonly total: number;
      readonly allowed: boolean;
      readonly reason?: string;
    };

/** Complete set of user-facing labels and screen-reader announcements for `<ElasticTimetable>`. */
export interface TimetableMessages {
  /** Default accessible name for the root table (`aria-label`). */
  readonly tableLabel: string;
  /** Default screen-reader label for the top-left corner header (`timeColumnLabel`). */
  readonly timeColumnLabel: string;
  /** Default row header label for the sticky pinned top band (`pinnedTopLabel`). */
  readonly pinnedTopLabel: string;
  /** Default visually hidden row header label for the sticky summary footer (`columnFooterLabel`). */
  readonly columnFooterLabel: string;
  /** Tooltip / accessible label for the `+N` hidden duration bars header badge. */
  readonly hiddenBarsLabel: (count: number) => string;
  /** Default toggle label for a collapsed empty or background time range. */
  readonly collapsedRangeLabel: (
    range: CollapsedRangeSummary,
    formatTimeRange?: (startMinutes: number, endMinutes: number) => string,
  ) => string;
  /** Accessible name for a leaf column header's vertical resize separator. */
  readonly resizeColumnLabel: (columnLabel: string) => string;
  /** Live-region announcement when a leaf column width changes. */
  readonly columnResized: (columnLabel: string, width: number) => string;
  /** Live-region announcement when a leaf column moves to a new sibling position. */
  readonly columnReordered: (columnLabel: string, position: number, total: number) => string;
  /** Live-region announcement when a leaf column reorder is refused. */
  readonly columnReorderRefused: (reason?: string) => string;
  /** Accessible label for collapsing a collapsible column group. */
  readonly collapseGroupLabel: (label: string) => string;
  /** Accessible label for expanding a collapsed column group. */
  readonly expandGroupLabel: (label: string, count: number) => string;
  /** Batch drag preview count label (e.g. `"3 items"`, `"3개 항목"`, `"3件"`). */
  readonly batchItemsCount: (count: number) => string;
  /** Screen-reader announcements for body item keyboard drag / resize / reorder (`getDragMessage`). */
  readonly dragMessage: <T extends TimetableItem>(message: DragMessage<T>) => string;
  /** Live-region announcements for pinned-top item keyboard drag / reorder / scheduling. */
  readonly pinnedMoveMessage: (event: PinnedAnnouncement) => string;
}

const rangeText = (
  c: { readonly start: number; readonly end: number },
  formatTimeRange?: (startMinutes: number, endMinutes: number) => string,
) => (formatTimeRange ? formatTimeRange(c.start, c.end) : `${formatMinutes(c.start)}–${formatMinutes(c.end)}`);

const columnWhere = <T extends TimetableItem>(
  m: DragMessage<T>,
  span?: { readonly start: number; readonly end: number },
): string => {
  const parts: string[] = [...(m.column?.pathLabels ?? [])];
  if (m.column?.label) parts.push(m.column.label);
  else if (m.moveToPinnedTop?.column) parts.push(m.moveToPinnedTop.column);
  if (span) parts.push(rangeText(span, m.formatTimeRange));
  return parts.filter(Boolean).join(", ");
};

const formatEnPinned = (event: PinnedAnnouncement): string => {
  switch (event.type) {
    case "pickup":
      return `${event.label} picked up. Arrow keys move it, Enter drops it.`;
    case "scheduled":
      return `${event.label} scheduled in ${event.column}`;
    case "moved":
      return `${event.label} moved to ${event.column}`;
    case "reordered":
      return `${event.label} moved to position ${event.position} of ${event.total}`;
    case "noChange":
      return `${event.label} dropped, no change`;
    case "cancelled":
      return `${event.label}: cancelled`;
    case "pinnedBand":
      return `${event.label}: pinned band`;
    case "overColumn":
      return event.allowed
        ? `${event.label}: ${event.target}`
        : event.reason
          ? `${event.target}, not allowed: ${event.reason}`
          : `${event.target}, not allowed`;
    case "overPosition":
      return event.allowed
        ? `${event.label} position ${event.position} of ${event.total}`
        : event.reason
          ? `Not allowed: ${event.reason}`
          : "Not allowed";
  }
};

/** Built-in English message preset (default). */
export const enMessages: TimetableMessages = {
  tableLabel: "Timetable",
  timeColumnLabel: "Time",
  pinnedTopLabel: "All day",
  columnFooterLabel: "Summary",
  hiddenBarsLabel: (count) => `+${count} hidden duration ${count === 1 ? "bar" : "bars"}`,
  collapsedRangeLabel: defaultCollapsedRangeLabel,
  resizeColumnLabel: (columnLabel) => `Resize ${columnLabel}`,
  columnResized: (columnLabel, width) => `${columnLabel} resized to ${width}px`,
  columnReordered: (columnLabel, position, total) => `${columnLabel} moved to position ${position} of ${total}`,
  columnReorderRefused: (reason) => (reason ? `Cannot move column: ${reason}` : "Cannot move column"),
  collapseGroupLabel: (label) => `Collapse ${label}`,
  expandGroupLabel: (label, count) => `Expand ${label} (${count} columns)`,
  batchItemsCount: (count) => `${count} items`,
  dragMessage: defaultDragMessage,
  pinnedMoveMessage: formatEnPinned,
};

function formatKoDragMessage<T extends TimetableItem>(m: DragMessage<T>): string {
  if (m.type === "instructions") {
    return "Space 키로 집고, 방향키로 이동하며, Space 또는 Enter 키로 놓습니다. Escape 키로 취소하고, Shift+Space로 길이를 조절합니다.";
  }
  const batchCount = Math.max(m.selectedCount ?? 0, m.batchMove?.changes.length ?? 0);
  if (m.type === "cancel") return batchCount > 1 ? `${batchCount}개 항목: 취소됨` : `${m.label}: 취소됨`;
  if (m.moveToPinnedTop !== undefined && m.moveToPinnedTop !== null) {
    const colLabel = columnWhere(m);
    if (m.type === "over") {
      return m.allowed ? colLabel : m.reason ? `${colLabel}, 이동 불가: ${m.reason}` : `${colLabel}, 이동 불가`;
    }
    return `${m.label} 항목을 ${colLabel}(으)로 이동함`;
  }
  if (m.reorder !== undefined) {
    if (m.type === "pickup") return `${m.label} 순서 변경 중. 위·아래 방향키로 순서를 바꾸고 Enter로 확정합니다.`;
    if (m.type === "unavailable") return `${m.label} 항목은 여기서 순서를 바꿀 수 없습니다`;
    if (m.type === "over") {
      if (!m.reorder) return "변경 없음";
      const pos = `${m.reorder.orderedIds.length}개 중 ${m.reorder.toIndex + 1}번째 위치`;
      return m.allowed ? pos : m.reason ? `${pos}, 이동 불가: ${m.reason}` : `${pos}, 이동 불가`;
    }
    return m.reorder
      ? `${m.label} 항목을 ${m.reorder.orderedIds.length}개 중 ${m.reorder.toIndex + 1}번째 위치로 이동함`
      : `${m.label} 놓음, 변경 없음`;
  }
  if (batchCount > 1) {
    const where = m.batchMove ? columnWhere(m, m.batchMove.primary) : "";
    if (m.type === "pickup") {
      return `${batchCount}개 항목 선택 집기(${m.label}). 방향키로 이동하고 Enter로 놓습니다.`;
    }
    if (m.type === "over") {
      if (!m.batchMove) return "변경 없음";
      const targetText = `${where} (${batchCount}개 항목)`;
      return m.allowed ? targetText : m.reason ? `${targetText}, 이동 불가: ${m.reason}` : `${targetText}, 이동 불가`;
    }
    if (m.type === "drop") {
      return m.batchMove ? `${batchCount}개 항목을 ${where}(으)로 이동함` : `${batchCount}개 항목 놓음, 변경 없음`;
    }
  }
  const where = m.candidate ? columnWhere(m, m.candidate) : "";
  switch (m.type) {
    case "pickup":
      return m.kind === "move"
        ? `${m.label} 집음. 방향키로 이동하고 Enter로 놓습니다.`
        : `${m.label} 길이 조절 중. 위·아래 방향키로 끝 시각을 바꾸고 Enter로 확정합니다.`;
    case "over":
      if (!m.candidate) return "변경 없음";
      return m.allowed ? where : m.reason ? `${where}, 이동 불가: ${m.reason}` : `${where}, 이동 불가`;
    case "drop":
      return m.candidate
        ? m.kind === "move"
          ? `${m.label} 항목을 ${where}(으)로 이동함`
          : `${m.label} 길이를 ${where}(으)로 변경함`
        : `${m.label} 놓음, 변경 없음`;
    case "unavailable":
      return m.kind === "move"
        ? `${m.label} 항목은 여기서 이동할 수 없습니다`
        : `${m.label} 항목은 여기서 길이를 조절할 수 없습니다`;
  }
}

const formatKoPinned = (event: PinnedAnnouncement): string => {
  switch (event.type) {
    case "pickup":
      return `${event.label} 집음. 방향키로 이동하고 Enter로 놓습니다.`;
    case "scheduled":
      return `${event.label} 항목을 ${event.column}에 배정함`;
    case "moved":
      return `${event.label} 항목을 ${event.column}(으)로 이동함`;
    case "reordered":
      return `${event.label} 항목을 ${event.total}개 중 ${event.position}번째 위치로 이동함`;
    case "noChange":
      return `${event.label} 놓음, 변경 없음`;
    case "cancelled":
      return `${event.label}: 취소됨`;
    case "pinnedBand":
      return `${event.label}: 상단 고정 영역`;
    case "overColumn":
      return event.allowed
        ? `${event.label}: ${event.target}`
        : event.reason
          ? `${event.target}, 이동 불가: ${event.reason}`
          : `${event.target}, 이동 불가`;
    case "overPosition":
      return event.allowed
        ? `${event.label} ${event.total}개 중 ${event.position}번째 위치`
        : event.reason
          ? `이동 불가: ${event.reason}`
          : "이동 불가";
  }
};

/** Built-in Korean message preset. */
export const koMessages: TimetableMessages = {
  tableLabel: "시간표",
  timeColumnLabel: "시간",
  pinnedTopLabel: "종일",
  columnFooterLabel: "요약",
  hiddenBarsLabel: (count) => `숨겨진 기간 막대 ${count}개`,
  collapsedRangeLabel: (range, formatTimeRange) => {
    const span = rangeText(range, formatTimeRange);
    return range.label ? `${span} · ${range.label}` : `${span} · 빈 슬롯 ${range.rowCount}개`;
  },
  resizeColumnLabel: (columnLabel) => `${columnLabel} 너비 조절`,
  columnResized: (columnLabel, width) => `${columnLabel} 너비 ${width}px로 변경됨`,
  columnReordered: (columnLabel, position, total) => `${columnLabel} 열을 ${total}개 중 ${position}번째 위치로 이동함`,
  columnReorderRefused: (reason) => (reason ? `열을 이동할 수 없음: ${reason}` : "열을 이동할 수 없음"),
  collapseGroupLabel: (label) => `${label} 접기`,
  expandGroupLabel: (label, count) => `${label} 펼치기 (${count}열)`,
  batchItemsCount: (count) => `${count}개 항목`,
  dragMessage: formatKoDragMessage,
  pinnedMoveMessage: formatKoPinned,
};

function formatJaDragMessage<T extends TimetableItem>(m: DragMessage<T>): string {
  if (m.type === "instructions") {
    return "Spaceキーで持ち上げ、矢印キーで移動し、SpaceまたはEnterキーで配置します。Escapeキーでキャンセル、Shift+Spaceで長さを変更します。";
  }
  const batchCount = Math.max(m.selectedCount ?? 0, m.batchMove?.changes.length ?? 0);
  if (m.type === "cancel")
    return batchCount > 1 ? `${batchCount}件: キャンセルしました` : `${m.label}: キャンセルしました`;
  if (m.moveToPinnedTop !== undefined && m.moveToPinnedTop !== null) {
    const colLabel = columnWhere(m);
    if (m.type === "over") {
      return m.allowed ? colLabel : m.reason ? `${colLabel}、移動不可: ${m.reason}` : `${colLabel}、移動不可`;
    }
    return `${m.label}を${colLabel}に移動しました`;
  }
  if (m.reorder !== undefined) {
    if (m.type === "pickup") return `${m.label}の並び替え中。上下キーで順序を変更し、Enterで確定します。`;
    if (m.type === "unavailable") return `${m.label}はここで並び替えできません`;
    if (m.type === "over") {
      if (!m.reorder) return "変更なし";
      const pos = `${m.reorder.orderedIds.length}件中${m.reorder.toIndex + 1}番目`;
      return m.allowed ? pos : m.reason ? `${pos}、移動不可: ${m.reason}` : `${pos}、移動不可`;
    }
    return m.reorder
      ? `${m.label}を${m.reorder.orderedIds.length}件中${m.reorder.toIndex + 1}番目に移動しました`
      : `${m.label}を配置しました、変更なし`;
  }
  if (batchCount > 1) {
    const where = m.batchMove ? columnWhere(m, m.batchMove.primary) : "";
    if (m.type === "pickup") {
      return `${batchCount}件を持ち上げました（${m.label}）。矢印キーで移動し、Enterで配置します。`;
    }
    if (m.type === "over") {
      if (!m.batchMove) return "変更なし";
      const targetText = `${where} (${batchCount}件)`;
      return m.allowed ? targetText : m.reason ? `${targetText}、移動不可: ${m.reason}` : `${targetText}、移動不可`;
    }
    if (m.type === "drop") {
      return m.batchMove ? `${batchCount}件を${where}に移動しました` : `${batchCount}件を配置しました、変更なし`;
    }
  }
  const where = m.candidate ? columnWhere(m, m.candidate) : "";
  switch (m.type) {
    case "pickup":
      return m.kind === "move"
        ? `${m.label}を持ち上げました。矢印キーで移動し、Enterで配置します。`
        : `${m.label}の長さ変更中。上下キーで終了時刻を変更し、Enterで確定します。`;
    case "over":
      if (!m.candidate) return "変更なし";
      return m.allowed ? where : m.reason ? `${where}、移動不可: ${m.reason}` : `${where}、移動不可`;
    case "drop":
      return m.candidate
        ? m.kind === "move"
          ? `${m.label}を${where}に移動しました`
          : `${m.label}を${where}に変更しました`
        : `${m.label}を配置しました、変更なし`;
    case "unavailable":
      return m.kind === "move" ? `${m.label}はここで移動できません` : `${m.label}はここで長さを変更できません`;
  }
}

const formatJaPinned = (event: PinnedAnnouncement): string => {
  switch (event.type) {
    case "pickup":
      return `${event.label}を持ち上げました。矢印キーで移動し、Enterで配置します。`;
    case "scheduled":
      return `${event.label}を${event.column}に予定しました`;
    case "moved":
      return `${event.label}を${event.column}に移動しました`;
    case "reordered":
      return `${event.label}を${event.total}件中${event.position}番目に移動しました`;
    case "noChange":
      return `${event.label}を配置しました、変更なし`;
    case "cancelled":
      return `${event.label}: キャンセルしました`;
    case "pinnedBand":
      return `${event.label}: 終日エリア`;
    case "overColumn":
      return event.allowed
        ? `${event.label}: ${event.target}`
        : event.reason
          ? `${event.target}、移動不可: ${event.reason}`
          : `${event.target}、移動不可`;
    case "overPosition":
      return event.allowed
        ? `${event.label} ${event.total}件中${event.position}番目`
        : event.reason
          ? `移動不可: ${event.reason}`
          : "移動不可";
  }
};

/** Built-in Japanese message preset. */
export const jaMessages: TimetableMessages = {
  tableLabel: "タイムテーブル",
  timeColumnLabel: "時刻",
  pinnedTopLabel: "終日",
  columnFooterLabel: "集計",
  hiddenBarsLabel: (count) => `非表示の期間バー ${count}件`,
  collapsedRangeLabel: (range, formatTimeRange) => {
    const span = rangeText(range, formatTimeRange);
    return range.label ? `${span} · ${range.label}` : `${span} · 空き枠 ${range.rowCount}件`;
  },
  resizeColumnLabel: (columnLabel) => `${columnLabel}の幅を変更`,
  columnResized: (columnLabel, width) => `${columnLabel}の幅を${width}pxに変更しました`,
  columnReordered: (columnLabel, position, total) => `${columnLabel}を${total}列中${position}番目に移動しました`,
  columnReorderRefused: (reason) => (reason ? `列を移動できません: ${reason}` : "列を移動できません"),
  collapseGroupLabel: (label) => `${label}を折りたたむ`,
  expandGroupLabel: (label, count) => `${label}を展開 (${count}列)`,
  batchItemsCount: (count) => `${count}件`,
  dragMessage: formatJaDragMessage,
  pinnedMoveMessage: formatJaPinned,
};

function formatArDragMessage<T extends TimetableItem>(m: DragMessage<T>): string {
  if (m.type === "instructions") {
    return "اضغط مفتاح المسافة للالتقاط، ومفاتيح الأسهم للتحريك، والمسافة أو Enter للإفلات، وEscape للإلغاء. ويغيّر Shift مع المسافة المدة.";
  }
  const batchCount = Math.max(m.selectedCount ?? 0, m.batchMove?.changes.length ?? 0);
  if (m.type === "cancel") {
    return batchCount > 1 ? `عدد العناصر ${batchCount}: أُلغيت العملية` : `${m.label}: أُلغيت العملية`;
  }
  if (m.moveToPinnedTop !== undefined && m.moveToPinnedTop !== null) {
    const colLabel = columnWhere(m);
    if (m.type === "over") {
      return m.allowed ? colLabel : m.reason ? `${colLabel}، غير مسموح: ${m.reason}` : `${colLabel}، غير مسموح`;
    }
    return `تم نقل ${m.label} إلى ${colLabel}`;
  }
  if (m.reorder !== undefined) {
    if (m.type === "pickup") {
      return `جارٍ تغيير ترتيب ${m.label}. استخدم السهمين لأعلى ولأسفل، ثم اضغط Enter للتأكيد.`;
    }
    if (m.type === "unavailable") return `لا يمكن تغيير ترتيب ${m.label} هنا`;
    if (m.type === "over") {
      if (!m.reorder) return "لا تغيير";
      const pos = `الموضع ${m.reorder.toIndex + 1} من ${m.reorder.orderedIds.length}`;
      return m.allowed ? pos : m.reason ? `${pos}، غير مسموح: ${m.reason}` : `${pos}، غير مسموح`;
    }
    return m.reorder
      ? `تم نقل ${m.label} إلى الموضع ${m.reorder.toIndex + 1} من ${m.reorder.orderedIds.length}`
      : `تم إفلات ${m.label} دون تغيير`;
  }
  if (batchCount > 1) {
    const where = m.batchMove ? columnWhere(m, m.batchMove.primary) : "";
    if (m.type === "pickup") {
      return `تم التقاط العناصر المحددة وعددها ${batchCount} (${m.label}). حرّكها بمفاتيح الأسهم ثم اضغط Enter للإفلات.`;
    }
    if (m.type === "over") {
      if (!m.batchMove) return "لا تغيير";
      const targetText = `${where} (عدد العناصر: ${batchCount})`;
      return m.allowed ? targetText : m.reason ? `${targetText}، غير مسموح: ${m.reason}` : `${targetText}، غير مسموح`;
    }
    if (m.type === "drop") {
      return m.batchMove
        ? `تم نقل العناصر وعددها ${batchCount} إلى ${where}`
        : `تم إفلات العناصر وعددها ${batchCount} دون تغيير`;
    }
  }
  const where = m.candidate ? columnWhere(m, m.candidate) : "";
  switch (m.type) {
    case "pickup":
      return m.kind === "move"
        ? `تم التقاط ${m.label}. حرّك بمفاتيح الأسهم ثم اضغط Enter للإفلات.`
        : `جارٍ تغيير مدة ${m.label}. غيّر وقت الانتهاء بالسهمين لأعلى ولأسفل ثم اضغط Enter للتأكيد.`;
    case "over":
      if (!m.candidate) return "لا تغيير";
      return m.allowed ? where : m.reason ? `${where}، غير مسموح: ${m.reason}` : `${where}، غير مسموح`;
    case "drop":
      return m.candidate
        ? m.kind === "move"
          ? `تم نقل ${m.label} إلى ${where}`
          : `تم تغيير مدة ${m.label}: ${where}`
        : `تم إفلات ${m.label} دون تغيير`;
    case "unavailable":
      return m.kind === "move" ? `لا يمكن نقل ${m.label} هنا` : `لا يمكن تغيير مدة ${m.label} هنا`;
  }
}

const formatArPinned = (event: PinnedAnnouncement): string => {
  switch (event.type) {
    case "pickup":
      return `تم التقاط ${event.label}. حرّك بمفاتيح الأسهم ثم اضغط Enter للإفلات.`;
    case "scheduled":
      return `تمت جدولة ${event.label} في ${event.column}`;
    case "moved":
      return `تم نقل ${event.label} إلى ${event.column}`;
    case "reordered":
      return `تم نقل ${event.label} إلى الموضع ${event.position} من ${event.total}`;
    case "noChange":
      return `تم إفلات ${event.label} دون تغيير`;
    case "cancelled":
      return `${event.label}: أُلغيت العملية`;
    case "pinnedBand":
      return `${event.label}: الشريط المثبت`;
    case "overColumn":
      return event.allowed
        ? `${event.label}: ${event.target}`
        : event.reason
          ? `${event.target}، غير مسموح: ${event.reason}`
          : `${event.target}، غير مسموح`;
    case "overPosition":
      return event.allowed
        ? `${event.label} في الموضع ${event.position} من ${event.total}`
        : event.reason
          ? `غير مسموح: ${event.reason}`
          : "غير مسموح";
  }
};

/** Built-in Arabic (Modern Standard Arabic) message preset. */
export const arMessages: TimetableMessages = {
  tableLabel: "الجدول الزمني",
  timeColumnLabel: "الوقت",
  pinnedTopLabel: "طوال اليوم",
  columnFooterLabel: "الملخص",
  hiddenBarsLabel: (count) => `أشرطة المدة المخفية: ${count}`,
  collapsedRangeLabel: (range, formatTimeRange) => {
    const span = rangeText(range, formatTimeRange);
    return range.label ? `${span} · ${range.label}` : `${span} · الفترات الفارغة: ${range.rowCount}`;
  },
  resizeColumnLabel: (columnLabel) => `تغيير عرض ${columnLabel}`,
  columnResized: (columnLabel, width) => `تم تغيير عرض ${columnLabel} إلى ${width} بكسل`,
  columnReordered: (columnLabel, position, total) => `تم نقل ${columnLabel} إلى الموضع ${position} من ${total}`,
  columnReorderRefused: (reason) => (reason ? `تعذّر نقل العمود: ${reason}` : "تعذّر نقل العمود"),
  collapseGroupLabel: (label) => `طي ${label}`,
  expandGroupLabel: (label, count) => `توسيع ${label} (${count} أعمدة)`,
  batchItemsCount: (count) => `عدد العناصر: ${count}`,
  dragMessage: formatArDragMessage,
  pinnedMoveMessage: formatArPinned,
};

/** Merges partial overrides onto {@link enMessages}. */
export function resolveMessages(messages?: Partial<TimetableMessages>): TimetableMessages {
  if (!messages) return enMessages;
  return { ...enMessages, ...messages };
}

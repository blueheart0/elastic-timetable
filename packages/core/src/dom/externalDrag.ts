import { type DropResult, normalizeDropResult } from "../drag.js";
import type { LeafColumn, TimetableLayout } from "../types.js";
import type { CellInfo, ExternalDragState, ExternalDropEvent } from "../view.js";

export interface ExternalDragOptions {
  readonly layout: TimetableLayout;
  readonly externalDropDuration: number | ((dataTransfer: DataTransfer) => number) | undefined;
  readonly isCellDisabled: ((cell: CellInfo, column: LeafColumn) => boolean) | undefined;
  readonly getCellDisabledReason?: ((cell: CellInfo, column: LeafColumn) => string | undefined) | undefined;
  readonly canDropExternal: ((event: ExternalDropEvent) => DropResult) | undefined;
}

export function resolveExternalDrag(
  root: HTMLElement | null,
  target: EventTarget | null,
  dataTransfer: DataTransfer | null | undefined,
  options: ExternalDragOptions,
): { readonly payload: ExternalDropEvent; readonly state: ExternalDragState } | null {
  if (!root || !dataTransfer || !(target instanceof Element)) return null;
  const cell = target.closest<HTMLElement>(".et-cell");
  if (!cell || !root.contains(cell)) return null;
  const { layout, externalDropDuration, isCellDisabled, getCellDisabledReason, canDropExternal } = options;
  const col = layout.columns.find((c) => c.id === cell.dataset.column);
  const row = Number(cell.dataset.row);
  if (!col || col.isCollapsedGroup || !Number.isInteger(row) || row < 0 || row >= layout.rows.length) return null;
  const rawDuration =
    typeof externalDropDuration === "function"
      ? externalDropDuration(dataTransfer)
      : (externalDropDuration ?? layout.step);
  const duration = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : layout.step;
  const rowSpan = Math.max(1, Math.ceil(duration / layout.step));
  const rowEnd = Math.min(layout.rows.length - 1, row + rowSpan - 1);
  const startMin = layout.rows[row]?.start ?? 0;
  const endMin = layout.rows[rowEnd]?.end ?? startMin + layout.step;
  const payload: ExternalDropEvent = {
    column: col.id,
    columnIndex: col.index,
    row,
    start: startMin,
    end: endMin,
    dataTransfer,
  };
  let blocked = false;
  let disabledReason: string | undefined;
  if (isCellDisabled) {
    for (let r = row; r <= rowEnd; r++) {
      const rowObj = layout.rows[r];
      if (!rowObj) continue;
      const cellInfo: CellInfo = { column: col.id, row: r, start: rowObj.start, end: rowObj.end };
      if (isCellDisabled(cellInfo, col)) {
        blocked = true;
        disabledReason = getCellDisabledReason?.(cellInfo, col);
        break;
      }
    }
  }
  const res = blocked
    ? { allowed: false, ...(disabledReason === undefined ? {} : { reason: disabledReason }) }
    : normalizeDropResult(canDropExternal?.(payload));
  return {
    payload,
    state: {
      columnIndex: col.index,
      rowStart: row,
      rowEnd,
      start: startMin,
      end: endMin,
      allowed: res.allowed,
      ...(res.reason === undefined ? {} : { reason: res.reason }),
    },
  };
}

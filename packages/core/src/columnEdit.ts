/**
 * Pure framework-agnostic helpers for interactive column resizing and sibling column reordering.
 */
import { type DropResult, type InputVia, normalizeDropResult } from "./drag.js";
import type { ColumnDef, LeafColumn } from "./types.js";

export const DEFAULT_COLUMN_RESIZE_MIN = 48;
export const DEFAULT_COLUMN_RESIZE_STEP = 16;
export const DEFAULT_COLUMN_RESIZE_LARGE_STEP = 48;

export interface ColumnResizeEvent {
  readonly column: LeafColumn;
  readonly columnId: string;
  readonly width: number;
  readonly previousWidth: number;
  readonly via: InputVia;
}

export interface ColumnReorderEvent {
  readonly column: LeafColumn;
  readonly columnId: string;
  readonly parentId: string | null;
  readonly fromIndex: number;
  readonly toIndex: number;
  readonly orderedIds: readonly string[];
  readonly via: InputVia;
}

export interface ColumnReorderPreview {
  readonly targetColumnIndex: number;
  readonly edge: "start" | "end";
  readonly allowed: boolean;
  readonly reason?: string;
}

export interface ColumnSiblingInfo {
  readonly siblings: readonly LeafColumn[];
  readonly parentId: string | null;
  readonly fromIndex: number;
}

export interface ColumnReorderTarget {
  readonly toIndex: number;
  readonly targetColumnIndex: number;
  readonly edge: "start" | "end";
}

export function clampColumnWidth(width: number, minWidth?: number, maxWidth?: number): number {
  const min = Math.max(1, minWidth ?? DEFAULT_COLUMN_RESIZE_MIN);
  const rounded = Math.round(width);
  const upper = maxWidth === undefined ? Number.POSITIVE_INFINITY : Math.max(min, maxWidth);
  return Math.min(upper, Math.max(min, rounded));
}

export function computeResizedWidth(
  startWidth: number,
  deltaX: number,
  isRtl: boolean,
  minWidth?: number,
  maxWidth?: number,
): number {
  return clampColumnWidth(startWidth + (isRtl ? -deltaX : deltaX), minWidth, maxWidth);
}

/** Immutably updates the target leaf column's `width` inside a possibly nested column tree. */
export function applyColumnResize(
  columns: readonly ColumnDef[],
  event: Pick<ColumnResizeEvent, "columnId" | "width">,
): ColumnDef[] {
  let changed = false;
  const next = columns.map((col) => {
    if (col.children && col.children.length > 0) {
      const children = applyColumnResize(col.children, event);
      if (children !== col.children) {
        changed = true;
        return { ...col, children };
      }
      return col;
    }
    if (col.id === event.columnId) {
      changed = true;
      return { ...col, width: event.width };
    }
    return col;
  });
  return changed ? next : (columns as ColumnDef[]);
}

function samePath(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/** Returns leaf columns that share the exact same ancestor `path` and `pinned` side as `columnId`. */
export function findReorderableSiblings(columns: readonly LeafColumn[], columnId: string): ColumnSiblingInfo | null {
  const target = columns.find((c) => c.id === columnId);
  if (!target) return null;
  const siblings = columns.filter((c) => samePath(c.path, target.path) && c.pinned === target.pinned);
  const fromIndex = siblings.findIndex((c) => c.id === columnId);
  const parentId = target.path.length > 0 ? (target.path[target.path.length - 1] ?? null) : null;
  return { siblings, parentId, fromIndex };
}

/** Determines the insertion target index and visual drop edge from a horizontal pointer position. */
export function computeColumnReorderTarget(
  siblings: readonly LeafColumn[],
  rects: readonly { readonly left: number; readonly right: number }[],
  clientX: number,
  isRtl: boolean,
  fromIndex: number,
): ColumnReorderTarget | null {
  const count = siblings.length;
  if (count < 2 || rects.length !== count) return null;
  let gap = count;
  for (let i = 0; i < count; i++) {
    const rect = rects[i];
    if (!rect) continue;
    const mid = (rect.left + rect.right) / 2;
    if (isRtl ? clientX > mid : clientX < mid) {
      gap = i;
      break;
    }
  }
  const toIndex = gap > fromIndex ? gap - 1 : gap;
  if (toIndex === fromIndex) return null;
  if (gap >= count) {
    const last = siblings[count - 1];
    return last ? { toIndex, targetColumnIndex: last.index, edge: "end" } : null;
  }
  const target = siblings[gap];
  return target ? { toIndex, targetColumnIndex: target.index, edge: "start" } : null;
}

export function buildColumnReorder(
  columns: readonly LeafColumn[],
  columnId: string,
  toIndex: number,
  via: InputVia,
): ColumnReorderEvent | null {
  const info = findReorderableSiblings(columns, columnId);
  if (!info || info.siblings.length < 2) return null;
  const clamped = Math.max(0, Math.min(info.siblings.length - 1, toIndex));
  if (clamped === info.fromIndex) return null;
  const ids = info.siblings.map((c) => c.id);
  const [moved] = ids.splice(info.fromIndex, 1);
  if (moved === undefined) return null;
  ids.splice(clamped, 0, moved);
  const column = info.siblings[info.fromIndex];
  if (!column) return null;
  return {
    column,
    columnId,
    parentId: info.parentId,
    fromIndex: info.fromIndex,
    toIndex: clamped,
    orderedIds: ids,
    via,
  };
}

function reorderLevel(nodes: readonly ColumnDef[], orderedIds: readonly string[]): ColumnDef[] {
  const idSet = new Set(orderedIds);
  const byId = new Map<string, ColumnDef>();
  for (const node of nodes) {
    if (idSet.has(node.id) && !(node.children && node.children.length > 0)) {
      byId.set(node.id, node);
    }
  }
  if (byId.size !== orderedIds.length) return [...nodes];
  let cursor = 0;
  return nodes.map((node) => {
    if (!idSet.has(node.id) || (node.children && node.children.length > 0)) return node;
    const replacementId = orderedIds[cursor++];
    return (replacementId !== undefined ? byId.get(replacementId) : undefined) ?? node;
  });
}

/** Immutably reorders only the targeted sibling leaf slots while preserving groups and other pin sides. */
export function applyColumnReorder(
  columns: readonly ColumnDef[],
  event: Pick<ColumnReorderEvent, "parentId" | "orderedIds">,
): ColumnDef[] {
  if (event.parentId === null) return reorderLevel(columns, event.orderedIds);
  let changed = false;
  const next = columns.map((col) => {
    if (!col.children || col.children.length === 0) return col;
    if (col.id === event.parentId) {
      changed = true;
      return { ...col, children: reorderLevel(col.children, event.orderedIds) };
    }
    const children = applyColumnReorder(col.children, event);
    if (children !== col.children) {
      changed = true;
      return { ...col, children };
    }
    return col;
  });
  return changed ? next : (columns as ColumnDef[]);
}

export function resolveColumnDropResult(
  event: ColumnReorderEvent,
  canReorderColumn?: (event: ColumnReorderEvent) => DropResult,
): { readonly allowed: boolean; readonly reason?: string } {
  return normalizeDropResult(canReorderColumn?.(event) ?? true);
}

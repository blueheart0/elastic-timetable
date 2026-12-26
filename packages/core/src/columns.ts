import type { ColumnDef, ColumnPin, HeaderCell, LeafColumn } from "./types.js";

function depthOf(defs: readonly ColumnDef[], collapsed: ReadonlySet<string>): number {
  let max = 0;
  for (const def of defs) {
    const d =
      def.children?.length && !(def.collapsible === true && collapsed.has(def.id))
        ? 1 + depthOf(def.children, collapsed)
        : 1;
    if (d > max) max = d;
  }
  return max;
}

function uniformPin(leaves: readonly LeafColumn[]): ColumnPin | undefined {
  if (leaves.length === 0) return undefined;
  const first = leaves[0]?.pinned;
  if (first === undefined) return undefined;
  for (let i = 1; i < leaves.length; i++) {
    if (leaves[i]?.pinned !== first) return undefined;
  }
  return first;
}

/**
 * Flattens nested column definitions into leaf columns and header cells.
 * Top-level definitions are stably partitioned into `pinned: "start"`, unpinned, and `pinned: "end"`.
 * Leaves that sit higher than the deepest level span the remaining header rows.
 */
export function flattenColumns(
  defs: readonly ColumnDef[],
  collapsedGroupIds?: readonly string[],
): {
  leaves: LeafColumn[];
  header: HeaderCell[];
  headerRowCount: number;
} {
  const startDefs: ColumnDef[] = [];
  const middleDefs: ColumnDef[] = [];
  const endDefs: ColumnDef[] = [];
  for (const def of defs) {
    if (def.pinned === "start") startDefs.push(def);
    else if (def.pinned === "end") endDefs.push(def);
    else middleDefs.push(def);
  }
  const orderedDefs = [...startDefs, ...middleDefs, ...endDefs];
  const collapsedSet = new Set(collapsedGroupIds);
  const headerRowCount = depthOf(orderedDefs, collapsedSet);
  const leaves: LeafColumn[] = [];
  const header: HeaderCell[] = [];
  const seen = new Set<string>();

  const collectDescendantLeafIds = (nodes: readonly ColumnDef[], out: string[]): void => {
    for (const child of nodes) {
      if (seen.has(child.id)) throw new Error(`Duplicate column id: "${child.id}"`);
      seen.add(child.id);
      if (child.children && child.children.length > 0) collectDescendantLeafIds(child.children, out);
      else out.push(child.id);
    }
  };

  const walk = (
    nodes: readonly ColumnDef[],
    level: number,
    path: string[],
    pathLabels: string[],
    inheritedPin?: ColumnPin,
  ): void => {
    for (const node of nodes) {
      if (seen.has(node.id)) throw new Error(`Duplicate column id: "${node.id}"`);
      seen.add(node.id);
      const label = node.label ?? node.id;
      const effectivePin = node.pinned ?? inheritedPin;
      const columnStart = leaves.length;
      if (node.children && node.children.length > 0) {
        if (node.collapsible === true && collapsedSet.has(node.id)) {
          const collapsedChildIds: string[] = [];
          collectDescendantLeafIds(node.children, collapsedChildIds);
          leaves.push({
            id: node.id,
            label,
            index: columnStart,
            path,
            pathLabels,
            isCollapsedGroup: true,
            collapsedChildIds,
            ...(node.width === undefined ? {} : { width: node.width }),
            ...(node.minWidth === undefined ? {} : { minWidth: node.minWidth }),
            ...(effectivePin === undefined ? {} : { pinned: effectivePin }),
          });
          header.push({
            id: node.id,
            label,
            headerRow: level,
            rowSpan: headerRowCount - level,
            columnStart,
            columnSpan: 1,
            isLeaf: true,
            collapsible: true,
            collapsed: true,
            collapsedChildCount: collapsedChildIds.length,
            ...(effectivePin === undefined ? {} : { pinned: effectivePin }),
          });
        } else {
          walk(node.children, level + 1, [...path, node.id], [...pathLabels, label], effectivePin);
          const groupPin = uniformPin(leaves.slice(columnStart, leaves.length));
          header.push({
            id: node.id,
            label,
            headerRow: level,
            rowSpan: 1,
            columnStart,
            columnSpan: leaves.length - columnStart,
            isLeaf: false,
            ...(groupPin === undefined ? {} : { pinned: groupPin }),
            ...(node.collapsible === true ? { collapsible: true, collapsed: false } : {}),
          });
        }
      } else {
        leaves.push({
          id: node.id,
          label,
          index: columnStart,
          path,
          pathLabels,
          ...(node.width === undefined ? {} : { width: node.width }),
          ...(node.minWidth === undefined ? {} : { minWidth: node.minWidth }),
          ...(effectivePin === undefined ? {} : { pinned: effectivePin }),
        });
        header.push({
          id: node.id,
          label,
          headerRow: level,
          rowSpan: headerRowCount - level,
          columnStart,
          columnSpan: 1,
          isLeaf: true,
          ...(effectivePin === undefined ? {} : { pinned: effectivePin }),
        });
      }
    }
  };
  walk(orderedDefs, 0, [], []);
  header.sort((a, b) => a.headerRow - b.headerRow || a.columnStart - b.columnStart);
  return { leaves, header, headerRowCount };
}

export interface PinnedColumnEdges {
  /** Index of the last `pinned: "start"` leaf column, or `-1` when none. */
  readonly startEdgeIndex: number;
  /** Index of the first `pinned: "end"` leaf column, or `-1` when none. */
  readonly endEdgeIndex: number;
  readonly hasPinned: boolean;
}

/** Finds boundary indices of pinned column regions for shadow styling and virtualization checks. */
export function computePinnedColumnEdges(columns: readonly LeafColumn[]): PinnedColumnEdges {
  let startEdgeIndex = -1;
  let endEdgeIndex = -1;
  for (const col of columns) {
    if (col.pinned === "start") startEdgeIndex = col.index;
    else if (col.pinned === "end" && endEdgeIndex === -1) endEdgeIndex = col.index;
  }
  return { startEdgeIndex, endEdgeIndex, hasPinned: startEdgeIndex !== -1 || endEdgeIndex !== -1 };
}

export interface PinnedColumnOffsets {
  readonly startOffsets: ReadonlyMap<number, number>;
  readonly endOffsets: ReadonlyMap<number, number>;
  readonly pinnedStartWidth: number;
  readonly pinnedEndWidth: number;
}

/** Computes sticky `inset-inline-start` / `inset-inline-end` offsets (px) from measured leaf column widths. */
export function computePinnedOffsets(
  widths: readonly number[],
  columns: readonly LeafColumn[],
  timeWidth: number,
): PinnedColumnOffsets {
  const startOffsets = new Map<number, number>();
  const endOffsets = new Map<number, number>();
  let pinnedStartWidth = 0;
  for (const col of columns) {
    if (col.pinned !== "start") continue;
    startOffsets.set(col.index, timeWidth + pinnedStartWidth);
    pinnedStartWidth += widths[col.index] ?? 0;
  }
  let pinnedEndWidth = 0;
  for (let i = columns.length - 1; i >= 0; i--) {
    const col = columns[i];
    if (!col || col.pinned !== "end") continue;
    endOffsets.set(col.index, pinnedEndWidth);
    pinnedEndWidth += widths[col.index] ?? 0;
  }
  return { startOffsets, endOffsets, pinnedStartWidth, pinnedEndWidth };
}

/**
 * Maps each leaf to the leaf at the same position in the next outermost group, e.g. room 2 of
 * day 1 to room 2 of day 2. Leaves outside groups, and leaves of the last group, have no entry.
 */
export function nextDayColumns(leaves: readonly LeafColumn[]): Map<string, string> {
  const groups: { id: string; leaves: LeafColumn[] }[] = [];
  for (const leaf of leaves) {
    const top = leaf.path[0];
    if (top === undefined) continue;
    const last = groups[groups.length - 1];
    if (last && last.id === top) last.leaves.push(leaf);
    else groups.push({ id: top, leaves: [leaf] });
  }
  const map = new Map<string, string>();
  groups.forEach((group, g) => {
    const next = groups[g + 1];
    if (!next) return;
    group.leaves.forEach((leaf, i) => {
      const target = next.leaves[i];
      if (target) map.set(leaf.id, target.id);
    });
  });
  return map;
}

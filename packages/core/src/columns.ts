import type { ColumnDef, HeaderCell, LeafColumn } from "./types.js";

function depthOf(defs: readonly ColumnDef[]): number {
  let max = 0;
  for (const def of defs) {
    const d = def.children && def.children.length > 0 ? 1 + depthOf(def.children) : 1;
    if (d > max) max = d;
  }
  return max;
}

/**
 * Flattens nested column definitions into leaf columns and header cells.
 * Leaves that sit higher than the deepest level span the remaining header rows.
 */
export function flattenColumns(defs: readonly ColumnDef[]): {
  leaves: LeafColumn[];
  header: HeaderCell[];
  headerRowCount: number;
} {
  const headerRowCount = depthOf(defs);
  const leaves: LeafColumn[] = [];
  const header: HeaderCell[] = [];
  const seen = new Set<string>();

  const walk = (nodes: readonly ColumnDef[], level: number, path: string[], pathLabels: string[]): void => {
    for (const node of nodes) {
      if (seen.has(node.id)) throw new Error(`Duplicate column id: "${node.id}"`);
      seen.add(node.id);
      const label = node.label ?? node.id;
      const columnStart = leaves.length;
      if (node.children && node.children.length > 0) {
        walk(node.children, level + 1, [...path, node.id], [...pathLabels, label]);
        header.push({
          id: node.id,
          label,
          headerRow: level,
          rowSpan: 1,
          columnStart,
          columnSpan: leaves.length - columnStart,
          isLeaf: false,
        });
      } else {
        leaves.push({
          id: node.id,
          label,
          index: columnStart,
          path,
          pathLabels,
          ...(node.width === undefined ? {} : { width: node.width }),
          ...(node.minWidth === undefined ? {} : { minWidth: node.minWidth }),
        });
        header.push({
          id: node.id,
          label,
          headerRow: level,
          rowSpan: headerRowCount - level,
          columnStart,
          columnSpan: 1,
          isLeaf: true,
        });
      }
    }
  };
  walk(defs, 0, [], []);
  header.sort((a, b) => a.headerRow - b.headerRow || a.columnStart - b.columnStart);
  return { leaves, header, headerRowCount };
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

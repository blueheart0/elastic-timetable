/**
 * Arrow-key navigation for interactive timetables (role="grid"), kept free of React and the DOM.
 *
 * Every body cell has a list of focus targets: the cell's own button (with `onCellClick`), then its
 * cards top to bottom (with `onItemClick`). A cell with no targets is focused itself. Up and Down walk
 * through those targets and on into the cell above or below, so focus follows the visual stack of
 * cards; Left and Right move to the neighbouring column in the same row.
 */

/** A focus target: body row, leaf column, and position in the cell's target list (0 for a cell without targets). */
export interface GridPosition {
  readonly row: number;
  readonly column: number;
  readonly index: number;
}

export interface GridShape {
  readonly rowCount: number;
  readonly columnCount: number;
  /** Number of focus targets in a cell (0 when the cell itself takes focus). */
  readonly targets: (row: number, column: number) => number;
  /** Rows that PageUp / PageDown move by. */
  readonly pageSize: number;
  /** Optional predicate returning true for rows collapsed under a summary row. */
  readonly isHiddenRow?: ((row: number) => boolean) | undefined;
}

export interface NavigationKey {
  readonly key: string;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly rtl?: boolean;
}

/** Number of focus targets in a cell, from what it shows and which handlers are set. */
export const targetCount = (cards: number, cellClick: boolean, itemClick: boolean): number =>
  (cellClick ? 1 : 0) + (itemClick ? cards : 0);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function nearestVisibleRow(
  startRow: number,
  direction: 1 | -1,
  rowCount: number,
  isHiddenRow?: (row: number) => boolean,
): number {
  const clamped = clamp(startRow, 0, rowCount - 1);
  if (!isHiddenRow?.(clamped)) return clamped;
  for (let r = clamped + direction; r >= 0 && r < rowCount; r += direction) {
    if (!isHiddenRow(r)) return r;
  }
  for (let r = clamped - direction; r >= 0 && r < rowCount; r -= direction) {
    if (!isHiddenRow(r)) return r;
  }
  return clamped;
}

/** Keeps a position inside the grid after the layout changed (fewer rows, columns or cards). */
export function clampPosition(pos: GridPosition, shape: GridShape): GridPosition | null {
  if (shape.rowCount === 0 || shape.columnCount === 0) return null;
  const row = nearestVisibleRow(pos.row, -1, shape.rowCount, shape.isHiddenRow);
  const column = clamp(pos.column, 0, shape.columnCount - 1);
  const index = clamp(pos.index, 0, Math.max(0, shape.targets(row, column) - 1));
  return row === pos.row && column === pos.column && index === pos.index ? pos : { row, column, index };
}

/** Where a key moves focus from `pos`, or `null` when the key is not a navigation key or there is nowhere to go. */
export function nextPosition(pos: GridPosition, key: NavigationKey, shape: GridShape): GridPosition | null {
  const { rowCount, columnCount, targets, pageSize, isHiddenRow } = shape;
  const lastRow = rowCount - 1;
  const lastColumn = columnCount - 1;
  const ctrl = key.ctrlKey === true || key.metaKey === true;
  const at = (row: number, column: number, index = 0): GridPosition | null =>
    row === pos.row && column === pos.column && index === pos.index ? null : { row, column, index };

  switch (key.key) {
    case "ArrowDown": {
      if (pos.index < targets(pos.row, pos.column) - 1) return at(pos.row, pos.column, pos.index + 1);
      if (pos.row >= lastRow) return null;
      const nextRow = nearestVisibleRow(pos.row + 1, 1, rowCount, isHiddenRow);
      return nextRow > pos.row ? at(nextRow, pos.column) : null;
    }
    case "ArrowUp": {
      if (pos.index > 0) return at(pos.row, pos.column, pos.index - 1);
      if (pos.row <= 0) return null;
      const prevRow = nearestVisibleRow(pos.row - 1, -1, rowCount, isHiddenRow);
      return prevRow < pos.row ? at(prevRow, pos.column, Math.max(0, targets(prevRow, pos.column) - 1)) : null;
    }
    case "ArrowRight":
      return (key.rtl ? pos.column > 0 : pos.column < lastColumn) ? at(pos.row, pos.column + (key.rtl ? -1 : 1)) : null;
    case "ArrowLeft":
      return (key.rtl ? pos.column < lastColumn : pos.column > 0) ? at(pos.row, pos.column - (key.rtl ? -1 : 1)) : null;
    case "Home":
      return at(ctrl ? nearestVisibleRow(0, 1, rowCount, isHiddenRow) : pos.row, 0);
    case "End":
      return at(ctrl ? nearestVisibleRow(lastRow, -1, rowCount, isHiddenRow) : pos.row, lastColumn);
    case "PageDown": {
      const target = nearestVisibleRow(Math.min(lastRow, pos.row + pageSize), 1, rowCount, isHiddenRow);
      return at(target, pos.column);
    }
    case "PageUp": {
      const target = nearestVisibleRow(Math.max(0, pos.row - pageSize), -1, rowCount, isHiddenRow);
      return at(target, pos.column);
    }
    default:
      return null;
  }
}

/** Value of the `data-et-pos` attribute that marks a focus target. */
export const positionKey = (row: number, column: number, index: number) => `${row}:${column}:${index}`;

export function parsePosition(value: string | undefined): GridPosition | null {
  const parts = value?.split(":").map(Number);
  if (parts?.length !== 3 || parts.some((n) => !Number.isInteger(n) || n < 0)) return null;
  const [row = 0, column = 0, index = 0] = parts;
  return { row, column, index };
}

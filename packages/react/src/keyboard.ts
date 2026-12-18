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

/** Keeps a position inside the grid after the layout changed (fewer rows, columns or cards). */
export function clampPosition(pos: GridPosition, shape: GridShape): GridPosition | null {
  if (shape.rowCount === 0 || shape.columnCount === 0) return null;
  const row = clamp(pos.row, 0, shape.rowCount - 1);
  const column = clamp(pos.column, 0, shape.columnCount - 1);
  const index = clamp(pos.index, 0, Math.max(0, shape.targets(row, column) - 1));
  return row === pos.row && column === pos.column && index === pos.index ? pos : { row, column, index };
}

/** Where a key moves focus from `pos`, or `null` when the key is not a navigation key or there is nowhere to go. */
export function nextPosition(pos: GridPosition, key: NavigationKey, shape: GridShape): GridPosition | null {
  const { rowCount, columnCount, targets, pageSize } = shape;
  const lastRow = rowCount - 1;
  const lastColumn = columnCount - 1;
  const ctrl = key.ctrlKey === true || key.metaKey === true;
  const at = (row: number, column: number, index = 0): GridPosition | null =>
    row === pos.row && column === pos.column && index === pos.index ? null : { row, column, index };

  switch (key.key) {
    case "ArrowDown":
      if (pos.index < targets(pos.row, pos.column) - 1) return at(pos.row, pos.column, pos.index + 1);
      return pos.row < lastRow ? at(pos.row + 1, pos.column) : null;
    case "ArrowUp":
      if (pos.index > 0) return at(pos.row, pos.column, pos.index - 1);
      return pos.row > 0 ? at(pos.row - 1, pos.column, Math.max(0, targets(pos.row - 1, pos.column) - 1)) : null;
    case "ArrowRight":
      return (key.rtl ? pos.column > 0 : pos.column < lastColumn) ? at(pos.row, pos.column + (key.rtl ? -1 : 1)) : null;
    case "ArrowLeft":
      return (key.rtl ? pos.column < lastColumn : pos.column > 0) ? at(pos.row, pos.column - (key.rtl ? -1 : 1)) : null;
    case "Home":
      return at(ctrl ? 0 : pos.row, 0);
    case "End":
      return at(ctrl ? lastRow : pos.row, lastColumn);
    case "PageDown":
      return at(Math.min(lastRow, pos.row + pageSize), pos.column);
    case "PageUp":
      return at(Math.max(0, pos.row - pageSize), pos.column);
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

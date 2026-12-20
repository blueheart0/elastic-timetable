/**
 * Resolves hovered card or duration bar elements to timetable items without interfering with drag hit-testing.
 */
import type { CardPlacement, TimetableItem, TimetableLayout } from "../types.js";

export interface HoveredItemTarget<T extends TimetableItem> {
  readonly item: T;
  readonly placement: CardPlacement | null;
}

export function resolveItemTarget<T extends TimetableItem>(
  root: HTMLElement | null,
  target: EventTarget | null,
  layout: TimetableLayout,
  itemById: ReadonlyMap<string, T>,
  cardsByCell: ReadonlyMap<string, readonly CardPlacement[]>,
): HoveredItemTarget<T> | null {
  if (!root || !(target instanceof Element)) return null;

  const card = target.closest<HTMLElement>(".et-card");
  if (card && root.contains(card)) {
    const cell = card.closest<HTMLElement>(".et-cell");
    const row = Number(cell?.dataset.row);
    const columnId = cell?.dataset.column;
    const line = Number(card.dataset.line);
    const column = columnId === undefined ? undefined : layout.columns.find((c) => c.id === columnId);
    if (column && Number.isInteger(row) && Number.isInteger(line)) {
      const placement = cardsByCell.get(`${row}:${column.index}`)?.find((p) => p.line === line);
      const item = placement ? itemById.get(placement.itemId) : undefined;
      if (placement && item) return { item, placement };
    }
    return null;
  }

  const bar = target.closest<HTMLElement>(".et-bar");
  if (bar && root.contains(bar)) {
    const itemId = bar.dataset.item;
    if (!itemId) return null;
    const item = itemById.get(itemId);
    if (!item) return null;
    const carriedOver = bar.hasAttribute("data-carried-over");
    let firstCard: CardPlacement | null = null;
    let exactCard: CardPlacement | null = null;
    for (const p of layout.placements) {
      if (p.kind !== "card" || p.itemId !== itemId) continue;
      if (firstCard === null) firstCard = p;
      if (p.carriedOver === carriedOver) {
        exactCard = p;
        break;
      }
    }
    return { item, placement: exactCard ?? firstCard };
  }

  return null;
}

export const sameHoveredTarget = <T extends TimetableItem>(
  a: HoveredItemTarget<T> | null,
  b: HoveredItemTarget<T> | null,
): boolean => a === b || (a !== null && b !== null && a.item.id === b.item.id && a.placement === b.placement);

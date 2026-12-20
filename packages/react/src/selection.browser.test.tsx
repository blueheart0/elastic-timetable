// Multi-selection, keyboard shortcuts, and batch drag move in real Chromium.

import {
  applyItemsMove,
  type BatchItemMoveEvent,
  type ColumnDef,
  findOverlappingItems,
  type ItemChangeEvent,
  type SelectionChangeEvent,
  type TimetableItem,
} from "@blueheart0/elastic-timetable";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";
import { ElasticTimetable } from "./ElasticTimetable.js";

const columns: ColumnDef[] = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
  { id: "c", label: "Room C" },
];
const base = { columns, start: "09:00", end: "11:00", step: 30 } as const;

afterEach(() => {
  cleanup();
});

const card = (id: string) => document.querySelector<HTMLElement>(`.et-card[data-item="${id}"]`) as HTMLElement;
const cell = (column: string, row: number) =>
  document.querySelector<HTMLElement>(`.et-cell[data-column="${column}"][data-row="${row}"]`) as HTMLElement;
const centre = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
const fire = (type: string, x: number, y: number, target: EventTarget = window) =>
  target.dispatchEvent(
    new PointerEvent(type, { pointerId: 1, isPrimary: true, bubbles: true, clientX: x, clientY: y, button: 0 }),
  );
const settle = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));

async function drag(from: Element, to: Element, hold = false) {
  const a = centre(from);
  const b = centre(to);
  fire("pointerdown", a.x, a.y, from);
  fire("pointermove", a.x + 1, a.y + 1);
  fire("pointermove", b.x, b.y);
  await settle();
  if (!hold) {
    fire("pointerup", b.x, b.y);
    await settle();
  }
}

function SelectionShortcutsApp({
  initial,
  onEvent,
  onItemClick,
}: {
  initial: TimetableItem[];
  onEvent: (ev: SelectionChangeEvent<TimetableItem>) => void;
  onItemClick: () => void;
}) {
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  return (
    <ElasticTimetable
      {...base}
      items={initial}
      selectedIds={selectedIds}
      onSelectionChange={(ids, ev) => {
        onEvent(ev);
        setSelectedIds(ids);
      }}
      onItemClick={onItemClick}
      onCellClick={() => {}}
    />
  );
}

function PointerBatchApp({
  initial,
  onItemMove,
  onItemsMove,
}: {
  initial: TimetableItem[];
  onItemMove: (ev: ItemChangeEvent<TimetableItem>) => void;
  onItemsMove: (ev: BatchItemMoveEvent<TimetableItem>) => void;
}) {
  const [items, setItems] = useState(initial);
  const [selectedIds, setSelectedIds] = useState<readonly string[]>(["m1", "m2"]);
  return (
    <ElasticTimetable
      {...base}
      items={items}
      selectedIds={selectedIds}
      onSelectionChange={(ids) => setSelectedIds(ids)}
      onItemMove={(ev) => {
        onItemMove(ev);
        setItems((prev) =>
          prev.map((it) => (it.id === ev.item.id ? { ...it, column: ev.column, start: ev.start, end: ev.end } : it)),
        );
      }}
      onItemsMove={(ev) => {
        onItemsMove(ev);
        setItems((prev) => applyItemsMove(prev, ev));
      }}
      isCellDisabled={(info) => info.column === "c" && info.row === 3}
      canDropItems={(ev) => {
        const excluded = new Set(ev.changes.map((c) => c.item.id));
        for (const change of ev.changes) {
          if (
            findOverlappingItems(
              items,
              { id: change.item.id, column: change.column, start: change.start, end: change.end },
              { excludeIds: excluded },
            ).length > 0
          ) {
            return "Overlap detected";
          }
        }
        return true;
      }}
    />
  );
}

function KeyboardBatchApp({
  initial,
  onItemsMove,
  onItemReorder,
  onItemMoveToPinnedTop,
}: {
  initial: TimetableItem[];
  onItemsMove: (ev: BatchItemMoveEvent<TimetableItem>) => void;
  onItemReorder: () => void;
  onItemMoveToPinnedTop: () => void;
}) {
  const [items, setItems] = useState(initial);
  const [selectedIds, setSelectedIds] = useState<readonly string[]>(["k1", "k2"]);
  return (
    <ElasticTimetable
      {...base}
      items={items}
      selectedIds={selectedIds}
      onSelectionChange={(ids) => setSelectedIds(ids)}
      onItemsMove={(ev) => {
        onItemsMove(ev);
        setItems((prev) => applyItemsMove(prev, ev));
      }}
      onItemReorder={onItemReorder}
      pinnedTopItems={[]}
      onItemMoveToPinnedTop={onItemMoveToPinnedTop}
    />
  );
}

describe("multi-selection and batch drag move", () => {
  it("handles click, modifier clicks, empty-cell clear, keyboard shortcuts, and bar selection sync", async () => {
    const events: SelectionChangeEvent<TimetableItem>[] = [];
    const onItemClick = vi.fn();
    const initial: TimetableItem[] = [
      { id: "a1", column: "a", start: "09:00", end: "10:00" },
      { id: "b1", column: "b", start: "09:00", end: "09:30" },
      { id: "a2", column: "a", start: "09:30", end: "10:00" },
      { id: "c1", column: "c", start: "10:00", end: "10:30" },
    ];

    await render(
      <SelectionShortcutsApp initial={initial} onEvent={(ev) => events.push(ev)} onItemClick={onItemClick} />,
    );
    const root = document.querySelector(".et") as HTMLElement;
    expect(root.getAttribute("aria-multiselectable")).toBe("true");

    // Plain click replaces selection and still fires onItemClick.
    card("a1").click();
    await settle();
    expect(card("a1").getAttribute("aria-pressed")).toBe("true");
    expect(card("a1").hasAttribute("data-selected")).toBe(true);
    expect(document.querySelector('.et-bar[data-item="a1"]')?.classList.contains("et-bar--selected")).toBe(true);
    expect(onItemClick).toHaveBeenCalledTimes(1);

    // Ctrl+Click toggles without firing onItemClick.
    card("b1").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true, detail: 1 }));
    await settle();
    expect(card("a1").getAttribute("aria-pressed")).toBe("true");
    expect(card("b1").getAttribute("aria-pressed")).toBe("true");
    expect(onItemClick).toHaveBeenCalledTimes(1);

    // Shift+Click selects visual range from anchor (b1) to c1: [b1, a2, c1].
    card("c1").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: true, detail: 1 }));
    await settle();
    expect([...document.querySelectorAll<HTMLElement>(".et-card--selected")].map((el) => el.dataset.item)).toEqual([
      "b1",
      "a2",
      "c1",
    ]);
    expect(onItemClick).toHaveBeenCalledTimes(1);

    // Ctrl+Shift+Click performs additive range selection (not toggle).
    card("a1").dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true, shiftKey: true, detail: 1 }),
    );
    await settle();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(4);
    expect(onItemClick).toHaveBeenCalledTimes(1);

    // Empty cell click clears selection.
    cell("c", 0).click();
    await settle();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(0);

    // Ctrl+A selects all items; Escape clears all.
    card("a1").focus();
    await userEvent.keyboard("{Control>}a{/Control}");
    await settle();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(4);
    await userEvent.keyboard("{Escape}");
    await settle();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(0);

    // Ctrl+Space toggles focused card without triggering click; Shift+Enter extends range.
    card("a1").focus();
    await userEvent.keyboard("{Control>} {/Control}");
    await settle();
    expect(card("a1").getAttribute("aria-pressed")).toBe("true");
    expect(onItemClick).toHaveBeenCalledTimes(1);

    card("c1").focus();
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await settle();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(4);
    expect(events.at(-1)?.action).toBe("range");
    expect(events.at(-1)?.via).toBe("keyboard");
  });

  it("supports pointer batch drag move, overlap guard refusal, disabled cell refusal, outOfBounds refusal, and fallback", async () => {
    const onItemMove = vi.fn<(ev: ItemChangeEvent<TimetableItem>) => void>();
    const onItemsMove = vi.fn<(ev: BatchItemMoveEvent<TimetableItem>) => void>();
    const initial: TimetableItem[] = [
      { id: "m1", column: "a", start: "09:00", end: "09:30" },
      { id: "m2", column: "b", start: "09:30", end: "10:00" },
      { id: "busy", column: "b", start: "09:00", end: "09:30" },
      { id: "solo", column: "c", start: "10:30", end: "11:00" },
    ];

    await render(<PointerBatchApp initial={initial} onItemMove={onItemMove} onItemsMove={onItemsMove} />);

    // Hovering drag over B0 moves m1 onto busy -> refused with custom reason.
    await drag(card("m1"), cell("b", 0), true);
    expect(document.querySelectorAll(".et-card--dragging")).toHaveLength(2);
    expect(document.querySelectorAll(".et-drop")).toHaveLength(2);
    expect(document.querySelector(".et-drop--refused")).not.toBeNull();
    expect(document.querySelector(".et-drop-label")?.textContent).toContain("(2 items)");
    expect(document.querySelector(".et-drop-label")?.textContent).toContain("Overlap detected");
    const b0 = centre(cell("b", 0));
    fire("pointerup", b0.x, b0.y);
    await settle();
    expect(onItemsMove).not.toHaveBeenCalled();

    // Dragging m1 to C0 pushes m2 out of bounds -> refused.
    await drag(card("m1"), cell("c", 0), true);
    expect(document.querySelector(".et-drop--refused")).not.toBeNull();
    const c0 = centre(cell("c", 0));
    fire("pointerup", c0.x, c0.y);
    await settle();
    expect(onItemsMove).not.toHaveBeenCalled();

    // Dragging m1 to B2 pushes m2 onto disabled cell C3 -> refused.
    await drag(card("m1"), cell("b", 2), true);
    expect(document.querySelector(".et-drop--refused")).not.toBeNull();
    const b2 = centre(cell("b", 2));
    fire("pointerup", b2.x, b2.y);
    await settle();
    expect(onItemsMove).not.toHaveBeenCalled();

    // Valid batch move: m1 to B1 -> m2 moves to C2.
    await drag(card("m1"), cell("b", 1));
    expect(onItemsMove).toHaveBeenCalledTimes(1);
    expect(card("m1").closest(".et-cell")?.getAttribute("data-column")).toBe("b");
    expect(card("m1").closest(".et-cell")?.getAttribute("data-row")).toBe("1");
    expect(card("m2").closest(".et-cell")?.getAttribute("data-column")).toBe("c");
    expect(card("m2").closest(".et-cell")?.getAttribute("data-row")).toBe("2");

    // Dragging unselected card falls back to onItemMove.
    await drag(card("solo"), cell("a", 2));
    expect(onItemMove).toHaveBeenCalledTimes(1);
    expect(onItemMove.mock.calls[0]?.[0].item.id).toBe("solo");
  });

  it("supports keyboard batch drag clamping, commit, cancel, and onItemsMove-only mode with reorder and pinned top", async () => {
    const onItemsMove = vi.fn<(ev: BatchItemMoveEvent<TimetableItem>) => void>();
    const onItemReorder = vi.fn();
    const onItemMoveToPinnedTop = vi.fn();
    const initial: TimetableItem[] = [
      { id: "k1", column: "a", start: "09:00", end: "09:30", order: 0 },
      { id: "k2", column: "b", start: "10:00", end: "10:30", order: 1 },
      { id: "k3", column: "a", start: "09:00", end: "09:30", order: 1 },
    ];

    await render(
      <KeyboardBatchApp
        initial={initial}
        onItemsMove={onItemsMove}
        onItemReorder={onItemReorder}
        onItemMoveToPinnedTop={onItemMoveToPinnedTop}
      />,
    );

    // Pick up batch with Space, cancel with Escape -> plural cancellation live announcement.
    card("k1").focus();
    await userEvent.keyboard(" ");
    await settle();
    expect(document.querySelector('[role="status"]')?.textContent).toContain("2 items picked up");
    await userEvent.keyboard("{Escape}");
    await settle();
    expect(document.querySelector('[role="status"]')?.textContent).toContain("2 items: cancelled");

    // Pick up batch again: k2 is at row 2 (max row 3), so ArrowDown twice clamps delta row to +1.
    card("k1").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{Enter}");
    await settle();
    expect(onItemsMove).toHaveBeenCalledTimes(1);
    expect(onItemsMove.mock.calls[0]?.[0]).toMatchObject({ rowDelta: 1, columnDelta: 1, via: "keyboard" });
    expect(card("k1").closest(".et-cell")?.getAttribute("data-column")).toBe("b");
    expect(card("k1").closest(".et-cell")?.getAttribute("data-row")).toBe("1");
    expect(card("k2").closest(".et-cell")?.getAttribute("data-column")).toBe("c");
    expect(card("k2").closest(".et-cell")?.getAttribute("data-row")).toBe("3");

    // onItemsMove-only mode: brushing an unselected card across its origin reorder cell then moving out still fires onItemsMove.
    const k3 = card("k3");
    const k3Pos = centre(k3);
    const dest = centre(cell("c", 0));
    fire("pointerdown", k3Pos.x, k3Pos.y, k3);
    fire("pointermove", k3Pos.x + 1, k3Pos.y + 1);
    await settle();
    fire("pointermove", dest.x, dest.y);
    await settle();
    fire("pointerup", dest.x, dest.y);
    await settle();
    expect(onItemsMove).toHaveBeenCalledTimes(2);
    expect(card("k3").closest(".et-cell")?.getAttribute("data-column")).toBe("c");
  });
});

import {
  type CardPlacement,
  type CellInfo,
  type ColumnDef,
  computeLayout,
  type HeaderActionInfo,
  type HeaderCell,
  type ItemActionInfo,
  type TimetableItem,
} from "@blueheart0/elastic-timetable";
import { indexPlacements, resolveItemTarget } from "@blueheart0/elastic-timetable/dom";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";
import { ElasticTimetable } from "./ElasticTimetable.js";

interface Booking extends TimetableItem {
  readonly title: string;
}

const nestedColumns: ColumnDef[] = [
  {
    id: "d1",
    label: "Day 1",
    children: [
      { id: "a", label: "Room A" },
      { id: "b", label: "Room B" },
    ],
  },
  {
    id: "d2",
    label: "Day 2",
    children: [
      { id: "c", label: "Room A" },
      { id: "d", label: "Room B" },
    ],
  },
];

const overnightItems: Booking[] = [
  { id: "ov", column: "a", start: "22:00", end: "02:00", title: "Night" },
  { id: "s1", column: "b", start: "02:00", end: "06:00", title: "Morning" },
];

const pointer = (type: string, target: Element, init: PointerEventInit = {}) =>
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      isPrimary: true,
      pointerType: "mouse",
      ...init,
    }),
  );

afterEach(() => cleanup());

function RemovableBoard({
  onHover,
}: {
  readonly onHover: (item: Booking | null, placement: CardPlacement | null) => void;
}) {
  const [items, setItems] = useState<Booking[]>([
    { id: "a1", column: "a", start: "09:00", end: "09:30", title: "Alpha" },
    { id: "b1", column: "b", start: "09:00", end: "09:30", title: "Beta" },
  ]);
  return (
    <div>
      <button type="button" onClick={() => setItems((prev) => prev.filter((it) => it.id !== "a1"))}>
        remove-a1
      </button>
      <ElasticTimetable
        items={items}
        columns={[
          { id: "a", label: "Room A" },
          { id: "b", label: "Room B" },
        ]}
        start="09:00"
        end="10:00"
        step={10}
        onItemClick={() => {}}
        onItemHover={onHover}
      />
    </div>
  );
}

describe("highlight sync, hiddenBars badge, and fine-grained callbacks (React)", () => {
  it("syncs linked highlight across cards, bars, and carried-over overnight cards, and supports bar hover and touch ignore", async () => {
    const hover = vi.fn<(item: Booking | null, placement: CardPlacement | null) => void>();
    await render(
      <ElasticTimetable
        items={overnightItems}
        columns={nestedColumns}
        start="00:00"
        end="24:00"
        step={60}
        activeItemId="s1"
        onItemHover={hover}
        renderItem={({ item }) => (
          <span>
            <em className="inner-label">{item.title}</em>
          </span>
        )}
      />,
    );

    expect(document.querySelector('.et-card[data-item="s1"]')?.classList.contains("et-card--active")).toBe(true);
    expect(document.querySelector('.et-bar[data-item="s1"]')?.classList.contains("et-bar--active")).toBe(true);

    const ovCard = document.querySelector('.et-cell[data-column="a"] .et-card[data-item="ov"]') as HTMLElement;
    const ovInner = ovCard.querySelector(".inner-label") as HTMLElement;
    const s1Card = document.querySelector('.et-card[data-item="s1"]') as HTMLElement;

    pointer("pointerover", ovCard, { pointerType: "touch" });
    expect(hover).not.toHaveBeenCalled();

    pointer("pointerover", ovCard);
    await vi.waitFor(() => {
      expect(document.querySelectorAll('.et-card--linked[data-item="ov"]')).toHaveLength(2);
      expect(document.querySelectorAll('.et-bar--linked[data-item="ov"]')).toHaveLength(2);
    });
    expect(hover).toHaveBeenCalledTimes(1);
    expect(hover.mock.calls[0]?.[0]?.id).toBe("ov");
    expect(hover.mock.calls[0]?.[1]?.carriedOver).toBe(false);

    // Moving into a child inside the same card does not re-emit hover.
    pointer("pointerout", ovCard, { relatedTarget: ovInner });
    pointer("pointerover", ovInner);
    expect(hover).toHaveBeenCalledTimes(1);

    // Moving directly to another card switches cleanly without emitting null in between.
    pointer("pointerout", ovInner, { relatedTarget: s1Card });
    pointer("pointerover", s1Card);
    await vi.waitFor(() => {
      expect(document.querySelector('.et-card[data-item="s1"]')?.classList.contains("et-card--linked")).toBe(true);
      expect(document.querySelector('.et-card[data-item="s1"]')?.classList.contains("et-card--active")).toBe(true);
      expect(document.querySelectorAll('.et-card--linked[data-item="ov"]')).toHaveLength(0);
    });
    expect(hover).toHaveBeenCalledTimes(2);
    expect(hover.mock.calls[1]?.[0]?.id).toBe("s1");

    // Hovering a carried-over duration bar highlights both cards and bars and passes the carried-over placement.
    const carriedBar = document.querySelector('.et-bar[data-item="ov"][data-carried-over]') as HTMLElement;
    pointer("pointerout", s1Card, { relatedTarget: carriedBar });
    pointer("pointerover", carriedBar);
    await vi.waitFor(() => {
      expect(document.querySelectorAll('.et-card--linked[data-item="ov"]')).toHaveLength(2);
    });
    expect(hover.mock.calls[2]?.[0]?.id).toBe("ov");
    expect(hover.mock.calls[2]?.[1]?.carriedOver).toBe(true);

    // Leaving the table clears hover state.
    pointer("pointerout", carriedBar, { relatedTarget: document.body });
    await vi.waitFor(() => {
      expect(document.querySelectorAll(".et-card--linked")).toHaveLength(0);
    });
    expect(hover).toHaveBeenLastCalledWith(null, null);

    // Pointer leaving the root clears hover state (touch pointerout is ignored).
    pointer("pointerover", s1Card);
    await vi.waitFor(() => expect(hover).toHaveBeenCalledTimes(5));
    pointer("pointerout", s1Card, { pointerType: "touch", relatedTarget: null });
    expect(hover).toHaveBeenCalledTimes(5);
    const root = document.querySelector(".et") as HTMLElement;
    pointer("pointerout", root, { relatedTarget: null });
    await vi.waitFor(() => expect(hover).toHaveBeenLastCalledWith(null, null));
  });

  it("syncs linked highlight with keyboard focus and clears stale hover/focus when an item is removed", async () => {
    const hover = vi.fn<(item: Booking | null, placement: CardPlacement | null) => void>();
    await render(<RemovableBoard onHover={hover} />);
    const card = document.querySelector('.et-card[data-item="a1"]') as HTMLElement;
    card.focus();
    await vi.waitFor(() => {
      expect(document.querySelector('.et-bar[data-item="a1"]')?.classList.contains("et-bar--linked")).toBe(true);
    });
    pointer("pointerover", card);
    await vi.waitFor(() => expect(hover).toHaveBeenCalledTimes(1));

    const removeBtn = document.querySelector("button") as HTMLElement;
    removeBtn.click();
    await vi.waitFor(() => {
      expect(document.querySelector('.et-card[data-item="a1"]')).toBeNull();
      expect(hover).toHaveBeenLastCalledWith(null, null);
    });
    expect(document.querySelectorAll(".et-bar--linked")).toHaveLength(0);
  });

  it("fires onItemDoubleClick, onCellDoubleClick, and onHeaderClick with meta and guards disabled cells and resize handles", async () => {
    const itemDbl = vi.fn<(item: Booking, placement: CardPlacement, info: ItemActionInfo) => void>();
    const cellDbl = vi.fn<(cell: CellInfo) => void>();
    const hdrClick = vi.fn<(cell: HeaderCell, info: HeaderActionInfo) => void>();
    const busy: Booking[] = [
      { id: "1", column: "a", start: "09:00", end: "09:40", title: "One" },
      { id: "2", column: "a", start: "09:00", end: "09:40", title: "Two" },
      { id: "3", column: "a", start: "09:10", end: "09:40", title: "Three" },
      { id: "4", column: "b", start: "09:00", end: "09:30", title: "Four" },
    ];
    await render(
      <ElasticTimetable
        items={busy}
        columns={nestedColumns}
        start="09:00"
        end="10:00"
        step={10}
        maxBarLanes={1}
        isCellDisabled={(cell) => cell.column === "b" && cell.row === 3}
        onItemResize={() => {}}
        onItemDoubleClick={itemDbl}
        onCellDoubleClick={cellDbl}
        onHeaderClick={hdrClick}
      />,
    );

    const badge = document.querySelector('.et-header[data-column="a"] .et-header-badge') as HTMLElement;
    expect(badge.dataset.hiddenBars).toBe("2");
    expect(badge.textContent).toContain("+2");

    const leafBtn = document.querySelector('.et-header[data-column="a"] .et-header-button') as HTMLElement;
    leafBtn.click();
    expect(hdrClick).toHaveBeenCalledTimes(1);
    expect(hdrClick.mock.calls[0]?.[0].id).toBe("a");
    expect(hdrClick.mock.calls[0]?.[1].meta).toMatchObject({ barLanes: 1, hiddenBars: 2, itemCount: 3 });

    const groupBtn = document.querySelector('.et-header[data-column="d1"] .et-header-button') as HTMLElement;
    groupBtn.focus();
    await userEvent.keyboard("{Enter}");
    expect(hdrClick).toHaveBeenCalledTimes(2);
    expect(hdrClick.mock.calls[1]?.[0].id).toBe("d1");
    expect(hdrClick.mock.calls[1]?.[1].via).toBe("keyboard");
    expect(hdrClick.mock.calls[1]?.[1].point).toBeNull();
    expect(hdrClick.mock.calls[1]?.[1].meta).toMatchObject({ barLanes: 2, hiddenBars: 2, itemCount: 4 });

    const card = document.querySelector('.et-card[data-item="1"]') as HTMLElement;
    const handle = card.querySelector("[data-et-resize]") as HTMLElement;
    handle.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(itemDbl).not.toHaveBeenCalled();

    card.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, clientX: 20, clientY: 30, detail: 2 }));
    expect(itemDbl).toHaveBeenCalledTimes(1);
    expect(itemDbl.mock.calls[0]?.[0].id).toBe("1");
    expect(itemDbl.mock.calls[0]?.[2].via).toBe("pointer");
    expect(cellDbl).not.toHaveBeenCalled();

    const enabledCellHit = document.querySelector(
      '.et-cell[data-column="b"][data-row="2"] .et-cell-hit',
    ) as HTMLElement;
    enabledCellHit.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(cellDbl).toHaveBeenCalledTimes(1);
    expect(cellDbl.mock.calls[0]?.[0]).toEqual({ column: "b", row: 2, start: 560, end: 570 });

    const disabledCellHit = document.querySelector(
      '.et-cell[data-column="b"][data-row="3"] .et-cell-hit',
    ) as HTMLElement;
    disabledCellHit.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(cellDbl).toHaveBeenCalledTimes(1);
  });

  it("handles resolveItemTarget edge cases cleanly", () => {
    const sample: Booking[] = [{ id: "x1", column: "a", start: "09:00", end: "09:30", title: "X" }];
    const cols: ColumnDef[] = [{ id: "a", label: "Room A" }];
    const layout = computeLayout(sample, cols, { start: "09:00", end: "10:00", step: 10 });
    const indexed = indexPlacements(layout);
    const byId = new Map(sample.map((it) => [it.id, it]));

    expect(resolveItemTarget(null, document, layout, byId, indexed.cardsByCell)).toBeNull();

    const root = document.createElement("div");
    expect(resolveItemTarget(root, document, layout, byId, indexed.cardsByCell)).toBeNull();

    const badCard = document.createElement("div");
    badCard.className = "et-card";
    root.append(badCard);
    expect(resolveItemTarget(root, badCard, layout, byId, indexed.cardsByCell)).toBeNull();

    const emptyBar = document.createElement("div");
    emptyBar.className = "et-bar";
    root.append(emptyBar);
    expect(resolveItemTarget(root, emptyBar, layout, byId, indexed.cardsByCell)).toBeNull();

    const missingBar = document.createElement("div");
    missingBar.className = "et-bar";
    missingBar.dataset.item = "missing";
    root.append(missingBar);
    expect(resolveItemTarget(root, missingBar, layout, byId, indexed.cardsByCell)).toBeNull();

    const carriedBar = document.createElement("div");
    carriedBar.className = "et-bar";
    carriedBar.dataset.item = "x1";
    carriedBar.setAttribute("data-carried-over", "");
    root.append(carriedBar);
    const fallback = resolveItemTarget(root, carriedBar, layout, byId, indexed.cardsByCell);
    expect(fallback?.item.id).toBe("x1");
    expect(fallback?.placement?.carriedOver).toBe(false);
  });
});

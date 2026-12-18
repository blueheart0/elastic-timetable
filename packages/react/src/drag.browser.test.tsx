// Moving and resizing in real Chromium: pointer drags with real hit testing, the keyboard mode, the preview,
// and a table that is virtualized.

import type { ColumnDef, TimetableItem } from "@blueheart0/elastic-timetable";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";
import type { ItemChangeEvent } from "./drag.js";
import { ElasticTimetable, type ElasticTimetableHandle } from "./ElasticTimetable.js";

const columns: ColumnDef[] = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];
const base = { columns, start: "09:00", end: "12:00", step: 30 } as const;
const items: TimetableItem[] = [{ id: "x", column: "a", start: "09:30", end: "10:30" }];

afterEach(() => {
  cleanup();
  window.scrollTo(0, 0);
});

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
/** A mouse drag from an element to a cell, with a pause in between for React to render. */
async function drag(from: Element, to: Element, hold = false) {
  const a = centre(from);
  const b = centre(to);
  fire("pointerdown", a.x, a.y, from);
  fire("pointermove", a.x + 1, a.y + 1);
  fire("pointermove", b.x, b.y);
  await new Promise((r) => setTimeout(r, 30));
  if (!hold) {
    fire("pointerup", b.x, b.y);
    await new Promise((r) => setTimeout(r, 30));
  }
}

describe("moving with the pointer", () => {
  it("reports the new column and start, keeping the length, and does not click", async () => {
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    const clicks: string[] = [];
    await render(
      <ElasticTimetable
        {...base}
        items={items}
        onItemMove={(e) => moves.push(e)}
        onItemClick={(i) => clicks.push(i.id)}
      />,
    );
    await drag(document.querySelector(".et-card") as Element, cell("b", 3));
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({ kind: "move", column: "b", start: 630, end: 690, via: "pointer" });
    expect(moves[0]?.previous).toMatchObject({ column: "a", start: 570, end: 630 });
    expect(clicks).toEqual([]);
    expect(document.querySelector(".et-drop")).toBeNull();
  });

  it("shows the drop preview on the target cells while dragging", async () => {
    await render(<ElasticTimetable {...base} items={items} onItemMove={() => {}} />);
    await drag(document.querySelector(".et-card") as Element, cell("b", 2), true);
    const drop = document.querySelector<HTMLElement>(".et-drop") as HTMLElement;
    expect(drop.style.gridColumn).toBe("3");
    expect(drop.style.gridRow).toContain("/");
    expect(document.querySelector(".et--dragging")).not.toBeNull();
    expect(document.querySelector(".et-card--dragging")).not.toBeNull();
    fire("pointerup", 0, 0);
  });

  it("keeps a small movement a click", async () => {
    const moves: unknown[] = [];
    const clicks: string[] = [];
    await render(
      <ElasticTimetable
        {...base}
        items={items}
        onItemMove={(e) => moves.push(e)}
        onItemClick={(i) => clicks.push(i.id)}
      />,
    );
    await page.getByRole("button", { name: /x/ }).click();
    expect(moves).toEqual([]);
    expect(clicks).toEqual(["x"]);
  });

  it("refuses a target with canDropItem: marked, and nothing is called", async () => {
    const moves: unknown[] = [];
    await render(
      <ElasticTimetable
        {...base}
        items={items}
        onItemMove={(e) => moves.push(e)}
        canDropItem={(e) => e.column !== "b"}
      />,
    );
    await drag(document.querySelector(".et-card") as Element, cell("b", 2), true);
    expect(document.querySelector(".et-drop--refused")).not.toBeNull();
    fire("pointerup", 0, 0);
    await new Promise((r) => setTimeout(r, 30));
    expect(moves).toEqual([]);
  });

  it("cancels with Escape and when the pointer is cancelled", async () => {
    const moves: unknown[] = [];
    await render(<ElasticTimetable {...base} items={items} onItemMove={(e) => moves.push(e)} />);
    await drag(document.querySelector(".et-card") as Element, cell("b", 2), true);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await new Promise((r) => setTimeout(r, 30));
    expect(document.querySelector(".et-drop")).toBeNull();
    await drag(document.querySelector(".et-card") as Element, cell("b", 2), true);
    fire("pointercancel", 0, 0);
    await new Promise((r) => setTimeout(r, 30));
    expect(moves).toEqual([]);
    expect(document.querySelector(".et-drop")).toBeNull();
  });

  it("cancels when the pointer is let go outside the body of the table, and hides the preview there", async () => {
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    await render(<ElasticTimetable {...base} items={items} onItemMove={(e) => moves.push(e)} />);
    const card = document.querySelector(".et-card") as Element;
    const a = centre(card);
    const inside = centre(cell("b", 3));
    fire("pointerdown", a.x, a.y, card);
    fire("pointermove", a.x + 1, a.y + 1);
    fire("pointermove", inside.x, inside.y);
    await new Promise((r) => setTimeout(r, 30));
    expect(document.querySelector(".et-drop")).not.toBeNull();
    const header = document.querySelector(".et-header") as Element;
    const h = centre(header);
    fire("pointermove", h.x, h.y);
    await new Promise((r) => setTimeout(r, 30));
    expect(document.querySelector(".et-drop")).toBeNull();
    expect(document.querySelector(".et")?.classList.contains("et--drop-refused")).toBe(true);
    fire("pointerup", h.x, h.y);
    await new Promise((r) => setTimeout(r, 30));
    expect(moves).toHaveLength(0);
  });

  it("drops again when the pointer comes back into the table", async () => {
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    await render(<ElasticTimetable {...base} items={items} onItemMove={(e) => moves.push(e)} />);
    const card = document.querySelector(".et-card") as Element;
    const a = centre(card);
    const h = centre(document.querySelector(".et-header") as Element);
    const target = centre(cell("b", 3));
    fire("pointerdown", a.x, a.y, card);
    fire("pointermove", a.x + 1, a.y + 1);
    fire("pointermove", h.x, h.y);
    fire("pointermove", target.x, target.y);
    await new Promise((r) => setTimeout(r, 30));
    fire("pointerup", target.x, target.y);
    await new Promise((r) => setTimeout(r, 30));
    expect(moves).toHaveLength(1);
  });

  it("refuses a move that would cut the end off at the axis end, and allows one that fits", async () => {
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    await render(<ElasticTimetable {...base} items={items} onItemMove={(e) => moves.push(e)} />);
    const card = document.querySelector(".et-card") as Element;
    // 09:30–10:30 moved to the last row (11:30) would end at 12:30; the axis ends at 12:00.
    await drag(card, cell("a", 5), true);
    expect(document.querySelector(".et-drop--refused")).not.toBeNull();
    fire("pointerup", 0, 0);
    await new Promise((r) => setTimeout(r, 30));
    expect(moves).toHaveLength(0);
    // 11:00 start ends at 12:00: it fits.
    await drag(card, cell("a", 4));
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({ start: 11 * 60, end: 12 * 60 });
  });

  it("allows an overnight move when the next-day column shows the rest, and refuses it in a column without one", async () => {
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    await render(
      <ElasticTimetable
        columns={columns}
        start="00:00"
        end="24:00"
        step={60}
        nextDayColumn={(id) => (id === "a" ? "b" : undefined)}
        items={[{ id: "n", column: "a", start: "22:00", end: "01:00" }]}
        onItemMove={(e) => moves.push(e)}
      />,
    );
    const card = document.querySelector('.et-cell[data-column="a"] .et-card') as Element;
    await drag(card, cell("a", 23));
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({ column: "a", start: 23 * 60, end: 2 * 60 });
    // Column b has no next day: 23:00–02:00 there would lose its end.
    await drag(card, cell("b", 23), true);
    expect(document.querySelector(".et-drop--refused")).not.toBeNull();
    fire("pointerup", 0, 0);
    await new Promise((r) => setTimeout(r, 30));
    expect(moves).toHaveLength(1);
  });

  it("locks items with canDragItem", async () => {
    await render(<ElasticTimetable {...base} items={items} onItemMove={() => {}} canDragItem={() => false} />);
    expect(document.querySelector("[data-et-draggable]")).toBeNull();
  });

  it("does not move the part carried over into the next day's column", async () => {
    const moves: unknown[] = [];
    const nightly: TimetableItem[] = [{ id: "n", column: "a", start: "23:00", end: "01:00" }];
    await render(
      <ElasticTimetable
        {...base}
        columns={[
          { id: "d1", children: [{ id: "a" }] },
          { id: "d2", children: [{ id: "b" }] },
        ]}
        start="22:00"
        end="02:00"
        items={nightly}
        nextDayColumn={(id) => (id === "a" ? "b" : undefined)}
        onItemMove={(e) => moves.push(e)}
      />,
    );
    const cards = document.querySelectorAll<HTMLElement>(".et-card");
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) {
      if (c.closest(".et-cell")?.getAttribute("data-column") === "b")
        expect(c.hasAttribute("data-et-draggable")).toBe(false);
    }
  });

  it("cancels when pointerup lands outside the table without a prior pointermove outside", async () => {
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    await render(<ElasticTimetable {...base} items={items} onItemMove={(e) => moves.push(e)} />);
    const card = document.querySelector(".et-card") as Element;
    await drag(card, cell("b", 3), true);
    const h = centre(document.querySelector(".et-header") as Element);
    fire("pointerup", h.x, h.y);
    await wait(30);
    expect(moves).toHaveLength(0);
    expect(document.querySelector(".et-drop")).toBeNull();
  });

  it("ignores custom data-row attributes inside renderItem during hit testing", async () => {
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    await render(
      <ElasticTimetable
        {...base}
        items={items}
        renderItem={({ item }) => <span data-row="999">{item.id}</span>}
        onItemMove={(e) => moves.push(e)}
      />,
    );
    await drag(document.querySelector(".et-card") as Element, cell("b", 3));
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({ column: "b", start: 630 });
  });

  it("cancels an active pointer drag on window blur", async () => {
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    await render(<ElasticTimetable {...base} items={items} onItemMove={(e) => moves.push(e)} />);
    const target = cell("b", 2);
    await drag(document.querySelector(".et-card") as Element, target, true);
    expect(document.querySelector(".et-drop")).not.toBeNull();
    window.dispatchEvent(new Event("blur"));
    await wait(30);
    expect(document.querySelector(".et-drop")).toBeNull();
    const b = centre(target);
    fire("pointerup", b.x, b.y);
    await wait(30);
    expect(moves).toHaveLength(0);
  });

  it("cancels an active drag when the source item changes or onItemMove is disabled mid-drag", async () => {
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    const view = await render(<ElasticTimetable {...base} items={items} onItemMove={(e) => moves.push(e)} />);
    await drag(document.querySelector(".et-card") as Element, cell("b", 2), true);
    expect(document.querySelector(".et-drop")).not.toBeNull();
    await view.rerender(
      <ElasticTimetable
        {...base}
        items={[{ id: "x", column: "a", start: "10:00", end: "11:00" }]}
        onItemMove={(e) => moves.push(e)}
      />,
    );
    await vi.waitFor(() => expect(document.querySelector(".et-drop")).toBeNull());
    const b2 = centre(cell("b", 2));
    fire("pointerup", b2.x, b2.y);
    await wait(30);
    expect(moves).toHaveLength(0);

    await drag(document.querySelector(".et-card") as Element, cell("b", 3), true);
    expect(document.querySelector(".et-drop")).not.toBeNull();
    await view.rerender(
      <ElasticTimetable {...base} items={[{ id: "x", column: "a", start: "10:00", end: "11:00" }]} />,
    );
    await vi.waitFor(() => expect(document.querySelector(".et-drop")).toBeNull());
    const b3 = centre(cell("b", 3));
    fire("pointerup", b3.x, b3.y);
    await wait(30);
    expect(moves).toHaveLength(0);
  });

  it("auto-scrolls horizontally inside a horizontal-only scroll container", async () => {
    const many: ColumnDef[] = Array.from({ length: 8 }, (_, i) => ({ id: `c${i}`, label: `Col ${i}` }));
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    await render(
      <div style={{ width: 280, overflowX: "auto", overflowY: "hidden" }} data-testid="hframe">
        <ElasticTimetable
          columns={many}
          start="09:00"
          end="11:00"
          step={30}
          items={[{ id: "h", column: "c0", start: "09:30", end: "10:00" }]}
          onItemMove={(e) => moves.push(e)}
        />
      </div>,
    );
    const frame = document.querySelector('[data-testid="hframe"]') as HTMLElement;
    const card = document.querySelector(".et-card") as HTMLElement;
    const a = centre(card);
    const box = frame.getBoundingClientRect();
    fire("pointerdown", a.x, a.y, card);
    fire("pointermove", a.x + 10, a.y);
    fire("pointermove", box.right - 5, a.y);
    await vi.waitFor(() => expect(frame.scrollLeft).toBeGreaterThan(50), { timeout: 3000 });
    fire("pointerup", box.right - 5, a.y);
    await wait(30);
    expect(moves).toHaveLength(1);
    expect(moves[0]?.column).not.toBe("c0");
  });

  it("puts the overnight preview label on the grabbed day segment for move and carried-over resize", async () => {
    await render(
      <ElasticTimetable
        columns={[
          { id: "d1", children: [{ id: "A", label: "Day 1" }] },
          { id: "d2", children: [{ id: "B", label: "Day 2" }] },
        ]}
        start="00:00"
        end="24:00"
        step={60}
        nextDayColumn={(id) => (id === "A" ? "B" : undefined)}
        items={[{ id: "n", column: "A", start: "22:00", end: "01:00" }]}
        onItemMove={() => {}}
        onItemResize={() => {}}
      />,
    );
    const day1Card = document.querySelector('.et-cell[data-column="A"] .et-card') as Element;
    await drag(day1Card, cell("A", 23), true);
    expect(document.querySelector(".et-drop:not(.et-drop--continued) .et-drop-label")).not.toBeNull();
    expect(document.querySelector(".et-drop--continued .et-drop-label")).toBeNull();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await wait(30);

    const day2Handle = document.querySelector('.et-cell[data-column="B"] [data-et-resize]') as Element;
    await drag(day2Handle, cell("B", 2), true);
    expect(document.querySelector(".et-drop--continued .et-drop-label")).not.toBeNull();
    expect(document.querySelector(".et-drop:not(.et-drop--continued) .et-drop-label")).toBeNull();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  });
});

describe("resizing", () => {
  it("drags the handle to a new end row", async () => {
    const resized: ItemChangeEvent<TimetableItem>[] = [];
    await render(<ElasticTimetable {...base} items={items} onItemResize={(e) => resized.push(e)} />);
    const handle = document.querySelector("[data-et-resize]") as Element;
    await drag(handle, cell("a", 4));
    expect(resized).toHaveLength(1);
    expect(resized[0]).toMatchObject({ kind: "resize", column: "a", start: 570, end: 11 * 60 + 30 });
  });

  it("keeps resizing when a touch moves its implicit capture from the handle to the card", async () => {
    // A touch pointer is captured by the element it went down on (the handle). Capturing it on the card
    // makes the browser fire lostpointercapture on the handle, and that event bubbles to the card.
    const resized: ItemChangeEvent<TimetableItem>[] = [];
    await render(<ElasticTimetable {...base} items={items} onItemResize={(e) => resized.push(e)} />);
    const handle = document.querySelector("[data-et-resize]") as Element;
    const a = centre(handle);
    const b = centre(cell("a", 4));
    fire("pointerdown", a.x, a.y, handle);
    fire("pointermove", a.x + 1, a.y + 20);
    handle.dispatchEvent(new PointerEvent("lostpointercapture", { pointerId: 1, isPrimary: true, bubbles: true }));
    fire("pointermove", b.x, b.y);
    await new Promise((r) => setTimeout(r, 30));
    fire("pointerup", b.x, b.y);
    await new Promise((r) => setTimeout(r, 30));
    expect(resized).toHaveLength(1);
    expect(resized[0]).toMatchObject({ kind: "resize", end: 11 * 60 + 30 });
  });

  it("has no handle on an item that runs past the axis end", async () => {
    await render(
      <ElasticTimetable
        {...base}
        items={[{ id: "l", column: "a", start: "11:00", end: "13:00" }]}
        onItemResize={() => {}}
      />,
    );
    expect(document.querySelector("[data-et-resize]")).toBeNull();
  });
});

function Controlled() {
  const [list, setList] = useState(items);
  return (
    <ElasticTimetable
      {...base}
      items={list}
      onItemMove={(e) =>
        setList((xs) =>
          xs.map((x) => (x.id === e.item.id ? { ...x, column: e.column, start: e.start, end: e.end } : x)),
        )
      }
    />
  );
}

function ControlledOvernight() {
  const [list, setList] = useState<TimetableItem[]>([{ id: "n", column: "a", start: "23:00", end: "01:00" }]);
  return (
    <ElasticTimetable
      columns={[
        { id: "d1", children: [{ id: "a", label: "Day 1" }] },
        { id: "d2", children: [{ id: "b", label: "Day 2" }] },
      ]}
      start="00:00"
      end="24:00"
      step={60}
      nextDayColumn={(id) => (id === "a" ? "b" : undefined)}
      items={list}
      onItemMove={() => {}}
      onItemResize={(e) => setList((xs) => xs.map((x) => (x.id === e.item.id ? { ...x, end: e.end } : x)))}
    />
  );
}

describe("moving with the keyboard", () => {
  it("picks up with Space, moves with arrows, drops with Enter and announces it", async () => {
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    await render(<ElasticTimetable {...base} items={items} onItemMove={(e) => moves.push(e)} />);
    (document.querySelector(".et-card") as HTMLElement).focus();
    await userEvent.keyboard(" ");
    expect(document.querySelector('[role="status"]')?.textContent).toContain("picked up");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowRight}");
    expect(document.querySelector(".et-drop")).not.toBeNull();
    expect(document.querySelector('[role="status"]')?.textContent).toContain("10:30");
    await userEvent.keyboard("{Enter}");
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({ column: "b", start: 10 * 60 + 30, via: "keyboard" });
  });

  it("cancels with Escape", async () => {
    const moves: unknown[] = [];
    await render(<ElasticTimetable {...base} items={items} onItemMove={(e) => moves.push(e)} />);
    (document.querySelector(".et-card") as HTMLElement).focus();
    await userEvent.keyboard(" {ArrowDown}{Escape}");
    expect(moves).toEqual([]);
    expect(document.querySelector(".et-drop")).toBeNull();
    expect(document.activeElement?.classList.contains("et-card")).toBe(true);
  });

  it("resizes with Shift+Space and Up / Down", async () => {
    const resized: ItemChangeEvent<TimetableItem>[] = [];
    await render(
      <ElasticTimetable {...base} items={items} onItemMove={() => {}} onItemResize={(e) => resized.push(e)} />,
    );
    (document.querySelector(".et-card") as HTMLElement).focus();
    await userEvent.keyboard("{Shift>} {/Shift}{ArrowDown}{Enter}");
    expect(resized[0]).toMatchObject({ kind: "resize", end: 11 * 60 });
  });

  it("keeps Enter as a click when onItemClick is set, and Space picks up without clicking", async () => {
    const clicks: string[] = [];
    await render(
      <ElasticTimetable {...base} items={items} onItemMove={() => {}} onItemClick={(i) => clicks.push(i.id)} />,
    );
    (document.querySelector(".et-card") as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    expect(clicks).toEqual(["x"]);
    await userEvent.keyboard(" {Escape}");
    expect(clicks).toEqual(["x"]);
  });

  it("moves focus to the card where the update put it", async () => {
    await render(<Controlled />);
    (document.querySelector(".et-card") as HTMLElement).focus();
    await userEvent.keyboard(" {ArrowDown}{ArrowRight}{Enter}");
    await vi.waitFor(() => {
      const focus = document.activeElement as HTMLElement;
      expect(focus.dataset.item).toBe("x");
      expect(focus.closest(".et-cell")?.getAttribute("data-column")).toBe("b");
    });
  });

  it("scrolls the preview into view without going behind sticky headers in a virtualized scrollable table", async () => {
    const many: ColumnDef[] = Array.from({ length: 8 }, (_, i) => ({ id: `c${i}`, label: `Col ${i}` }));
    await render(
      <div style={{ height: 220, width: 400, overflow: "auto" }} data-testid="kframe">
        <ElasticTimetable
          columns={many}
          start="00:00"
          end="24:00"
          step={30}
          virtualize
          items={[{ id: "v", column: "c0", start: "00:30", end: "01:00" }]}
          onItemMove={() => {}}
          onItemResize={() => {}}
        />
      </div>,
    );
    const frame = document.querySelector('[data-testid="kframe"]') as HTMLElement;
    const corner = document.querySelector(".et-corner") as HTMLElement;
    (document.querySelector(".et-card") as HTMLElement).focus();

    await userEvent.keyboard(" {PageDown}{PageDown}{PageDown}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}");
    await vi.waitFor(() => {
      expect(frame.scrollTop).toBeGreaterThan(0);
      expect(frame.scrollLeft).toBeGreaterThan(0);
    });
    const labelDown = (document.querySelector(".et-drop-label") as HTMLElement).getBoundingClientRect();
    const frameBox = frame.getBoundingClientRect();
    const cornerBox = corner.getBoundingClientRect();
    expect(labelDown.top).toBeGreaterThanOrEqual(cornerBox.bottom - 1);
    expect(labelDown.bottom).toBeLessThanOrEqual(frameBox.bottom + 1);
    expect(labelDown.left).toBeGreaterThanOrEqual(cornerBox.right - 1);
    expect(labelDown.right).toBeLessThanOrEqual(frameBox.right + 1);

    await userEvent.keyboard("{PageUp}{PageUp}{PageUp}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}");
    expect(document.querySelector(".et-drop")).toBeNull();
    const cardBack = (document.querySelector(".et-card--dragging") as HTMLElement).getBoundingClientRect();
    expect(cardBack.top).toBeGreaterThanOrEqual(cornerBox.bottom - 1);
    expect(cardBack.left).toBeGreaterThanOrEqual(cornerBox.right - 1);

    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Shift>} {/Shift}{PageDown}{PageDown}");
    const labelResize = (document.querySelector(".et-drop-label") as HTMLElement).getBoundingClientRect();
    expect(labelResize.top).toBeGreaterThanOrEqual(cornerBox.bottom - 1);
    expect(labelResize.bottom).toBeLessThanOrEqual(frameBox.bottom + 1);
  });

  it("clamps keyboard movement at bounds in repeat mode and during resize so opposite arrows respond immediately", async () => {
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    const view = await render(
      <ElasticTimetable {...base} mode="repeat" items={items} onItemMove={(e) => moves.push(e)} />,
    );
    (document.querySelector('.et-cell[data-row="2"] .et-card') as HTMLElement).focus();
    await userEvent.keyboard(" {ArrowUp}{ArrowUp}{ArrowUp}");
    expect(document.querySelector('[role="status"]')?.textContent).toContain("09:00");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(moves[0]).toMatchObject({ start: 600, end: 660 });

    const resized: ItemChangeEvent<TimetableItem>[] = [];
    await view.rerender(
      <ElasticTimetable
        {...base}
        items={[{ id: "s", column: "a", start: "09:30", end: "10:00" }]}
        onItemResize={(e) => resized.push(e)}
      />,
    );
    (document.querySelector(".et-card") as HTMLElement).focus();
    await userEvent.keyboard("{Shift>} {/Shift}{ArrowUp}{ArrowUp}{ArrowDown}{Enter}");
    expect(resized[0]).toMatchObject({ kind: "resize", end: 630 });

    await view.rerender(
      <ElasticTimetable
        columns={[
          { id: "d1", children: [{ id: "a", label: "Day 1" }] },
          { id: "d2", children: [{ id: "b", label: "Day 2" }] },
        ]}
        start="00:00"
        end="24:00"
        step={60}
        nextDayColumn={(id) => (id === "a" ? "b" : undefined)}
        items={[{ id: "n", column: "a", start: "22:00", end: "01:00" }]}
        onItemResize={(e) => resized.push(e)}
      />,
    );
    (document.querySelector('.et-cell[data-column="b"] .et-card') as HTMLElement).focus();
    await userEvent.keyboard(" {PageDown}{PageDown}{PageDown}{ArrowUp}{Enter}");
    expect(resized[1]).toMatchObject({ kind: "resize", end: 20 * 60 });
  });

  it("announces unavailable move on locked card and dropped no change in place", async () => {
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    await render(
      <ElasticTimetable
        {...base}
        items={[
          { id: "locked", column: "a", start: "09:00", end: "09:30" },
          { id: "free", column: "b", start: "09:00", end: "09:30" },
        ]}
        canDragItem={(it) => it.id !== "locked"}
        onItemMove={(e) => moves.push(e)}
        onItemResize={() => {}}
      />,
    );
    (document.querySelector('.et-card[data-item="locked"]') as HTMLElement).focus();
    await userEvent.keyboard(" ");
    expect(document.querySelector('[role="status"]')?.textContent).toContain("cannot be moved");
    await userEvent.keyboard("{Shift>} {/Shift}");
    expect(document.querySelector('[role="status"]')?.textContent).toContain("cannot be resized");

    (document.querySelector('.et-card[data-item="free"]') as HTMLElement).focus();
    await userEvent.keyboard(" {ArrowDown}{ArrowUp}{Enter}");
    expect(document.querySelector('[role="status"]')?.textContent).toContain("dropped, no change");
    expect(moves).toHaveLength(0);
  });

  it("cancels keyboard drag when clicking another card in the table", async () => {
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    const clicks: string[] = [];
    await render(
      <ElasticTimetable
        {...base}
        items={[
          { id: "x", column: "a", start: "09:30", end: "10:00" },
          { id: "y", column: "b", start: "09:30", end: "10:00" },
        ]}
        onItemMove={(e) => moves.push(e)}
        onItemClick={(it) => clicks.push(it.id)}
      />,
    );
    (document.querySelector('.et-card[data-item="x"]') as HTMLElement).focus();
    await userEvent.keyboard(" {ArrowDown}");
    expect(document.querySelector(".et-drop")).not.toBeNull();
    await userEvent.click(document.querySelector('.et-card[data-item="y"]') as HTMLElement);
    expect(document.querySelector(".et-drop")).toBeNull();
    expect(moves).toHaveLength(0);
    expect(clicks).toEqual(["y"]);
  });

  it("keeps focus on the carried-over card after keyboard resize", async () => {
    await render(<ControlledOvernight />);
    (document.querySelector('.et-cell[data-column="b"] .et-card') as HTMLElement).focus();
    await userEvent.keyboard(" {ArrowDown}{Enter}");
    await vi.waitFor(() => {
      const focus = document.activeElement as HTMLElement;
      expect(focus.dataset.item).toBe("n");
      expect(focus.closest(".et-cell")?.getAttribute("data-column")).toBe("b");
      expect(focus.textContent).toContain("02:00");
    });
  });
});

describe("clicks and context menus", () => {
  it("gives the anchor and the pointer position, or null from the keyboard", async () => {
    const infos: { anchor: HTMLElement; point: unknown; via: string }[] = [];
    await render(<ElasticTimetable {...base} items={items} onItemClick={(_i, _p, info) => infos.push(info)} />);
    await page.getByRole("button", { name: /x/ }).click();
    (document.querySelector(".et-card") as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    expect(infos[0]?.anchor.classList.contains("et-card")).toBe(true);
    expect(infos[0]?.via).toBe("pointer");
    expect(infos[0]?.point).toMatchObject({ x: expect.any(Number) });
    expect(infos[1]).toMatchObject({ via: "keyboard", point: null });
  });

  it("opens your menu on right click and on the context menu key", async () => {
    const seen: string[] = [];
    await render(
      <ElasticTimetable
        {...base}
        items={items}
        onItemContextMenu={(i, _p, info) => seen.push(`${i.id}:${info.via}`)}
      />,
    );
    const card = document.querySelector(".et-card") as HTMLElement;
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 });
    card.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    card.focus();
    await userEvent.keyboard("{ContextMenu}");
    expect(seen).toEqual(["x:pointer", "x:keyboard"]);
  });
});

describe("a virtualized table", () => {
  it("keeps the dragged card mounted and scrolls near the edge", async () => {
    const many: ColumnDef[] = Array.from({ length: 4 }, (_, i) => ({ id: `c${i}`, label: `C${i}` }));
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    await render(
      <div style={{ height: 300, overflow: "auto" }} data-testid="frame">
        <ElasticTimetable
          columns={many}
          start="00:00"
          end="24:00"
          step={5}
          virtualize
          items={[{ id: "v", column: "c0", start: "00:10", end: "00:20" }]}
          onItemMove={(e) => moves.push(e)}
        />
      </div>,
    );
    const frame = document.querySelector('[data-testid="frame"]') as HTMLElement;
    const card = document.querySelector(".et-card") as HTMLElement;
    const a = centre(card);
    fire("pointerdown", a.x, a.y, card);
    fire("pointermove", a.x + 1, a.y + 20);
    const box = frame.getBoundingClientRect();
    fire("pointermove", a.x + 1, box.bottom - 5);
    await vi.waitFor(() => expect(frame.scrollTop).toBeGreaterThan(100), { timeout: 3000 });
    expect(card.isConnected).toBe(true);
    fire("pointerup", a.x + 1, box.bottom - 5);
    await new Promise((r) => setTimeout(r, 30));
    expect(moves).toHaveLength(1);
    expect(moves[0]?.start).toBeGreaterThan(20);
  });
});

const touch = (type: string, x: number, y: number, target: EventTarget = window) =>
  target.dispatchEvent(
    new PointerEvent(type, {
      pointerId: 7,
      pointerType: "touch",
      isPrimary: true,
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: y,
      button: 0,
    }),
  );
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("touch", () => {
  it("picks a card up after a long press and drags it", async () => {
    const moves: ItemChangeEvent<TimetableItem>[] = [];
    await render(<ElasticTimetable {...base} items={items} onItemMove={(e) => moves.push(e)} />);
    const card = document.querySelector(".et-card") as HTMLElement;
    const a = centre(card);
    const b = centre(cell("b", 3));
    touch("pointerdown", a.x, a.y, card);
    await wait(450);
    expect(card.classList.contains("et-card--armed")).toBe(true);
    touch("pointermove", a.x + 6, a.y + 6);
    touch("pointermove", b.x, b.y);
    await wait(30);
    touch("pointerup", b.x, b.y);
    await wait(30);
    expect(moves[0]).toMatchObject({ column: "b", start: 630 });
  });

  it("lets a moving finger scroll instead of picking the card up", async () => {
    const moves: unknown[] = [];
    await render(<ElasticTimetable {...base} items={items} onItemMove={(e) => moves.push(e)} />);
    const card = document.querySelector(".et-card") as HTMLElement;
    const a = centre(card);
    touch("pointerdown", a.x, a.y, card);
    touch("pointermove", a.x, a.y + 30);
    await wait(450);
    touch("pointerup", a.x, a.y + 30);
    expect(card.classList.contains("et-card--armed")).toBe(false);
    expect(moves).toEqual([]);
  });

  it("opens the context menu on a long press without moving", async () => {
    const seen: string[] = [];
    await render(
      <ElasticTimetable
        {...base}
        items={items}
        onItemContextMenu={(i, _p, info) => seen.push(`${i.id}:${info.via}`)}
      />,
    );
    const card = document.querySelector(".et-card") as HTMLElement;
    const a = centre(card);
    touch("pointerdown", a.x, a.y, card);
    await wait(450);
    touch("pointerup", a.x, a.y);
    expect(seen).toEqual(["x:pointer"]);
  });

  it("does not open the menu for a quick tap", async () => {
    const seen: string[] = [];
    await render(<ElasticTimetable {...base} items={items} onItemContextMenu={(i) => seen.push(i.id)} />);
    const card = document.querySelector(".et-card") as HTMLElement;
    const a = centre(card);
    touch("pointerdown", a.x, a.y, card);
    touch("pointerup", a.x, a.y);
    await wait(450);
    expect(seen).toEqual([]);
  });

  it("suppresses the click after an armed long press even when no context menu is set", async () => {
    const clicks: string[] = [];
    await render(
      <ElasticTimetable {...base} items={items} onItemMove={() => {}} onItemClick={(i) => clicks.push(i.id)} />,
    );
    const card = document.querySelector(".et-card") as HTMLElement;
    const a = centre(card);
    touch("pointerdown", a.x, a.y, card);
    await wait(450);
    expect(card.classList.contains("et-card--armed")).toBe(true);
    touch("pointerup", a.x, a.y);
    card.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(clicks).toEqual([]);

    // A quick tap still triggers onItemClick.
    touch("pointerdown", a.x, a.y, card);
    touch("pointerup", a.x, a.y);
    card.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(clicks).toEqual(["x"]);
  });

  it("keeps native contextmenu suppressed across consecutive quick touch and long press", async () => {
    await render(<ElasticTimetable {...base} items={items} onItemMove={() => {}} />);
    const card = document.querySelector(".et-card") as HTMLElement;
    const a = centre(card);
    touch("pointerdown", a.x, a.y, card);
    touch("pointerup", a.x, a.y);
    await wait(150);
    touch("pointerdown", a.x, a.y, card);
    await wait(350);
    const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    card.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    touch("pointerup", a.x, a.y);
  });

  it("cancels a pending long press when a second finger touches down", async () => {
    await render(<ElasticTimetable {...base} items={items} onItemMove={() => {}} />);
    const card = document.querySelector(".et-card") as HTMLElement;
    const a = centre(card);
    touch("pointerdown", a.x, a.y, card);
    await wait(100);
    window.dispatchEvent(
      new PointerEvent("pointerdown", {
        pointerId: 8,
        pointerType: "touch",
        isPrimary: false,
        bubbles: true,
        clientX: a.x + 20,
        clientY: a.y + 20,
      }),
    );
    await wait(400);
    expect(card.classList.contains("et-card--armed")).toBe(false);
  });
});

describe("focusItem", () => {
  it("focuses an item's card, e.g. after a modal closed", async () => {
    let handle: ElasticTimetableHandle | null = null;
    await render(
      <ElasticTimetable
        {...base}
        items={items}
        onItemClick={() => {}}
        ref={(h) => {
          handle = h;
        }}
      />,
    );
    expect(handle).not.toBeNull();
    expect((handle as unknown as ElasticTimetableHandle).focusItem("x")).toBe(true);
    await vi.waitFor(() => expect((document.activeElement as HTMLElement).dataset.item).toBe("x"));
    expect((handle as unknown as ElasticTimetableHandle).focusItem("nope")).toBe(false);
  });

  it("focuses an item that is only visible as a carried-over card", async () => {
    let handle: ElasticTimetableHandle | null = null;
    await render(
      <ElasticTimetable
        columns={[
          { id: "d1", children: [{ id: "a", label: "Day 1" }] },
          { id: "d2", children: [{ id: "b", label: "Day 2" }] },
        ]}
        start="00:00"
        end="06:00"
        step={60}
        nextDayColumn={(id) => (id === "a" ? "b" : undefined)}
        items={[{ id: "n", column: "a", start: "22:00", end: "01:00" }]}
        onItemClick={() => {}}
        ref={(h) => {
          handle = h;
        }}
      />,
    );
    expect((handle as unknown as ElasticTimetableHandle).focusItem("n")).toBe(true);
    await vi.waitFor(() => {
      const focus = document.activeElement as HTMLElement;
      expect(focus.dataset.item).toBe("n");
      expect(focus.closest(".et-cell")?.getAttribute("data-column")).toBe("b");
    });
  });

  it("returns false when cards are not focusable", async () => {
    let handle: ElasticTimetableHandle | null = null;
    await render(
      <ElasticTimetable
        {...base}
        items={items}
        ref={(h) => {
          handle = h;
        }}
      />,
    );
    expect((handle as unknown as ElasticTimetableHandle).focusItem("x")).toBe(false);
  });
});

describe("disabled cells", () => {
  it("blocks onCellClick on disabled cells and refuses drops that land on or cross a disabled cell", async () => {
    const clicked: string[] = [];
    const changes: string[] = [];
    const twoHours: (TimetableItem & { title: string })[] = [
      { id: "x", column: "a", start: "09:00", end: "10:00", title: "Session" },
    ];
    await render(
      <ElasticTimetable
        {...base}
        items={twoHours}
        isCellDisabled={(cell) => (cell.column === "b" && cell.row === 1) || (cell.column === "a" && cell.row === 2)}
        onCellClick={(c) => clicked.push(`${c.column}@${c.row}`)}
        onItemMove={(e) => changes.push(`move:${e.column}:${e.start}`)}
        onItemResize={(e) => changes.push(`resize:${e.end}`)}
      />,
    );

    // Clicking a disabled cell does nothing; an enabled cell still clicks.
    await userEvent.click(document.querySelector('[data-column="b"][data-row="1"] .et-cell-hit') as HTMLElement, {
      force: true,
    });
    await userEvent.click(document.querySelector('[data-column="b"][data-row="0"] .et-cell-hit') as HTMLElement);
    expect(clicked).toEqual(["b@0"]);

    // Dragging a 2-row item to b@0 crosses disabled b@1 -> refused.
    const card = document.querySelector(".et-card") as HTMLElement;
    const b0 = document.querySelector('.et-cell[data-column="b"][data-row="0"]') as HTMLElement;
    const startBox = card.getBoundingClientRect();
    const b0Box = b0.getBoundingClientRect();
    card.dispatchEvent(
      new PointerEvent("pointerdown", {
        pointerId: 1,
        isPrimary: true,
        bubbles: true,
        button: 0,
        clientX: startBox.left + startBox.width / 2,
        clientY: startBox.top + startBox.height / 2,
      }),
    );
    window.dispatchEvent(
      new PointerEvent("pointermove", {
        pointerId: 1,
        isPrimary: true,
        bubbles: true,
        button: 0,
        clientX: b0Box.left + b0Box.width / 2,
        clientY: b0Box.top + b0Box.height / 2,
      }),
    );
    await vi.waitFor(() => expect(document.querySelector(".et-drop--refused")).not.toBeNull());
    window.dispatchEvent(
      new PointerEvent("pointerup", {
        pointerId: 1,
        isPrimary: true,
        bubbles: true,
        button: 0,
        clientX: b0Box.left + b0Box.width / 2,
        clientY: b0Box.top + b0Box.height / 2,
      }),
    );

    // Resizing a onto disabled a@2 -> refused too.
    const handle = document.querySelector(".et-resize-handle") as HTMLElement;
    const hBox = handle.getBoundingClientRect();
    const a2 = document.querySelector('.et-cell[data-column="a"][data-row="2"]') as HTMLElement;
    const a2Box = a2.getBoundingClientRect();
    handle.dispatchEvent(
      new PointerEvent("pointerdown", {
        pointerId: 2,
        isPrimary: true,
        bubbles: true,
        button: 0,
        clientX: hBox.left + hBox.width / 2,
        clientY: hBox.top + hBox.height / 2,
      }),
    );
    window.dispatchEvent(
      new PointerEvent("pointermove", {
        pointerId: 2,
        isPrimary: true,
        bubbles: true,
        button: 0,
        clientX: a2Box.left + a2Box.width / 2,
        clientY: a2Box.top + a2Box.height / 2,
      }),
    );
    await vi.waitFor(() => expect(document.querySelector(".et-drop--refused")).not.toBeNull());
    window.dispatchEvent(
      new PointerEvent("pointerup", {
        pointerId: 2,
        isPrimary: true,
        bubbles: true,
        button: 0,
        clientX: a2Box.left + a2Box.width / 2,
        clientY: a2Box.top + a2Box.height / 2,
      }),
    );

    expect(changes).toEqual([]);
  });
});

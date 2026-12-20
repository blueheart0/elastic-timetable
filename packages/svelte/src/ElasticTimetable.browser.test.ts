import type { ColumnDef, ElasticTimetableHandle, TimetableItem } from "@blueheart0/elastic-timetable";
import axe from "axe-core";
import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-svelte";
import ElasticTimetable from "./ElasticTimetable.svelte";
import TestHarness from "./TestHarness.svelte";

interface Booking extends TimetableItem {
  readonly title: string;
}

const columns: ColumnDef[] = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];

const sampleItems = (): Booking[] => [
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Consult", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2 },
  { id: "3", column: "b", start: "09:10", end: "09:20", title: "Lee · Review" },
];

const wait = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

function cellCenter(column: string, row: number) {
  const el = document.querySelector(`.et-cell[data-column="${column}"][data-row="${row}"]`) as HTMLElement;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, el };
}

function cardCenter(id: string) {
  const el = document.querySelector(`.et-card[data-item="${id}"]`) as HTMLElement;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, el };
}

async function pointerDrag(target: Element, from: { x: number; y: number }, to: { x: number; y: number }, steps = 4) {
  const base = { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0, pointerType: "mouse" };
  target.dispatchEvent(new PointerEvent("pointerdown", { ...base, buttons: 1, clientX: from.x, clientY: from.y }));
  for (let i = 1; i <= steps; i++) {
    const x = from.x + ((to.x - from.x) * i) / steps;
    const y = from.y + ((to.y - from.y) * i) / steps;
    window.dispatchEvent(new PointerEvent("pointermove", { ...base, buttons: 1, clientX: x, clientY: y }));
    await nextFrame();
  }
  window.dispatchEvent(new PointerEvent("pointerup", { ...base, buttons: 0, clientX: to.x, clientY: to.y }));
  await tick();
}

afterEach(() => cleanup());

describe("Svelte 5 ElasticTimetable in Chromium", () => {
  it("renders nested headers, custom column widths, maxBarLanes, now, disabled cells, and snippets", async () => {
    render(TestHarness, { mode: "slots" });
    await tick();

    const root = document.querySelector(".et") as HTMLElement;
    expect(root.getAttribute("role")).toBe("table");
    expect(root.getAttribute("aria-label")).toBe("Studio schedule");
    expect(root.classList.contains("custom-table")).toBe(true);
    expect(document.querySelector(".et-header--group")?.textContent?.trim()).toBe("[Day 1]");
    expect(document.querySelectorAll(".slot-item")).toHaveLength(2);
    expect(document.querySelector(".slot-time")?.textContent?.trim()).toBe("T540");
    expect(document.querySelectorAll(".et-bar")).toHaveLength(1);
    expect(document.querySelector(".et-time--now")?.getAttribute("aria-current")).toBe("time");
    expect(document.querySelector('.et-cell[data-column="b"][data-row="2"]')?.hasAttribute("data-disabled")).toBe(true);
    expect(document.querySelector(".et-card.item-1")).not.toBeNull();
    expect(document.querySelector(".et-cell.first-row")).not.toBeNull();
  });

  it("handles item click, cell click, disabled cell blocking, and context menu", async () => {
    const onItemClick = vi.fn();
    const onCellClick = vi.fn();
    const onItemContextMenu = vi.fn();
    render(ElasticTimetable, {
      items: sampleItems(),
      columns,
      start: "09:00",
      end: "10:00",
      step: 10,
      isCellDisabled: (cell: { column: string; row: number }) => cell.column === "b" && cell.row === 0,
      onItemClick,
      onCellClick,
      onItemContextMenu,
    });
    await tick();

    expect(document.querySelector(".et")?.getAttribute("role")).toBe("grid");
    const card = document.querySelector('.et-card[data-item="1"]') as HTMLButtonElement;
    card.click();
    expect(onItemClick).toHaveBeenCalledTimes(1);

    (document.querySelector('.et-cell[data-column="b"][data-row="2"] .et-cell-hit') as HTMLButtonElement).click();
    expect(onCellClick).toHaveBeenCalledTimes(1);
    (document.querySelector('.et-cell[data-column="b"][data-row="0"] .et-cell-hit') as HTMLButtonElement).click();
    expect(onCellClick).toHaveBeenCalledTimes(1);

    card.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 20, clientY: 30 }));
    expect(onItemContextMenu).toHaveBeenCalledTimes(1);
    card.focus();
    card.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", shiftKey: true, bubbles: true, cancelable: true }));
    expect(onItemContextMenu).toHaveBeenCalledTimes(2);
  });

  it("supports pointer drag move, both-edge resize, refusal reason, and outside cancel", async () => {
    const onItemMove = vi.fn();
    const onItemResize = vi.fn();
    const dragItems: Booking[] = [{ id: "1", column: "a", start: "09:10", end: "09:30", title: "Alpha" }];
    render(ElasticTimetable, {
      items: dragItems,
      columns,
      start: "09:00",
      end: "10:00",
      step: 10,
      resizeEdges: "both",
      onItemMove,
      onItemResize,
      canDropItem: (e: { column: string; start: number }) => (e.column === "b" && e.start === 540 ? "Room busy" : true),
    });
    await tick();

    const from = cardCenter("1");
    const refused = cellCenter("b", 0);
    from.el.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        clientX: from.x,
        clientY: from.y,
      }),
    );
    window.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        clientX: refused.x,
        clientY: refused.y,
      }),
    );
    await tick();
    expect(document.querySelector(".et-drop-reason")?.textContent).toContain("Room busy");

    window.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 0,
        clientX: 10,
        clientY: 850,
      }),
    );
    await tick();
    expect(onItemMove).not.toHaveBeenCalled();

    await pointerDrag(from.el, from, cellCenter("b", 2));
    expect(onItemMove).toHaveBeenCalledTimes(1);
    expect(onItemMove.mock.calls[0]?.[0]).toMatchObject({ column: "b", start: 560, end: 580, kind: "move" });

    const endHandle = document.querySelector(".et-resize-handle--end") as HTMLElement;
    const endRect = endHandle.getBoundingClientRect();
    await pointerDrag(
      endHandle,
      { x: endRect.left + endRect.width / 2, y: endRect.top + endRect.height / 2 },
      cellCenter("a", 3),
    );
    expect(onItemResize).toHaveBeenCalledTimes(1);
    expect(onItemResize.mock.calls[0]?.[0]).toMatchObject({ kind: "resize", edge: "end", start: 550, end: 580 });

    const startHandle = document.querySelector(".et-resize-handle--start") as HTMLElement;
    const startRect = startHandle.getBoundingClientRect();
    await pointerDrag(
      startHandle,
      { x: startRect.left + startRect.width / 2, y: startRect.top + startRect.height / 2 },
      cellCenter("a", 0),
    );
    expect(onItemResize).toHaveBeenCalledTimes(2);
    expect(onItemResize.mock.calls[1]?.[0]).toMatchObject({ kind: "resize", edge: "start", start: 540, end: 570 });
  });

  it("supports bind:this focusItem, keyboard move with focus restoration, range select, and external drop", async () => {
    let handle: ElasticTimetableHandle | undefined;
    const onRangeSelect = vi.fn();
    const onExternalDrop = vi.fn();
    render(TestHarness, {
      mode: "interactive",
      onHandle: (h: ElasticTimetableHandle | undefined) => {
        handle = h;
      },
      onRangeSelect,
      onExternalDrop,
    });
    await tick();

    expect(handle?.focusItem("1")).toBe(true);
    await tick();
    expect((document.activeElement as HTMLElement)?.dataset.item).toBe("1");

    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowRight}{ArrowDown}{Enter}");
    await tick();
    await tick();
    const moved = document.querySelector('.et-card[data-item="1"]') as HTMLElement;
    expect(moved.closest(".et-cell")?.getAttribute("data-column")).toBe("b");
    expect(moved.closest(".et-cell")?.getAttribute("data-row")).toBe("2");
    expect((document.activeElement as HTMLElement)?.dataset.item).toBe("1");

    const emptyA0 = document.querySelector('.et-cell[data-column="a"][data-row="0"]') as HTMLElement;
    emptyA0.focus();
    await tick();
    await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}{Enter}");
    await tick();
    expect(onRangeSelect).toHaveBeenCalledTimes(1);
    expect(onRangeSelect.mock.calls[0]?.[0]).toMatchObject({ column: "a", startRow: 0, endRow: 1, via: "keyboard" });

    const cellA3 = document.querySelector('.et-cell[data-column="a"][data-row="3"]') as HTMLElement;
    const dt = new DataTransfer();
    dt.setData("text/plain", "walk-in");
    cellA3.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
    await tick();
    expect(document.querySelector(".et-drop-label")?.textContent).toContain("09:30–09:50");
    cellA3.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
    await tick();
    expect(onExternalDrop).toHaveBeenCalledTimes(1);
    expect(onExternalDrop.mock.calls[0]?.[0]).toMatchObject({ column: "a", row: 3, start: 570, end: 590 });

    cellA3.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
    await tick();
    document
      .querySelector(".et")
      ?.dispatchEvent(new DragEvent("dragleave", { bubbles: true, cancelable: true, relatedTarget: document.body }));
    await tick();
    expect(document.querySelector(".et-drop")).toBeNull();
  });

  it("supports virtualized tables, find-in-page placeholders, and imperative scroll methods", async () => {
    let handle: ElasticTimetableHandle | undefined;
    render(TestHarness, {
      mode: "virtual",
      onHandle: (h: ElasticTimetableHandle | undefined) => {
        handle = h;
      },
    });
    await tick();
    await wait(50);

    expect(document.querySelector(".et")?.classList.contains("et--virtual")).toBe(true);
    expect(document.querySelectorAll(".et-find").length).toBeGreaterThan(0);
    expect(document.body.textContent).toContain("FarNeedle");

    document.querySelector(".et-find")?.dispatchEvent(new Event("beforematch", { bubbles: true }));
    await tick();

    expect(handle?.scrollToNow()).toBe(true);
    expect(handle?.scrollToTime("16:00")).toBe(true);
    expect(handle?.scrollToColumn("c10")).toBe(true);
    expect(handle?.scrollToTime("23:00")).toBe(false);
    expect(handle?.scrollToColumn("missing")).toBe(false);
    await wait(50);
    expect(document.querySelector('.et-card[data-item="far"]')).not.toBeNull();
  });

  it("supports RTL direction, dark theme presets, and passes axe-core accessibility checks", async () => {
    await page.viewport(1280, 900);
    render(TestHarness, { mode: "a11y" });
    await tick();

    const results = await axe.run(document.body);
    expect(results.violations).toEqual([]);
  });

  it("covers pointer range select, refused external drops, arrow navigation, and context menu guards", async () => {
    let handle: ElasticTimetableHandle | undefined;
    const onRangeSelect = vi.fn();
    const onExternalDrop = vi.fn();
    const onItemClick = vi.fn();
    const onItemContextMenu = vi.fn();
    render(TestHarness, {
      mode: "guards",
      onHandle: (h: ElasticTimetableHandle | undefined) => {
        handle = h;
      },
      onRangeSelect,
      onExternalDrop,
      onItemClick,
      onItemContextMenu,
    });
    await tick();

    expect(handle?.focusItem("missing")).toBe(false);

    const card1 = document.querySelector('.et-card[data-item="1"]') as HTMLElement;
    const dragStartEvent = new Event("dragstart", { bubbles: true, cancelable: true });
    card1.dispatchEvent(dragStartEvent);
    expect(dragStartEvent.defaultPrevented).toBe(true);

    card1.focus();
    await tick();
    await userEvent.keyboard("{ArrowRight}{ArrowDown}{ArrowLeft}{ArrowUp}");
    await tick();
    card1.focus();
    card1.dispatchEvent(new KeyboardEvent("keydown", { key: "ContextMenu", bubbles: true, cancelable: true }));
    expect(onItemContextMenu).toHaveBeenCalledTimes(1);
    card1.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));
    expect(onItemContextMenu).toHaveBeenCalledTimes(1);
    await wait(120);
    card1.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));
    expect(onItemContextMenu).toHaveBeenCalledTimes(2);
    document
      .querySelector(".et-header")
      ?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    expect(onItemContextMenu).toHaveBeenCalledTimes(2);

    const b0 = cellCenter("b", 0);
    const b1 = cellCenter("b", 1);
    await pointerDrag(b0.el, b0, b1);
    expect(onRangeSelect).toHaveBeenCalledTimes(1);
    expect(onRangeSelect.mock.calls[0]?.[0]).toMatchObject({ column: "b", startRow: 0, endRow: 1, via: "pointer" });
    // Post-drag click is suppressed by capture handler
    card1.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(onItemClick).toHaveBeenCalledTimes(0);

    const b2 = cellCenter("b", 2);
    const b3 = cellCenter("b", 3);
    b2.el.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        clientX: b2.x,
        clientY: b2.y,
      }),
    );
    window.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        clientX: b3.x,
        clientY: b3.y,
      }),
    );
    await tick();
    expect(document.querySelector(".et-select--refused")).not.toBeNull();
    expect(document.querySelector(".et-drop-reason")?.textContent).toContain("Lunch");
    window.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 0,
        clientX: b3.x,
        clientY: b3.y,
      }),
    );
    await tick();
    expect(onRangeSelect).toHaveBeenCalledTimes(1);

    const dt = new DataTransfer();
    dt.setData("text/plain", "ext");
    b2.el.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
    await tick();
    expect(document.querySelector(".et-drop--refused")).not.toBeNull();
    expect(document.querySelector(".et-drop-reason")?.textContent).toContain("Blocked slot");
    b2.el.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
    await tick();
    expect(onExternalDrop).not.toHaveBeenCalled();

    document
      .querySelector(".et-header")
      ?.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
    await tick();
    expect(document.querySelector(".et-drop")).toBeNull();
  });

  it("handles overnight carried-over drag preview segments", async () => {
    render(TestHarness, { mode: "overnight" });
    await tick();
    expect(document.querySelectorAll('.et-bar[data-item="ov"]').length).toBeGreaterThanOrEqual(1);
    const day1Card = document.querySelector('.et-cell[data-column="d1"] .et-card[data-item="ov"]') as HTMLElement;
    const cardRect = day1Card.getBoundingClientRect();
    const card = { x: cardRect.left + cardRect.width / 2, y: cardRect.top + cardRect.height / 2, el: day1Card };
    const target = cellCenter("d1", 11);
    card.el.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        clientX: card.x,
        clientY: card.y,
      }),
    );
    window.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        clientX: target.x,
        clientY: target.y,
      }),
    );
    await tick();
    expect(document.querySelector(".et-drop--continued")).not.toBeNull();
    window.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 0,
        clientX: 0,
        clientY: 0,
      }),
    );
    await tick();
  });

  it("supports same-cell pointer and keyboard reordering with refusal reasons and axe-core", async () => {
    render(TestHarness, { mode: "reorder" });
    await tick();

    const cardIds = () =>
      [...document.querySelectorAll<HTMLElement>('.et-cell[data-column="a"][data-row="0"] .et-card')].map(
        (el) => el.dataset.item,
      );

    const r1 = cardCenter("r1");
    const r3Box = (document.querySelector('.et-card[data-item="r3"]') as HTMLElement).getBoundingClientRect();
    r1.el.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        clientX: r1.x,
        clientY: r1.y,
      }),
    );
    window.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        clientX: r1.x,
        clientY: r3Box.bottom - 2,
      }),
    );
    await tick();
    expect(document.querySelector(".et-drop-line")).not.toBeNull();
    expect(
      (
        await axe.run(document.querySelector(".et") as HTMLElement, {
          rules: { "color-contrast": { enabled: false } },
        })
      ).violations,
    ).toEqual([]);
    window.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 0,
        clientX: r1.x,
        clientY: r3Box.bottom - 2,
      }),
    );
    await tick();
    expect(cardIds()).toEqual(["r2", "r3", "r1"]);

    const r3El = document.querySelector('.et-card[data-item="r3"]') as HTMLElement;
    r3El.focus();
    await tick();
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    await tick();
    expect(cardIds()).toEqual(["r2", "r3", "r1"]);
    expect(document.querySelector('[role="status"]')?.textContent).toContain("Pinned top");

    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await tick();
    await tick();
    expect(cardIds()).toEqual(["r2", "r1", "r3"]);
    expect((document.activeElement as HTMLElement)?.dataset.item).toBe("r3");
  });

  it("supports highlight sync, bar hover, activeItemId, hiddenBars header meta/badge, and fine-grained callbacks", async () => {
    const hover = vi.fn();
    const itemDbl = vi.fn();
    const cellDbl = vi.fn();
    const hdrClick = vi.fn();
    render(TestHarness, {
      mode: "a2",
      onItemHover: hover,
      onItemDoubleClick: itemDbl,
      onCellDoubleClick: cellDbl,
      onHeaderClick: hdrClick,
    });
    await tick();

    expect(document.querySelector('.et-card[data-item="1"]')?.classList.contains("et-card--active")).toBe(true);
    expect(document.querySelector('.et-bar[data-item="1"]')?.classList.contains("et-bar--active")).toBe(true);
    expect(
      document.querySelector('.et-header[data-column="a"] .et-header-badge')?.getAttribute("data-hidden-bars"),
    ).toBe("2");
    expect((await axe.run(document.querySelector(".et") as HTMLElement)).violations).toEqual([]);

    const root = document.querySelector(".et") as HTMLElement;
    const bar = document.querySelector('.et-bar[data-item="1"]') as HTMLElement;
    const card = document.querySelector('.et-card[data-item="1"]') as HTMLElement;

    bar.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "touch" }));
    expect(hover).not.toHaveBeenCalled();

    bar.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
    await tick();
    expect(document.querySelector('.et-card[data-item="1"]')?.classList.contains("et-card--linked")).toBe(true);
    expect(hover).toHaveBeenCalledTimes(1);
    expect(hover.mock.calls[0]?.[0]?.id).toBe("1");

    bar.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, pointerType: "mouse", relatedTarget: card }));
    card.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
    await tick();
    expect(hover).toHaveBeenCalledTimes(1);

    root.dispatchEvent(new PointerEvent("pointerleave", { bubbles: false, pointerType: "touch" }));
    expect(hover).toHaveBeenCalledTimes(1);
    root.dispatchEvent(new PointerEvent("pointerleave", { bubbles: false, pointerType: "mouse" }));
    await tick();
    expect(hover).toHaveBeenLastCalledWith(null, null);

    card.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
    await tick();
    bar.dispatchEvent(
      new PointerEvent("pointerout", { bubbles: true, pointerType: "mouse", relatedTarget: document.body }),
    );
    await tick();
    expect(hover).toHaveBeenLastCalledWith(null, null);

    card.focus();
    await tick();
    expect(document.querySelector('.et-bar[data-item="1"]')?.classList.contains("et-bar--linked")).toBe(true);
    (card.querySelector("[data-et-resize]") as HTMLElement).dispatchEvent(
      new MouseEvent("dblclick", { bubbles: true }),
    );
    expect(itemDbl).not.toHaveBeenCalled();
    card.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, detail: 2 }));
    expect(itemDbl).toHaveBeenCalledTimes(1);

    card.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: document.body }));
    await tick();
    expect(document.querySelector('.et-bar[data-item="1"]')?.classList.contains("et-bar--linked")).toBe(false);

    (document.querySelector('.et-cell[data-column="b"][data-row="2"] .et-cell-hit') as HTMLElement).dispatchEvent(
      new MouseEvent("dblclick", { bubbles: true }),
    );
    (document.querySelector('.et-cell[data-column="b"][data-row="3"] .et-cell-hit') as HTMLElement).dispatchEvent(
      new MouseEvent("dblclick", { bubbles: true }),
    );
    expect(cellDbl).toHaveBeenCalledTimes(1);

    (document.querySelector('.et-header[data-column="d1"] .et-header-button') as HTMLElement).click();
    expect(hdrClick).toHaveBeenCalledTimes(1);
    expect(hdrClick.mock.calls[0]?.[1].meta).toEqual({ barLanes: 2, hiddenBars: 2, itemCount: 4 });
  });

  it("passes meta to Svelte columnHeader snippet", async () => {
    render(TestHarness, { mode: "a2-slot" });
    await tick();
    expect(document.querySelector('.et-header[data-column="a"] .svelte-meta')?.textContent).toBe("Room A:3:2");
    expect(document.querySelector('.et-header[data-column="d1"] .svelte-meta')?.textContent).toBe("Day 1:4:2");
  });
});

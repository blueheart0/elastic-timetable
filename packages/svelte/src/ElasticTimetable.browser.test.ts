import {
  type ColumnDef,
  type ElasticTimetableHandle,
  type ItemChangeEvent,
  type TimeInput,
  type TimetableItem,
  toMinutes,
} from "@blueheart0/elastic-timetable";
import axe from "axe-core";
import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-svelte";
import ElasticTimetable from "./ElasticTimetable.svelte";
import {
  arMessages,
  createIntlTimeAdapter,
  defaultTimeAdapter,
  resolveTimeAdapter,
  type TimeAdapter,
} from "./index.js";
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
    expect(hdrClick.mock.calls[0]?.[1].meta).toMatchObject({ barLanes: 2, hiddenBars: 2, itemCount: 4 });
  });

  it("passes meta to Svelte columnHeader snippet", async () => {
    render(TestHarness, { mode: "a2-slot" });
    await tick();
    expect(document.querySelector('.et-header[data-column="a"] .svelte-meta')?.textContent).toBe("Room A:3:2");
    expect(document.querySelector('.et-header[data-column="d1"] .svelte-meta')?.textContent).toBe("Day 1:4:2");
  });

  it("supports pinnedTopItems bidirectional pointer/keyboard drag, refusal reasons, and axe-core", async () => {
    render(TestHarness, { mode: "pinned" });
    await tick();

    expect(document.querySelector(".et")?.getAttribute("role")).toBe("grid");
    expect(
      (
        await axe.run(document.querySelector(".et") as HTMLElement, {
          rules: { "color-contrast": { enabled: false } },
        })
      ).violations,
    ).toEqual([]);

    const pinnedIds = (col: string) =>
      [...document.querySelectorAll<HTMLElement>(`.et-pinned-cell[data-pinned-column="${col}"] .et-pinned-card`)].map(
        (el) => el.dataset.pinnedItem,
      );

    // Refused pointer reorder: dragging q2 above q1 renders .et-drop-line--refused with reason.
    const q1 = document.querySelector('.et-pinned-card[data-pinned-item="q1"]') as HTMLElement;
    const q2 = document.querySelector('.et-pinned-card[data-pinned-item="q2"]') as HTMLElement;
    const q1Rect = q1.getBoundingClientRect();
    const q2Rect = q2.getBoundingClientRect();
    await pointerDrag(
      q1,
      { x: q1Rect.left + q1Rect.width / 2, y: q1Rect.top + q1Rect.height / 2 },
      { x: q1Rect.left + q1Rect.width / 2, y: q2Rect.bottom - 1 },
    );
    await tick();
    expect(pinnedIds("a")).toEqual(["q2", "q1"]);

    // Drag q1 (now index 1) above q2 to trigger refused .et-drop-line--refused with "VIP pinned".
    const q1After = document.querySelector('.et-pinned-card[data-pinned-item="q1"]') as HTMLElement;
    const q2After = document.querySelector('.et-pinned-card[data-pinned-item="q2"]') as HTMLElement;
    const q1ARect = q1After.getBoundingClientRect();
    const q2ARect = q2After.getBoundingClientRect();
    q1After.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        pointerType: "mouse",
        clientX: q1ARect.left + q1ARect.width / 2,
        clientY: q1ARect.top + q1ARect.height / 2,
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
        pointerType: "mouse",
        clientX: q2ARect.left + q2ARect.width / 2,
        clientY: q2ARect.top + 1,
      }),
    );
    await tick();
    expect(document.querySelector(".et-drop-line--refused")).not.toBeNull();
    expect(document.querySelector(".et-drop-line .et-drop-reason")?.textContent).toContain("VIP pinned");
    window.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 0,
        pointerType: "mouse",
        clientX: q2ARect.left + q2ARect.width / 2,
        clientY: q2ARect.top + 1,
      }),
    );
    await tick();
    expect(pinnedIds("a")).toEqual(["q2", "q1"]);

    // Alt+ArrowUp on q2 (already index 0) reports no change; Alt+ArrowUp on q1 (index 1) is refused with reason.
    const q2Focus = document.querySelector('.et-pinned-card[data-pinned-item="q2"]') as HTMLElement;
    q2Focus.focus();
    await tick();
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    await tick();
    expect(pinnedIds("a")).toEqual(["q2", "q1"]);
    expect(document.querySelector('[role="status"]')?.textContent).toContain("no change");

    const q1Focus = document.querySelector('.et-pinned-card[data-pinned-item="q1"]') as HTMLElement;
    q1Focus.focus();
    await tick();
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    await tick();
    expect(pinnedIds("a")).toEqual(["q2", "q1"]);
    expect(document.querySelector('[role="status"]')?.textContent).toContain("VIP pinned");

    // Keyboard pickup from pinned top q1 -> ArrowDown to body -> ArrowRight to b -> Enter to schedule.
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{Enter}");
    await tick();
    expect(document.querySelector('.et-cell[data-column="b"] .et-card[data-item="q1"]')).not.toBeNull();

    // Pointer drag b1 from body -> refused pinned top cell a ("Band full") -> pinned top cell b.
    const b1 = cardCenter("b1");
    const cellA = document.querySelector('.et-pinned-cell[data-pinned-column="a"]') as HTMLElement;
    const cellARect = cellA.getBoundingClientRect();
    const cellB = document.querySelector('.et-pinned-cell[data-pinned-column="b"]') as HTMLElement;
    const cellBRect = cellB.getBoundingClientRect();
    b1.el.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        pointerType: "mouse",
        clientX: b1.x,
        clientY: b1.y,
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
        pointerType: "mouse",
        clientX: cellARect.left + cellARect.width / 2,
        clientY: cellARect.top + cellARect.height / 2,
      }),
    );
    await tick();
    expect(cellA.classList.contains("et-pinned-cell--drop-refused")).toBe(true);
    expect(cellA.querySelector(".et-drop-reason")?.textContent).toContain("Band full");
    window.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        pointerType: "mouse",
        clientX: cellBRect.left + cellBRect.width / 2,
        clientY: cellBRect.top + cellBRect.height / 2,
      }),
    );
    await tick();
    window.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 0,
        pointerType: "mouse",
        clientX: cellBRect.left + cellBRect.width / 2,
        clientY: cellBRect.top + cellBRect.height / 2,
      }),
    );
    await tick();
    expect(document.querySelector('.et-pinned-cell[data-pinned-column="b"] [data-pinned-item="b1"]')).not.toBeNull();
    expect(document.querySelector('.et-card[data-item="b1"]')).toBeNull();

    // Pointer drag q1 from body to refused pinned cell is rejected with reason? Instead test q3 -> refused body cell (b, row 2).
    const q3 = document.querySelector('.et-pinned-card[data-pinned-item="q3"]') as HTMLElement;
    const q3Rect = q3.getBoundingClientRect();
    const refused = cellCenter("b", 2);
    q3.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        pointerType: "mouse",
        clientX: q3Rect.left + q3Rect.width / 2,
        clientY: q3Rect.top + q3Rect.height / 2,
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
        pointerType: "mouse",
        clientX: refused.x,
        clientY: refused.y,
      }),
    );
    await tick();
    expect(document.querySelector(".et-drop-reason")?.textContent).toContain("Lunch");
    window.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 0,
        pointerType: "mouse",
        clientX: refused.x,
        clientY: refused.y,
      }),
    );
    await tick();
    expect(pinnedIds("b")).toContain("q3");
  });

  it("renders custom Svelte pinnedTopItem snippet and keeps role='table' when read-only", async () => {
    const onItemClick = vi.fn();
    const onCellClick = vi.fn();
    render(TestHarness, { mode: "pinned-slot", onItemClick, onCellClick });
    await tick();
    expect(document.querySelector(".et")?.getAttribute("role")).toBe("table");
    expect(document.querySelector('.et-pinned-cell[data-pinned-column="a"] .svelte-pinned')?.textContent).toBe(
      "Queue 1#0",
    );
    const card = document.querySelector('.et-pinned-cell[data-pinned-column="a"] .et-pinned-card') as HTMLElement;
    expect(card.classList.contains("et-card--active")).toBe(true);
    card.click();
    card.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, detail: 2 }));
    (document.querySelector('.et-pinned-cell[data-pinned-column="b"] .et-cell-hit') as HTMLElement).click();
    expect(onItemClick).toHaveBeenCalledTimes(2);
    expect(onCellClick).toHaveBeenCalledTimes(1);
  });

  it("renders read-only pinned top div cards with default text and snippet when no callbacks are set", async () => {
    render(TestHarness, { mode: "pinned-readonly" });
    await tick();
    expect(document.querySelector(".et")?.getAttribute("role")).toBe("table");
    const cards = [...document.querySelectorAll(".et-pinned-card")];
    expect(cards.every((el) => el.tagName === "DIV")).toBe(true);
    expect(cards[0]?.textContent).toBe("Static");
    await cleanup();

    render(ElasticTimetable, {
      items: [{ id: "b1", column: "a", start: "09:00", end: "09:20" }],
      columns,
      pinnedTopItems: [{ id: "r1", column: "a" }],
      start: "09:00",
      end: "10:00",
      step: 10,
    });
    await tick();
    expect(document.querySelector(".et-pinned-card")?.tagName).toBe("DIV");
    expect(document.querySelector(".et-pinned-card")?.textContent).toBe("r1");
  });

  it("supports backgroundRanges blocking, collapseEmptyRanges with collapsedRange snippet, and nowIndicator='line'", async () => {
    const onCellClick = vi.fn();
    const onCollapsedRangeToggle = vi.fn();
    render(TestHarness, { mode: "ranges", onCellClick, onCollapsedRangeToggle });
    await tick();

    expect(document.querySelectorAll('.et-bg-range[data-range-kind="business"]').length).toBe(2);
    const blockedCell = document.querySelector('.et-cell[data-column="b"][data-row="1"]') as HTMLElement;
    expect(blockedCell.dataset.disabled).toBe("");
    (blockedCell.querySelector(".et-cell-hit") as HTMLButtonElement).click();
    expect(onCellClick).not.toHaveBeenCalled();

    const nowLine = document.querySelector(".et-now-line") as HTMLElement;
    expect(nowLine.dataset.nowRow).toBe("5");
    expect(nowLine.style.getPropertyValue("--et-now-offset")).toBe("50.0000%");
    expect(document.querySelector(".et-cell--now")).toBeNull();
    expect(document.querySelector('.et-time[data-row="5"]')?.getAttribute("aria-current")).toBe("time");

    expect(document.querySelector('[data-collapsed-range="2:3"]')).not.toBeNull();
    expect(document.querySelector('.et-time[data-row="3"]')).toBeNull();
    expect(document.querySelector(".svelte-collapsed")?.textContent).toBe("Lunch (2)");

    (document.querySelector(".et-collapsed-toggle") as HTMLButtonElement).click();
    await tick();
    expect(onCollapsedRangeToggle).toHaveBeenCalledWith(
      { rowStart: 2, rowEnd: 3, start: 600, end: 660, rowCount: 2, label: "Lunch" },
      true,
    );
    expect(document.querySelector('[data-collapsed-range="2:3"]')).toBeNull();
    expect(document.querySelector('.et-time[data-row="3"]')).not.toBeNull();
  });

  it("supports multi-selection, keyboard shortcuts, batch drag move, overlap refusal, and axe-core", async () => {
    const onItemClick = vi.fn();
    const onSelectionChange = vi.fn();
    const onItemsMove = vi.fn();
    render(TestHarness, { mode: "selection", onItemClick, onSelectionChange, onItemsMove });
    await tick();

    const root = document.querySelector(".et") as HTMLElement;
    expect(root.getAttribute("aria-multiselectable")).toBe("true");
    expect(document.querySelector('.et-card[data-item="m1"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelector('.et-card[data-item="busy"]')?.getAttribute("aria-pressed")).toBe("false");
    expect(document.querySelector('.et-bar[data-item="m1"]')?.classList.contains("et-bar--selected")).toBe(true);
    expect(
      (
        await axe.run(root, {
          rules: { "color-contrast": { enabled: false } },
        })
      ).violations,
    ).toEqual([]);

    const card = (id: string) => document.querySelector<HTMLElement>(`.et-card[data-item="${id}"]`) as HTMLElement;
    const cell = (col: string, row: number) =>
      document.querySelector<HTMLElement>(`.et-cell[data-column="${col}"][data-row="${row}"]`) as HTMLElement;

    // Refused pointer batch drag onto busy slot.
    const m1 = cardCenter("m1");
    const b0 = cellCenter("b", 0);
    m1.el.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        clientX: m1.x,
        clientY: m1.y,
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
        clientX: b0.x,
        clientY: b0.y,
      }),
    );
    await tick();
    expect(document.querySelectorAll(".et-drop")).toHaveLength(2);
    expect(document.querySelector(".et-drop--refused")).not.toBeNull();
    expect(document.querySelector(".et-drop-label")?.textContent).toContain("(2 items)");
    expect(document.querySelector(".et-drop-label")?.textContent).toContain("Overlap detected");
    window.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 0,
        clientX: b0.x,
        clientY: b0.y,
      }),
    );
    await tick();
    expect(onItemsMove).not.toHaveBeenCalled();

    // Valid keyboard batch move: Space -> ArrowDown -> ArrowRight -> Enter.
    card("m1").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{Enter}");
    await tick();
    expect(onItemsMove).toHaveBeenCalledTimes(1);
    expect(card("m1").closest(".et-cell")?.getAttribute("data-column")).toBe("b");
    expect(card("m1").closest(".et-cell")?.getAttribute("data-row")).toBe("1");
    expect(card("m2").closest(".et-cell")?.getAttribute("data-column")).toBe("c");
    expect(card("m2").closest(".et-cell")?.getAttribute("data-row")).toBe("2");

    // Plain click replaces and calls onItemClick; Ctrl+Click toggles without onItemClick; empty cell clears.
    card("busy").click();
    await tick();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(1);
    expect(onItemClick).toHaveBeenCalledTimes(1);

    card("m1").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true, detail: 1 }));
    await tick();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(2);
    expect(onItemClick).toHaveBeenCalledTimes(1);

    cell("c", 0).click();
    await tick();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(0);

    // Ctrl+A selects all, Escape clears, Ctrl+Space toggles focused card, Shift+Enter extends range.
    card("busy").focus();
    await userEvent.keyboard("{Control>}a{/Control}");
    await tick();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(3);
    await userEvent.keyboard("{Escape}");
    await tick();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(0);
    card("busy").focus();
    await userEvent.keyboard("{Control>} {/Control}");
    await tick();
    expect(card("busy").getAttribute("aria-pressed")).toBe("true");
    card("m2").focus();
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await tick();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(3);
  });

  describe("booking features (axe-core)", () => {
    const nested: ColumnDef[] = [
      {
        id: "d1",
        label: "Mon",
        children: [
          { id: "a", label: "Room A" },
          { id: "b", label: "Room B" },
        ],
      },
      {
        id: "d2",
        label: "Tue",
        children: [
          { id: "c", label: "Room A" },
          { id: "d", label: "Room B" },
        ],
      },
    ];
    const items: (TimetableItem & { title: string; groupId?: string })[] = [
      { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1, groupId: "g1" },
      { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2, groupId: "g1" },
      { id: "3", column: "c", start: "23:30", end: "00:30", title: "Night shift" },
    ];
    const base = { items, columns: nested, start: "09:00", end: "12:00", step: 10 } as const;

    it("bufferBefore renders .et-buffer--before", async () => {
      const itemsWithBuffer = [
        {
          id: "1",
          column: "a",
          start: "09:00",
          end: "09:30",
          title: "Kim · Fitting",
          order: 1,
          groupId: "g1",
          bufferBefore: 15,
        },
      ] as const;
      render(ElasticTimetable, {
        items: itemsWithBuffer,
        columns: nested,
        start: "09:00",
        end: "12:00",
        step: 10,
      });
      await tick();
      const root = document.querySelector(".et") as HTMLElement;
      const before = root?.querySelector<HTMLElement>(".et-card-buffer--before");
      expect(before).not.toBeNull();
      expect(before?.textContent).toContain("-15");
    });

    it("bufferAfter renders .et-buffer--after", async () => {
      const itemsWithBuffer = [
        {
          id: "1",
          column: "a",
          start: "09:00",
          end: "09:30",
          title: "Kim · Fitting",
          order: 1,
          groupId: "g1",
          bufferAfter: 10,
        },
      ] as const;
      render(ElasticTimetable, {
        items: itemsWithBuffer,
        columns: nested,
        start: "09:00",
        end: "12:00",
        step: 10,
      });
      await tick();
      const root = document.querySelector(".et") as HTMLElement;
      const after = root?.querySelector<HTMLElement>(".et-card-buffer--after");
      expect(after).not.toBeNull();
      expect(after?.textContent).toContain("+10");
    });

    it("groupId linked highlighting: activeItemId highlights siblings with same groupId", async () => {
      render(ElasticTimetable, {
        items: [
          { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1, groupId: "g1" },
          { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2, groupId: "g1" },
          { id: "3", column: "b", start: "09:00", end: "09:30", title: "Unrelated", order: 3 },
        ],
        columns: nested,
        start: "09:00",
        end: "12:00",
        step: 10,
        activeItemId: "1",
      });
      await tick();
      const root = document.querySelector(".et") as HTMLElement;
      const results = await axe.run(root);
      expect(results.violations).toEqual([]);
      const activeCard = document.querySelector<HTMLElement>('.et-card[data-item="1"]');
      const linkedCard = document.querySelector<HTMLElement>('.et-card[data-item="2"]');
      const unrelatedCard = document.querySelector<HTMLElement>('.et-card[data-item="3"]');
      expect(activeCard?.classList.contains("et-card--linked")).toBe(true);
      expect(linkedCard?.classList.contains("et-card--linked")).toBe(true);
      expect(unrelatedCard?.classList.contains("et-card--linked")).toBe(false);
    });

    it("groupId linked highlighting: hover highlights siblings with same groupId", async () => {
      render(ElasticTimetable, {
        items: [
          { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1, groupId: "g1" },
          { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2, groupId: "g1" },
          { id: "3", column: "b", start: "09:00", end: "09:30", title: "Unrelated", order: 3 },
        ],
        columns: nested,
        start: "09:00",
        end: "12:00",
        step: 10,
        onItemHover: vi.fn(),
      });
      await tick();
      const root = document.querySelector(".et") as HTMLElement;
      const from = document.querySelector<HTMLElement>('.et-card[data-item="1"]')!;
      const rect = from.getBoundingClientRect();
      from.dispatchEvent(
        new PointerEvent("pointerover", {
          bubbles: true,
          pointerType: "mouse",
          clientX: rect.left + rect.width / 2,
          clientY: rect.top + rect.height / 2,
        }),
      );
      await tick();
      const results = await axe.run(root);
      expect(results.violations).toEqual([]);
      const linked2 = document.querySelector<HTMLElement>('.et-card[data-item="2"]');
      const linked3 = document.querySelector<HTMLElement>('.et-card[data-item="3"]');
      expect(linked2?.classList.contains("et-card--linked")).toBe(true);
      expect(linked3?.classList.contains("et-card--linked")).toBe(false);
    });

    it("collapsible column groups: defaultCollapsedGroupIds uncontrolled", async () => {
      const cols: ColumnDef[] = [
        { id: "d1", label: "Mon", collapsible: true, children: [{ id: "a", label: "Room A" }] },
        { id: "d2", label: "Tue", children: [{ id: "b", label: "Room B" }] },
      ];
      render(ElasticTimetable, {
        items: [{ id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim", order: 1 }],
        columns: cols,
        start: "09:00",
        end: "12:00",
        step: 10,
        defaultCollapsedGroupIds: ["d1"],
      });
      await tick();
      const root = document.querySelector(".et") as HTMLElement;
      const results = await axe.run(root);
      expect(results.violations).toEqual([]);
      const toggle = root.querySelector<HTMLElement>(".et-header-collapse-btn")!;
      expect(toggle).not.toBeNull();
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      toggle.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await tick();
      const expanded = root.querySelector<HTMLElement>(".et-header-collapse-btn");
      expect(expanded?.getAttribute("aria-expanded")).toBe("true");
    });

    it("collapsible column groups: controlled collapsedGroupIds + onCollapsedGroupIdsChange", async () => {
      const onChange = vi.fn();
      const cols: ColumnDef[] = [
        { id: "d1", label: "Mon", collapsible: true, children: [{ id: "a", label: "Room A" }] },
      ];
      render(ElasticTimetable, {
        items: [{ id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim", order: 1 }],
        columns: cols,
        start: "09:00",
        end: "12:00",
        step: 10,
        collapsedGroupIds: ["d1"],
        onCollapsedGroupIdsChange: onChange,
      });
      await tick();
      const root = document.querySelector(".et") as HTMLElement;
      const results = await axe.run(root);
      expect(results.violations).toEqual([]);
      const toggle = root.querySelector<HTMLElement>(".et-header-collapse-btn")!;
      expect(toggle).not.toBeNull();
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      toggle.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await tick();
      expect(onChange).toHaveBeenCalledWith([]);
      const collapsed = root.querySelector<HTMLElement>(".et-header-collapse-btn");
      expect(collapsed?.getAttribute("aria-expanded")).toBe("false");
    });

    it("responsive='snap' adds et--snap-columns", async () => {
      render(ElasticTimetable, {
        items,
        columns: nested,
        start: "09:00",
        end: "12:00",
        step: 10,
        responsive: "snap" as const,
      });
      await tick();
      const root = document.querySelector(".et") as HTMLElement;
      const results = await axe.run(root);
      expect(results.violations).toEqual([]);
      expect(root?.classList.contains("et--snap-columns")).toBe(true);
    });

    it("responsive='compact' adds et--snap-columns and et--compact-mobile", async () => {
      render(ElasticTimetable, {
        items,
        columns: nested,
        start: "09:00",
        end: "12:00",
        step: 10,
        responsive: "compact" as const,
      });
      await tick();
      const root = document.querySelector(".et") as HTMLElement;
      const results = await axe.run(root);
      expect(results.violations).toEqual([]);
      expect(root?.classList.contains("et--snap-columns")).toBe(true);
      expect(root?.classList.contains("et--compact-mobile")).toBe(true);
    });
  });

  it("supports pinned start/end columns, columnFooter snippet, header stats, and axe-core", async () => {
    render(TestHarness, { mode: "pinned-columns" });
    await tick();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const root = document.querySelector(".et") as HTMLElement;
    expect(root.getAttribute("aria-rowcount")).toBe("6");
    expect(document.querySelector(".et-footer-label")?.textContent).toBe("Total");
    expect(document.querySelector('[data-footer-summary="c0"]')?.textContent).toBe("1/60m/50%");
    expect(document.querySelector('[data-footer-summary="c4"]')?.textContent).toBe("1/30m/25%");
    expect(
      document.querySelector('.et-header[data-column="c0"]')?.classList.contains("et-col--pinned-start-edge"),
    ).toBe(true);
    expect(document.querySelector('.et-header[data-column="c4"]')?.classList.contains("et-col--pinned-end-edge")).toBe(
      true,
    );
    expect(
      (
        await axe.run(root, {
          rules: { "color-contrast": { enabled: false } },
        })
      ).violations,
    ).toEqual([]);
  });

  it("supports interactive column resize and reorder with axe-core", async () => {
    render(TestHarness, { mode: "column-edit" });
    await tick();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const handle = document.querySelector('[data-et-col-resize="a"]') as HTMLElement;
    const headerA = document.querySelector('.et-header[data-column="a"]') as HTMLElement;
    handle.focus();
    await userEvent.keyboard("{ArrowRight}");
    await tick();
    expect(Math.round(headerA.getBoundingClientRect().width)).toBe(166);

    headerA.focus();
    await userEvent.keyboard("{Alt>}{ArrowRight}{/Alt}");
    await tick();
    expect([...document.querySelectorAll<HTMLElement>(".et-header--leaf")].map((el) => el.dataset.column)).toEqual([
      "p",
      "b",
      "a",
      "c",
    ]);
    expect(
      (
        await axe.run(document.querySelector(".et") as HTMLElement, {
          rules: { "color-contrast": { enabled: false } },
        })
      ).violations,
    ).toEqual([]);
  });

  it("supports aria-posinset/aria-setsize and built-in i18n message presets with axe-core", async () => {
    render(TestHarness, { mode: "a11y-messages" });
    await tick();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const root = document.querySelector(".et") as HTMLElement;
    expect(root.getAttribute("aria-label")).toBe("시간표");
    expect(document.querySelector(".et-corner")?.textContent).toBe("시간");
    expect(document.querySelector(".et-pinned-label")?.textContent).toBe("종일");
    expect(document.querySelector(".et-footer-label")?.textContent).toBe("요약");
    expect(document.querySelector(".et-header-badge")?.getAttribute("title")).toBe("숨겨진 기간 막대 2개");
    expect(document.querySelector(".et-collapsed-toggle")?.textContent).toContain("빈 슬롯 3개");
    expect(document.querySelector('[data-et-col-resize="a"]')?.getAttribute("aria-label")).toBe("Room A 너비 조절");

    const bodyListItems = [
      ...document.querySelectorAll('.et-cell[data-column="a"][data-row="0"] > .et-card-list > [role="listitem"]'),
    ];
    expect(bodyListItems.map((el) => [el.getAttribute("aria-posinset"), el.getAttribute("aria-setsize")])).toEqual([
      ["1", "3"],
      ["2", "3"],
      ["3", "3"],
    ]);
    const pinnedListItems = [
      ...document.querySelectorAll('.et-pinned-cell[data-pinned-column="a"] > .et-card-list > [role="listitem"]'),
    ];
    expect(pinnedListItems.map((el) => [el.getAttribute("aria-posinset"), el.getAttribute("aria-setsize")])).toEqual([
      ["1", "2"],
      ["2", "2"],
    ]);

    const handle = document.querySelector('[data-et-col-resize="a"]') as HTMLElement;
    handle.focus();
    await userEvent.keyboard("{ArrowRight}");
    await tick();
    expect(document.querySelector('[role="status"]')?.textContent).toContain("Room A 너비 166px로 변경됨");

    expect(
      (
        await axe.run(root, {
          rules: { "color-contrast": { enabled: false } },
        })
      ).violations,
    ).toEqual([]);

    await cleanup();
    render(TestHarness, { mode: "a11y-messages-ja" });
    await tick();
    expect(document.querySelector(".et")?.getAttribute("aria-label")).toBe("カスタム");
    expect(document.querySelector(".et-corner")?.textContent).toBe("時刻");
    expect(document.querySelector(".et-pinned-label")?.textContent).toBe("終日");
    expect(document.querySelector(".et-footer-label")?.textContent).toBe("集計");
  });
});

describe("time adapters", () => {
  it("localizes RTL time labels and ranges in Arabic and passes axe-core", async () => {
    const timeAdapter = createIntlTimeAdapter("ar-SA", { numberingSystem: "arab", hourCycle: "h23" });
    const { formatTimeRange } = resolveTimeAdapter(timeAdapter);
    render(TestHarness, {
      timetable: {
        dir: "rtl",
        items: [{ id: "localized", column: "a", start: "09:00", end: "09:30" }],
        columns: columns,
        start: "09:00",
        end: "12:00",
        step: 30,
        collapseEmptyRanges: true,
        messages: arMessages,
        timeAdapter,
      },
    });
    await tick();

    const root = document.querySelector(".et") as HTMLElement;
    expect(root.getAttribute("dir")).toBe("rtl");
    expect(root.getAttribute("aria-label")).toBe("الجدول الزمني");
    expect(root.querySelector(".et-corner")?.textContent?.trim()).toBe("الوقت");
    expect(root.querySelector('.et-time[data-row="0"]')?.textContent?.trim()).toBe("٠٩:٠٠");
    expect(root.querySelector('.et-card[data-item="localized"] .et-sr-only')?.textContent?.trim()).toBe(
      formatTimeRange(540, 570),
    );
    const collapsedTime = formatTimeRange(570, 720);
    expect(root.querySelector(".et-time--collapsed")?.textContent?.trim()).toBe(collapsedTime);
    expect(root.querySelector(".et-collapsed-toggle")?.textContent?.trim()).toBe(
      `${collapsedTime} · الفترات الفارغة: 5`,
    );
    expect((await axe.run(root)).violations).toEqual([]);
  });

  it("uses an injected time adapter for layout, now, accessible names and keyboard moves", async () => {
    const formatTime = (minutes: number) => `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}`;
    const timeAdapter: TimeAdapter = {
      formatTime,
      formatTimeRange: (start, end) => `${formatTime(start)} to ${formatTime(end)}`,
      parseTime: (input) => {
        if (typeof input === "string") {
          const match = /^(\d+)h(\d{2})$/.exec(input);
          if (match) return Number(match[1]) * 60 + Number(match[2]);
        }
        return defaultTimeAdapter.parseTime(input);
      },
    };
    const onItemMove = vi.fn<(event: ItemChangeEvent<TimetableItem>) => void>();
    let handle: ElasticTimetableHandle | undefined;
    render(TestHarness, {
      onHandle: (value: ElasticTimetableHandle | undefined) => {
        handle = value;
      },
      timetable: {
        items: [{ id: "custom", column: "a", start: "9h00", end: "9h30" }],
        columns: columns,
        start: "9h00",
        end: "12h00",
        step: 30,
        now: "9h45",
        nowIndicator: "line",
        backgroundRanges: [{ column: "b", start: "10h00", end: "10h30", kind: "blocked" }],
        onCellClick: () => {},
        onItemMove,
        timeAdapter,
      },
    });
    await tick();

    expect(document.querySelector('.et-time[data-row="0"]')?.textContent?.trim()).toBe("9h00");
    expect(
      document.querySelector('.et-cell[data-column="b"][data-row="0"] .et-cell-hit')?.getAttribute("aria-label"),
    ).toBe("Room B, 9h00");
    const card = document.querySelector(
      '.et-cell[data-column="a"][data-row="0"] .et-card[data-item="custom"]',
    ) as HTMLElement;
    expect(card.querySelector(".et-sr-only")?.textContent?.trim()).toBe("9h00 to 9h30");
    expect(document.querySelector('.et-time[data-row="1"]')?.getAttribute("aria-current")).toBe("time");
    const nowLine = document.querySelector<HTMLElement>(".et-now-line");
    expect(nowLine?.dataset.nowRow).toBe("1");
    expect(nowLine?.style.getPropertyValue("--et-now-offset")).toBe("50.0000%");
    expect(document.querySelector('.et-cell[data-column="b"][data-row="2"]')?.hasAttribute("data-disabled")).toBe(true);
    expect(handle?.scrollToTime("10h30")).toBe(true);
    expect(handle?.scrollToNow()).toBe(true);

    card.focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(() => document.querySelector(".et-drop-label")?.textContent?.trim()).toBe("9h30 to 10h00");
    expect(document.querySelector('[role="status"]')?.textContent).toContain("9h30 to 10h00");
    await userEvent.keyboard("{Enter}");
    expect(onItemMove).toHaveBeenCalledWith(expect.objectContaining({ start: 570, end: 600, via: "keyboard" }));
  });
});

describe("adapter regressions", () => {
  const base = { items: [], columns: [{ id: "a", label: "Room A" }], start: "09:00", end: "10:00", step: 10 };

  it("checks disabled carry-over cells when moving a booking within a collapsed group", async () => {
    const onItemMove = vi.fn();
    render(ElasticTimetable, {
      columns: [
        { id: "group", label: "First day", collapsible: true, children: [{ id: "a", label: "Room A" }] },
        { id: "b", label: "Second day" },
      ],
      defaultCollapsedGroupIds: ["group"],
      items: [{ id: "late", column: "a", start: "23:00", end: "23:45" }],
      start: "00:00",
      end: "24:00",
      step: 30,
      virtualize: false,
      nextDayColumn: (id: string) => (id === "group" ? "b" : undefined),
      backgroundRanges: [{ start: "00:00", end: "00:30", column: "b", disabled: true, reason: "Room closed" }],
      onItemMove,
    });
    await tick();
    const card = document.querySelector<HTMLElement>('.et-cell[data-column="group"] [data-item="late"]');
    expect(card).not.toBeNull();
    card?.focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("First day, 23:30–00:15, not allowed: Room closed");
    await userEvent.keyboard("{Enter}");
    expect(onItemMove).not.toHaveBeenCalled();
  });

  it.each(["keyboard", "click"])("restores focus after expanding an empty range using %s", async (input) => {
    render(ElasticTimetable, {
      ...base,
      items: [{ id: "first", column: "a", start: "09:00", end: "09:10" }],
      collapseEmptyRanges: true,
      virtualize: true,
      ...(input === "click" ? { onRangeSelect: vi.fn() } : {}),
    });
    await tick();
    const toggle = document.querySelector<HTMLButtonElement>(".et-collapsed-toggle");
    expect(toggle).not.toBeNull();
    if (input === "keyboard") {
      toggle?.focus();
      await userEvent.keyboard("{Enter}");
    } else {
      await page.getByRole("button").click();
    }
    const destination =
      input === "keyboard"
        ? page.getByRole("rowheader", { name: "09:10", exact: true })
        : document.querySelector<HTMLElement>('.et-cell[data-row="1"][data-column="a"]');
    await expect.element(destination).toHaveFocus();
  });

  it("announces range-only selection start, updates, refusal and completion", async () => {
    const onRangeSelect = vi.fn();
    render(ElasticTimetable, {
      ...base,
      onRangeSelect,
      backgroundRanges: [{ start: "09:30", end: "09:40", disabled: true, reason: "Room closed" }],
    });
    await tick();
    const status = page.getByRole("status");
    await expect.element(status).toHaveAttribute("aria-live", "polite");
    const cell = document.querySelector<HTMLElement>('.et-cell[data-row="0"][data-column="a"]');
    expect(cell).not.toBeNull();
    cell?.focus();
    await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
    await expect.element(status).toHaveTextContent("Range selection started for 09:00–09:20.");
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(status).toHaveTextContent("Range updated to 09:00–09:30.");
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(status).toHaveTextContent("Range selection unavailable. Room closed");
    await userEvent.keyboard("{Enter}");
    expect(onRangeSelect).not.toHaveBeenCalled();
    await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
    await userEvent.keyboard("{Enter}");
    await expect.element(status).toHaveTextContent("Range selected for 09:00–09:20.");
    expect(onRangeSelect).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ start: 540, end: 560 }));
  });

  it.each([false, true])("resolves parseTime with adapter parser present=%s", async (hasAdapterParser) => {
    const parseTime = (input: TimeInput) => (input === "09:00" ? 550 : toMinutes(input));
    const timeAdapter = {
      formatTime: (minutes: number) => `t${minutes}`,
      ...(hasAdapterParser ? { parseTime: toMinutes } : {}),
    };
    render(ElasticTimetable, {
      ...base,
      start: "08:50",
      items: [{ id: "custom", column: "a", start: "09:00", end: "09:30" }],
      now: "09:00",
      parseTime,
      timeAdapter,
    });
    await tick();
    const expectedMinutes = hasAdapterParser ? 540 : 550;
    const card = document.querySelector<HTMLElement>('.et-card[data-item="custom"]');
    expect(card?.textContent).toContain(`t${expectedMinutes}–t570`);
    expect(card?.closest(".et-row")?.querySelector('[aria-current="time"]')?.textContent).toBe(`t${expectedMinutes}`);
  });

  it("announces buffers and highlights body reservations from pinned-card hover and focus", async () => {
    render(ElasticTimetable, {
      ...base,
      items: [
        { id: "body", column: "a", groupId: "linked", start: "09:00", end: "09:10", bufferBefore: 5, bufferAfter: 10 },
      ],
      pinnedTopItems: [{ id: "pinned", column: "a", groupId: "linked" }],
      onPinnedTopItemClick: vi.fn(),
    });
    await tick();
    const pinned = document.querySelector<HTMLElement>('.et-card[data-pinned-item="pinned"]');
    const bodyCard = document.querySelector('.et-card[data-item="body"]');
    const accessibleText = bodyCard?.querySelector(".et-sr-only")?.textContent;
    expect(accessibleText).toContain("5 minutes of buffer before");
    expect(accessibleText).toContain("10 minutes of buffer after");
    expect(pinned).not.toBeNull();
    pinned?.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
    await expect.poll(() => bodyCard?.getAttribute("data-group-linked")).toBe("true");
    pinned?.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, pointerType: "mouse" }));
    await expect.poll(() => bodyCard?.getAttribute("data-group-linked")).toBeNull();
    pinned?.focus();
    await expect.poll(() => bodyCard?.getAttribute("data-group-linked")).toBe("true");
  });

  it("rejects unsafe column width declarations in serialized styles", async () => {
    render(ElasticTimetable, {
      ...base,
      columns: [
        { id: "a", label: "Room A", width: "50px; --injected: 1" },
        { id: "b", label: "Room B", minWidth: "60px}" },
        { id: "c", label: "Room C", width: "70px{" },
        { id: "d", label: "Room D", width: 120 },
      ],
    });
    await tick();
    const root = document.querySelector<HTMLElement>(".et");
    expect(root?.style.gridTemplateColumns).toContain("120px");
    expect(root?.getAttribute("style")).not.toMatch(/--injected|60px}|70px\{/);
  });
});

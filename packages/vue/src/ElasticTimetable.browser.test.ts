import {
  applyColumnReorder,
  applyColumnResize,
  applyItemReorder,
  applyItemsMove,
  applyPinnedTopMove,
  type BatchItemMoveEvent,
  type CardPlacement,
  type ColumnDef,
  type ElasticTimetableHandle,
  type ExternalDropEvent,
  findOverlappingItems,
  type ItemChangeEvent,
  type ItemReorderEvent,
  jaMessages,
  koMessages,
  type PinnedTopItem,
  type PinnedTopMoveEvent,
  type RangeSelectEvent,
  type RenderPinnedTopItemContext,
  type TimeInput,
  type TimetableItem,
  toMinutes,
} from "@blueheart0/elastic-timetable";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-vue";
import { defineComponent, h, nextTick, ref } from "vue";
import {
  arMessages,
  createIntlTimeAdapter,
  defaultTimeAdapter,
  ElasticTimetable,
  resolveTimeAdapter,
  type TimeAdapter,
} from "./index.js";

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
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, el, rect: r };
}

async function pointerDrag(
  target: Element,
  from: { x: number; y: number },
  to: { x: number; y: number },
  opts: { pointerType?: string; steps?: number } = {},
) {
  const pointerType = opts.pointerType ?? "mouse";
  const steps = opts.steps ?? 4;
  const base = { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0, pointerType };
  target.dispatchEvent(new PointerEvent("pointerdown", { ...base, buttons: 1, clientX: from.x, clientY: from.y }));
  for (let i = 1; i <= steps; i++) {
    const x = from.x + ((to.x - from.x) * i) / steps;
    const y = from.y + ((to.y - from.y) * i) / steps;
    window.dispatchEvent(new PointerEvent("pointermove", { ...base, buttons: 1, clientX: x, clientY: y }));
    await nextFrame();
  }
  window.dispatchEvent(new PointerEvent("pointerup", { ...base, buttons: 0, clientX: to.x, clientY: to.y }));
  await nextTick();
}

afterEach(() => cleanup());

describe("Vue ElasticTimetable in Chromium", () => {
  it("renders start/repeat modes, nested headers, custom column widths, maxBarLanes, now, and scoped slots", async () => {
    const nested: ColumnDef[] = [
      {
        id: "d1",
        label: "Day 1",
        children: [
          { id: "a", label: "Room A", width: 220 },
          { id: "b", label: "Room B", minWidth: 160 },
        ],
      },
    ];
    const nestedItems: Booking[] = [
      { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim" },
      { id: "2", column: "a", start: "09:00", end: "09:30", title: "Park" },
    ];
    render(ElasticTimetable, {
      props: {
        items: nestedItems,
        columns: nested,
        start: "09:00",
        end: "10:00",
        step: 10,
        mode: "start",
        maxBarLanes: 1,
        now: "09:15",
        itemClassName: (item: TimetableItem) => `item-${item.id}`,
        cellClassName: (cell: { row: number }) => (cell.row === 0 ? "first-row" : undefined),
        isCellDisabled: (cell: { column: string; row: number }) => cell.column === "b" && cell.row === 2,
        "aria-label": "Studio schedule",
        class: "custom-table",
        style: { "--et-card-radius": "10px" },
      },
      slots: {
        item: ({ item, placement }: { item: TimetableItem; placement: CardPlacement }) =>
          h("span", { class: "slot-item" }, `${(item as Booking).title}#${placement.line}`),
        time: ({ row }: { row: { start: number } }) => h("span", { class: "slot-time" }, `T${row.start}`),
        "column-header": ({ cell }: { cell: { label: string } }) => h("span", { class: "slot-hdr" }, `[${cell.label}]`),
      },
    });
    await nextTick();

    const root = document.querySelector(".et") as HTMLElement;
    expect(root.getAttribute("role")).toBe("table");
    expect(root.getAttribute("aria-label")).toBe("Studio schedule");
    expect(root.classList.contains("custom-table")).toBe(true);
    expect(document.querySelector(".et-header--group")?.textContent).toBe("[Day 1]");
    expect(document.querySelectorAll(".slot-item")).toHaveLength(2);
    expect(document.querySelector(".slot-time")?.textContent).toBe("T540");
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
      props: {
        items: sampleItems(),
        columns,
        start: "09:00",
        end: "10:00",
        step: 10,
        isCellDisabled: (cell: { column: string; row: number }) => cell.column === "b" && cell.row === 0,
        onItemClick,
        onCellClick,
        onItemContextMenu,
      },
    });
    await nextTick();

    expect(document.querySelector(".et")?.getAttribute("role")).toBe("grid");
    const card = document.querySelector('.et-card[data-item="1"]') as HTMLButtonElement;
    card.click();
    expect(onItemClick).toHaveBeenCalledTimes(1);

    const enabledCell = document.querySelector(
      '.et-cell[data-column="b"][data-row="2"] .et-cell-hit',
    ) as HTMLButtonElement;
    enabledCell.click();
    expect(onCellClick).toHaveBeenCalledTimes(1);

    const disabledCell = document.querySelector(
      '.et-cell[data-column="b"][data-row="0"] .et-cell-hit',
    ) as HTMLButtonElement;
    disabledCell.click();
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
      props: {
        items: dragItems,
        columns,
        start: "09:00",
        end: "10:00",
        step: 10,
        resizeEdges: "both",
        onItemMove,
        onItemResize,
        canDropItem: (e: ItemChangeEvent<TimetableItem>) => (e.column === "b" && e.start === 540 ? "Room busy" : true),
      },
    });
    await nextTick();

    const from = cardCenter("1");
    const refused = cellCenter("b", 0);
    // Drag over refused cell and check preview reason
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
    await nextTick();
    expect(document.querySelector(".et-drop-reason")?.textContent).toContain("Room busy");

    // Release outside the table -> cancel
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
    await nextTick();
    expect(onItemMove).not.toHaveBeenCalled();

    // Valid move to B 09:20
    const target = cellCenter("b", 2);
    await pointerDrag(from.el, from, target);
    expect(onItemMove).toHaveBeenCalledTimes(1);
    expect(onItemMove.mock.calls[0]?.[0]).toMatchObject({ column: "b", start: 560, end: 580, kind: "move" });

    // Resize end handle down one row
    const endHandle = document.querySelector(".et-resize-handle--end") as HTMLElement;
    const endRect = endHandle.getBoundingClientRect();
    const row3 = cellCenter("a", 3);
    await pointerDrag(endHandle, { x: endRect.left + endRect.width / 2, y: endRect.top + endRect.height / 2 }, row3);
    expect(onItemResize).toHaveBeenCalledTimes(1);
    expect(onItemResize.mock.calls[0]?.[0]).toMatchObject({ kind: "resize", edge: "end", start: 550, end: 580 });

    // Resize start handle up one row
    const startHandle = document.querySelector(".et-resize-handle--start") as HTMLElement;
    const startRect = startHandle.getBoundingClientRect();
    const row0 = cellCenter("a", 0);
    await pointerDrag(
      startHandle,
      { x: startRect.left + startRect.width / 2, y: startRect.top + startRect.height / 2 },
      row0,
    );
    expect(onItemResize).toHaveBeenCalledTimes(2);
    expect(onItemResize.mock.calls[1]?.[0]).toMatchObject({ kind: "resize", edge: "start", start: 540, end: 570 });
  });

  it("supports keyboard navigation, keyboard move/resize with focus restoration, range select, and external drop", async () => {
    const items = ref<Booking[]>([{ id: "1", column: "a", start: "09:10", end: "09:20", title: "Alpha" }]);
    const onRangeSelect = vi.fn();
    const onExternalDrop = vi.fn();
    const tableRef = ref<ElasticTimetableHandle | null>(null);

    const App = defineComponent({
      setup: () => () =>
        h(ElasticTimetable, {
          ref: tableRef,
          items: items.value,
          columns,
          start: "09:00",
          end: "10:00",
          step: 10,
          resizeEdges: "both",
          onItemMove: (e: ItemChangeEvent<TimetableItem>) => {
            items.value = items.value.map((it) =>
              it.id === e.item.id ? { ...it, column: e.column, start: e.start, end: e.end } : it,
            );
          },
          onItemResize: (e: ItemChangeEvent<TimetableItem>) => {
            items.value = items.value.map((it) => (it.id === e.item.id ? { ...it, start: e.start, end: e.end } : it));
          },
          onRangeSelect: (e: RangeSelectEvent) => onRangeSelect(e),
          onExternalDrop: (e: ExternalDropEvent) => onExternalDrop(e),
          externalDropDuration: 20,
        }),
    });

    render(App);
    await nextTick();

    // Imperative focusItem
    expect(tableRef.value?.focusItem("1")).toBe(true);
    await nextTick();
    expect((document.activeElement as HTMLElement)?.dataset.item).toBe("1");

    // Keyboard move right -> B, down -> 09:20, Enter to commit
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowRight}{ArrowDown}{Enter}");
    await nextTick();
    await nextTick();
    expect(items.value[0]).toMatchObject({ column: "b", start: 560, end: 570 });
    expect((document.activeElement as HTMLElement)?.dataset.item).toBe("1");

    // Keyboard range select on empty cell A row 0
    const emptyA0 = document.querySelector('.et-cell[data-column="a"][data-row="0"]') as HTMLElement;
    emptyA0.focus();
    await nextTick();
    await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}{Enter}");
    await nextTick();
    expect(onRangeSelect).toHaveBeenCalledTimes(1);
    expect(onRangeSelect.mock.calls[0]?.[0]).toMatchObject({ column: "a", startRow: 0, endRow: 1, via: "keyboard" });

    // External HTML5 drag & drop on cell A row 3
    const cellA3 = document.querySelector('.et-cell[data-column="a"][data-row="3"]') as HTMLElement;
    const dt = new DataTransfer();
    dt.setData("text/plain", "walk-in");
    cellA3.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
    await nextTick();
    expect(document.querySelector(".et-drop-label")?.textContent).toContain("09:30–09:50");
    cellA3.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
    await nextTick();
    expect(onExternalDrop).toHaveBeenCalledTimes(1);
    expect(onExternalDrop.mock.calls[0]?.[0]).toMatchObject({ column: "a", row: 3, start: 570, end: 590 });

    // Pointer dragleave clears preview
    cellA3.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
    await nextTick();
    document
      .querySelector(".et")
      ?.dispatchEvent(new DragEvent("dragleave", { bubbles: true, cancelable: true, relatedTarget: document.body }));
    await nextTick();
    expect(document.querySelector(".et-drop")).toBeNull();
  });

  it("supports virtualized tables, find-in-page placeholders, and imperative scroll methods", async () => {
    const tableRef = ref<ElasticTimetableHandle | null>(null);
    const virtualize = ref(true);
    const bigCols: ColumnDef[] = Array.from({ length: 12 }, (_, i) => ({ id: `c${i}`, label: `Col ${i}` }));
    const bigItems: Booking[] = [
      { id: "far", column: "c10", start: "16:00", end: "16:10", title: "FarNeedle" },
      { id: "near", column: "c0", start: "09:00", end: "09:10", title: "NearItem" },
    ];
    render({
      setup: () => () =>
        h("div", { style: { width: "600px", height: "400px", overflow: "auto" } }, [
          h(ElasticTimetable, {
            ref: tableRef,
            items: bigItems,
            columns: bigCols,
            start: "09:00",
            end: "18:00",
            step: 10,
            now: "12:00",
            virtualize: virtualize.value,
            findInPage: true,
          }),
        ]),
    });
    await nextTick();
    await wait(50);

    expect(document.querySelector(".et")?.classList.contains("et--virtual")).toBe(true);
    expect(document.querySelectorAll(".et-find").length).toBeGreaterThan(0);
    expect(document.body.textContent).toContain("FarNeedle");

    // Exercise beforematch reveal path on a hidden .et-find placeholder
    document.querySelector(".et-find")?.dispatchEvent(new Event("beforematch", { bubbles: true }));
    await nextTick();

    // Toggle virtualize off and back on to exercise watch(virtual, ...)
    virtualize.value = false;
    await nextTick();
    expect(document.querySelector(".et")?.classList.contains("et--virtual")).toBe(false);
    virtualize.value = true;
    await nextTick();
    await wait(50);

    expect(tableRef.value?.scrollToNow()).toBe(true);
    expect(tableRef.value?.scrollToTime("16:00")).toBe(true);
    expect(tableRef.value?.scrollToColumn("c10")).toBe(true);
    expect(tableRef.value?.scrollToTime("23:00")).toBe(false);
    expect(tableRef.value?.scrollToColumn("missing")).toBe(false);
    await wait(50);
    expect(document.querySelector('.et-card[data-item="far"]')).not.toBeNull();
  });

  it("supports RTL direction, dark theme presets, and passes axe-core accessibility checks", async () => {
    await page.viewport(1280, 900);
    render({
      setup: () => () =>
        h("main", { dir: "rtl", class: "et-theme-astryx-neutral et--dark" }, [
          h(ElasticTimetable, {
            items: sampleItems(),
            columns,
            start: "09:00",
            end: "10:00",
            step: 10,
            now: "09:10",
            onItemClick: () => {},
            onItemMove: () => {},
            onItemResize: () => {},
            onCellClick: () => {},
            isCellDisabled: (cell: { column: string; row: number }) => cell.column === "b" && cell.row === 2,
          }),
        ]),
    });
    await nextTick();

    const results = await axe.run(document.body);
    expect(results.violations).toEqual([]);
  });

  it("covers pointer range select, refused external drops, arrow navigation, repeat mode, and render* fallback props", async () => {
    const onRangeSelect = vi.fn();
    const onExternalDrop = vi.fn();
    const onItemClick = vi.fn();
    const onItemContextMenu = vi.fn();
    const tableRef = ref<ElasticTimetableHandle | null>(null);
    const items = ref<Booking[]>([
      { id: "1", column: "a", start: "09:00", end: "09:20", title: "Alpha" },
      { id: "2", column: "a", start: "09:00", end: "09:10", title: "Beta" },
    ]);
    const findInPage = ref(true);

    const App = defineComponent({
      setup: () => () =>
        h(ElasticTimetable, {
          ref: tableRef,
          items: items.value,
          columns,
          start: "09:00",
          end: "10:00",
          step: 10,
          mode: "repeat",
          findInPage: findInPage.value,
          renderItem: ({ item }: { item: TimetableItem }) => `R:${(item as Booking).title}`,
          renderTime: (row: { start: number }) => `T${row.start}`,
          renderColumnHeader: (cell: { label: string }) => `H:${cell.label}`,
          isCellDisabled: (cell: { column: string; row: number }) => cell.column === "b" && cell.row === 4,
          canDropExternal: (e: ExternalDropEvent) => (e.column === "b" && e.row === 2 ? "Blocked slot" : true),
          canSelectRange: (e: RangeSelectEvent) => (e.column === "b" && e.endRow >= 3 ? "Lunch" : true),
          onRangeSelect,
          onExternalDrop,
          onItemClick,
          onItemContextMenu,
          onItemMove: () => {},
          onCellClick: () => {},
        }),
    });

    render(App);
    await nextTick();

    // Verify render* fallback props and missing focusItem
    expect(document.querySelector(".et-header--leaf")?.textContent).toBe("H:Room A");
    expect(document.querySelector(".et-time")?.textContent).toBe("T540");
    expect(document.querySelector('.et-card[data-item="1"]')?.textContent).toContain("R:Alpha");
    expect(tableRef.value?.focusItem("missing")).toBe(false);

    // Arrow key navigation & ContextMenu key on card
    const card1 = document.querySelector('.et-card[data-item="1"]') as HTMLElement;
    const dragStartEvent = new Event("dragstart", { bubbles: true, cancelable: true });
    card1.dispatchEvent(dragStartEvent);
    expect(dragStartEvent.defaultPrevented).toBe(true);

    card1.focus();
    await nextTick();
    await userEvent.keyboard("{ArrowRight}{ArrowDown}{ArrowLeft}{ArrowUp}");
    await nextTick();
    card1.focus();
    card1.dispatchEvent(new KeyboardEvent("keydown", { key: "ContextMenu", bubbles: true, cancelable: true }));
    expect(onItemContextMenu).toHaveBeenCalledTimes(1);
    card1.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));
    expect(onItemContextMenu).toHaveBeenCalledTimes(1); // suppressed right after keyboard context key
    await wait(120);
    card1.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));
    expect(onItemContextMenu).toHaveBeenCalledTimes(2);
    // Context menu on header (not a card) does nothing
    document
      .querySelector(".et-header")
      ?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    expect(onItemContextMenu).toHaveBeenCalledTimes(2);

    // Pointer range select (valid on B0 -> B1)
    const b0 = cellCenter("b", 0);
    const b1 = cellCenter("b", 1);
    await pointerDrag(b0.el, b0, b1);
    expect(onRangeSelect).toHaveBeenCalledTimes(1);
    expect(onRangeSelect.mock.calls[0]?.[0]).toMatchObject({ column: "b", startRow: 0, endRow: 1, via: "pointer" });
    // Post-drag click is suppressed by capture handler
    card1.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(onItemClick).toHaveBeenCalledTimes(0);

    // Pointer range select refused (B2 -> B3 hits disabled/refused guard)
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
    await nextTick();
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
    await nextTick();
    expect(onRangeSelect).toHaveBeenCalledTimes(1);

    // External drop refused by canDropExternal
    const dt = new DataTransfer();
    dt.setData("text/plain", "ext");
    b2.el.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
    await nextTick();
    expect(document.querySelector(".et-drop--refused")).not.toBeNull();
    expect(document.querySelector(".et-drop-reason")?.textContent).toContain("Blocked slot");
    b2.el.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
    await nextTick();
    expect(onExternalDrop).not.toHaveBeenCalled();

    // Dragover outside cells clears preview
    document
      .querySelector(".et-header")
      ?.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
    await nextTick();
    expect(document.querySelector(".et-drop")).toBeNull();

    // Toggle findInPage & click header safely
    findInPage.value = false;
    await nextTick();
    expect(onItemClick).toHaveBeenCalledTimes(0);
  });

  it("handles overnight carried-over segments and virtual container scrolling", async () => {
    const overnightCols: ColumnDef[] = [
      { id: "d1", label: "Day 1" },
      { id: "d2", label: "Day 2" },
    ];
    const overnightItems: Booking[] = [{ id: "ov", column: "d1", start: "20:00", end: "02:00", title: "Night shift" }];
    render(ElasticTimetable, {
      props: {
        items: overnightItems,
        columns: overnightCols,
        start: "00:00",
        end: "24:00",
        step: 120,
        mode: "start",
        nextDayColumn: (id: string) => (id === "d1" ? "d2" : undefined),
        onItemMove: () => {},
        onItemResize: () => {},
      },
    });
    await nextTick();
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
    await nextTick();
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
    await nextTick();
  });

  it("supports same-cell pointer and keyboard reordering with refusal reasons and axe-core", async () => {
    const items = ref<Booking[]>([
      { id: "r1", column: "a", start: "09:00", end: "09:30", order: 0, title: "First" },
      { id: "r2", column: "a", start: "09:00", end: "09:30", order: 1, title: "Second" },
      { id: "r3", column: "a", start: "09:00", end: "09:30", order: 2, title: "Third" },
    ]);
    const cardIds = () =>
      [...document.querySelectorAll<HTMLElement>('.et-cell[data-column="a"][data-row="0"] .et-card')].map(
        (el) => el.dataset.item,
      );

    const App = defineComponent({
      setup: () => () =>
        h(ElasticTimetable, {
          items: items.value,
          columns,
          start: "09:00",
          end: "10:00",
          step: 30,
          onItemMove: () => {},
          onItemReorder: (e: ItemReorderEvent<TimetableItem>) => {
            items.value = applyItemReorder(items.value, e) as Booking[];
          },
          canReorderItem: (e: ItemReorderEvent<TimetableItem>) =>
            e.toIndex === 0 && e.item.id === "r3" ? "Pinned top" : true,
        }),
    });

    render(App);
    await nextTick();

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
    await nextTick();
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
    await nextTick();
    expect(cardIds()).toEqual(["r2", "r3", "r1"]);

    const r3El = document.querySelector('.et-card[data-item="r3"]') as HTMLElement;
    r3El.focus();
    await nextTick();
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    await nextTick();
    expect(cardIds()).toEqual(["r2", "r3", "r1"]);
    expect(document.querySelector('[role="status"]')?.textContent).toContain("Pinned top");

    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await nextTick();
    await nextTick();
    expect(cardIds()).toEqual(["r2", "r1", "r3"]);
    expect((document.activeElement as HTMLElement)?.dataset.item).toBe("r3");
  });

  it("supports highlight sync, bar hover, activeItemId, hiddenBars header meta/badge, and fine-grained callbacks", async () => {
    const hover = vi.fn();
    const itemDbl = vi.fn();
    const cellDbl = vi.fn();
    const hdrClick = vi.fn();
    const activeId = ref<string | null>("1");
    const busy = ref<Booking[]>([
      { id: "1", column: "a", start: "09:00", end: "09:50", title: "One" },
      { id: "2", column: "a", start: "09:00", end: "09:50", title: "Two" },
      { id: "3", column: "a", start: "09:10", end: "09:50", title: "Three" },
      { id: "4", column: "b", start: "09:00", end: "09:30", title: "Four" },
    ]);
    const nested = [
      {
        id: "d1",
        label: "Day 1",
        children: [
          { id: "a", label: "Room A" },
          { id: "b", label: "Room B" },
        ],
      },
    ];
    const App = defineComponent({
      setup: () => () =>
        h("main", [
          h(ElasticTimetable, {
            items: busy.value,
            columns: nested,
            start: "09:00",
            end: "10:00",
            step: 10,
            maxBarLanes: 1,
            activeItemId: activeId.value,
            isCellDisabled: (cell) => cell.column === "b" && cell.row === 3,
            onItemHover: hover,
            onItemDoubleClick: itemDbl,
            onCellDoubleClick: cellDbl,
            onHeaderClick: hdrClick,
            onItemResize: () => {},
          }),
        ]),
    });

    render(App);
    await nextTick();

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
    await nextTick();
    expect(document.querySelector('.et-card[data-item="1"]')?.classList.contains("et-card--linked")).toBe(true);
    expect(hover).toHaveBeenCalledTimes(1);
    expect(hover.mock.calls[0]?.[0]?.id).toBe("1");

    // Moving from bar to its card keeps hover without emitting null in between.
    bar.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, pointerType: "mouse", relatedTarget: card }));
    card.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
    await nextTick();
    expect(hover).toHaveBeenCalledTimes(1);

    // Touch pointerleave is ignored; mouse pointerleave clears hover state.
    root.dispatchEvent(new PointerEvent("pointerleave", { bubbles: false, pointerType: "touch" }));
    expect(hover).toHaveBeenCalledTimes(1);
    root.dispatchEvent(new PointerEvent("pointerleave", { bubbles: false, pointerType: "mouse" }));
    await nextTick();
    expect(hover).toHaveBeenLastCalledWith(null, null);

    card.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
    await nextTick();
    bar.dispatchEvent(
      new PointerEvent("pointerout", { bubbles: true, pointerType: "mouse", relatedTarget: document.body }),
    );
    await nextTick();
    expect(hover).toHaveBeenLastCalledWith(null, null);

    card.focus();
    await nextTick();
    expect(document.querySelector('.et-bar[data-item="1"]')?.classList.contains("et-bar--linked")).toBe(true);
    (card.querySelector("[data-et-resize]") as HTMLElement).dispatchEvent(
      new MouseEvent("dblclick", { bubbles: true }),
    );
    expect(itemDbl).not.toHaveBeenCalled();
    card.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, detail: 2 }));
    expect(itemDbl).toHaveBeenCalledTimes(1);

    card.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: document.body }));
    await nextTick();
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

    // Removing the hovered/focused item clears stale highlight and emits (null, null).
    card.focus();
    card.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
    await nextTick();
    busy.value = busy.value.filter((it) => it.id !== "1");
    await nextTick();
    expect(hover).toHaveBeenLastCalledWith(null, null);
    expect(document.querySelectorAll(".et-bar--linked")).toHaveLength(0);
  });

  it("passes meta to Vue #column-header scoped slot", async () => {
    const busy: Booking[] = [
      { id: "1", column: "a", start: "09:00", end: "09:40", title: "One" },
      { id: "2", column: "a", start: "09:00", end: "09:40", title: "Two" },
    ];
    render(
      defineComponent({
        setup: () => () =>
          h(
            ElasticTimetable,
            { items: busy, columns, start: "09:00", end: "10:00", step: 10, maxBarLanes: 1 },
            {
              "column-header": ({
                cell,
                meta,
              }: {
                cell: { label: string };
                meta: { hiddenBars: number; itemCount: number };
              }) => [h("span", { class: "vue-meta" }, `${cell.label}:${meta.itemCount}:${meta.hiddenBars}`)],
            },
          ),
      }),
    );
    await nextTick();
    expect(document.querySelector('.et-header[data-column="a"] .vue-meta')?.textContent).toBe("Room A:2:1");
    expect(document.querySelector('.et-header[data-column="b"] .vue-meta')?.textContent).toBe("Room B:0:0");
  });

  it("supports pinnedTopItems bidirectional pointer/keyboard drag, refusal reasons, and axe-core", async () => {
    const bodyItems = ref<Booking[]>([{ id: "b1", column: "a", start: "09:00", end: "09:20", title: "Booked" }]);
    const pinned = ref<QueueItem[]>([
      { id: "q1", column: "a", order: 0, duration: 20, title: "Queue 1" },
      { id: "q2", column: "a", order: 1, duration: 20, title: "Queue 2" },
      { id: "q3", column: "b", order: 0, duration: 20, title: "Queue B" },
    ]);
    interface QueueItem extends PinnedTopItem {
      readonly title: string;
    }
    const pinnedIds = (col: string) =>
      [...document.querySelectorAll<HTMLElement>(`.et-pinned-cell[data-pinned-column="${col}"] .et-pinned-card`)].map(
        (el) => el.dataset.pinnedItem,
      );

    render(
      defineComponent({
        setup: () => () =>
          h(ElasticTimetable, {
            items: bodyItems.value,
            columns,
            pinnedTopItems: pinned.value,
            pinnedTopLabel: "Queue",
            start: "09:00",
            end: "10:00",
            step: 10,
            onItemMove: (e: ItemChangeEvent<TimetableItem>) => {
              bodyItems.value = bodyItems.value.map((it) =>
                it.id === e.item.id ? { ...it, column: e.column, start: e.start, end: e.end } : it,
              );
            },
            onItemMoveToPinnedTop: (e) => {
              const moved = e.item as Booking;
              bodyItems.value = bodyItems.value.filter((it) => it.id !== moved.id);
              pinned.value = [...pinned.value, { id: moved.id, column: e.column, title: moved.title, duration: 20 }];
            },
            canMoveToPinnedTop: (e) => (e.column === "a" ? "Band full" : true),
            onPinnedTopItemSchedule: (e) => {
              const scheduled = e.item as QueueItem;
              pinned.value = pinned.value.filter((it) => it.id !== scheduled.id);
              bodyItems.value = [
                ...bodyItems.value,
                { id: scheduled.id, column: e.column, start: e.start, end: e.end, title: scheduled.title },
              ];
            },
            canScheduleFromPinnedTop: (e) => (e.column === "b" && e.row === 2 ? "Lunch" : true),
            onPinnedTopItemMove: (e: PinnedTopMoveEvent<PinnedTopItem>) => {
              pinned.value = applyPinnedTopMove(pinned.value, e) as QueueItem[];
            },
            canMovePinnedTopItem: (e) =>
              e.item.id === "q1" && e.toIndex === 0 && e.column === "a" ? "VIP pinned" : true,
          }),
      }),
    );
    await nextTick();

    expect(document.querySelector(".et")?.getAttribute("role")).toBe("grid");
    expect(
      (
        await axe.run(document.querySelector(".et") as HTMLElement, {
          rules: { "color-contrast": { enabled: false } },
        })
      ).violations,
    ).toEqual([]);

    // Same-column pointer reorder q1 -> below q2.
    const q1 = document.querySelector('.et-pinned-card[data-pinned-item="q1"]') as HTMLElement;
    const q2 = document.querySelector('.et-pinned-card[data-pinned-item="q2"]') as HTMLElement;
    const q1Rect = q1.getBoundingClientRect();
    const q2Rect = q2.getBoundingClientRect();
    q1.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        pointerType: "mouse",
        clientX: q1Rect.left + q1Rect.width / 2,
        clientY: q1Rect.top + q1Rect.height / 2,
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
        clientX: q1Rect.left + q1Rect.width / 2,
        clientY: q2Rect.bottom - 1,
      }),
    );
    await nextTick();
    expect(document.querySelector(".et-drop-line")).not.toBeNull();
    window.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 0,
        pointerType: "mouse",
        clientX: q1Rect.left + q1Rect.width / 2,
        clientY: q2Rect.bottom - 1,
      }),
    );
    await nextTick();
    expect(pinnedIds("a")).toEqual(["q2", "q1"]);

    // Drag q1 (now index 1) above q2 to render .et-drop-line--refused with "VIP pinned".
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
    await nextTick();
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
    await nextTick();
    expect(pinnedIds("a")).toEqual(["q2", "q1"]);

    // Alt+ArrowUp on q2 (already index 0) reports no change; Alt+ArrowUp on q1 (index 1) is refused with reason.
    const q2Focus = document.querySelector('.et-pinned-card[data-pinned-item="q2"]') as HTMLElement;
    q2Focus.focus();
    await nextTick();
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    await nextTick();
    expect(document.querySelector('[role="status"]')?.textContent).toContain("no change");

    const q1Focus = document.querySelector('.et-pinned-card[data-pinned-item="q1"]') as HTMLElement;
    q1Focus.focus();
    await nextTick();
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    await nextTick();
    expect(document.querySelector('[role="status"]')?.textContent).toContain("VIP pinned");

    // Keyboard pickup from pinned top q1 -> ArrowDown to body -> ArrowRight to b -> Enter to schedule.
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{Enter}");
    await nextTick();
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
    await nextTick();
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
    await nextTick();
    expect(cellB.classList.contains("et-pinned-cell--drop")).toBe(true);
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
    await nextTick();
    expect(document.querySelector('.et-pinned-cell[data-pinned-column="b"] [data-pinned-item="b1"]')).not.toBeNull();

    // Drag q3 onto refused body cell (b, row 2) shows reason and keeps q3 in pinned band.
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
    await nextTick();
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
    await nextTick();
    expect(pinnedIds("b")).toContain("q3");
  });

  it("renders Vue #pinned-top-item scoped slot and keeps role='table' when read-only", async () => {
    const bodyItems: Booking[] = [{ id: "b1", column: "a", start: "09:00", end: "09:20", title: "Booked" }];
    const pinned: (PinnedTopItem & { readonly title: string })[] = [
      { id: "q1", column: "a", order: 0, title: "All day" },
    ];
    render(
      defineComponent({
        setup: () => () =>
          h(
            ElasticTimetable,
            {
              items: bodyItems,
              columns,
              pinnedTopItems: pinned,
              activeItemId: "q1",
              start: "09:00",
              end: "10:00",
              step: 10,
            },
            {
              "pinned-top-item": (ctx: RenderPinnedTopItemContext<PinnedTopItem>) => [
                h(
                  "span",
                  { class: "vue-pinned" },
                  `${(ctx.item as PinnedTopItem & { title: string }).title}#${ctx.index}`,
                ),
              ],
            },
          ),
      }),
    );
    await nextTick();
    expect(document.querySelector(".et")?.getAttribute("role")).toBe("table");
    expect(document.querySelector('.et-pinned-cell[data-pinned-column="a"] .vue-pinned')?.textContent).toBe(
      "All day#0",
    );
    expect(
      document
        .querySelector('.et-pinned-cell[data-pinned-column="a"] .et-pinned-card')
        ?.classList.contains("et-card--active"),
    ).toBe(true);
  });

  it("supports backgroundRanges blocking, collapseEmptyRanges with #collapsed-range slot, and nowIndicator='line'", async () => {
    const onCellClick = vi.fn();
    const onCollapsedRangeToggle = vi.fn();
    const bodyItems: Booking[] = [
      { id: "m1", column: "a", start: "09:00", end: "09:30", title: "Morning" },
      { id: "a1", column: "b", start: "11:30", end: "12:00", title: "Afternoon" },
    ];
    const backgroundRanges = [
      { id: "biz", start: "09:00", end: "12:00", kind: "business" as const, label: "Open" },
      { id: "lunch", start: "10:00", end: "11:00", kind: "break" as const, label: "Lunch", collapsible: true },
      { column: "b", start: "09:30", end: "10:00", kind: "blocked" as const, reason: "Maintenance" },
    ];

    render(
      defineComponent({
        setup: () => () =>
          h(
            ElasticTimetable,
            {
              items: bodyItems,
              columns,
              start: "09:00",
              end: "12:00",
              step: 30,
              now: "11:45",
              nowIndicator: "line",
              collapseEmptyRanges: true,
              backgroundRanges,
              onCellClick,
              onCollapsedRangeToggle,
            },
            {
              "collapsed-range": ({
                range,
              }: {
                readonly range: { readonly label?: string; readonly rowCount: number };
              }) => [h("span", { class: "vue-collapsed" }, `${range.label} (${range.rowCount})`)],
            },
          ),
      }),
    );
    await nextTick();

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
    expect(document.querySelector(".vue-collapsed")?.textContent).toBe("Lunch (2)");

    (document.querySelector(".et-collapsed-toggle") as HTMLButtonElement).click();
    await nextTick();
    expect(onCollapsedRangeToggle).toHaveBeenCalledWith(
      { rowStart: 2, rowEnd: 3, start: 600, end: 660, rowCount: 2, label: "Lunch" },
      true,
    );
    expect(document.querySelector('[data-collapsed-range="2:3"]')).toBeNull();
    expect(document.querySelector('.et-time[data-row="3"]')).not.toBeNull();
  });

  it("supports multi-selection, keyboard shortcuts, batch drag move, overlap refusal, and axe-core", async () => {
    const onItemClick = vi.fn();
    const onItemsMove = vi.fn();
    const items = ref<Booking[]>([
      { id: "m1", column: "a", start: "09:00", end: "10:00", title: "Alpha" },
      { id: "m2", column: "b", start: "09:30", end: "10:00", title: "Beta" },
      { id: "busy", column: "b", start: "09:00", end: "09:30", title: "Busy" },
    ]);
    const selectedIds = ref<readonly string[]>(["m1", "m2"]);

    render(
      defineComponent({
        setup: () => () =>
          h(ElasticTimetable, {
            items: items.value,
            columns: [
              { id: "a", label: "Room A" },
              { id: "b", label: "Room B" },
              { id: "c", label: "Room C" },
            ],
            start: "09:00",
            end: "11:00",
            step: 30,
            selectedIds: selectedIds.value,
            onSelectionChange: (ids: readonly string[]) => {
              selectedIds.value = ids;
            },
            onItemClick,
            onCellClick: () => {},
            onItemsMove: (ev: BatchItemMoveEvent<TimetableItem>) => {
              onItemsMove(ev);
              items.value = applyItemsMove(items.value, ev) as Booking[];
            },
            canDropItems: (ev: BatchItemMoveEvent<TimetableItem>) => {
              const excluded = new Set(ev.changes.map((c) => c.item.id));
              for (const change of ev.changes) {
                if (
                  findOverlappingItems(
                    items.value,
                    { id: change.item.id, column: change.column, start: change.start, end: change.end },
                    { excludeIds: excluded },
                  ).length > 0
                ) {
                  return "Overlap detected";
                }
              }
              return true;
            },
          }),
      }),
    );
    await nextTick();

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
    await nextTick();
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
    await nextTick();
    expect(onItemsMove).not.toHaveBeenCalled();

    // Valid keyboard batch move: Space -> ArrowDown -> ArrowRight -> Enter.
    card("m1").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{Enter}");
    await nextTick();
    expect(onItemsMove).toHaveBeenCalledTimes(1);
    expect(card("m1").closest(".et-cell")?.getAttribute("data-column")).toBe("b");
    expect(card("m1").closest(".et-cell")?.getAttribute("data-row")).toBe("1");
    expect(card("m2").closest(".et-cell")?.getAttribute("data-column")).toBe("c");
    expect(card("m2").closest(".et-cell")?.getAttribute("data-row")).toBe("2");

    // Plain click replaces and calls onItemClick; Ctrl+Click toggles without onItemClick; empty cell clears.
    card("busy").click();
    await nextTick();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(1);
    expect(onItemClick).toHaveBeenCalledTimes(1);

    card("m1").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true, detail: 1 }));
    await nextTick();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(2);
    expect(onItemClick).toHaveBeenCalledTimes(1);

    cell("c", 0).click();
    await nextTick();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(0);

    // Ctrl+A selects all, Escape clears, Ctrl+Space toggles focused card, Shift+Enter extends range.
    card("busy").focus();
    await userEvent.keyboard("{Control>}a{/Control}");
    await nextTick();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(3);
    await userEvent.keyboard("{Escape}");
    await nextTick();
    expect(document.querySelectorAll(".et-card--selected")).toHaveLength(0);
    card("busy").focus();
    await userEvent.keyboard("{Control>} {/Control}");
    await nextTick();
    expect(card("busy").getAttribute("aria-pressed")).toBe("true");
    card("m2").focus();
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await nextTick();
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
      const { container } = await render(ElasticTimetable, {
        props: { items: itemsWithBuffer, columns: nested, start: "09:00", end: "12:00", step: 10 },
      });
      await nextTick();
      const root = container.querySelector(".et") as HTMLElement;
      const before = root?.querySelector<HTMLElement>(".et-card-buffer--before");
      expect(before).not.toBeNull();
      expect(before?.textContent).toContain("-15");
      const results = await axe.run(root);
      expect(results.violations).toEqual([]);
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
      const { container } = await render(ElasticTimetable, {
        props: { items: itemsWithBuffer, columns: nested, start: "09:00", end: "12:00", step: 10 },
      });
      await nextTick();
      const root = container.querySelector(".et") as HTMLElement;
      const after = root?.querySelector<HTMLElement>(".et-card-buffer--after");
      expect(after).not.toBeNull();
      expect(after?.textContent).toContain("+10");
      const results = await axe.run(root);
      expect(results.violations).toEqual([]);
    });

    it("groupId linked highlighting: activeItemId highlights siblings with same groupId", async () => {
      render(ElasticTimetable, {
        props: {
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
        },
      });
      await nextTick();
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
        props: {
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
        },
      });
      await nextTick();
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
      await nextTick();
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
        props: {
          items: [{ id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim", order: 1 }],
          columns: cols,
          start: "09:00",
          end: "12:00",
          step: 10,
          defaultCollapsedGroupIds: ["d1"],
        },
      });
      await nextTick();
      const root = document.querySelector(".et") as HTMLElement;
      const results = await axe.run(root);
      expect(results.violations).toEqual([]);
      const toggle = root.querySelector<HTMLElement>(".et-header-collapse-btn")!;
      expect(toggle).not.toBeNull();
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      toggle.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await nextTick();
      const expanded = root.querySelector<HTMLElement>(".et-header-collapse-btn");
      expect(expanded?.getAttribute("aria-expanded")).toBe("true");
      expect((await axe.run(root)).violations).toEqual([]);
      expanded?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await nextTick();
      const collapsed = root.querySelector<HTMLElement>(".et-header-collapse-btn");
      expect(collapsed?.getAttribute("aria-expanded")).toBe("false");
    });

    it("collapsible column groups: controlled collapsedGroupIds + onCollapsedGroupIdsChange", async () => {
      const onChange = vi.fn();
      const cols: ColumnDef[] = [
        { id: "d1", label: "Mon", collapsible: true, children: [{ id: "a", label: "Room A" }] },
      ];
      render(ElasticTimetable, {
        props: {
          items: [{ id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim", order: 1 }],
          columns: cols,
          start: "09:00",
          end: "12:00",
          step: 10,
          collapsedGroupIds: ["d1"],
          onCollapsedGroupIdsChange: onChange,
        },
      });
      await nextTick();
      const root = document.querySelector(".et") as HTMLElement;
      const results = await axe.run(root);
      expect(results.violations).toEqual([]);
      const toggle = root.querySelector<HTMLElement>(".et-header-collapse-btn")!;
      expect(toggle).not.toBeNull();
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      toggle.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await nextTick();
      expect(onChange).toHaveBeenCalledWith([]);
      const collapsed = root.querySelector<HTMLElement>(".et-header-collapse-btn");
      expect(collapsed?.getAttribute("aria-expanded")).toBe("false");
    });

    it("responsive='snap' adds et--snap-columns", async () => {
      render(ElasticTimetable, {
        props: {
          items,
          columns: nested,
          start: "09:00",
          end: "12:00",
          step: 10,
          responsive: "snap" as const,
        },
      });
      await nextTick();
      const root = document.querySelector(".et") as HTMLElement;
      const results = await axe.run(root);
      expect(results.violations).toEqual([]);
      expect(root?.classList.contains("et--snap-columns")).toBe(true);
    });

    it("responsive='compact' adds et--snap-columns and et--compact-mobile", async () => {
      render(ElasticTimetable, {
        props: {
          items,
          columns: nested,
          start: "09:00",
          end: "12:00",
          step: 10,
          responsive: "compact" as const,
        },
      });
      await nextTick();
      const root = document.querySelector(".et") as HTMLElement;
      const results = await axe.run(root);
      expect(results.violations).toEqual([]);
      expect(root?.classList.contains("et--snap-columns")).toBe(true);
      expect(root?.classList.contains("et--compact-mobile")).toBe(true);
    });
  });

  it("supports pinned start/end columns, #column-footer slot, header stats, and axe-core", async () => {
    const pinnedColumns: ColumnDef[] = [
      { id: "c0", label: "Pinned Start", pinned: "start", width: 140 },
      { id: "c1", label: "Room 1", width: 160 },
      { id: "c2", label: "Room 2", width: 160 },
      { id: "c3", label: "Room 3", width: 160 },
      { id: "c4", label: "Pinned End", pinned: "end", width: 140 },
    ];
    const pinnedItems: Booking[] = [
      { id: "s1", column: "c0", start: "09:00", end: "10:00", title: "Start Span" },
      { id: "e1", column: "c4", start: "09:00", end: "09:30", title: "End Span" },
    ];
    const App = defineComponent({
      setup: () => () =>
        h("div", { class: "scroller", style: { width: "480px", height: "320px", overflow: "auto" } }, [
          h(
            ElasticTimetable,
            {
              items: pinnedItems,
              columns: pinnedColumns,
              start: "09:00",
              end: "11:00",
              step: 30,
              columnFooterLabel: "Total",
            },
            {
              "column-footer": ({
                column,
                meta,
              }: {
                column: { id: string };
                meta: { itemCount: number; totalMinutes: number; occupancy: number };
              }) =>
                h(
                  "span",
                  { "data-footer-summary": column.id },
                  `${meta.itemCount}/${meta.totalMinutes}m/${Math.round(meta.occupancy * 100)}%`,
                ),
            },
          ),
        ]),
    });

    render(App);
    await nextTick();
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
    const cols = ref<ColumnDef[]>([
      { id: "p", label: "Pinned", pinned: "start", width: 120 },
      { id: "a", label: "Room A", width: 150, minWidth: 80 },
      { id: "b", label: "Room B", width: 150 },
    ]);
    const App = defineComponent({
      setup: () => () =>
        h(ElasticTimetable, {
          items: [{ id: "1", column: "a", start: "09:00", end: "09:30" }],
          columns: cols.value,
          start: "09:00",
          end: "10:00",
          step: 30,
          resizableColumns: true,
          onColumnResize: (ev) => {
            cols.value = applyColumnResize(cols.value, ev);
          },
          onColumnReorder: (ev) => {
            cols.value = applyColumnReorder(cols.value, ev);
          },
        }),
    });

    render(App);
    await nextTick();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const handle = document.querySelector('[data-et-col-resize="a"]') as HTMLElement;
    const headerA = document.querySelector('.et-header[data-column="a"]') as HTMLElement;
    handle.focus();
    await userEvent.keyboard("{ArrowRight}");
    await nextTick();
    expect(Math.round(headerA.getBoundingClientRect().width)).toBe(166);

    headerA.focus();
    await userEvent.keyboard("{Alt>}{ArrowRight}{/Alt}");
    await nextTick();
    expect([...document.querySelectorAll<HTMLElement>(".et-header--leaf")].map((el) => el.dataset.column)).toEqual([
      "p",
      "b",
      "a",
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
    const cols = ref<ColumnDef[]>([
      { id: "a", label: "Room A", width: 160 },
      { id: "b", label: "Room B", width: 160 },
    ]);
    const App = defineComponent({
      setup: () => () =>
        h("main", [
          h(
            ElasticTimetable,
            {
              items: [
                { id: "1", column: "a", start: "09:00", end: "10:00", order: 0 },
                { id: "2", column: "a", start: "09:00", end: "10:00", order: 1 },
                { id: "3", column: "a", start: "09:00", end: "10:00", order: 2 },
                { id: "4", column: "b", start: "11:30", end: "12:00" },
              ],
              columns: cols.value,
              pinnedTopItems: [
                { id: "p1", column: "a", order: 0 },
                { id: "p2", column: "a", order: 1 },
              ],
              start: "09:00",
              end: "12:00",
              step: 30,
              maxBarLanes: 1,
              collapseEmptyRanges: true,
              messages: koMessages,
              onColumnResize: (ev) => {
                cols.value = applyColumnResize(cols.value, ev);
              },
            },
            {
              "column-footer": ({ meta }: { meta: { itemCount: number } }) => h("span", String(meta.itemCount)),
            },
          ),
        ]),
    });

    render(App);
    await nextTick();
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
    await nextTick();
    expect(document.querySelector('[role="status"]')?.textContent).toContain("Room A 너비 176px로 변경됨");
    expect(
      (
        await axe.run(root, {
          rules: { "color-contrast": { enabled: false } },
        })
      ).violations,
    ).toEqual([]);

    cleanup();
    render(
      defineComponent({
        setup: () => () =>
          h(ElasticTimetable, {
            items: [{ id: "1", column: "a", start: "09:00", end: "09:30" }],
            columns: [{ id: "a", label: "Room A" }],
            pinnedTopItems: [],
            start: "09:00",
            end: "10:00",
            step: 30,
            messages: jaMessages,
            "aria-label": "カスタム",
          }),
      }),
    );
    await nextTick();
    expect(document.querySelector(".et")?.getAttribute("aria-label")).toBe("カスタム");
    expect(document.querySelector(".et-corner")?.textContent).toBe("時刻");
    expect(document.querySelector(".et-pinned-label")?.textContent).toBe("終日");
  });
});

describe("time adapters", () => {
  it("localizes RTL time labels and ranges in Arabic and passes axe-core", async () => {
    const timeAdapter = createIntlTimeAdapter("ar-SA", { numberingSystem: "arab", hourCycle: "h23" });
    const { formatTimeRange } = resolveTimeAdapter(timeAdapter);
    render(
      defineComponent({
        setup: () => () =>
          h("main", [
            h(ElasticTimetable, {
              dir: "rtl",
              items: [{ id: "localized", column: "a", start: "09:00", end: "09:30" }],
              columns: columns,
              start: "09:00",
              end: "12:00",
              step: 30,
              collapseEmptyRanges: true,
              messages: arMessages,
              timeAdapter,
            }),
          ]),
      }),
    );
    await nextTick();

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
    const handle = ref<ElasticTimetableHandle | null>(null);
    render(
      defineComponent({
        setup: () => () =>
          h(ElasticTimetable, {
            ref: handle,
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
          }),
      }),
    );
    await nextTick();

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
    expect(handle.value?.scrollToTime("10h30")).toBe(true);
    expect(handle.value?.scrollToNow()).toBe(true);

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
      props: {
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
      },
    });
    await nextTick();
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
      props: {
        ...base,
        items: [{ id: "first", column: "a", start: "09:00", end: "09:10" }],
        collapseEmptyRanges: true,
        virtualize: true,
        ...(input === "click" ? { onRangeSelect: vi.fn() } : {}),
      },
    });
    await nextTick();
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
      props: {
        ...base,
        onRangeSelect,
        backgroundRanges: [{ start: "09:30", end: "09:40", disabled: true, reason: "Room closed" }],
      },
    });
    await nextTick();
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
      props: {
        ...base,
        start: "08:50",
        items: [{ id: "custom", column: "a", start: "09:00", end: "09:30" }],
        now: "09:00",
        parseTime,
        timeAdapter,
      },
    });
    await nextTick();
    const expectedMinutes = hasAdapterParser ? 540 : 550;
    const card = document.querySelector<HTMLElement>('.et-card[data-item="custom"]');
    expect(card?.textContent).toContain(`t${expectedMinutes}–t570`);
    expect(card?.closest(".et-row")?.querySelector('[aria-current="time"]')?.textContent).toBe(`t${expectedMinutes}`);
  });

  it("announces buffers and highlights body reservations from pinned-card hover and focus", async () => {
    render(ElasticTimetable, {
      props: {
        ...base,
        items: [
          {
            id: "body",
            column: "a",
            groupId: "linked",
            start: "09:00",
            end: "09:10",
            bufferBefore: 5,
            bufferAfter: 10,
          },
        ],
        pinnedTopItems: [{ id: "pinned", column: "a", groupId: "linked" }],
        onPinnedTopItemClick: vi.fn(),
      },
    });
    await nextTick();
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
});

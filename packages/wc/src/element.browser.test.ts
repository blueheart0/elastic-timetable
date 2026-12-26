import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyColumnReorder,
  applyColumnResize,
  arMessages,
  createIntlTimeAdapter,
  defineElasticTimetableElement,
  ELASTIC_TIMETABLE_TAG,
  ElasticTimetableElement,
  type TimetableItem,
} from "./index.js";

const a = { id: "a", label: "Room A", width: 160 };
const b = { id: "b", label: "Room B", width: 160 };
const one = { id: "one", column: "a", start: 540, end: 560, title: "Consult" };
const two = { id: "two", column: "a", start: 540, end: 550, title: "Intake" };
const three = { id: "three", column: "b", start: 560, end: 570, title: "Review" };
const fixture = () => {
  const node = document.createElement("section");
  node.style.cssText = "width: 640px; max-height: 440px; overflow: auto";
  document.body.append(node);
  return node;
};

defineElasticTimetableElement();

function mount(options: Partial<ElasticTimetableElement> = {}) {
  const scroller = fixture();
  const table = document.createElement("elastic-timetable");
  Object.assign(table, { start: 540, end: 620, step: 10, columns: [a, b], items: [one, two, three] }, options);
  scroller.append(table);
  return { table, scroller };
}

function find(root: ParentNode, selector: string) {
  const found = root.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`Missing ${selector}`);
  return found;
}

const card = (root: ParentNode, id: string) => find(root, `.et-card[data-item="${id}"]`);
const cell = (root: ParentNode, column: string, row: number) =>
  find(root, `.et-cell[data-column="${column}"][data-row="${row}"]`);
const update = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const key = (node: HTMLElement, key: string, modifiers: KeyboardEventInit = {}) => {
  node.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key, ...modifiers }));
  node.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, cancelable: true, key, ...modifiers }));
};
const mouse = (target: HTMLElement, type: string, flags: MouseEventInit = {}) =>
  target.dispatchEvent(
    new MouseEvent(type, { bubbles: true, cancelable: true, detail: 1, clientX: 12, clientY: 18, ...flags }),
  );
const center = (node: Element, vertical = 0.5, horizontal = 0.5) => {
  const box = node.getBoundingClientRect();
  return { clientX: box.left + box.width * horizontal, clientY: box.top + box.height * vertical };
};

async function drag(
  source: HTMLElement,
  target: HTMLElement,
  options: { y?: number; x?: number; beforeDrop?: () => void } = {},
) {
  const base = { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0, pointerType: "mouse" };
  const from = center(source);
  const to = center(target, options.y, options.x);
  source.dispatchEvent(new PointerEvent("pointerdown", { ...base, ...from, buttons: 1 }));
  window.dispatchEvent(new PointerEvent("pointermove", { ...base, ...to, buttons: 1 }));
  await update();
  options.beforeDrop?.();
  window.dispatchEvent(new PointerEvent("pointerup", { ...base, ...to }));
  await update();
}

afterEach(() => {
  for (const node of document.querySelectorAll("body > section")) node.remove();
});

it("registers idempotently, supports aliases and preserves properties assigned before upgrade", () => {
  expect(customElements.get(ELASTIC_TIMETABLE_TAG)).toBe(ElasticTimetableElement);
  expect(defineElasticTimetableElement()).toBe(false);
  const name = "et-upgrade-test";
  const table = document.createElement(name) as ElasticTimetableElement;
  table.setAttribute("step", "15");
  Object.assign(table, { columns: [a], items: [one], start: 540, end: 600, step: 10 });
  fixture().append(table);
  expect(defineElasticTimetableElement(name)).toBe(true);
  expect(defineElasticTimetableElement(name)).toBe(false);
  expect(table).toBeInstanceOf(ElasticTimetableElement);
  expect(table.step).toBe(10);
  expect(card(table, "one").textContent).toContain("Consult");
});

it("renders light DOM from attributes and reactive properties, with safe renderer content and grouped ARIA", async () => {
  const section = fixture();
  section.innerHTML =
    '<elastic-timetable start="540" end="10:00" step="10" mode="repeat" min-lines="2" max-bar-lanes="1" now="09:15" now-indicator="line" virtualize="false" virtualize-threshold="9" find-in-page="false" pinned-top-label="Queue" column-footer-label="Totals" time-column-label="Clock" resizable-columns="false" collapse-empty-ranges="false" dir="rtl" aria-label="Studio"></elastic-timetable>';
  const table = section.querySelector("elastic-timetable") as ElasticTimetableElement;
  const node = (label: string) => {
    const strong = document.createElement("strong");
    strong.textContent = label;
    return strong;
  };
  table.columns = [
    { id: "group", label: "Group", children: [a, b] },
    { id: "c", label: "Room C" },
  ];
  table.items = [one, { ...two, end: 570 }, three];
  table.pinnedTopItems = [{ id: "q", column: "a" }];
  table.onColumnResize = vi.fn();
  table.renderItem = ({ item }) => (item.id === "one" ? "<img src=x onerror=alert(1)>" : node(item.id));
  table.renderTime = (row) => (row.index === 2 ? null : node(`Time ${row.start}`));
  table.renderPinnedTopItem = ({ item }) => node(item.id);
  table.renderColumnHeader = ({ label }) => node(label);
  table.renderColumnFooter = ({ id }, meta) => `${id} ${meta.itemCount}`;
  table.cellClassName = (info) => (info.row === 0 ? "first" : undefined);
  table.itemClassName = (item) => `booking-${item.id}`;
  table.isCellDisabled = (info) => info.column === "b" && info.row === 2;
  table.activeItemId = "one";
  await update();

  const root = find(table, ".et");
  expect(table.shadowRoot).toBeNull();
  expect(getComputedStyle(root).direction).toBe("rtl");
  expect(root.classList.contains("et--repeat")).toBe(true);
  expect(root.getAttribute("role")).toBe("table");
  expect(root.getAttribute("aria-label")).toBe("Studio");
  expect(root.getAttribute("aria-colcount")).toBe("4");
  expect(find(root, ".et-corner").textContent).toBe("Clock");
  expect(find(root, ".et-corner").getAttribute("aria-rowspan")).toBe("2");
  expect(find(root, ".et-header--group").getAttribute("aria-colspan")).toBe("2");
  expect(find(root, ".et-pinned-label").textContent).toBe("Queue");
  expect(find(root, ".et-footer-label").textContent).toBe("Totals");
  expect(find(root, '[data-footer-column="a"]').textContent).toBe("a 2");
  expect(find(root, ".et-pinned-card strong").textContent).toBe("q");
  expect(find(root, ".et-now-line").dataset.nowRow).toBe("1");
  expect(find(root, '.et-time[data-row="1"]').getAttribute("aria-current")).toBe("time");
  expect(find(root, '.et-time[data-row="2"]').textContent).toBe("");
  expect(root.querySelector(".et-col-resize-handle")).toBeNull();
  expect(root.querySelector("img")).toBeNull();
  expect(card(table, "one").textContent).toContain("<img src=x");
  expect(card(table, "one").classList.contains("et-card--active")).toBe(true);
  expect(card(table, "two").parentElement?.getAttribute("aria-posinset")).toBe("2");
  expect(card(table, "two").parentElement?.getAttribute("aria-setsize")).toBe("2");
  expect(cell(table, "a", 0).style.getPropertyValue("--et-lines")).toBe("2");
  expect(cell(table, "a", 0).classList.contains("first")).toBe(true);
  expect(cell(table, "b", 2).hasAttribute("data-disabled")).toBe(true);
  table.removeAttribute("mode");
  table.removeAttribute("resizable-columns");
  table.renderColumnHeader = ({ label }) => label;
  table.nowIndicator = "row";
  await update();
  expect(root.classList.contains("et--start")).toBe(true);
  expect(root.querySelectorAll(".et-bar")).toHaveLength(1);
  expect(root.querySelector(".et-now-line")).toBeNull();
  expect(cell(table, "a", 1).classList.contains("et-cell--now")).toBe(true);
  expect(root.querySelector(".et-col-resize-handle")).not.toBeNull();
});

it("delivers click, double click, context, hover and header actions to callbacks and composed events", async () => {
  const clicks = vi.fn();
  const doubles = vi.fn();
  const contexts = vi.fn();
  const hover = vi.fn();
  const cells = vi.fn();
  const cellDoubles = vi.fn();
  const headers = vi.fn();
  const { table, scroller } = mount({
    onItemClick: clicks,
    onItemDoubleClick: doubles,
    onItemContextMenu: contexts,
    onItemHover: hover,
    onCellClick: cells,
    onCellDoubleClick: cellDoubles,
    onHeaderClick: headers,
    getCellLabel: ({ row }, { label }) => `${label} slot ${row}`,
    isCellDisabled: ({ row }) => row === 3,
  });
  const bubbled = vi.fn();
  scroller.addEventListener("et-item-click", bubbled);
  const local = vi.fn();
  table.addEventListener("et-item-click", local);
  await update();
  const item = card(table, "one");
  find(table, ".et-header-button").click();
  mouse(item, "click");
  mouse(item, "dblclick");
  mouse(item, "contextmenu");
  key(item, "F10", { shiftKey: true });
  item.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
  expect(find(table, '.et-bar[data-item="one"]').classList.contains("et-bar--linked")).toBe(true);
  item.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, pointerType: "mouse", relatedTarget: scroller }));
  const hit = find(cell(table, "b", 0), "button");
  expect(hit.getAttribute("aria-label")).toBe("Room B slot 0");
  hit.click();
  mouse(hit, "dblclick");
  find(cell(table, "b", 3), "button").click();

  expect(clicks).toHaveBeenCalledWith(
    one,
    expect.objectContaining({ itemId: "one" }),
    expect.objectContaining({ via: "pointer" }),
  );
  expect(local.mock.calls[0]?.[0]).toMatchObject({ bubbles: true, composed: true, detail: { item: one } });
  expect(bubbled).toHaveBeenCalledTimes(1);
  expect(doubles).toHaveBeenCalledTimes(1);
  expect(contexts.mock.calls.map((call) => call[2].via)).toEqual(["pointer", "keyboard"]);
  expect(hover.mock.calls.map((call) => call[0])).toEqual([one, null]);
  expect(cells).toHaveBeenCalledTimes(1);
  expect(cellDoubles).toHaveBeenCalledTimes(1);
  expect(headers.mock.calls[0]?.[1].meta.itemCount).toBe(2);
  expect(table.focusItem("one")).toBe(true);
  expect(document.activeElement).toBe(item);
  key(item, "ArrowDown");
  expect(document.activeElement).toBe(card(table, "two"));
  expect(table.focusItem("missing")).toBe(false);
  expect(table.scrollToTime(500)).toBe(false);
  expect(table.scrollToColumn("missing")).toBe(false);
  expect(table.scrollToNow()).toBe(false);
});

it("activates edits through listener registration and honors capture, once, abort and listener objects", async () => {
  const { table } = mount();
  const moves = vi.fn();
  const abort = new AbortController();
  const alreadyAborted = AbortSignal.abort();
  const object = { handleEvent: vi.fn() };
  table.addEventListener("et-item-move", moves, { signal: alreadyAborted });
  table.addEventListener("et-item-move", null);
  table.removeEventListener("et-item-move", null);
  expect(card(table, "one").tagName).toBe("DIV");
  table.addEventListener("et-item-move", moves, { once: true });
  table.addEventListener("et-item-move", moves);
  table.addEventListener("et-item-move", object, { capture: true, signal: abort.signal });
  table.removeEventListener("et-item-move", object, false);
  await update();
  expect(find(table, ".et").getAttribute("role")).toBe("grid");
  expect(table.focusItem("one")).toBe(true);
  key(card(table, "one"), " ");
  key(card(table, "one"), "ArrowDown");
  await update();
  expect(find(table, ".et-drop-label").textContent).toContain("09:10");
  expect(find(table, '[role="status"]').textContent).not.toBe("");
  key(card(table, "one"), "Enter");
  await update();
  const detail = moves.mock.calls[0]?.[0].detail;
  expect(detail).toMatchObject({ item: one, via: "keyboard" });
  expect(moves).toHaveBeenCalledTimes(1);
  expect(object.handleEvent).toHaveBeenCalledTimes(1);
  abort.abort();
  await update();
  expect(card(table, "one").tagName).toBe("DIV");
  expect(table.focusItem("one")).toBe(false);
});

it("moves, resizes and reorders cards using pointer and keyboard edits with guarded feedback", async () => {
  const move = vi.fn();
  const resize = vi.fn();
  const reorder = vi.fn();
  const { table } = mount({
    onItemMove: move,
    onItemResize: resize,
    onItemReorder: reorder,
    resizeEdges: "both",
    canDropItem: (change) => (change.column === "b" ? "Room unavailable" : true),
    canReorderItem: () => true,
    canDragItem: (item) => item.id !== "three",
    getDragMessage: ({ type }) => `Edit ${type}`,
  });
  const moveEvent = vi.fn();
  table.addEventListener("et-item-move", moveEvent);
  await update();
  expect(card(table, "three").hasAttribute("data-et-draggable")).toBe(false);
  await drag(card(table, "one"), cell(table, "b", 4), {
    beforeDrop: () => {
      expect(find(table, ".et-drop--refused").textContent).toContain("Room unavailable");
    },
  });
  expect(move).not.toHaveBeenCalled();
  await drag(card(table, "one"), cell(table, "a", 4), {
    beforeDrop: () => {
      expect(find(table, ".et--move").classList.contains("et--dragging")).toBe(true);
    },
  });
  expect(move).toHaveBeenCalledWith(expect.objectContaining({ start: 580, via: "pointer" }));
  expect(moveEvent.mock.calls[0]?.[0].detail).toEqual(move.mock.calls[0]?.[0]);
  await drag(find(card(table, "one"), '[data-et-resize="end"]'), cell(table, "a", 4));
  expect(resize).toHaveBeenCalledWith(expect.objectContaining({ via: "pointer", edge: "end" }));
  const item = card(table, "one");
  item.focus();
  key(item, " ", { shiftKey: true, altKey: true });
  key(item, "ArrowUp");
  key(item, "Escape");
  key(item, " ", { shiftKey: true });
  key(item, "ArrowDown");
  key(item, "Enter");
  expect(resize).toHaveBeenCalledWith(expect.objectContaining({ via: "keyboard" }));
  key(item, "ArrowDown", { altKey: true });
  expect(reorder).toHaveBeenCalledWith(expect.objectContaining({ via: "keyboard", toIndex: 1 }));
  await drag(item, card(table, "two"), {
    y: 0.9,
    beforeDrop: () => {
      expect(table.querySelector(".et-drop-line")).not.toBeNull();
    },
  });
  expect(reorder).toHaveBeenCalledWith(expect.objectContaining({ via: "pointer" }));
  expect(find(table, '[role="status"]').textContent).toMatch(/Edit/);
});

it("manages controlled multi-selection and pointer/keyboard batch drag", async () => {
  const changed = vi.fn();
  const batch = vi.fn();
  const { table } = mount({ selectedIds: new Set<string>() });
  table.onSelectionChange = (ids, event) => {
    changed(event);
    table.selectedIds = ids;
  };
  table.onItemsMove = batch;
  table.canDropItems = (event) => (event.changes.some(({ start }) => start === 560) ? "Busy" : true);
  await update();
  mouse(card(table, "one"), "click");
  await update();
  mouse(card(table, "two"), "click", { ctrlKey: true });
  await update();
  expect(table.selectedIds).toEqual(["one", "two"]);
  expect(find(table, ".et").getAttribute("aria-multiselectable")).toBe("true");
  expect(card(table, "one").getAttribute("aria-pressed")).toBe("true");
  await drag(card(table, "one"), cell(table, "a", 2), {
    beforeDrop: () => {
      expect(find(table, ".et-drop--refused").textContent).toContain("Busy");
    },
  });
  expect(batch).not.toHaveBeenCalled();
  await drag(card(table, "one"), cell(table, "a", 4), {
    beforeDrop: () => {
      expect(table.querySelectorAll(".et-card--dragging")).toHaveLength(2);
      expect(find(table, ".et-drop-label").textContent).toContain("2");
    },
  });
  expect(batch).toHaveBeenCalledWith(expect.objectContaining({ via: "pointer", changes: expect.any(Array) }));
  table.focusItem("one");
  key(card(table, "one"), " ");
  key(card(table, "one"), "ArrowDown");
  key(card(table, "one"), "Enter");
  expect(batch).toHaveBeenCalledWith(expect.objectContaining({ via: "keyboard" }));
  key(card(table, "one"), "a", { ctrlKey: true });
  await update();
  expect(table.selectedIds).toEqual(["one", "two", "three"]);
  key(card(table, "one"), "Escape");
  await update();
  expect(table.selectedIds).toEqual([]);
  key(card(table, "one"), " ", { ctrlKey: true });
  await update();
  key(card(table, "three"), "Enter", { shiftKey: true });
  await update();
  expect(table.selectedIds).toEqual(["one", "two", "three"]);
  cell(table, "a", 5).click();
  await update();
  expect(changed.mock.calls.map((call) => call[0].action)).toEqual([
    "replace",
    "toggle",
    "all",
    "clear",
    "toggle",
    "range",
    "clear",
  ]);
  expect((await axe.run(table)).violations).toEqual([]);
});

it("handles column resize and reorder, sticky pinned edges, footer and focus restoration", async () => {
  const pinnedStart = { id: "start", label: "Start", pinned: "start" as const, width: 140 };
  const pinnedEnd = { id: "end", label: "End", pinned: "end" as const, width: 140 };
  const { table } = mount({
    columns: [pinnedStart, a, b, pinnedEnd],
    items: [{ ...one, column: "start" }, two, { ...three, column: "end" }],
    renderColumnFooter: (column, meta) => `${column.label}: ${meta.itemCount}`,
  });
  const resized = vi.fn();
  const reordered = vi.fn();
  table.addEventListener("et-column-resize", ({ detail }) => {
    resized(detail);
    table.columns = applyColumnResize(table.columns, detail);
  });
  table.addEventListener("et-column-reorder", ({ detail }) => {
    reordered(detail);
    table.columns = applyColumnReorder(table.columns, detail);
  });
  await update();
  const root = find(table, ".et");
  const handle = () => find(root, '[data-et-col-resize="a"]');
  const header = (id: string) => find(root, `.et-header[data-column="${id}"]`);
  expect(header("start").classList.contains("et-col--pinned-start-edge")).toBe(true);
  expect(header("end").classList.contains("et-col--pinned-end-edge")).toBe(true);
  expect(find(root, '.et-footer-cell[data-footer-column="end"]').textContent).toBe("End: 1");
  expect(find(root, ".et-footer-label").textContent).toBe("Summary");
  expect(find(root, ".et-bar--pinned-start").style.getPropertyValue("--et-pin-offset")).toContain("pin-start");
  const endCard = { ...three, column: "end", end: 580 };
  table.items = [{ ...one, column: "start" }, two, endCard];
  await update();
  expect(find(root, ".et-bar--pinned-end").style.getPropertyValue("--et-pin-width")).toContain("col-width");
  handle().focus();
  key(handle(), "ArrowRight");
  await update();
  expect(resized).toHaveBeenCalledWith(expect.objectContaining({ columnId: "a", via: "keyboard" }));
  expect(document.activeElement).toBe(handle());
  await drag(handle(), header("b"), {
    beforeDrop: () => {
      expect(root.classList.contains("et--col-resizing")).toBe(true);
    },
  });
  expect(resized).toHaveBeenCalledWith(expect.objectContaining({ via: "pointer" }));
  header("a").focus();
  key(header("a"), "ArrowRight", { altKey: true });
  await update();
  expect(reordered).toHaveBeenCalledWith(expect.objectContaining({ columnId: "a", via: "keyboard" }));
  expect(document.activeElement).toBe(header("a"));
  table.canReorderColumn = () => "Keep grouped";
  await update();
  await drag(header("a"), header("b"), {
    x: 0.05,
    beforeDrop: () => {
      expect(table.querySelector(".et-col-drop-line--refused")).not.toBeNull();
    },
  });
  table.canReorderColumn = () => true;
  await update();
  await drag(header("a"), header("b"), { x: 0.05 });
  expect(reordered).toHaveBeenCalledWith(expect.objectContaining({ via: "pointer" }));
  expect(table.scrollToColumn("end", { inline: "center" })).toBe(true);
  expect((await axe.run(table)).violations).toEqual([]);
});

it("localizes RTL and collapsed ranges, including background bands and expansion", async () => {
  const adapter = createIntlTimeAdapter("ar", { hourCycle: "h23" });
  const toggle = vi.fn();
  const { table, scroller } = mount({
    dir: "rtl",
    messages: arMessages,
    timeAdapter: adapter,
    items: [{ ...one, end: 550 }],
    collapseEmptyRanges: 2,
    onItemClick: vi.fn(),
    backgroundRanges: [{ id: "break", kind: "break", start: 570, end: 590, label: "Pause", collapsible: true }],
  });
  const root = find(table, ".et");
  scroller.addEventListener("et-collapsed-range-toggle", toggle);
  expect(root.getAttribute("aria-label")).toBe("الجدول الزمني");
  expect(find(root, ".et-corner").textContent).toBe("الوقت");
  expect(find(root, '.et-time[data-row="0"]').textContent).toBe(adapter.formatTime(540));
  expect(getComputedStyle(root).direction).toBe("rtl");
  expect(find(root, ".et-collapsed-toggle").textContent).toContain("الفترات الفارغة");
  const callback = vi.fn();
  table.onCollapsedRangeToggle = callback;
  table.renderCollapsedRange = () => "<b>Open</b>";
  await update();
  expect(root.querySelector(".et-collapsed-toggle b")).toBeNull();
  const button = find(root, ".et-collapsed-toggle");
  expect(button.textContent).toBe("<b>Open</b>");
  button.focus();
  key(button, "ArrowLeft");
  expect(document.activeElement).toBe(button);
  expect(table.scrollToTime(580)).toBe(true);
  button.click();
  await update();
  expect(toggle).toHaveBeenCalledWith(expect.objectContaining({ detail: expect.objectContaining({ expanded: true }) }));
  expect(callback).toHaveBeenCalledWith(expect.objectContaining({ rowStart: expect.any(Number) }), true);
  table.collapseEmptyRanges = false;
  await update();
  root.querySelector<HTMLElement>(".et-collapsed-toggle")?.click();
  await update();
  expect(find(root, '[data-range-id="break"]').textContent).toBe("Pause");
  table.collapseEmptyRanges = true;
  await update();
  expect(root.querySelector(".et-collapsed-toggle")).not.toBeNull();
  table.dir = "ltr";
  table.ariaLabel = "Custom schedule";
  await update();
  expect(getComputedStyle(root).direction).toBe("ltr");
  expect(root.getAttribute("aria-label")).toBe("Custom schedule");
  expect((await axe.run(table)).violations).toEqual([]);
});

it("schedules, moves, and reorders pinned top items and moves bookings into the pinned band", async () => {
  const schedule = vi.fn();
  const move = vi.fn();
  const moveToTop = vi.fn();
  const { table } = mount({
    items: [one],
    pinnedTopItems: [
      { id: "q1", column: "a" },
      { id: "q2", column: "a" },
    ],
    pinnedTopDropDuration: () => 20,
    onItemMoveToPinnedTop: moveToTop,
    canMoveToPinnedTop: () => true,
    canScheduleFromPinnedTop: ({ column }) => (column === "a" ? "Booked" : true),
    canMovePinnedTopItem: ({ column }) => (column === "b" ? "Pinned in room" : true),
  });
  table.addEventListener("et-pinned-top-item-schedule", schedule);
  table.addEventListener("et-pinned-top-item-move", move);
  await update();
  const queue = (id: string) => find(table, `[data-pinned-item="${id}"]`);
  const q1 = queue("q1");
  q1.focus();
  key(q1, "ArrowDown", { altKey: true });
  expect(move).toHaveBeenCalledWith(expect.objectContaining({ detail: expect.objectContaining({ via: "keyboard" }) }));
  key(q1, " ");
  key(q1, "ArrowDown");
  await update();
  expect(find(table, ".et-drop--refused").textContent).toContain("Booked");
  key(q1, "ArrowRight");
  await update();
  expect(find(table, ".et-drop-label").textContent).toContain("09:20");
  key(q1, "Enter");
  expect(schedule).toHaveBeenCalledWith(
    expect.objectContaining({ detail: expect.objectContaining({ column: "b", via: "keyboard" }) }),
  );
  await drag(q1, find(table, '[data-pinned-column="b"]'), {
    beforeDrop: () => {
      expect(find(table, ".et-pinned-cell--drop-refused").textContent).toContain("Pinned in room");
    },
  });
  await drag(q1, queue("q2"), {
    y: 0.9,
    beforeDrop: () => {
      expect(find(table, ".et-pinned-cell .et-drop-line").dataset.gap).toBeDefined();
    },
  });
  expect(move).toHaveBeenCalledWith(expect.objectContaining({ detail: expect.objectContaining({ via: "pointer" }) }));
  await drag(card(table, "one"), find(table, '[data-pinned-column="b"]'), {
    beforeDrop: () => {
      expect(find(table, ".et-pinned-cell--drop").dataset.pinnedColumn).toBe("b");
    },
  });
  expect(moveToTop).toHaveBeenCalledWith(expect.objectContaining({ column: "b", via: "pointer" }));
});

describe("booking features (axe-core)", () => {
  const a = { id: "a", label: "Room A", width: 160 };
  const b = { id: "b", label: "Room B", width: 160 };
  const one = { id: "one", column: "a", start: 540, end: 560, title: "Consult" };
  const two = { id: "two", column: "a", start: 540, end: 550, title: "Intake" };
  const three = { id: "three", column: "b", start: 560, end: 570, title: "Review" };
  const nested = [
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
  const items = [
    { id: "one", column: "a", start: 540, end: 560, title: "Consult", groupId: "g1" },
    { id: "two", column: "a", start: 540, end: 550, title: "Intake", groupId: "g1" },
    { id: "three", column: "b", start: 560, end: 570, title: "Review" },
  ];
  const fixture = () => {
    const node = document.createElement("section");
    node.style.cssText = "width: 640px; max-height: 440px; overflow: auto";
    document.body.append(node);
    return node;
  };

  function mount(options: Partial<ElasticTimetableElement> = {}) {
    const scroller = fixture();
    const table = document.createElement("elastic-timetable");
    Object.assign(table, { start: 540, end: 620, step: 10, columns: nested, items }, options);
    scroller.append(table);
    return { table, scroller };
  }

  function find(root: ParentNode, selector: string) {
    const found = root.querySelector<HTMLElement>(selector);
    if (!found) throw new Error(`Missing ${selector}`);
    return found;
  }

  function card(root: ParentNode, id: string) {
    return find(root, `.et-card[data-item="${id}"]`);
  }
  function cell(root: ParentNode, column: string, row: number) {
    return find(root, `.et-cell[data-column="${column}"][data-row="${row}"]`);
  }

  async function update() {
    await Promise.resolve();
    await Promise.resolve();
  }

  it("bufferBefore renders .et-buffer--before", async () => {
    const { table } = mount({
      items: [{ ...one, groupId: "g1", bufferBefore: 15 }],
    });
    await update();
    const root = find(table, ".et");
    const before = root.querySelector<HTMLElement>(".et-card-buffer--before");
    expect(before).not.toBeNull();
    expect(before?.textContent).toContain("-15");
    const results = await axe.run(table);
    expect(results.violations).toEqual([]);
  });

  it("bufferAfter renders .et-buffer--after", async () => {
    const { table } = mount({
      items: [{ ...one, groupId: "g1", bufferAfter: 10 }],
    });
    await update();
    const root = find(table, ".et");
    const after = root.querySelector<HTMLElement>(".et-card-buffer--after");
    expect(after).not.toBeNull();
    expect(after?.textContent).toContain("+10");
    const results = await axe.run(table);
    expect(results.violations).toEqual([]);
  });

  it("groupId linked highlighting: activeItemId highlights siblings with same groupId", async () => {
    const { table } = mount({ items, activeItemId: "one" });
    await update();
    const root = find(table, ".et");
    const results = await axe.run(root);
    expect(results.violations).toEqual([]);
    const activeCard = card(root, "one");
    const linkedCard = card(root, "two");
    const unrelatedCard = card(root, "three");
    expect(activeCard.classList.contains("et-card--linked")).toBe(true);
    expect(linkedCard.classList.contains("et-card--linked")).toBe(true);
    expect(unrelatedCard.classList.contains("et-card--linked")).toBe(false);
  });

  it("groupId linked highlighting: hover highlights siblings with same groupId", async () => {
    const { table } = mount({ items });
    await update();
    const root = find(table, ".et");
    const results = await axe.run(root);
    expect(results.violations).toEqual([]);
    const from = card(root, "one");
    const rect = from.getBoundingClientRect();
    from.dispatchEvent(
      new PointerEvent("pointerover", {
        bubbles: true,
        pointerType: "mouse",
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      }),
    );
    const linkedTwo = card(root, "two");
    const linkedThree = card(root, "three");
    expect(linkedTwo.classList.contains("et-card--linked")).toBe(true);
    expect(linkedThree.classList.contains("et-card--linked")).toBe(false);
  });

  it("collapsible column groups: defaultCollapsedGroupIds uncontrolled", async () => {
    const { table } = mount({
      columns: [
        { id: "d1", label: "Mon", collapsible: true, children: [{ id: "a", label: "Room A" }] },
        { id: "d2", label: "Tue", children: [{ id: "b", label: "Room B" }] },
      ],
      items: [{ ...one, column: "a" }],
      defaultCollapsedGroupIds: ["d1"],
    });
    await update();
    const root = find(table, ".et");
    const results = await axe.run(root);
    expect(results.violations).toEqual([]);
    const toggle = root.querySelector<HTMLElement>(".et-header-collapse-btn")!;
    expect(toggle).not.toBeNull();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    toggle.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await update();
    const expanded = root.querySelector<HTMLElement>(".et-header-collapse-btn");
    expect(expanded?.getAttribute("aria-expanded")).toBe("true");
  });

  it("collapsible column groups: controlled collapsedGroupIds + onCollapsedGroupIdsChange", async () => {
    const onChange = vi.fn();
    const { table } = mount({
      columns: [{ id: "d1", label: "Mon", collapsible: true, children: [{ id: "a", label: "Room A" }] }],
      items: [{ ...one, column: "a" }],
      collapsedGroupIds: ["d1"],
      onCollapsedGroupIdsChange: onChange,
    });
    await update();
    const root = find(table, ".et");
    const results = await axe.run(root);
    expect(results.violations).toEqual([]);
    const toggle = root.querySelector<HTMLElement>(".et-header-collapse-btn")!;
    expect(toggle).not.toBeNull();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    toggle.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await update();
    expect(onChange).toHaveBeenCalledWith([]);
    const collapsed = root.querySelector<HTMLElement>(".et-header-collapse-btn");
    expect(collapsed?.getAttribute("aria-expanded")).toBe("false");
    table.collapsedGroupIds = [];
    await update();
    expect(root.querySelector(".et-header-collapse-btn")?.getAttribute("aria-expanded")).toBe("true");
  });

  it("responsive='snap' adds et--snap-columns", async () => {
    const { table } = mount({ responsive: "snap" });
    await update();
    const root = find(table, ".et");
    const results = await axe.run(root);
    expect(results.violations).toEqual([]);
    expect(root.classList.contains("et--snap-columns")).toBe(true);
  });

  it("responsive='compact' adds et--snap-columns and et--compact-mobile", async () => {
    const { table } = mount({ responsive: "compact" });
    await update();
    const root = find(table, ".et");
    const results = await axe.run(root);
    expect(results.violations).toEqual([]);
    expect(root.classList.contains("et--snap-columns")).toBe(true);
    expect(root.classList.contains("et--compact-mobile")).toBe(true);
  });
});

it("selects ranges and previews allowed and refused external drops", async () => {
  const range = vi.fn();
  const external = vi.fn();
  const { table } = mount({
    canSelectRange: ({ end }) => (end > 600 ? "Outside business hours" : true),
    externalDropDuration: (data) => Number(data.getData("text/plain")),
    canDropExternal: ({ column }) => (column === "b" ? "Unavailable" : true),
  });
  table.addEventListener("et-range-select", range);
  table.onExternalDrop = external;
  await update();
  const empty = cell(table, "a", 3);
  empty.focus();
  key(empty, "ArrowDown", { shiftKey: true });
  await update();
  expect(find(table, ".et-select-label").textContent).toContain("09:50");
  const status = find(table, '[role="status"]');
  expect(status.textContent).toContain("Range selection started");
  key(empty, "ArrowDown");
  await update();
  expect(status.textContent).toContain("Range selection updated");
  key(empty, "Enter");
  await update();
  expect(status.textContent).toContain("Range selected");
  expect(range).toHaveBeenCalledWith(
    expect.objectContaining({ detail: expect.objectContaining({ column: "a", via: "keyboard" }) }),
  );
  await drag(cell(table, "b", 4), cell(table, "b", 7), {
    beforeDrop: () => {
      expect(find(table, ".et-select--refused").textContent).toContain("Outside business hours");
      expect(status.textContent).toContain("Not allowed: Outside business hours");
    },
  });
  await drag(cell(table, "b", 3), cell(table, "b", 4));
  expect(range).toHaveBeenCalledWith(expect.objectContaining({ detail: expect.objectContaining({ via: "pointer" }) }));
  const transfer = new DataTransfer();
  transfer.setData("text/plain", "20");
  const dispatch = (type: string, target: HTMLElement, relatedTarget?: HTMLElement) =>
    target.dispatchEvent(
      new DragEvent(type, {
        bubbles: true,
        cancelable: true,
        dataTransfer: transfer,
        ...(relatedTarget ? { relatedTarget } : {}),
      }),
    );
  expect(dispatch("dragover", cell(table, "b", 3))).toBe(false);
  await update();
  expect(find(table, ".et-drop--refused").textContent).toContain("Unavailable");
  dispatch("drop", cell(table, "b", 3));
  expect(external).not.toHaveBeenCalled();
  dispatch("dragover", cell(table, "a", 3));
  await update();
  expect(find(table, ".et-drop-label").textContent).toContain("09:50");
  dispatch("dragleave", cell(table, "a", 3), table);
  await update();
  expect(table.querySelector(".et-drop")).toBeNull();
  dispatch("dragover", find(table, ".et-header"));
  dispatch("drop", cell(table, "a", 3));
  expect(external).toHaveBeenCalledWith(
    expect.objectContaining({ column: "a", start: 570, end: 590, dataTransfer: transfer }),
  );
});

it("virtualizes both axes, exposes searchable placeholders, and scrolls/focuses distant targets", async () => {
  const columns = Array.from({ length: 30 }, (_, i) => ({
    id: `room-${i}`,
    label: `Room ${i}`,
    width: 150,
    ...(i === 0 ? { pinned: "start" as const } : i === 29 ? { pinned: "end" as const } : {}),
  }));
  const item = { id: "remote", column: "room-22", start: 1100, end: 1120, title: "Visible booking" };
  const { table, scroller } = mount({
    start: 0,
    end: 1440,
    step: 10,
    columns,
    items: [item],
    virtualize: "auto",
    virtualizeThreshold: 10,
    findInPage: true,
    now: 1105,
    getItemText: () => "Search needle",
    onItemClick: vi.fn(),
  });
  await frame();
  const root = find(table, ".et--virtual");
  expect(root.querySelectorAll(".et-cell").length).toBeLessThan((144 * 30) / 4);
  expect(root.getAttribute("aria-rowcount")).toBe("145");
  expect(find(root, ".et-gap").hasAttribute("aria-colspan")).toBe(true);
  expect(root.querySelector('.et-cell[data-column="room-29"]')).not.toBeNull();
  const placeholder = find(root, '.et-find[data-row="110"][hidden="until-found"]');
  expect(placeholder.textContent).toContain("Search needle");
  placeholder.removeAttribute("hidden");
  placeholder.dispatchEvent(new Event("beforematch", { bubbles: true }));
  await frame();
  expect(placeholder.getAttribute("hidden")).toBe("until-found");
  expect(table.scrollToNow({ block: "center" })).toBe(true);
  expect(scroller.scrollTop).toBeGreaterThan(0);
  expect(table.scrollToColumn(item.column)).toBe(true);
  expect(scroller.scrollLeft).toBeGreaterThan(0);
  expect(table.focusItem(item.id)).toBe(true);
  await frame();
  expect(document.activeElement).toBe(card(table, item.id));
  expect(card(table, item.id).textContent).toContain("Visible booking");
  expect(card(table, item.id).textContent).not.toContain("Search needle");
  expect(card(table, item.id).closest("[role=row]")?.getAttribute("aria-rowindex")).toBe("112");
  table.findInPage = false;
  await update();
  expect(root.querySelector(".et-find")).toBeNull();
  table.virtualize = false;
  table.columns = columns.slice(0, 3);
  table.items = [];
  await update();
  expect(root.classList.contains("et--virtual")).toBe(false);
});

it("reconciles focused items after updates and releases controllers on disconnect", async () => {
  const move = vi.fn();
  const { table, scroller } = mount({
    onItemMove: (event) => {
      move(event);
      table.items = table.items.map((item) =>
        item.id === event.item.id ? { ...item, column: event.column, start: event.start, end: event.end } : item,
      );
    },
  });
  expect(table.focusItem("one")).toBe(true);
  key(card(table, "one"), " ");
  key(card(table, "one"), "ArrowDown");
  key(card(table, "one"), "Enter");
  await update();
  expect(document.activeElement).toBe(card(table, "one"));
  expect(card(table, "one").closest(".et-cell")?.getAttribute("data-row")).toBe("1");

  const pendingCard = card(table, "one");
  const pos = center(pendingCard);
  const base = { bubbles: true, cancelable: true, pointerType: "mouse", pointerId: 7, button: 0, isPrimary: true };
  pendingCard.dispatchEvent(new PointerEvent("pointerdown", { ...base, ...pos, buttons: 1 }));
  table.remove();
  const to = { clientX: pos.clientX + 250, clientY: pos.clientY + 120 };
  window.dispatchEvent(new PointerEvent("pointermove", { ...base, ...to, buttons: 1 }));
  window.dispatchEvent(new PointerEvent("pointerup", { ...base, ...to }));
  expect(move).toHaveBeenCalledTimes(1);
  expect(table.querySelector(".et")).toBeNull();
  expect(table.focusItem("one")).toBe(false);
  expect(table.scrollToTime(540)).toBe(false);
  expect(table.scrollToNow()).toBe(false);
  expect(table.scrollToColumn("a")).toBe(false);
  table.refresh();
  table.items = [two];
  scroller.append(table);
  expect(card(table, "two")).not.toBeNull();
  const list = [...table.items] as TimetableItem[];
  table.items = list;
  list.push(three);
  table.refresh();
  expect(card(table, "three").textContent).toContain("Review");
  expect(table.isConnected).toBe(true);
});

it("applies shared theme variables and handles overnight carry-over and hidden bar metadata", async () => {
  const overnight = { id: "overnight", column: "a", start: "23:30", end: "00:30" };
  const { table } = mount({
    start: "00:00",
    end: "24:00",
    step: 15,
    items: [overnight],
    columns: [
      { id: "day-1", children: [a] },
      { id: "day-2", children: [b] },
    ],
    nextDayColumn: (id) => (id === "a" ? "b" : undefined),
    onItemClick: vi.fn(),
    maxBarLanes: 0,
  });
  table.classList.add("et-theme-astryx-neutral");
  table.style.setProperty("--et-card-radius", "11px");
  const primary = find(table, '.et-cell[data-column="a"] [data-item="overnight"]');
  expect(getComputedStyle(primary).borderRadius).toBe("11px");
  expect(find(table, '.et-cell[data-column="b"] [data-item="overnight"]').textContent).toContain("overnight");
  expect(find(table, '.et-header[data-column="a"] .et-header-badge').dataset.hiddenBars).toBe("1");
  expect(table.querySelector(".et-bar")).toBeNull();
  table.nextDayColumn = false;
  table.maxBarLanes = undefined;
  table.refresh();
  await update();
  expect(table.querySelector('.et-cell[data-column="b"] [data-item="overnight"]')).toBeNull();
  expect(table.querySelector(".et-header-badge")).toBeNull();
  expect(table.querySelector(".et-bar")).not.toBeNull();
});

it("recovers from invalid first renders after corrections to attributes and properties", async () => {
  // Capture the exception at the lifecycle boundary so the browser runner does not treat it as unhandled.
  const errors = vi.fn();
  class RecoveringTimetable extends ElasticTimetableElement {
    override connectedCallback() {
      try {
        super.connectedCallback();
      } catch (error) {
        errors(error);
      }
    }
  }
  customElements.define("et-recovery-test", RecoveringTimetable);

  const scroller = fixture();
  const table = document.createElement("et-recovery-test") as RecoveringTimetable;
  Object.assign(table, { start: 540, end: 540, columns: [a], items: [one] });
  scroller.append(table);
  expect(errors).toHaveBeenLastCalledWith(expect.objectContaining({ message: "end must be after start" }));
  expect(table.childElementCount).toBe(0);
  table.setAttribute("end", "10:00");
  await update();
  expect(card(table, "one").textContent).toContain("Consult");

  table.remove();
  table.items = [one, one];
  scroller.append(table);
  expect(errors).toHaveBeenLastCalledWith(expect.objectContaining({ message: 'Duplicate item id: "one"' }));
  expect(table.childElementCount).toBe(0);
  table.remove();
  table.items = [one];
  const renderError = new Error("Renderer unavailable");
  table.renderItem = () => {
    throw renderError;
  };
  scroller.append(table);
  expect(errors).toHaveBeenLastCalledWith(renderError);
  expect(table.childElementCount).toBe(0);
  table.renderItem = undefined;
  await update();
  expect(table.querySelectorAll(".et")).toHaveLength(1);
  expect(table.querySelectorAll('[role="status"]')).toHaveLength(1);
  expect(card(table, "one").textContent).toContain("Consult");
});

it("exposes pinned top callbacks and events with click-only buttons and a cell trigger", async () => {
  const item = { id: "queued", column: "a", title: "Queued" };
  const click = vi.fn();
  const doubleClick = vi.fn();
  const cellClick = vi.fn();
  const { table, scroller } = mount({
    pinnedTopItems: [item],
    pinnedTopLabel: "Queue",
    pinnedTopItemClassName: () => "custom-queue",
    getPinnedTopItemText: () => "Queued appointment",
    onPinnedTopItemClick: click,
    onPinnedTopCellClick: cellClick,
  });
  const bubbledClick = vi.fn();
  scroller.addEventListener("et-pinned-top-item-click", bubbledClick);
  table.addEventListener("et-pinned-top-item-double-click", doubleClick);
  const cellEvent = vi.fn();
  table.addEventListener("et-pinned-top-cell-click", (event) => cellEvent(event.detail));
  await update();

  const pinned = find(table, "button.et-pinned-card.custom-queue");
  expect(pinned.textContent).toBe("Queued");
  expect(pinned.hasAttribute("data-et-pinned-draggable")).toBe(false);
  pinned.click();
  const keyboard = { anchor: pinned, point: null, via: "keyboard" };
  expect(click).toHaveBeenCalledWith(item, keyboard);
  expect(bubbledClick).toHaveBeenCalledWith(
    expect.objectContaining({ detail: { item, info: keyboard }, composed: true }),
  );
  mouse(pinned, "dblclick", { detail: 2 });
  expect(doubleClick).toHaveBeenCalledWith(
    expect.objectContaining({
      detail: { item, info: { anchor: pinned, point: { x: 12, y: 18 }, via: "pointer" } },
    }),
  );

  const trigger = find(table, '[data-pinned-column="a"] > button.et-cell-hit');
  expect(trigger.getAttribute("aria-label")).toBe("Queue, Room A");
  trigger.click();
  expect(cellClick).toHaveBeenCalledWith(expect.objectContaining({ id: "a" }));
  expect(cellEvent).toHaveBeenCalledWith(expect.objectContaining({ id: "a" }));

  table.onPinnedTopItemClick = undefined;
  await update();
  expect(find(table, ".et-pinned-card").tagName).toBe("BUTTON");
  table.removeEventListener("et-pinned-top-item-double-click", doubleClick);
  await update();
  expect(find(table, ".et-pinned-card").tagName).toBe("DIV");

  table.onPinnedTopItemDoubleClick = vi.fn();
  table.onPinnedTopItemSchedule = vi.fn();
  await update();
  const editable = find(table, "button.et-pinned-card");
  mouse(editable, "dblclick", { detail: 2 });
  expect(table.onPinnedTopItemDoubleClick).toHaveBeenCalledWith(item, expect.objectContaining({ via: "pointer" }));
  editable.focus();
  key(editable, " ");
  await update();
  expect(find(table, '[role="status"]').textContent).toContain("Queued appointment");
});

it.each([false, true])("focuses the first expanded cell with interactive=%s", async (interactive) => {
  const { table } = mount({
    items: [],
    collapseEmptyRanges: true,
    virtualize: true,
    ...(interactive ? { onCellClick: vi.fn() } : {}),
  });
  const toggle = find(table, ".et-collapsed-toggle");
  toggle.focus();
  toggle.click();
  await update();
  const first = cell(table, "a", 0);
  expect(find(table, ".et").getAttribute("role")).toBe(interactive ? "grid" : "table");
  expect(document.activeElement).toBe(interactive ? find(first, ".et-cell-hit") : first);
  expect(document.activeElement?.getAttribute("tabindex")).toBe(interactive ? "0" : "-1");
});

it("exposes buffer and group context and highlights sibling bars from pinned focus and hover", () => {
  const { table } = mount({
    items: [{ ...one, groupId: "visit", bufferBefore: 5, bufferAfter: 10 }],
    pinnedTopItems: [{ id: "queued", column: "b", groupId: "visit" }],
  });
  const pinned = find(table, ".et-pinned-card");
  const body = card(table, "one");
  const bar = find(table, '.et-bar[data-item="one"]');
  expect(body.querySelector(".et-card-buffer--before")?.getAttribute("aria-hidden")).toBe("true");
  expect(body.textContent).toContain("Buffer before: 5 min.");
  expect(body.textContent).toContain("Buffer after: 10 min.");
  pinned.focus();
  expect(document.activeElement).toBe(pinned);
  expect(body.getAttribute("aria-description")).toBe("Linked to the active item");
  expect(bar.classList.contains("et-bar--group-linked")).toBe(true);
  expect(bar.classList.contains("et-bar--linked")).toBe(false);

  pinned.blur();
  expect(body.hasAttribute("aria-description")).toBe(false);
  pinned.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
  expect(body.classList.contains("et-card--group-linked")).toBe(true);
  expect(bar.classList.contains("et-bar--group-linked")).toBe(true);
  pinned.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, pointerType: "mouse" }));
  expect(body.classList.contains("et-card--group-linked")).toBe(false);
  expect(bar.classList.contains("et-bar--group-linked")).toBe(false);
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createColumnEditController } from "./dom/columnEdit.js";
import { resolveExternalDrag } from "./dom/externalDrag.js";
import { createItemEditController } from "./dom/itemEdit.js";
import { createRangeSelectController } from "./dom/rangeSelect.js";
import { computeLayout } from "./layout.js";
import { indexPlacements } from "./view.js";

class TestElement {
  readonly dataset: Record<string, string> = {};
  readonly ancestors = new Map<string, TestElement>();
  readonly attributes = new Set<string>();

  closest(selector: string) {
    return this.ancestors.get(selector) ?? null;
  }

  hasAttribute(name: string) {
    return this.attributes.has(name);
  }

  asHTMLElement() {
    return this as unknown as HTMLElement;
  }
}

const layoutOptions = { start: 0, end: 120, step: 15 };
const columnDefs = [{ id: "a" }, { id: "group", collapsible: true, children: [{ id: "b" }] }];
const booking = { id: "booking", column: "a", start: 0, end: 15 };

const keyboard = (key: string, target: TestElement, shiftKey = false) => ({
  key,
  target: target.asHTMLElement(),
  shiftKey,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  preventDefault: vi.fn(),
});

const pointerDown = (pointerId: number, target: TestElement, clientX = 0, isPrimary = true) => ({
  pointerId,
  target: target.asHTMLElement(),
  isPrimary,
  pointerType: "mouse",
  button: 0,
  clientX,
  clientY: 0,
  preventDefault: vi.fn(),
  stopPropagation: vi.fn(),
});

beforeEach(() => vi.stubGlobal("Element", TestElement));
afterEach(() => vi.unstubAllGlobals());

describe("item edit reconciliation", () => {
  function setup() {
    const layout = computeLayout([booking], columnDefs, layoutOptions);
    const cell = new TestElement();
    Object.assign(cell.dataset, { row: "0", column: "a" });
    const card = new TestElement();
    card.dataset.item = booking.id;
    card.ancestors.set(".et-card", card);
    card.ancestors.set(".et-cell", cell);
    card.attributes.add("data-et-draggable");
    const opts = {
      layout,
      cardsByCell: indexPlacements(layout).cardsByCell,
      itemById: new Map([[booking.id, booking]]),
      getRoot: () => null,
      getCorner: () => null,
      onItemMove: vi.fn(),
      onItemResize: vi.fn(),
      resizeEdges: "both" as const,
      canDragItem: undefined,
      canDropItem: () => true as boolean | string,
      getDragMessage: undefined,
      getItemText: (item: typeof booking) => item.id,
      hasItemClick: false,
      onItemContextMenu: undefined,
    };
    return { controller: createItemEditController(opts, vi.fn()), card, opts };
  }

  it.each([false, true])("revalidates a move before Enter even without explicit reconciliation (%s)", (reconcile) => {
    const { controller, card, opts } = setup();
    controller.onKeyDown(keyboard(" ", card));
    controller.onKeyDown(keyboard("ArrowDown", card));
    expect(controller.getSnapshot().session).toMatchObject({ allowed: true, change: { start: 15 } });
    controller.updateOptions({ ...opts, canDropItem: () => "Blocked by the updated schedule" });
    if (reconcile) {
      controller.reconcile();
      expect(controller.getSnapshot().session).toMatchObject({
        allowed: false,
        reason: "Blocked by the updated schedule",
      });
    }
    expect(controller.onKeyDown(keyboard("Enter", card))).toBe(true);
    expect(opts.onItemMove).not.toHaveBeenCalled();
  });

  it("revalidates a batch move with the latest batch guard", () => {
    const { card, opts } = setup();
    const second = { ...booking, id: "second", column: "b" };
    const layout = computeLayout([booking, second], columnDefs, layoutOptions);
    const onItemsMove = vi.fn();
    const batchOptions = {
      ...opts,
      layout,
      cardsByCell: indexPlacements(layout).cardsByCell,
      itemById: new Map([
        [booking.id, booking],
        [second.id, second],
      ]),
      selectedIds: new Set([booking.id, second.id]),
      onItemsMove,
    };
    const controller = createItemEditController(batchOptions, vi.fn());
    controller.onKeyDown(keyboard(" ", card));
    controller.onKeyDown(keyboard("ArrowDown", card));
    expect(controller.getSnapshot().session).toMatchObject({
      allowed: true,
      batchMove: {
        changes: [
          { column: "a", start: 15 },
          { column: "b", start: 15 },
        ],
      },
    });
    controller.updateOptions({ ...batchOptions, canDropItems: () => false });
    controller.reconcile();
    expect(controller.getSnapshot().session?.allowed).toBe(false);
    controller.onKeyDown(keyboard("Enter", card));
    expect(onItemsMove).not.toHaveBeenCalled();
  });

  it("recomputes a pending resize using the latest row boundaries and item instance", () => {
    const { controller, card, opts } = setup();
    controller.onKeyDown(keyboard(" ", card, true));
    controller.onKeyDown(keyboard("ArrowDown", card));
    expect(controller.getSnapshot().session).toMatchObject({ kind: "resize", change: { end: 30 } });

    const latest = { ...booking };
    const layout = computeLayout([latest], columnDefs, { ...layoutOptions, step: 30 });
    controller.updateOptions({
      ...opts,
      layout,
      itemById: new Map([[latest.id, latest]]),
      cardsByCell: indexPlacements(layout).cardsByCell,
    });
    controller.reconcile();
    expect(controller.getSnapshot().session).toMatchObject({ kind: "resize", allowed: true, change: { end: 60 } });
    controller.onKeyDown(keyboard("Enter", card));
    expect(opts.onItemResize).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ end: 60 }));
    expect(opts.onItemResize.mock.calls[0]?.[0].item).toBe(latest);
  });

  it.each(["collapsed", "missing", "item removed"])(
    "cancels a pending move when the target or source is %s",
    (change) => {
      const { controller, card, opts } = setup();
      controller.onKeyDown(keyboard(" ", card));
      controller.onKeyDown(keyboard("ArrowRight", card));
      expect(controller.getSnapshot().session).toMatchObject({ allowed: true, change: { column: "b" } });

      const activeItems = change === "item removed" ? [] : [booking];
      const layout = computeLayout(activeItems, change === "missing" ? columnDefs.slice(0, 1) : columnDefs, {
        ...layoutOptions,
        collapsedGroupIds: change === "collapsed" ? ["group"] : [],
      });
      controller.updateOptions({
        ...opts,
        layout,
        cardsByCell: indexPlacements(layout).cardsByCell,
        itemById: new Map(activeItems.map((item) => [item.id, item])),
      });
      controller.reconcile();
      expect(controller.getSnapshot().session).toBeNull();
      controller.onKeyDown(keyboard("Enter", card));
      expect(opts.onItemMove).not.toHaveBeenCalled();
    },
  );
});

describe("collapsed summary drop targets", () => {
  it("rejects external drops and pointer or keyboard range selection on summary cells", () => {
    const layout = computeLayout([], columnDefs, { ...layoutOptions, collapsedGroupIds: ["group"] });
    const cell = new TestElement();
    Object.assign(cell.dataset, { row: "0", column: "group" });
    cell.ancestors.set(".et-cell", cell);
    const root = { contains: (element: HTMLElement) => element === cell.asHTMLElement() } as HTMLElement;
    const canDropExternal = vi.fn(() => true);
    expect(
      resolveExternalDrag(root, cell.asHTMLElement(), {} as DataTransfer, {
        layout,
        externalDropDuration: undefined,
        isCellDisabled: undefined,
        canDropExternal,
      }),
    ).toBeNull();
    expect(canDropExternal).not.toHaveBeenCalled();

    const onRangeSelect = vi.fn();
    const range = createRangeSelectController(
      {
        layout,
        getRoot: () => root,
        getCorner: () => null,
        isCellDisabled: undefined,
        onRangeSelect,
        canSelectRange: undefined,
      },
      vi.fn(),
    );
    range.onPointerDown(pointerDown(1, cell));
    expect(range.onKeyDown(keyboard("ArrowDown", cell, true))).toBe(false);
    expect(range.getSession()).toBeNull();
    expect(onRangeSelect).not.toHaveBeenCalled();
  });
});

describe("column pointer sessions", () => {
  it("replaces duplicate resize and reorder listeners and only commits the active pointer", () => {
    const win = new EventTarget();
    const remove = vi.spyOn(win, "removeEventListener");
    const firstHeader = { getBoundingClientRect: () => ({ left: 0, right: 100, width: 100 }) };
    const secondHeader = { getBoundingClientRect: () => ({ left: 100, right: 200, width: 100 }) };
    const root = {
      ownerDocument: { defaultView: win },
      querySelector: (selector: string) => (selector.includes('data-column="a"') ? firstHeader : secondHeader),
    } as unknown as HTMLElement;
    const resizeHandle = new TestElement();
    resizeHandle.dataset.etColResize = "a";
    resizeHandle.ancestors.set("[data-et-col-resize]", resizeHandle);
    const header = new TestElement();
    header.dataset.etColReorder = "a";
    header.ancestors.set(".et-header--leaf[data-et-col-reorder]", header);
    const onColumnResize = vi.fn();
    const onColumnReorder = vi.fn();
    const controller = createColumnEditController(
      {
        layout: computeLayout([], [{ id: "a" }, { id: "b" }], layoutOptions),
        getRoot: () => root,
        isRtl: () => false,
        resizableColumns: true,
        onColumnResize,
        onColumnReorder,
      },
      vi.fn(),
    );
    const dispatch = (type: string, pointerId: number, clientX: number) =>
      win.dispatchEvent(Object.assign(new Event(type), { pointerId, clientX, clientY: 0 }));

    controller.onPointerDown(pointerDown(1, resizeHandle));
    dispatch("pointermove", 1, 25);
    controller.onPointerDown(pointerDown(2, resizeHandle, 10));
    expect(remove).toHaveBeenCalledTimes(4);
    controller.onPointerDown(pointerDown(3, resizeHandle, 0, false));
    dispatch("pointermove", 1, 100);
    dispatch("pointercancel", 1, 0);
    dispatch("pointerup", 3, 0);
    expect(onColumnResize).not.toHaveBeenCalled();
    expect(controller.getSnapshot().resizing?.width).toBe(100);
    dispatch("pointermove", 2, 40);
    dispatch("pointerup", 2, 40);
    dispatch("pointerup", 2, 40);
    expect(onColumnResize).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ width: 130 }));
    expect(controller.getSnapshot().resizing).toBeNull();

    controller.onPointerDown(pointerDown(4, header));
    dispatch("pointermove", 4, 190);
    expect(controller.getSnapshot().reordering?.preview?.allowed).toBe(true);
    controller.onPointerDown(pointerDown(5, header));
    expect(remove).toHaveBeenCalledTimes(12);
    expect(controller.getSnapshot().reordering).toBeNull();
    dispatch("pointerup", 4, 190);
    expect(onColumnReorder).not.toHaveBeenCalled();
    dispatch("pointermove", 5, 190);
    dispatch("pointerup", 5, 190);
    expect(onColumnReorder).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ orderedIds: ["b", "a"] }));
    expect(remove).toHaveBeenCalledTimes(16);
    controller.destroy();
  });
});

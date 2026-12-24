import { assert, describe, expect, it, vi } from "vitest";
import { applyItemChange, createScheduleHistory, historyKeyAction, type TimetableItem } from "./index.js";

describe("createScheduleHistory", () => {
  it("starts with a stable, unlabeled snapshot and ignores empty operations", () => {
    const history = createScheduleHistory(1);
    const snapshot = history.getSnapshot();
    const listener = vi.fn();
    history.subscribe(listener);

    expect(snapshot).toStrictEqual({ present: 1, past: [], future: [], canUndo: false, canRedo: false });
    expect(history.undo()).toBeUndefined();
    expect(history.redo()).toBeUndefined();
    history.clear();
    expect(history.batch(() => "ok", "empty")).toBe("ok");
    expect(history.getSnapshot()).toBe(snapshot);
    expect(listener).not.toHaveBeenCalled();
  });

  it("pushes values and updaters, restores labels in both directions, and discards a redo branch", () => {
    const history = createScheduleHistory(0);
    const listener = vi.fn();
    history.subscribe(listener);

    expect(history.push(1, "move")).toBe(1);
    expect(history.push((current) => current + 1, "resize")).toBe(2);
    expect(history.push(3)).toBe(3);
    expect(history.getSnapshot()).toStrictEqual({
      present: 3,
      past: [0, 1, 2],
      future: [],
      canUndo: true,
      canRedo: false,
    });
    expect(history.undo()).toBe(2);
    expect(history.getSnapshot().label).toBe("resize");
    expect(history.undo()).toBe(1);
    expect(history.getSnapshot()).toStrictEqual({
      present: 1,
      past: [0],
      future: [2, 3],
      canUndo: true,
      canRedo: true,
      label: "move",
    });
    expect(history.undo()).toBe(0);
    expect(history.undo()).toBeUndefined();
    expect(history.redo()).toBe(1);
    expect(history.redo()).toBe(2);
    expect(history.redo()).toBe(3);
    expect(history.redo()).toBeUndefined();
    expect(history.undo()).toBe(2);
    expect(history.push(4)).toBe(4);
    expect(history.getSnapshot()).toStrictEqual({
      present: 4,
      past: [0, 1, 2],
      future: [],
      canUndo: true,
      canRedo: false,
    });
    expect(listener).toHaveBeenCalledTimes(11);
    expect(listener).toHaveBeenLastCalledWith(history.getSnapshot());
  });

  it("uses Object.is and preserves the redo branch and label on an equal push", () => {
    const history = createScheduleHistory(NaN);
    const original = history.getSnapshot();
    expect(history.push(NaN, "ignored")).toBeNaN();
    expect(history.getSnapshot()).toBe(original);
    history.push(-0, "negative");
    history.push(0, "positive");
    expect(history.getSnapshot().present).toBe(0);
    history.undo();
    const undone = history.getSnapshot();
    expect(history.push(-0, "ignored")).toBe(-0);
    expect(history.getSnapshot()).toBe(undone);
    expect(undone.future).toEqual([0]);
    expect(undone.label).toBe("negative");
  });

  it("compares states with the supplied equality and returns the stored value on no-ops", () => {
    const initial = { id: 1, title: "first" };
    const history = createScheduleHistory(initial, { isEqual: (a, b) => a.id === b.id });
    const original = history.getSnapshot();
    expect(history.push({ id: 1, title: "ignored" })).toBe(initial);
    expect(history.replace({ id: 1, title: "ignored" })).toBe(initial);
    expect(
      history.batch(() => {
        history.push({ id: 2, title: "different" });
        return history.push({ id: 1, title: "ignored" });
      }, "ignored"),
    ).toEqual({ id: 1, title: "ignored" });
    expect(history.getSnapshot()).toBe(original);
  });

  it.each([-1, -Infinity, NaN, 1.5])("rejects invalid limit %s", (limit) => {
    const create = () => createScheduleHistory(0, { limit });
    expect(create).toThrow(RangeError);
    expect(create).toThrow("History limit must be a non-negative integer or Infinity");
  });

  it.each([
    { limit: undefined, size: 50, oldest: 5 },
    { limit: 0, size: 0, oldest: undefined },
    { limit: 2, size: 2, oldest: 53 },
    { limit: Infinity, size: 55, oldest: 0 },
  ])("retains $size entries for limit $limit", ({ limit, size, oldest }) => {
    const history = limit === undefined ? createScheduleHistory(0) : createScheduleHistory(0, { limit });
    for (let i = 1; i <= 55; i++) history.push(i);

    const snapshot = history.getSnapshot();
    expect(snapshot.past).toHaveLength(size);
    expect(snapshot.past[0]).toBe(oldest);
    expect(snapshot.present).toBe(55);
    expect(snapshot.canUndo).toBe(size > 0);
    for (let i = 0; i < size; i++) expect(history.undo()).toBe(54 - i);
    expect(history.undo()).toBeUndefined();
    for (let i = 0; i < size; i++) expect(history.redo()).toBe(56 - size + i);
    expect(history.getSnapshot()).toEqual(snapshot);
  });

  it("replaces the current value or label while retaining both stacks", () => {
    const history = createScheduleHistory(0);
    history.push(1);
    history.push(2);
    history.undo();
    const listener = vi.fn();
    history.subscribe(listener);

    expect(history.replace((current) => current + 4, "edited")).toBe(5);
    const edited = history.getSnapshot();
    expect(edited).toStrictEqual({
      present: 5,
      past: [0],
      future: [2],
      canUndo: true,
      canRedo: true,
      label: "edited",
    });
    expect(history.replace(5, "edited")).toBe(5);
    expect(history.getSnapshot()).toBe(edited);
    expect(history.replace(5, "")).toBe(5);
    expect(history.getSnapshot().label).toBe("");
    expect(history.replace(6, "")).toBe(6);
    expect(history.getSnapshot().present).toBe(6);
    expect(history.replace(6)).toBe(6);
    expect(history.getSnapshot()).not.toHaveProperty("label");
    expect(listener).toHaveBeenCalledTimes(4);
    expect(history.undo()).toBe(0);
    expect(history.redo()).toBe(6);
    expect(history.redo()).toBe(2);
  });

  it("emits once for nested pushes and records the batch's starting entry and label", () => {
    const history = createScheduleHistory(0, { limit: 2 });
    history.push(1, "first");
    history.push(2, "old branch");
    history.undo();
    const listener = vi.fn();
    history.subscribe(listener);

    expect(
      history.batch(() => {
        history.push(3, "move");
        history.batch(() => {
          expect(history.push((current) => current + 1, "resize")).toBe(4);
          expect(history.getSnapshot().present).toBe(4);
          expect(listener).not.toHaveBeenCalled();
        }, "inner");
        return history.getSnapshot().label;
      }, ""),
    ).toBe("inner");

    const snapshot = history.getSnapshot();
    expect(snapshot).toStrictEqual({ present: 4, past: [0, 1], future: [], canUndo: true, canRedo: false, label: "" });
    expect(listener).toHaveBeenCalledExactlyOnceWith(snapshot);
    expect(listener.mock.calls[0]?.[0]).toBe(snapshot);
    expect(history.undo()).toBe(1);
    expect(history.getSnapshot().label).toBe("first");
    expect(history.redo()).toBe(4);
    expect(history.getSnapshot().label).toBe("");
  });

  it("propagates a nested push and its label through an unlabeled outer batch", () => {
    const history = createScheduleHistory(0);
    history.batch(() => {
      history.replace(1, "preparation");
      history.batch(() => history.push(2, "inner change"));
    });
    expect(history.getSnapshot()).toMatchObject({ past: [0], future: [], present: 2, label: "inner change" });
    expect(history.undo()).toBe(0);
  });

  it("preserves both stacks for a batch of replacements and honors the batch label", () => {
    const history = createScheduleHistory(0);
    history.push(1);
    history.push(2);
    history.undo();
    const listener = vi.fn();
    history.subscribe(listener);
    const edited = history.batch(() => {
      history.replace(3, "edit");
      return history.getSnapshot();
    });
    expect(history.getSnapshot()).toBe(edited);
    expect(history.getSnapshot()).toMatchObject({ past: [0], future: [2], present: 3, label: "edit" });
    history.batch(() => history.replace(4, "edit"), "batch edit");
    expect(history.getSnapshot()).toMatchObject({ past: [0], future: [2], present: 4, label: "batch edit" });
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("restores the starting snapshot when a batch returns to its original value", () => {
    const history = createScheduleHistory(0);
    history.push(1);
    history.undo();
    const original = history.getSnapshot();
    const listener = vi.fn();
    history.subscribe(listener);

    history.batch(() => {
      history.push(2);
      history.batch(() => {
        history.push(3);
        history.push(2, "ignored");
      });
      expect(history.getSnapshot().label).toBeUndefined();
      history.push(0, "ignored");
    }, "ignored");

    expect(history.getSnapshot()).toBe(original);
    expect(listener).not.toHaveBeenCalled();
    expect(history.redo()).toBe(1);
  });

  it("rolls back inner failures to a savepoint and outer failures to the original snapshot", () => {
    const history = createScheduleHistory(0);
    history.push(1, "next");
    history.undo();
    const original = history.getSnapshot();
    const listener = vi.fn();
    const failure = new Error("failed edit");
    history.subscribe(listener);

    expect(() =>
      history.batch(() => {
        history.push(2);
        const savepoint = history.getSnapshot();
        expect(() =>
          history.batch(() => {
            history.push(3);
            throw failure;
          }),
        ).toThrow(failure);
        expect(history.getSnapshot()).toBe(savepoint);
        history.reset(4, "discarded");
        throw failure;
      }),
    ).toThrow(failure);
    expect(history.getSnapshot()).toBe(original);
    expect(listener).not.toHaveBeenCalled();

    history.batch(() => {
      expect(() =>
        history.batch(() => {
          history.push(3);
          throw failure;
        }),
      ).toThrow(failure);
      history.replace(2);
    });
    expect(history.getSnapshot()).toMatchObject({ present: 2, past: [], future: [1] });
    expect(listener).toHaveBeenCalledExactlyOnceWith(history.getSnapshot());
    expect(history.redo()).toBe(1);
  });

  it("clears either stack, keeps the current label, and resets the state and stacks", () => {
    const history = createScheduleHistory(0);
    const listener = vi.fn();
    history.subscribe(listener);
    history.push(1, "kept");
    history.clear();
    const cleared = history.getSnapshot();
    expect(cleared).toStrictEqual({ present: 1, past: [], future: [], canUndo: false, canRedo: false, label: "kept" });
    history.clear();
    expect(history.getSnapshot()).toBe(cleared);
    history.push(2);
    history.undo();
    history.clear();
    expect(history.getSnapshot()).toEqual(cleared);

    history.push(2);
    history.push(3);
    history.undo();
    expect(history.reset(2, "reset")).toBe(2);
    expect(history.getSnapshot()).toStrictEqual({
      present: 2,
      past: [],
      future: [],
      canUndo: false,
      canRedo: false,
      label: "reset",
    });
    expect(history.reset(0)).toBe(0);
    expect(history.getSnapshot()).not.toHaveProperty("label");
    const before = history.getSnapshot();
    history.reset(0);
    expect(history.getSnapshot()).toBe(before);
    expect(listener).toHaveBeenCalledTimes(11);
  });

  it("resets same-value states with either stack or a changed label", () => {
    const history = createScheduleHistory(0);
    history.push(1);
    history.reset(1);
    expect(history.getSnapshot().past).toEqual([]);
    history.push(2);
    history.undo();
    history.reset(1);
    expect(history.getSnapshot().future).toEqual([]);

    const listener = vi.fn();
    history.subscribe(listener);
    history.reset(1, "reloaded");
    const labelOnly = history.getSnapshot();
    expect(labelOnly.label).toBe("reloaded");
    expect(listener).toHaveBeenCalledExactlyOnceWith(labelOnly);
    listener.mockClear();
    history.batch(() => history.reset(1, "reloaded"));
    expect(history.getSnapshot()).toBe(labelOnly);
    expect(listener).not.toHaveBeenCalled();
  });

  it("isolates initial, input, updater and returned states from stored entries when cloning", () => {
    const initial = { item: { row: 0 } };
    const history = createScheduleHistory(initial, { clone: (state) => structuredClone(state) });
    initial.item.row = 9;
    const original = history.getSnapshot();
    expect(original.present.item.row).toBe(0);
    original.present.item.row = 9;
    expect(history.getSnapshot()).toBe(original);

    const input = { item: { row: 1 } };
    history.push(input).item.row = 9;
    input.item.row = 9;
    const pushed = history.getSnapshot();
    expect(pushed.past[0]?.item.row).toBe(0);
    expect(pushed.present.item.row).toBe(1);
    history.push((current) => {
      expect(current.item.row).toBe(1);
      current.item.row = 2;
      return current;
    }).item.row = 9;

    const undoResult = history.undo();
    assert(undoResult);
    undoResult.item.row = 9;
    const undone = history.getSnapshot();
    expect(undone.present.item.row).toBe(1);
    const future = undone.future[0];
    assert(future);
    expect(future.item.row).toBe(2);
    future.item.row = 9;
    const redoResult = history.redo();
    assert(redoResult);
    redoResult.item.row = 9;
    expect(history.getSnapshot().present.item.row).toBe(2);

    history.replace({ item: { row: 3 } }).item.row = 9;
    expect(history.getSnapshot().present.item.row).toBe(3);
    history.reset({ item: { row: 4 } }).item.row = 9;
    expect(history.getSnapshot().present.item.row).toBe(4);
  });

  it("clones equal-operation returns and supports undefined as a real history state", () => {
    const history = createScheduleHistory<{ row: number } | undefined>(undefined, {
      clone: (state) => state && { ...state },
      isEqual: (a, b) => a?.row === b?.row,
    });
    history.push({ row: 1 });
    const pushed = history.push({ row: 1 });
    const replaced = history.replace({ row: 1 });
    assert(pushed && replaced);
    pushed.row = 2;
    replaced.row = 2;
    expect(history.getSnapshot().present).toEqual({ row: 1 });
    expect(history.undo()).toBeUndefined();
    expect(history.getSnapshot().canRedo).toBe(true);
    expect(history.redo()).toEqual({ row: 1 });
  });

  it("subscribes independently and makes repeated unsubscribe safe", () => {
    const history = createScheduleHistory(0);
    const listener = vi.fn();
    const first = history.subscribe(listener);
    const second = history.subscribe(listener);
    expect(listener).not.toHaveBeenCalled();

    history.push(1);
    expect(listener).toHaveBeenCalledTimes(2);
    first();
    first();
    history.push(2);
    expect(listener).toHaveBeenCalledTimes(3);
    expect(listener).toHaveBeenLastCalledWith(history.getSnapshot());
    second();
    history.undo();
    expect(listener).toHaveBeenCalledTimes(3);
  });
});

describe("historyKeyAction", () => {
  it.each([
    [{ key: "z", ctrlKey: true }, "undo"],
    [{ key: "Z", metaKey: true }, "undo"],
    [{ key: "z", ctrlKey: true, shiftKey: true }, "redo"],
    [{ key: "Z", metaKey: true, shiftKey: true }, "redo"],
    [{ key: "Y", ctrlKey: true }, "redo"],
    [{ key: "y", metaKey: true }, null],
    [{ key: "y", ctrlKey: true, metaKey: true }, null],
    [{ key: "y", ctrlKey: true, shiftKey: true }, null],
    [{ key: "z", ctrlKey: true, altKey: true }, null],
    [{ key: "y", ctrlKey: true, altKey: true }, null],
    [{ key: "z" }, null],
    [{ key: "x", ctrlKey: true }, null],
  ] as const)("maps %j to %s", (key, action) => {
    expect(historyKeyAction(key)).toBe(action);
  });
});

describe("applyItemChange", () => {
  const first = Object.freeze({ id: "one", column: "a", start: "09:00", end: "09:30", title: "One" });
  const second = Object.freeze({ id: "two", column: "b", start: "09:00", end: "09:30", title: "Two" });
  const items: readonly (TimetableItem & { title: string })[] = Object.freeze([first, second]);

  it("updates matching IDs immutably and keeps metadata from the current items", () => {
    const changed = applyItemChange(items, {
      item: { ...first, title: "Old title" },
      column: "c",
      start: 580,
      end: 620,
    });
    expect(changed).not.toBe(items);
    expect(changed[0]).toEqual({ id: "one", column: "c", start: 580, end: 620, title: "One" });
    expect(changed[1]).toBe(second);
    expect(items[0]).toBe(first);
  });

  it("returns a shallow copy when the ID is missing", () => {
    const unchanged = applyItemChange(items, { item: { ...first, id: "missing" }, column: "c", start: 580, end: 620 });
    expect(unchanged).not.toBe(items);
    expect(unchanged[0]).toBe(first);
    expect(unchanged[1]).toBe(second);
  });
});

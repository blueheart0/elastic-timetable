import type { ItemChangeEvent } from "./drag.js";
import type { TimetableItem } from "./types.js";

export interface ScheduleHistoryOptions<S> {
  /** Maximum number of undo entries. Defaults to 50. */
  readonly limit?: number;
  /** Compares states before recording a change. Defaults to Object.is. */
  readonly isEqual?: (a: S, b: S) => boolean;
  /** Copies states on input and output. Use a deep copy for nested mutable state. */
  readonly clone?: (state: S) => S;
}

export interface ScheduleHistorySnapshot<S> {
  readonly present: S;
  /** Oldest entry first. */
  readonly past: readonly S[];
  /** Next redo entry first. */
  readonly future: readonly S[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly label?: string;
}

export interface ScheduleHistory<S> {
  readonly getSnapshot: () => ScheduleHistorySnapshot<S>;
  readonly push: (next: S | ((current: S) => S), label?: string) => S;
  readonly replace: (next: S | ((current: S) => S), label?: string) => S;
  readonly undo: () => S | undefined;
  readonly redo: () => S | undefined;
  /** Groups synchronous edits and rolls them back if the callback throws. */
  readonly batch: <R>(fn: () => R, label?: string) => R;
  readonly clear: () => void;
  readonly reset: (initial: S, label?: string) => S;
  readonly subscribe: (listener: (snapshot: ScheduleHistorySnapshot<S>) => void) => () => void;
}

interface Entry<S> {
  readonly value: S;
  readonly label: string | undefined;
}

interface Revision<S> {
  readonly present: Entry<S>;
  readonly past: readonly Entry<S>[];
  readonly future: readonly Entry<S>[];
  snapshot?: ScheduleHistorySnapshot<S>;
}

/** Creates a synchronous undo/redo store with referentially stable snapshots. */
export function createScheduleHistory<S>(
  initial: S,
  { limit = 50, isEqual = Object.is, clone = (state) => state }: ScheduleHistoryOptions<S> = {},
): ScheduleHistory<S> {
  if (limit < 0 || (limit !== Infinity && !Number.isInteger(limit))) {
    throw new RangeError("History limit must be a non-negative integer or Infinity");
  }

  const listeners = new Set<(snapshot: ScheduleHistorySnapshot<S>) => void>();
  let revision: Revision<S> = { present: { value: clone(initial), label: undefined }, past: [], future: [] };
  let transaction: { pushed: boolean; resetTo?: Revision<S> } | undefined;

  const getSnapshot = (): ScheduleHistorySnapshot<S> => {
    const { present, past, future } = revision;
    revision.snapshot ??= {
      present: clone(present.value),
      past: past.map((entry) => clone(entry.value)),
      future: future.map((entry) => clone(entry.value)),
      canUndo: past.length > 0,
      canRedo: future.length > 0,
      ...(present.label === undefined ? {} : { label: present.label }),
    };
    return revision.snapshot;
  };

  const notify = () => {
    for (const listener of [...listeners]) listener(getSnapshot());
  };

  const commit = (next: Revision<S>) => {
    revision = next;
    if (!transaction) notify();
  };

  const appendPast = ({ past, present }: Revision<S>) => [...past, present].slice(Math.max(0, past.length + 1 - limit));

  const resolve = (next: S | ((current: S) => S)): S =>
    typeof next === "function" ? (next as (current: S) => S)(clone(revision.present.value)) : next;

  return {
    getSnapshot,
    push(next, label) {
      const value = resolve(next);
      if (isEqual(revision.present.value, value)) return clone(revision.present.value);

      const present = { value: clone(value), label };
      if (transaction) transaction.pushed = true;
      commit({ present, past: appendPast(revision), future: [] });
      return clone(present.value);
    },
    replace(next, label) {
      const value = resolve(next);
      const { present: previous, past, future } = revision;
      if (isEqual(previous.value, value) && previous.label === label) return clone(previous.value);

      const present = { value: clone(value), label };
      commit({ present, past, future });
      return clone(present.value);
    },
    undo() {
      const { past, present: previous, future } = revision;
      const present = past.at(-1);
      if (!present) return undefined;

      commit({ present, past: past.slice(0, -1), future: [previous, ...future] });
      return clone(present.value);
    },
    redo() {
      const [present, ...future] = revision.future;
      if (!present) return undefined;

      commit({ present, past: appendPast(revision), future });
      return clone(present.value);
    },
    batch(fn, label) {
      const before = revision;
      const parent = transaction;
      const current: NonNullable<typeof transaction> = { pushed: false };
      transaction = current;

      let result: ReturnType<typeof fn>;
      try {
        result = fn();
        if (revision !== before) {
          const baseline = current.resetTo ?? before;
          if (!current.resetTo && isEqual(before.present.value, revision.present.value)) {
            revision = before;
          } else {
            const present = { value: revision.present.value, label: label ?? revision.present.label };
            if (current.pushed) {
              const past =
                current.resetTo && isEqual(baseline.present.value, present.value)
                  ? baseline.past
                  : appendPast(baseline);
              revision = { present, past, future: [] };
            } else if (present.label !== revision.present.label) {
              revision = { present, past: revision.past, future: revision.future };
            }
            if (parent) {
              if (current.resetTo) {
                parent.resetTo = current.resetTo;
                parent.pushed = false;
              }
              parent.pushed ||= current.pushed;
            }
          }
        }
      } catch (error) {
        revision = before;
        throw error;
      } finally {
        transaction = parent;
      }
      if (!parent && revision !== before) notify();
      return result;
    },
    clear() {
      const { present, past, future } = revision;
      if (past.length || future.length) commit({ present, past: [], future: [] });
    },
    reset(initial, label) {
      const { present: previous, past, future } = revision;
      const present = { value: clone(initial), label };
      if (transaction) transaction.pushed = false;
      if (past.length || future.length || !Object.is(previous.value, present.value) || previous.label !== label) {
        const resetTo = { present, past: [], future: [] };
        if (transaction) transaction.resetTo = resetTo;
        commit(resetTo);
      } else if (!transaction) {
        notify();
      }
      return clone(present.value);
    },
    subscribe(listener) {
      const subscription = (snapshot: ScheduleHistorySnapshot<S>) => listener(snapshot);
      listeners.add(subscription);
      return () => {
        listeners.delete(subscription);
      };
    },
  };
}

export type HistoryKeyAction = "undo" | "redo";

export function historyKeyAction(event: {
  readonly key: string;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly shiftKey?: boolean;
  readonly altKey?: boolean;
}): HistoryKeyAction | null {
  if (event.altKey || !(event.ctrlKey || event.metaKey)) return null;

  const key = event.key.toLowerCase();
  if (key === "z") return event.shiftKey ? "redo" : "undo";
  if (key === "y" && event.ctrlKey && !event.metaKey && !event.shiftKey) return "redo";
  return null;
}

/** Applies the edited position to every item with the matching ID. */
export function applyItemChange<T extends TimetableItem>(
  items: readonly T[],
  { item, column, start, end }: Pick<ItemChangeEvent<T>, "item" | "column" | "start" | "end">,
): T[] {
  return items.map((entry) => (entry.id === item.id ? { ...entry, column, start, end } : entry));
}

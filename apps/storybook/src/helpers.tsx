import {
  type ColumnDef,
  computeLayout,
  ElasticTimetable,
  type ElasticTimetableProps,
  type PinnedTopItem,
  type TimetableItem,
} from "@blueheart0/elastic-timetable-react";
import type { ReactNode } from "react";
import { Bi, type L } from "./i18n";

export interface TitledItem extends TimetableItem {
  readonly title: string;
}

/** Leaf columns `A`, `B`, `C`… with the same id and label. */
export const plainColumns = (...ids: string[]): ColumnDef[] => ids.map((id) => ({ id, label: id }));

/** Short way to write an item: `item("a", "A", "09:00", "09:30", "Kim")`. */
export const item = (
  id: string,
  column: string,
  start: TimetableItem["start"],
  end: TimetableItem["end"],
  title = id,
  order?: number,
): TitledItem => ({ id, column, start, end, title, ...(order === undefined ? {} : { order }) });

export interface ExampleProps<T extends TimetableItem, P extends PinnedTopItem = PinnedTopItem>
  extends ElasticTimetableProps<T, P> {
  /** One or two sentences on what to look at. */
  readonly note?: L;
  /** Height of the scrolling box around the table. Omit to let the page scroll. */
  readonly frameHeight?: number | string;
  /** Show the items the layout did not place (`skipped`). */
  readonly showSkipped?: boolean;
  /** Text shown under the table (e.g. what was clicked). */
  readonly footer?: ReactNode;
}

/** A timetable in a scrolling frame, with an optional note above and the skipped items below. */
export function Example<T extends TimetableItem, P extends PinnedTopItem = PinnedTopItem>({
  note,
  frameHeight,
  showSkipped,
  footer,
  ...props
}: ExampleProps<T, P>) {
  const table = <ElasticTimetable<T, P> {...props} />;
  let skipped: string | null = null;
  if (showSkipped) {
    const { start, end, step, mode, minLines, nextDayColumn } = props;
    const layout = computeLayout(props.items, props.columns, {
      start,
      end,
      step,
      ...(mode === undefined ? {} : { mode }),
      ...(minLines === undefined ? {} : { minLines }),
      ...(nextDayColumn === undefined ? {} : { nextDayColumn }),
    });
    skipped =
      layout.skipped.length === 0
        ? "skipped: (none)"
        : `skipped:\n${layout.skipped.map((s) => `  ${s.itemId} → ${s.reason}`).join("\n")}`;
  }
  return (
    <div>
      {note && (
        <p className="sb-note">
          <Bi {...note} />
        </p>
      )}
      {frameHeight === undefined ? (
        table
      ) : (
        <div
          className="sb-frame"
          style={{ "--frame-height": typeof frameHeight === "number" ? `${frameHeight}px` : frameHeight } as never}
        >
          {table}
        </div>
      )}
      {footer && (
        <p className="sb-result" aria-live="polite" data-testid="footer">
          {footer}
        </p>
      )}
      {skipped && (
        <pre className="sb-result" data-testid="skipped">
          {skipped}
        </pre>
      )}
    </div>
  );
}

/** Runs `fn` and shows the error it throws, for rules that reject bad input. */
export function Throws({ note, fn }: { readonly note?: L; readonly fn: () => unknown }) {
  let message: string;
  try {
    fn();
    message = "No error (unexpected)";
  } catch (error) {
    message = `${(error as Error).name}: ${(error as Error).message}`;
  }
  return (
    <div>
      {note && (
        <p className="sb-note">
          <Bi {...note} />
        </p>
      )}
      <pre className="sb-result sb-error" data-testid="error">
        {message}
      </pre>
    </div>
  );
}

/**
 * A word to search for, drawn with CSS generated content so that find in page does not match the note itself
 * (the first match would otherwise be the note, not the table).
 */
export function SearchWord({ text }: { readonly text: string }) {
  return <code className="sb-search-word" data-text={text} />;
}

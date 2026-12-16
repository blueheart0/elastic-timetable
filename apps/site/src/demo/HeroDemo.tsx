import { Button } from "@astryxdesign/core/Button";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import {
  computeLayout,
  ElasticTimetable,
  formatMinutes,
  type ItemChangeEvent,
  type SpanMode,
  type TimetableItem,
  toMinutes,
} from "@blueheart0/elastic-timetable-react";
import { useMemo, useState } from "react";
import { strings } from "../i18n";
import type { Lang } from "../router";

interface Booking extends TimetableItem {
  readonly title: string;
}

const ROOMS = ["a", "b", "fit"] as const;

/** A studio morning: bookings pile up at 09:00 and 09:30, a few long sessions run across rows. */
function initial(lang: Lang): Booking[] {
  const { services: s, names: NAMES } = strings(lang).demo;
  const b = (
    id: string,
    column: string,
    start: string,
    end: string,
    name: number,
    service: number,
    order?: number,
  ) => ({
    id,
    column,
    start,
    end,
    title: `${NAMES[name]} · ${s[service]}`,
    ...(order === undefined ? {} : { order }),
  });
  return [
    b("1", "a", "09:00", "09:40", 0, 0, 1),
    b("2", "a", "09:00", "09:10", 1, 1, 2),
    b("3", "a", "09:05", "09:15", 2, 2, 3),
    b("4", "b", "09:00", "09:20", 3, 3, 1),
    b("5", "fit", "09:00", "09:10", 4, 4, 1),
    b("6", "fit", "09:00", "09:10", 5, 4, 2),
    b("7", "a", "09:10", "09:20", 6, 5),
    b("8", "b", "09:30", "10:10", 7, 6),
    b("9", "fit", "09:30", "09:40", 8, 4),
    b("10", "a", "10:00", "10:10", 9, 7),
  ];
}

const THEMES = [
  { value: "astryx", className: "et-theme-astryx", label: "Neutral" },
  { value: "matcha", className: "et-theme-astryx-matcha", label: "Matcha" },
  { value: "y2k", className: "et-theme-astryx-y2k", label: "Y2K" },
] as const;

export function HeroDemo({ lang }: { lang: Lang }) {
  const t = strings(lang).demo;
  const [added, setAdded] = useState<Booking[]>([]);
  const [mode, setMode] = useState<SpanMode>("start");
  const [theme, setTheme] = useState<(typeof THEMES)[number]["value"]>("astryx");
  const [clicked, setClicked] = useState<string | null>(null);
  // Dragged bookings: the table only reports the new times, this state writes them back.
  const [edits, setEdits] = useState<Record<string, { column: string; start: number; end: number }>>({});

  const base = useMemo(() => initial(lang), [lang]);
  const items = useMemo(
    () => [...base, ...added].map((x) => (edits[x.id] ? { ...x, ...edits[x.id] } : x)),
    [base, added, edits],
  );
  const change = (e: ItemChangeEvent<Booking>) => {
    setEdits((prev) => ({ ...prev, [e.item.id]: { column: e.column, start: e.start, end: e.end } }));
    setClicked(t.moved(e.item.title, `${formatMinutes(e.start)}–${formatMinutes(e.end)}`));
  };
  const columns = useMemo(() => t.rooms.map((label, i) => ({ id: ROOMS[i] ?? String(i), label })), [t.rooms]);

  // The row the note talks about: 09:00 at first, 09:30 once bookings are added there.
  const row = added.length ? "09:30" : "09:00";
  // Its height in lines, as the layout engine computes it for the table.
  const lines = useMemo(
    () =>
      computeLayout(items, columns, { start: "09:00", end: "10:30", step: 10, mode }).rows.find(
        (r) => r.start === toMinutes(row),
      )?.lines ?? 1,
    [items, columns, mode, row],
  );

  const add = () => {
    const n = added.length;
    setAdded([
      ...added,
      {
        id: `new-${n}`,
        // All into Studio A, so its 09:30 cell keeps growing and the other rooms follow.
        column: "a",
        start: "09:30",
        end: "09:40",
        title: `${t.names[(n + 10) % t.names.length]} · ${t.services[(n + 1) % t.services.length]}`,
      },
    ]);
  };

  const themeClass = THEMES.find((x) => x.value === theme)?.className ?? "et-theme-astryx";

  return (
    <section className="hero-demo" aria-label={t.label}>
      <div className="hero-demo-bar">
        <Button label={t.add} variant="primary" size="sm" onClick={add} isDisabled={added.length >= 6} />
        <Button
          label={t.reset}
          variant="ghost"
          size="sm"
          onClick={() => {
            setAdded([]);
            setEdits({});
            setClicked(null);
          }}
          isDisabled={!added.length && !Object.keys(edits).length}
        />
        <span className="hero-demo-spacer" />
        <SegmentedControl size="sm" label={t.mode} value={mode} onChange={(v) => setMode(v as SpanMode)}>
          <SegmentedControlItem value="start" label={t.modeStart} />
          <SegmentedControlItem value="repeat" label={t.modeRepeat} />
        </SegmentedControl>
        <SegmentedControl size="sm" label={t.theme} value={theme} onChange={(v) => setTheme(v as typeof theme)}>
          {THEMES.map((x) => (
            <SegmentedControlItem key={x.value} value={x.value} label={x.label} />
          ))}
        </SegmentedControl>
      </div>
      <div className="hero-demo-table">
        <ElasticTimetable
          className={themeClass}
          items={items}
          columns={columns}
          start="09:00"
          end="10:30"
          step={10}
          mode={mode}
          now="09:34"
          onItemClick={(item) => setClicked(t.clicked((item as Booking).title))}
          onItemMove={change}
          onItemResize={change}
          itemClassName={(item) => (String(item.id).startsWith("new-") ? "hero-new" : undefined)}
        />
      </div>
      <Text type="supporting" color="secondary" display="block" as="p">
        <span aria-live="polite">{clicked ?? t.note(row, lines)}</span>
      </Text>
    </section>
  );
}

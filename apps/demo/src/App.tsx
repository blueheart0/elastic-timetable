import {
  applyItemReorder,
  type ColumnDef,
  ElasticTimetable,
  formatMinutes,
  type ItemReorderEvent,
  type SpanMode,
  toMinutes,
} from "@blueheart0/elastic-timetable-react";
import { useMemo, useState } from "react";
import { type Booking, dayRoomColumns, makeBookings, roomColumns } from "./data";

type ColumnLayout = "rooms" | "days";

function leafIds(defs: readonly ColumnDef[]): string[] {
  return defs.flatMap((d) => (d.children && d.children.length > 0 ? leafIds(d.children) : [d.id]));
}

// Initial options can come from the URL, e.g. ?mode=repeat&columns=days
const params = new URLSearchParams(window.location.search);
const initialMode: SpanMode = params.get("mode") === "repeat" ? "repeat" : "start";
const initialColumns: ColumnLayout = params.get("columns") === "days" ? "days" : "rooms";

export function App() {
  const [mode, setMode] = useState<SpanMode>(initialMode);
  const [columnLayout, setColumnLayout] = useState<ColumnLayout>(initialColumns);
  const [step, setStep] = useState(10);
  const [density, setDensity] = useState(14);
  const [showNow, setShowNow] = useState(true);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [orderMap, setOrderMap] = useState<Record<string, number>>({});
  const [statusNote, setStatusNote] = useState<string | null>(null);

  // A fixed "now" keeps the demo stable; 11:23 sits inside the busiest part of the day.
  const now = "11:23";
  const columns = useMemo(() => (columnLayout === "rooms" ? roomColumns() : dayRoomColumns()), [columnLayout]);
  const baseItems = useMemo(() => makeBookings(leafIds(columns), density, toMinutes(now)), [columns, density]);
  const items = useMemo(
    () =>
      baseItems.map((b) => {
        const order = orderMap[b.id];
        return order === undefined ? b : { ...b, order };
      }),
    [baseItems, orderMap],
  );
  const handleReorder = (e: ItemReorderEvent<Booking>) => {
    const updated = applyItemReorder(items, e);
    setOrderMap((prev) => {
      const next = { ...prev };
      for (const entry of updated) {
        if (e.orderedIds.includes(entry.id) && entry.order !== undefined) next[entry.id] = entry.order;
      }
      return next;
    });
    setStatusNote(`Reordered ${e.item.title} to #${e.toIndex + 1} (${e.via}).`);
  };

  return (
    <div className="demo">
      <header className="demo-header">
        <h1>elastic-timetable</h1>
        <p>
          Rows have a fixed time step. When bookings pile into the same slot, the row grows — in every column at once —
          and stacks them in order instead of squeezing them side by side.
        </p>
      </header>

      <div className="demo-controls" role="toolbar" aria-label="Demo options">
        <fieldset>
          <legend>Long items</legend>
          {(["start", "repeat"] as const).map((m) => (
            <label key={m}>
              <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} />
              {m === "start" ? "Card + duration bar" : "Repeat in every row"}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Columns</legend>
          <label>
            <input
              type="radio"
              name="columns"
              checked={columnLayout === "rooms"}
              onChange={() => setColumnLayout("rooms")}
            />
            Rooms
          </label>
          <label>
            <input
              type="radio"
              name="columns"
              checked={columnLayout === "days"}
              onChange={() => setColumnLayout("days")}
            />
            Days × rooms
          </label>
        </fieldset>
        <label>
          Step
          <select value={step} onChange={(e) => setStep(Number(e.target.value))}>
            {[10, 15, 30].map((s) => (
              <option key={s} value={s}>
                {s} min
              </option>
            ))}
          </select>
        </label>
        <label>
          Bookings per column: {density}
          <input type="range" min={2} max={30} value={density} onChange={(e) => setDensity(Number(e.target.value))} />
        </label>
        <label>
          <input type="checkbox" checked={showNow} onChange={(e) => setShowNow(e.target.checked)} />
          Highlight now ({now})
        </label>
      </div>

      <p className="demo-status" aria-live="polite">
        {statusNote ??
          (selected
            ? `${selected.title} — ${formatMinutes(toMinutes(selected.start))}–${formatMinutes(toMinutes(selected.end))} (${selected.status})`
            : "Click a booking to select it, or drag cards vertically inside a slot (Alt+ArrowUp/Down) to reorder.")}
      </p>

      <div className="demo-scroll">
        <ElasticTimetable<Booking>
          items={items}
          columns={columns}
          start="09:00"
          end="18:00"
          step={step}
          mode={mode}
          now={showNow ? now : null}
          activeItemId={selected?.id ?? null}
          aria-label="Studio bookings"
          onItemClick={(item) => {
            setStatusNote(null);
            setSelected(item);
          }}
          onItemDoubleClick={(item) => {
            setSelected(item);
            setStatusNote(
              `Double-clicked ${item.title} (${formatMinutes(toMinutes(item.start))}–${formatMinutes(toMinutes(item.end))}).`,
            );
          }}
          onHeaderClick={(cell, info) =>
            setStatusNote(`${cell.label}: ${info.meta.itemCount} bookings, ${info.meta.hiddenBars} hidden bars.`)
          }
          onItemReorder={handleReorder}
          renderItem={({ item }) => (
            <span className={`booking booking--${item.status}`}>
              <span className="booking-dot" aria-hidden="true" />
              <span className="booking-time">{formatMinutes(toMinutes(item.start))}</span>
              <span className="booking-title">{item.title}</span>
            </span>
          )}
        />
      </div>
    </div>
  );
}

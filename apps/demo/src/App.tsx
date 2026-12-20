import {
  applyItemReorder,
  applyPinnedTopMove,
  type ColumnDef,
  ElasticTimetable,
  formatMinutes,
  type ItemChangeEvent,
  type ItemReorderEvent,
  type MoveToPinnedTopEvent,
  type PinnedTopItem,
  type PinnedTopMoveEvent,
  type ScheduleFromPinnedTopEvent,
  type SpanMode,
  toMinutes,
} from "@blueheart0/elastic-timetable-react";
import { useMemo, useState } from "react";
import { type Booking, dayRoomColumns, makeBookings, roomColumns } from "./data";

type ColumnLayout = "rooms" | "days";

interface QueueItem extends PinnedTopItem {
  readonly title: string;
}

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
  const [edits, setEdits] = useState<Record<string, { column: string; start: number; end: number }>>({});
  const [unscheduledIds, setUnscheduledIds] = useState<ReadonlySet<string>>(() => new Set());
  const [scheduledFromQueue, setScheduledFromQueue] = useState<Booking[]>([]);
  const [pinnedItems, setPinnedItems] = useState<QueueItem[]>(() => [
    { id: "queue-1", column: "room-a", order: 0, duration: 20, title: "All-day VIP hold" },
    { id: "queue-2", column: "room-a", order: 1, duration: 30, title: "Walk-in consult" },
    { id: "queue-3", column: "room-b", order: 0, duration: 20, title: "Equipment check" },
  ]);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  // A fixed "now" keeps the demo stable; 11:23 sits inside the busiest part of the day.
  const now = "11:23";
  const columns = useMemo(() => (columnLayout === "rooms" ? roomColumns() : dayRoomColumns()), [columnLayout]);
  const colIds = useMemo(() => leafIds(columns), [columns]);
  const baseItems = useMemo(() => makeBookings(colIds, density, toMinutes(now)), [colIds, density]);
  const items = useMemo(
    () =>
      [...baseItems, ...scheduledFromQueue]
        .filter((b) => !unscheduledIds.has(b.id))
        .map((b) => {
          const order = orderMap[b.id];
          const edit = edits[b.id];
          return { ...b, ...(edit ?? {}), ...(order === undefined ? {} : { order }) };
        }),
    [baseItems, scheduledFromQueue, unscheduledIds, orderMap, edits],
  );
  const visiblePinned = useMemo(
    () =>
      pinnedItems.map((p, idx) =>
        colIds.includes(p.column) ? p : { ...p, column: colIds[idx % colIds.length] ?? p.column },
      ),
    [pinnedItems, colIds],
  );
  const handleMove = (e: ItemChangeEvent<Booking>) => {
    setEdits((prev) => ({ ...prev, [e.item.id]: { column: e.column, start: e.start, end: e.end } }));
    setStatusNote(`Moved ${e.item.title} to ${e.column} ${formatMinutes(e.start)}–${formatMinutes(e.end)} (${e.via}).`);
  };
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
  const handleMoveToPinnedTop = (e: MoveToPinnedTopEvent<Booking>) => {
    setUnscheduledIds((prev) => new Set([...prev, e.item.id]));
    setScheduledFromQueue((prev) => prev.filter((b) => b.id !== e.item.id));
    setPinnedItems((prev) => [
      ...prev.filter((p) => p.id !== e.item.id),
      {
        id: e.item.id,
        column: e.column,
        duration: Math.max(step, e.previous.end - e.previous.start),
        title: e.item.title,
      },
    ]);
    setStatusNote(`Moved ${e.item.title} to pinned top (${e.column}, ${e.via}).`);
  };
  const handleScheduleFromPinnedTop = (e: ScheduleFromPinnedTopEvent<QueueItem>) => {
    setPinnedItems((prev) => prev.filter((p) => p.id !== e.item.id));
    setUnscheduledIds((prev) => {
      if (!prev.has(e.item.id)) return prev;
      const next = new Set(prev);
      next.delete(e.item.id);
      return next;
    });
    const baseMatch = baseItems.find((b) => b.id === e.item.id);
    if (!baseMatch) {
      setScheduledFromQueue((prev) => [
        ...prev.filter((b) => b.id !== e.item.id),
        { id: e.item.id, column: e.column, start: e.start, end: e.end, title: e.item.title, status: "booked" },
      ]);
    }
    setEdits((prev) => ({ ...prev, [e.item.id]: { column: e.column, start: e.start, end: e.end } }));
    setStatusNote(
      `Scheduled ${e.item.title} at ${e.column} ${formatMinutes(e.start)}–${formatMinutes(e.end)} (${e.via}).`,
    );
  };
  const handlePinnedTopMove = (e: PinnedTopMoveEvent<QueueItem>) => {
    setPinnedItems((prev) => applyPinnedTopMove(prev, e));
    setStatusNote(`Pinned top: moved ${e.item.title} to ${e.column} #${e.toIndex + 1} (${e.via}).`);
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
            : "Drag cards between the sticky top Queue band and time slots, or reorder inside a slot (Alt+ArrowUp/Down).")}
      </p>

      <div className="demo-scroll">
        <ElasticTimetable<Booking, QueueItem>
          items={items}
          columns={columns}
          pinnedTopItems={visiblePinned}
          pinnedTopLabel="Queue"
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
          onItemMove={handleMove}
          onItemReorder={handleReorder}
          onItemMoveToPinnedTop={handleMoveToPinnedTop}
          onPinnedTopItemSchedule={handleScheduleFromPinnedTop}
          onPinnedTopItemMove={handlePinnedTopMove}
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

import type {
  CellInfo,
  ColumnDef,
  ElasticTimetableHandle,
  ItemChangeEvent,
  LeafColumn,
  TimetableItem,
} from "@blueheart0/elastic-timetable-react";
import { ElasticTimetable, formatMinutes, toMinutes } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useRef, useState } from "react";
import { Bi, bi } from "./i18n";

type VisitStatus = "waiting" | "in-progress" | "done";

interface ClinicBooking extends TimetableItem {
  readonly patient: string;
  readonly procedure: string;
  readonly status: VisitStatus;
}

const meta: Meta = {
  title: "Showcases",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          "End-to-end recipes combining domain styling, disabled breaks, imperative handle actions (`focusItem`, `scrollToNow`, `scrollToTime`), undo history, and mobile touch ergonomics.",
          "상태별 스타일, 점심·소독 시간 비활성화, 명령형 핸들(`focusItem`, `scrollToNow`, `scrollToTime`), Undo 되돌리기, 모바일 터치 조작을 한데 모은 실전 쇼케이스입니다.",
        ),
      },
    },
  },
};
export default meta;
type Story = StoryObj;

const clinicColumns: ColumnDef[] = [
  { id: "room-1", label: "Room 1 · Consult" },
  { id: "room-2", label: "Room 2 · Laser" },
  { id: "room-3", label: "Room 3 · Care" },
  { id: "room-4", label: "Room 4 · Lab" },
];

const initialClinicItems: ClinicBooking[] = [
  {
    id: "c1",
    column: "room-1",
    start: "09:30",
    end: "10:00",
    patient: "M. Kim",
    procedure: "Initial checkup",
    status: "done",
    order: 1,
  },
  {
    id: "c2",
    column: "room-1",
    start: "10:00",
    end: "10:30",
    patient: "S. Park",
    procedure: "Follow-up",
    status: "in-progress",
    order: 1,
  },
  {
    id: "c3",
    column: "room-1",
    start: "10:00",
    end: "10:30",
    patient: "J. Lee",
    procedure: "Vitals",
    status: "waiting",
    order: 2,
  },
  {
    id: "c4",
    column: "room-2",
    start: "10:00",
    end: "11:30",
    patient: "H. Cho",
    procedure: "Laser session",
    status: "in-progress",
  },
  {
    id: "c5",
    column: "room-3",
    start: "10:30",
    end: "11:00",
    patient: "Y. Han",
    procedure: "Dressing",
    status: "waiting",
  },
  {
    id: "c6",
    column: "room-3",
    start: "14:00",
    end: "15:00",
    patient: "D. Kang",
    procedure: "Post-op care",
    status: "waiting",
  },
  {
    id: "c7",
    column: "room-4",
    start: "09:30",
    end: "11:00",
    patient: "E. Yoon",
    procedure: "Lab panel",
    status: "done",
  },
];

const statusLabel = (status: VisitStatus) =>
  status === "done"
    ? { en: "Done", ko: "완료" }
    : status === "in-progress"
      ? { en: "Active", ko: "진료 중" }
      : { en: "Waiting", ko: "대기" };

const isLunchSlot = (cell: CellInfo, col: LeafColumn) =>
  cell.start >= 12 * 60 + 30 && cell.start < 13 * 60 + 30 && col.id !== "room-4";

function ClinicReceptionDemo() {
  const [items, setItems] = useState<ClinicBooking[]>(initialClinicItems);
  const [history, setHistory] = useState<ClinicBooking[][]>([]);
  const [roomFilter, setRoomFilter] = useState<string>("all");
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<{ en: string; ko: string } | null>(null);
  const nextId = useRef(10);
  const tableRef = useRef<ElasticTimetableHandle>(null);

  const visibleColumns = roomFilter === "all" ? clinicColumns : clinicColumns.filter((c) => c.id === roomFilter);

  useEffect(() => {
    if (!pendingFocusId) return;
    tableRef.current?.focusItem(pendingFocusId);
    setPendingFocusId(null);
  }, [pendingFocusId]);

  const commitChange = (updater: (prev: ClinicBooking[]) => ClinicBooking[], message: { en: string; ko: string }) => {
    setItems((prev) => {
      setHistory((h) => [...h.slice(-9), prev]);
      return updater(prev);
    });
    setLastAction(message);
  };

  const onEdit = (e: ItemChangeEvent<ClinicBooking>) => {
    const label = `${formatMinutes(e.start)}–${formatMinutes(e.end)}`;
    commitChange(
      (prev) => prev.map((x) => (x.id === e.item.id ? { ...x, column: e.column, start: e.start, end: e.end } : x)),
      {
        en: `${e.kind}: ${e.item.patient} → ${e.column} (${label})`,
        ko: `${e.kind === "move" ? "이동" : "길이 변경"}: ${e.item.patient} → ${e.column} (${label})`,
      },
    );
  };

  const onCellClick = (cell: CellInfo) => {
    const id = `c${nextId.current++}`;
    const booking: ClinicBooking = {
      id,
      column: cell.column,
      start: cell.start,
      end: cell.end,
      patient: `Walk-in #${nextId.current - 10}`,
      procedure: "Quick consult",
      status: "waiting",
    };
    commitChange((prev) => [...prev, booking], {
      en: `Added ${booking.patient} at ${formatMinutes(cell.start)} (${cell.column})`,
      ko: `새 접수 추가: ${booking.patient} (${cell.column}, ${formatMinutes(cell.start)})`,
    });
    setPendingFocusId(id);
  };

  const cycleStatus = (item: ClinicBooking) => {
    const next: VisitStatus =
      item.status === "waiting" ? "in-progress" : item.status === "in-progress" ? "done" : "waiting";
    commitChange((prev) => prev.map((x) => (x.id === item.id ? { ...x, status: next } : x)), {
      en: `Updated ${item.patient} status → ${statusLabel(next).en}`,
      ko: `${item.patient} 상태 변경 → ${statusLabel(next).ko}`,
    });
  };

  const undo = () => {
    const previous = history.at(-1);
    if (!previous) return;
    setHistory((h) => h.slice(0, -1));
    setItems(previous);
    setLastAction({ en: "Undid last change", ko: "마지막 변경을 되돌렸습니다" });
  };

  return (
    <div>
      <style>{`
        .clinic-toolbar { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.75rem; align-items: center; }
        .clinic-btn { padding: 0.35rem 0.7rem; border: 1px solid #d0d7de; border-radius: 6px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
        .clinic-btn[aria-pressed="true"] { background: #0969da; border-color: #0969da; color: #ffffff; }
        .clinic-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .clinic-cell--lunch { background-image: repeating-linear-gradient(-45deg, transparent 0 6px, color-mix(in srgb, currentColor 6%, transparent) 6px 12px); }
        .clinic-card-row { display: flex; align-items: center; justify-content: space-between; gap: 0.4rem; width: 100%; overflow: hidden; }
        .clinic-card-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .clinic-badge { font-size: 0.7rem; font-weight: 600; padding: 0.05rem 0.35rem; border-radius: 999px; flex: 0 0 auto; }
        .clinic-card--waiting { --et-card-bg: light-dark(#fff8c5, #3d2e00); --et-card-border: light-dark(#d4a72c, #8c6d1f); --et-card-fg: light-dark(#4d2d00, #ffe8a3); }
        .clinic-card--in-progress { --et-card-bg: light-dark(#ddf4ff, #132c47); --et-card-border: light-dark(#54aeff, #2f6feb); --et-card-fg: light-dark(#0550ae, #a5d6ff); }
        .clinic-card--done { --et-card-bg: light-dark(#dafbe1, #12331b); --et-card-border: light-dark(#4ac26b, #2ea043); --et-card-fg: light-dark(#116329, #aff5b4); }
        .clinic-card--waiting .clinic-badge { background: light-dark(#fae17d, #5c4500); }
        .clinic-card--in-progress .clinic-badge { background: light-dark(#b6e3ff, #1f4470); }
        .clinic-card--done .clinic-badge { background: light-dark(#aceebb, #1c4e29); }
      `}</style>
      <p className="sb-note">
        <Bi
          en="Clinic front-desk example: 4 rooms, status badges (click a card to cycle status), blocked 12:30–13:30 lunch slots in rooms 1–3, room filters, click empty cell to book + focusItem, drag/resize with Undo, and scrollToNow."
          ko="병원 접수 실전 예제입니다. 진료실 4개, 상태 배지(카드 클릭으로 상태 순환), 1–3실 12:30–13:30 점심시간 비활성화, 진료실 필터, 빈 칸 클릭 시 추가 후 focusItem 포커스 이동, 드래그 이동/리사이즈와 Undo, scrollToNow를 모두 시험할 수 있습니다."
        />
      </p>
      <div className="clinic-toolbar">
        <button
          type="button"
          className="clinic-btn"
          aria-pressed={roomFilter === "all"}
          onClick={() => setRoomFilter("all")}
        >
          <Bi en="All rooms" ko="전체 진료실" />
        </button>
        {clinicColumns.map((col) => (
          <button
            key={col.id}
            type="button"
            className="clinic-btn"
            aria-pressed={roomFilter === col.id}
            onClick={() => setRoomFilter(col.id)}
          >
            {col.label}
          </button>
        ))}
        <button
          type="button"
          className="clinic-btn"
          onClick={() => tableRef.current?.scrollToNow({ block: "center", behavior: "smooth" })}
        >
          <Bi en="Jump to now (10:15)" ko="현재 시각으로 이동 (10:15)" />
        </button>
        <button type="button" className="clinic-btn" onClick={undo} disabled={history.length === 0}>
          <Bi en={`Undo (${history.length})`} ko={`되돌리기 (${history.length})`} />
        </button>
      </div>
      <div className="sb-frame" style={{ "--frame-height": "420px" } as never}>
        <ElasticTimetable<ClinicBooking>
          ref={tableRef}
          items={items}
          columns={visibleColumns}
          start="09:00"
          end="17:00"
          step={30}
          now="10:15"
          maxBarLanes={2}
          aria-label="Clinic reception schedule"
          isCellDisabled={isLunchSlot}
          cellClassName={(cell, col) => (isLunchSlot(cell, col) ? "clinic-cell--lunch" : undefined)}
          itemClassName={(it) => `clinic-card--${it.status}`}
          renderItem={({ item: it }) => (
            <span className="clinic-card-row">
              <span className="clinic-card-title">
                {it.patient} · {it.procedure}
              </span>
              <span className="clinic-badge">
                <Bi {...statusLabel(it.status)} />
              </span>
            </span>
          )}
          onItemClick={(it) => cycleStatus(it)}
          onCellClick={onCellClick}
          onItemMove={onEdit}
          onItemResize={onEdit}
        />
      </div>
      <p className="sb-result" aria-live="polite" data-testid="footer">
        {lastAction ? <Bi {...lastAction} /> : "—"}
      </p>
    </div>
  );
}

export const ClinicReception: Story = {
  name: "Clinic reception desk",
  render: () => <ClinicReceptionDemo />,
};

interface MobileBooking extends TimetableItem {
  readonly title: string;
}

const initialMobileItems: MobileBooking[] = [
  { id: "m1", column: "c1", start: "09:30", end: "10:30", title: "Cut · Kim" },
  { id: "m2", column: "c2", start: "10:00", end: "11:00", title: "Color · Park" },
  { id: "m3", column: "c1", start: "11:00", end: "11:30", title: "Trim · Lee" },
];

function MobileTouchDemo() {
  const [items, setItems] = useState<MobileBooking[]>(initialMobileItems);
  const [selected, setSelected] = useState<MobileBooking | null>(null);
  const [lastAction, setLastAction] = useState<{ en: string; ko: string } | null>(null);

  const onEdit = (e: ItemChangeEvent<MobileBooking>) => {
    setItems((prev) =>
      prev.map((x) => (x.id === e.item.id ? { ...x, column: e.column, start: e.start, end: e.end } : x)),
    );
    const span = `${formatMinutes(e.start)}–${formatMinutes(e.end)}`;
    setLastAction({
      en: `${e.kind}: ${e.item.title} → ${e.column} (${span})`,
      ko: `${e.kind === "move" ? "이동" : "길이 변경"}: ${e.item.title} → ${e.column} (${span})`,
    });
  };

  return (
    <div style={{ maxWidth: 390, marginInline: "auto" }}>
      <style>{`.clinic-btn { padding: 0.35rem 0.7rem; border: 1px solid #d0d7de; border-radius: 6px; background: transparent; color: inherit; font: inherit; cursor: pointer; }`}</style>
      <p className="sb-note">
        <Bi
          en="390 px mobile viewport showcase: touch and hold a card for 0.4 s to arm and move it, drag the taller bottom resize handle (up to 40% of card height on coarse pointers) immediately, or tap a card to open quick actions."
          ko="390px 모바일 뷰포트 쇼케이스입니다. 카드를 0.4초 길게 눌러 이동하고, 터치 환경에서 최대 카드 높이 40%까지 커지는 하단 핸들로 길이를 바로 바꾸며, 탭으로 빠른 작업 패널을 열 수 있습니다."
        />
      </p>
      <div
        style={{
          border: "1px solid var(--et-border, #d0d7de)",
          borderRadius: 12,
          overflow: "hidden",
        }}
      >
        <ElasticTimetable<MobileBooking>
          items={items}
          columns={[
            { id: "c1", label: "Chair 1" },
            { id: "c2", label: "Chair 2" },
          ]}
          start="09:00"
          end="13:00"
          step={30}
          style={{ "--et-column-min-width": "7.5rem", "--et-time-width": "3.5rem" } as never}
          aria-label="Mobile salon schedule"
          onItemClick={(it) => setSelected(it)}
          onItemContextMenu={(it) => setSelected(it)}
          onItemMove={onEdit}
          onItemResize={onEdit}
        />
      </div>
      {selected && (
        <div
          style={{
            marginTop: "0.75rem",
            padding: "0.6rem 0.75rem",
            border: "1px solid #d0d7de",
            borderRadius: 8,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
          }}
        >
          <span>
            {selected.title} ({formatMinutes(toMinutes(selected.start))}–{formatMinutes(toMinutes(selected.end))})
          </span>
          <div style={{ display: "flex", gap: "0.4rem" }}>
            <button
              type="button"
              className="clinic-btn"
              onClick={() => {
                setItems((prev) => prev.filter((x) => x.id !== selected.id));
                setLastAction({ en: `Removed ${selected.title}`, ko: `삭제됨: ${selected.title}` });
                setSelected(null);
              }}
            >
              <Bi en="Delete" ko="삭제" />
            </button>
            <button type="button" className="clinic-btn" onClick={() => setSelected(null)}>
              <Bi en="Close" ko="닫기" />
            </button>
          </div>
        </div>
      )}
      <p className="sb-result" aria-live="polite" data-testid="footer">
        {lastAction ? <Bi {...lastAction} /> : "—"}
      </p>
    </div>
  );
}

export const MobileTouch: Story = {
  name: "Mobile touch (390 px)",
  render: () => <MobileTouchDemo />,
};

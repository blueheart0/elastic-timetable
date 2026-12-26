import { exportToCsv, exportToIcs } from "@blueheart0/elastic-timetable/export";
import type {
  ColumnDef,
  ElasticTimetableHandle,
  ItemChangeEvent,
  TimetableItem,
} from "@blueheart0/elastic-timetable-react";
import { ElasticTimetable, findAvailableSlots, formatMinutes } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { Bi, bi } from "./i18n";

type VisitStatus = "waiting" | "in-progress" | "done";

interface ClinicBooking extends TimetableItem {
  readonly patient: string;
  readonly procedure: string;
  readonly status: VisitStatus;
}

// ── bufferBefore / bufferAfter demo ──────────────────────────────────
const bufferColumns: ColumnDef[] = [
  { id: "r1", label: "Room A" },
  { id: "r2", label: "Room B" },
];

const bufferInitialItems: ClinicBooking[] = [
  {
    id: "b1",
    column: "r1",
    start: "10:00",
    end: "10:30",
    patient: "M. Kim",
    procedure: "Check-up",
    status: "done",
    order: 1,
    bufferBefore: 10,
    bufferAfter: 5,
  },
  {
    id: "b2",
    column: "r2",
    start: "10:00",
    end: "10:30",
    patient: "S. Park",
    procedure: "Follow-up",
    status: "in-progress",
    order: 1,
    bufferBefore: 0,
    bufferAfter: 0,
  },
];

function BufferDemo() {
  const [items, setItems] = useState<ClinicBooking[]>(bufferInitialItems);
  const [lastAction, setLastAction] = useState<{ en: string; ko: string } | null>(null);
  const tableRef = useRef<ElasticTimetableHandle>(null);

  const commitChange = (updater: (prev: ClinicBooking[]) => ClinicBooking[], message: { en: string; ko: string }) => {
    setItems(updater);
    setLastAction(message);
  };

  const onEdit = (e: ItemChangeEvent<ClinicBooking>) => {
    commitChange(
      (prev) => prev.map((x) => (x.id === e.item.id ? { ...x, column: e.column, start: e.start, end: e.end } : x)),
      {
        en: `${e.kind}: ${e.item.patient} → ${e.column} (${formatMinutes(e.start)}–${formatMinutes(e.end)})`,
        ko: `${e.kind === "move" ? "이동" : "길이 변경"}: ${e.item.patient} → ${e.column} (${formatMinutes(e.start)}–${formatMinutes(e.end)})`,
      },
    );
  };

  return (
    <div>
      <style>{`
        .toolbar { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.75rem; align-items: center; }
        .btn { padding: 0.35rem 0.7rem; border: 1px solid #d0d7de; border-radius: 6px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
      `}</style>
      <p className="sb-note">
        <Bi
          en="Buffer demo: `bufferBefore` and `bufferAfter` reserve padding time before and after an item. Slots respect these buffers when finding available space."
          ko="버퍼 demo: `bufferBefore`와 `bufferAfter`는 일정 전·후 여분 시간을 예약합니다. 사용 가능한 슬롯을 찾을 때 이러한 버퍼를 존중합니다."
        />
      </p>
      <div className="toolbar">
        <button
          type="button"
          className="btn"
          onClick={() => tableRef.current?.scrollToNow({ block: "center", behavior: "smooth" })}
        >
          <Bi en="Jump to now (10:15)" ko="현재 시각으로 이동 (10:15)" />
        </button>
        <button type="button" className="btn" onClick={() => setItems(bufferInitialItems)}>
          <Bi en="Reset" ko="초기화" />
        </button>
      </div>
      <div style={{ "--frame-height": "280px" } as never}>
        <ElasticTimetable<ClinicBooking>
          ref={tableRef}
          items={items}
          columns={bufferColumns}
          start="09:00"
          end="12:00"
          step={30}
          now="10:15"
          maxBarLanes={2}
          aria-label="Buffer demonstration"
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

// ── Linked bookings (groupId) demo ──────────────────────────────────
interface LinkedBooking extends TimetableItem {
  readonly patient: string;
}

const linkedColumns: ColumnDef[] = [
  { id: "l1", label: "Lane 1" },
  { id: "l2", label: "Lane 2" },
  { id: "l3", label: "Lane 3" },
];

const linkedInitialItems: LinkedBooking[] = [
  { id: "lk1", column: "l1", start: "09:00", end: "10:00", groupId: "consult-1", patient: "M. Kim" },
  { id: "lk2", column: "l2", start: "09:00", end: "10:00", groupId: "consult-1", patient: "S. Park" },
  { id: "lk3", column: "l3", start: "09:00", end: "10:00", groupId: "consult-1", patient: "J. Lee" },
  { id: "lk4", column: "l1", start: "11:00", end: "12:00", groupId: "consult-2", patient: "H. Cho" },
  { id: "lk5", column: "l2", start: "11:00", end: "12:00", groupId: "consult-2", patient: "Y. Han" },
];

function LinkedBookingsDemo() {
  const [items, setItems] = useState<LinkedBooking[]>(linkedInitialItems);
  const [lastAction, setLastAction] = useState<{ en: string; ko: string } | null>(null);

  const onEdit = (e: ItemChangeEvent<LinkedBooking>) => {
    setItems((prev) =>
      prev.map((x) => (x.id === e.item.id ? { ...x, column: e.column, start: e.start, end: e.end } : x)),
    );
    setLastAction({
      en: `${e.kind}: ${e.item.patient} → ${e.column} (${formatMinutes(e.start)}–${formatMinutes(e.end)})`,
      ko: `${e.kind === "move" ? "이동" : "길이 변경"}: ${e.item.patient} → ${e.column} (${formatMinutes(e.start)}–${formatMinutes(e.end)})`,
    });
  };

  return (
    <div>
      <style>{`
        .toolbar { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.75rem; align-items: center; }
        .btn { padding: 0.35rem 0.7rem; border: 1px solid #d0d7de; border-radius: 6px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
        .et-card--linked { --et-card-bg: light-dark(#e0f7fa, #006064); --et-card-border: light-dark(#00bcd4, #0097a7); }
      `}</style>
      <p className="sb-note">
        <Bi
          en="Linked bookings: items with the same `groupId` are highlighted together across columns/rows using `.et-card--linked` and `.et-bar--linked`. Hovering one highlights its group mates."
          ko="연결 예약: 같은 `groupId`를 가진 아이템은 `.et-card--linked`와 `.et-bar--linked`로 열/행 전반에 강조 표시됩니다. 호버 시 그룹 동료가 강조됩니다."
        />
      </p>
      <div className="toolbar">
        <button type="button" className="btn" onClick={() => setItems(linkedInitialItems)}>
          <Bi en="Reset" ko="초기화" />
        </button>
      </div>
      <div style={{ "--frame-height": "280px" } as never}>
        <ElasticTimetable<LinkedBooking>
          items={items}
          columns={linkedColumns}
          start="09:00"
          end="13:00"
          step={30}
          now="10:15"
          maxBarLanes={2}
          aria-label="Linked bookings demonstration"
          onItemMove={onEdit}
        />
      </div>
      <p className="sb-result" aria-live="polite" data-testid="footer">
        {lastAction ? <Bi {...lastAction} /> : "—"}
      </p>
    </div>
  );
}

// ── Collapsible column groups demo ──────────────────────────────────
const groupColumns: ColumnDef[] = [
  {
    id: "d1",
    label: "Mon",
    collapsible: true,
    children: [
      { id: "g1", label: "Room 1" },
      { id: "g2", label: "Room 2" },
    ],
  },
  {
    id: "d2",
    label: "Tue",
    collapsible: true,
    children: [
      { id: "g3", label: "Room 3" },
      { id: "g4", label: "Room 4" },
    ],
  },
];

const groupInitialItems: ClinicBooking[] = [
  {
    id: "gc1",
    column: "g1",
    start: "09:00",
    end: "10:00",
    patient: "M. Kim",
    procedure: "Check-up",
    status: "done",
    order: 1,
  },
  {
    id: "gc2",
    column: "g2",
    start: "09:00",
    end: "10:30",
    patient: "S. Park",
    procedure: "Follow-up",
    status: "in-progress",
    order: 1,
  },
  {
    id: "gc3",
    column: "g3",
    start: "10:00",
    end: "11:00",
    patient: "J. Lee",
    procedure: "Dressing",
    status: "waiting",
    order: 1,
  },
];

function CollapsibleGroupsDemo() {
  const [items, setItems] = useState<ClinicBooking[]>(groupInitialItems);
  const [collapsedGroupIds, setCollapsedGroupIds] = useState<readonly string[]>(["d1"]);
  const [lastAction, setLastAction] = useState<{ en: string; ko: string } | null>(null);
  const tableRef = useRef<ElasticTimetableHandle>(null);

  const handleCollapse = (ids: readonly string[]) => {
    setCollapsedGroupIds(ids);
    setLastAction({
      en: `Collapsed groups: ${ids.join(", ")}`,
      ko: `접힌 그룹: ${ids.join(", ")}`,
    });
  };

  return (
    <div>
      <style>{`
        .toolbar { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.75rem; align-items: center; }
        .btn { padding: 0.35rem 0.7rem; border: 1px solid #d0d7de; border-radius: 6px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
      `}</style>
      <p className="sb-note">
        <Bi
          en="Collapsible column groups: set `collapsible` on a column definition, control collapsed state with `collapsedGroupIds` / `onCollapsedGroupIdsChange`. Collapsed groups render as a single summary column with `aria-expanded`."
          ko="중첩 가능 열 그룹: 열 정의에 `collapsible` 을 설정하고 `collapsedGroupIds` / `onCollapsedGroupIdsChange` 로 상태를 제어합니다. 접힌 그룹은 `aria-expanded` 가 달린 요약 열으로 렌더링됩니다."
        />
      </p>
      <div className="toolbar">
        <button type="button" className="btn" onClick={() => setItems(groupInitialItems)}>
          <Bi en="Reset" ko="초기화" />
        </button>
        <button type="button" className="btn" onClick={() => handleCollapse(["d1"])}>
          <Bi en="Collapse Mon" ko="Mon 접기" />
        </button>
        <button type="button" className="btn" onClick={() => handleCollapse([])}>
          <Bi en="Expand all" ko="전체 펼치기" />
        </button>
      </div>
      <div style={{ "--frame-height": "320px" } as never}>
        <ElasticTimetable<ClinicBooking>
          ref={tableRef}
          items={items}
          columns={groupColumns}
          start="09:00"
          end="18:00"
          step={30}
          now="10:15"
          collapsedGroupIds={collapsedGroupIds}
          onCollapsedGroupIdsChange={handleCollapse}
          maxBarLanes={2}
          aria-label="Collapsible column groups"
        />
      </div>
      <p className="sb-result" aria-live="polite" data-testid="footer">
        {lastAction ? <Bi {...lastAction} /> : "—"}
      </p>
    </div>
  );
}

// ── Responsive mobile presets demo ──────────────────────────────────
const responsiveColumns: ColumnDef[] = [
  { id: "r1", label: "Chair 1", minWidth: 120 },
  { id: "r2", label: "Chair 2", minWidth: 120 },
  { id: "r3", label: "Chair 3", minWidth: 120 },
];

const responsiveInitialItems: ClinicBooking[] = [
  {
    id: "rs1",
    column: "r1",
    start: "09:00",
    end: "10:00",
    patient: "M. Kim",
    procedure: "Cut",
    status: "done",
    order: 1,
  },
  {
    id: "rs2",
    column: "r2",
    start: "09:30",
    end: "10:30",
    patient: "S. Park",
    procedure: "Color",
    status: "in-progress",
    order: 1,
  },
  {
    id: "rs3",
    column: "r3",
    start: "10:00",
    end: "11:00",
    patient: "J. Lee",
    procedure: "Trim",
    status: "waiting",
    order: 1,
  },
];

function ResponsivePresetsDemo() {
  const [items, setItems] = useState<ClinicBooking[]>(responsiveInitialItems);
  const [responsive, setResponsive] = useState<"snap" | "compact">("snap");
  const [lastAction, setLastAction] = useState<{ en: string; ko: string } | null>(null);

  const onEdit = (e: ItemChangeEvent<ClinicBooking>) => {
    setItems((prev) =>
      prev.map((x) => (x.id === e.item.id ? { ...x, column: e.column, start: e.start, end: e.end } : x)),
    );
    setLastAction({
      en: `${e.kind}: ${e.item.patient} → ${e.column} (${formatMinutes(e.start)}–${formatMinutes(e.end)})`,
      ko: `${e.kind === "move" ? "이동" : "길이 변경"}: ${e.item.patient} → ${e.column} (${formatMinutes(e.start)}–${formatMinutes(e.end)})`,
    });
  };

  return (
    <div>
      <style>{`
        .toolbar { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.75rem; align-items: center; }
        .btn { padding: 0.35rem 0.7rem; border: 1px solid #d0d7de; border-radius: 6px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
      `}</style>
      <p className="sb-note">
        <Bi
          en='Responsive presets: `responsive="snap"` aligns columns while you scroll the `.et-snap-scroller` wrapper horizontally. `responsive="compact"` also tightens widths, padding, and text on viewports up to 640px.'
          ko='반응형 프리셋: `responsive="snap"`은 `.et-snap-scroller` 래퍼를 가로로 스크롤할 때 열을 시작점에 맞춥니다. `responsive="compact"`는 640px 이하 뷰포트에서 너비, 여백, 글자 크기도 줄입니다.'
        />
      </p>
      <div className="toolbar">
        <button type="button" className="btn" onClick={() => setItems(responsiveInitialItems)}>
          <Bi en="Reset" ko="초기화" />
        </button>
        {(["snap", "compact"] as const).map((preset) => (
          <button
            key={preset}
            type="button"
            className="btn"
            aria-pressed={responsive === preset}
            onClick={() => setResponsive(preset)}
          >
            {preset}
          </button>
        ))}
      </div>
      <div className="et-snap-scroller" style={{ maxWidth: "20rem" }}>
        <ElasticTimetable<ClinicBooking>
          items={items}
          columns={responsiveColumns}
          start="09:00"
          end="13:00"
          step={30}
          now="10:15"
          responsive={responsive}
          maxBarLanes={2}
          aria-label="Responsive preset"
          onItemMove={onEdit}
        />
      </div>
      <p className="sb-result" aria-live="polite" data-testid="footer">
        {lastAction ? <Bi {...lastAction} /> : "—"}
      </p>
    </div>
  );
}

// ── findAvailableSlots & ICS/CSV export demo ─────────────────────────
function FindSlotsAndExportDemo() {
  const columns: ColumnDef[] = [
    { id: "c1", label: "Room 1" },
    { id: "c2", label: "Room 2" },
  ];
  const items: ClinicBooking[] = [
    {
      id: "e1",
      column: "c1",
      start: "09:00",
      end: "10:00",
      patient: "M. Kim",
      procedure: "Check-up",
      status: "done",
      order: 1,
    },
    {
      id: "e2",
      column: "c2",
      start: "09:30",
      end: "11:00",
      patient: "S. Park",
      procedure: "Laser",
      status: "in-progress",
      order: 1,
    },
  ];

  const [lastAction, setLastAction] = useState<{ en: string; ko: string } | null>(null);
  const slots = findAvailableSlots({
    columns,
    items,
    start: "09:00",
    end: "17:00",
    step: 30,
    duration: 30,
    includeBuffers: true,
  });

  const handleIcs = () => {
    const ics = exportToIcs(items, columns, {
      date: "2026-12-01",
      getSummary: (item) => `${item.patient} — ${item.procedure}`,
      getDescription: (item) => item.id,
      getUid: (item, column, startDate) => `${item.id}-${column.id}-${startDate}@example.com`,
      includeBuffers: true,
    });
    const blob = new Blob([ics], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "schedule.ics";
    a.click();
    URL.revokeObjectURL(url);
    setLastAction({
      en: "ICS file downloaded as schedule.ics",
      ko: "schedule.ics 파일 다운로드",
    });
  };

  const handleCsv = () => {
    const csv = exportToCsv(items, columns, {
      sanitizeFormulas: true,
      extraColumns: [
        { header: "Patient", value: (it) => it.patient },
        { header: "Procedure", value: (it) => it.procedure },
      ],
    });
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "schedule.csv";
    a.click();
    URL.revokeObjectURL(url);
    setLastAction({
      en: "CSV file downloaded as schedule.csv",
      ko: "schedule.csv 파일 다운로드",
    });
  };

  return (
    <div>
      <style>{`
        .toolbar { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.75rem; align-items: center; }
        .btn { padding: 0.35rem 0.7rem; border: 1px solid #d0d7de; border-radius: 6px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
      `}</style>
      <p className="sb-note">
        <Bi
          en="findAvailableSlots & ICS/CSV export: `findAvailableSlots` finds conflict-free slots of a given duration. ICS and CSV export buttons serialize the current items, with a custom ICS UID (`getUid`) and CSV formula sanitizing (`sanitizeFormulas`, on by default). Buffers (`bufferBefore`/`bufferAfter`) are respected in slot finding and included in ICS/X-ET-BUFFER-BEFORE/AFTER."
          ko="findAvailableSlots & ICS/CSV 내보내기: `findAvailableSlots` 은 지정된 지속 시간의 충돌 없는 슬롯을 찾습니다. ICS 및 CSV 내보내기 버튼은 현재 일정을 직렬화하며, 사용자 지정 ICS UID(`getUid`)와 CSV 수식 무력화(`sanitizeFormulas`, 기본 사용)를 적용합니다. 버퍼(`bufferBefore`/`bufferAfter`)는 슬롯 찾기와 ICS의 X-ET-BUFFER-BEFORE/AFTER에 반영됩니다."
        />
      </p>
      <div className="toolbar">
        <button type="button" className="btn" onClick={handleIcs}>
          <Bi en="Export ICS" ko="ICS 내보내기" />
        </button>
        <button type="button" className="btn" onClick={handleCsv}>
          <Bi en="Export CSV" ko="CSV 내보내기" />
        </button>
      </div>
      <div>
        <h3>Available slots (30 min slots)</h3>
        <ul>
          {slots.map((s) => (
            <li key={`${s.columnId}:${s.start}`}>
              {s.columnId}: {formatMinutes(s.start)}–{formatMinutes(s.end)}
            </li>
          ))}
        </ul>
      </div>
      <p className="sb-result" aria-live="polite" data-testid="footer">
        {lastAction ? <Bi {...lastAction} /> : "—"}
      </p>
    </div>
  );
}

const meta: Meta = {
  title: "Booking features",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          "v0.8.0 new features: bufferBefore/bufferAfter padding, linked bookings via groupId, collapsible column groups, responsive snap/compact presets, and findAvailableSlots / ICS & CSV export.",
          "v0.8.0 새 기능: bufferBefore/bufferAfter 여분 시간, groupId로 연결 예약, 중첩 가능 열 그룹, 반응형 snap/compact 프리셋, findAvailableSlots / ICS & CSV 내보내기.",
        ),
      },
    },
  },
};
export default meta;
type Story = StoryObj;

export const Buffer: Story = {
  name: "Buffer (bufferBefore/bufferAfter)",
  render: () => <BufferDemo />,
};

export const LinkedBookings: Story = {
  name: "Linked bookings (groupId)",
  render: () => <LinkedBookingsDemo />,
};

export const CollapsibleGroups: Story = {
  name: "Collapsible column groups",
  render: () => <CollapsibleGroupsDemo />,
};

export const ResponsivePresets: Story = {
  name: "Responsive presets (snap / compact)",
  render: () => <ResponsivePresetsDemo />,
};

export const FindSlotsAndExport: Story = {
  name: "findAvailableSlots & ICS/CSV export",
  render: () => <FindSlotsAndExportDemo />,
};

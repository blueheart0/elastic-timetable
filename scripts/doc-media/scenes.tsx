import { useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  type ColumnDef,
  computeLayout,
  ElasticTimetable,
  formatMinutes,
  type ItemChangeEvent,
  type RangeSelectEvent,
  type SpanMode,
  type TimetableItem,
} from "../../packages/react/src/index.ts";
import "../../packages/react/src/styles.css";
import "../../packages/react/src/themes/astryx-neutral.css";
import "./scenes.css";

type Lang = "ko" | "en";

interface Booking extends TimetableItem {
  readonly title: string;
  readonly kind?: "meeting" | "consult";
  readonly highlight?: boolean;
}

interface CursorState {
  readonly visible: boolean;
  readonly x: number;
  readonly y: number;
  readonly pressed: boolean;
}

interface DocMediaController {
  setStep: (step: number) => void;
  setCursor: (x: number, y: number, pressed?: boolean, visible?: boolean) => void;
  setBanner: (text: string, tone?: "default" | "active" | "warn" | "ok") => void;
  reset: () => void;
}

declare global {
  interface Window {
    __docMedia?: DocMediaController;
  }
}

const params = new URLSearchParams(window.location.search);
const scene = params.get("scene") ?? "behavior-elastic";
const lang: Lang = params.get("lang") === "en" ? "en" : "ko";
const isKo = lang === "ko";

function useMediaState(onReset?: () => void) {
  const [step, setStep] = useState(0);
  const [cursor, setCursorState] = useState<CursorState>({ visible: false, x: 0, y: 0, pressed: false });
  const [banner, setBannerState] = useState<{ text: string; tone: "default" | "active" | "warn" | "ok" } | null>(null);

  useEffect(() => {
    window.__docMedia = {
      setStep,
      setCursor: (x, y, pressed = false, visible = true) => setCursorState({ visible, x, y, pressed }),
      setBanner: (text, tone = "default") => setBannerState({ text, tone }),
      reset: () => {
        setStep(0);
        setCursorState({ visible: false, x: 0, y: 0, pressed: false });
        setBannerState(null);
        onReset?.();
      },
    };
    return () => {
      delete window.__docMedia;
    };
  }, [onReset]);

  return { step, cursor, banner };
}

function CursorOverlay({ cursor }: { cursor: CursorState }) {
  if (!cursor.visible) return null;
  return (
    <div
      className={`cursor-dot${cursor.pressed ? " cursor-dot--pressed" : ""}`}
      style={{ left: cursor.x, top: cursor.y }}
      aria-hidden="true"
    />
  );
}

function BehaviorElasticScene() {
  const { step } = useMediaState();
  const columns: ColumnDef[] = isKo
    ? [
        { id: "a", label: "A 스튜디오" },
        { id: "b", label: "B 스튜디오" },
        { id: "c", label: "피팅룸" },
      ]
    : [
        { id: "a", label: "Studio A" },
        { id: "b", label: "Studio B" },
        { id: "c", label: "Fitting room" },
      ];

  const base: Booking[] = isKo
    ? [
        { id: "base-a", column: "a", start: "09:00", end: "09:10", title: "박 · 접수 (order: 3)", order: 3 },
        { id: "base-b", column: "b", start: "09:00", end: "09:10", title: "이 · 가족 촬영", order: 1 },
        { id: "base-c", column: "c", start: "09:00", end: "09:10", title: "한 · 피팅", order: 1 },
        { id: "next-a", column: "a", start: "09:10", end: "09:20", title: "정 · 검토" },
        { id: "next-b", column: "b", start: "09:20", end: "09:30", title: "강 · 제품 촬영" },
        { id: "next-c", column: "c", start: "09:20", end: "09:30", title: "윤 · 피팅" },
      ]
    : [
        { id: "base-a", column: "a", start: "09:00", end: "09:10", title: "Park · Check-in (order: 3)", order: 3 },
        { id: "base-b", column: "b", start: "09:00", end: "09:10", title: "Lee · Family shoot", order: 1 },
        { id: "base-c", column: "c", start: "09:00", end: "09:10", title: "Han · Fitting", order: 1 },
        { id: "next-a", column: "a", start: "09:10", end: "09:20", title: "Jung · Review" },
        { id: "next-b", column: "b", start: "09:20", end: "09:30", title: "Kang · Product shoot" },
        { id: "next-c", column: "c", start: "09:20", end: "09:30", title: "Yoon · Fitting" },
      ];

  const items: Booking[] = [...base];
  if (step >= 1) {
    items.push({
      id: "add-2",
      column: "a",
      start: "09:00",
      end: "09:10",
      title: isKo ? "조 · 상담 (order: 2)" : "Cho · Consult (order: 2)",
      order: 2,
      highlight: step === 1,
    });
  }
  if (step >= 2) {
    items.push({
      id: "add-1",
      column: "a",
      start: "09:00",
      end: "09:10",
      title: isKo ? "김 · 프로필 (order: 1)" : "Kim · Profile (order: 1)",
      order: 1,
      highlight: step === 2,
    });
  }

  const lines = computeLayout(items, columns, { start: "09:00", end: "09:40", step: 10 }).rows[0]?.lines ?? 1;
  const stageText = isKo
    ? step === 0
      ? "1단계: 09:00 예약 1건 (기본 1줄)"
      : step === 1
        ? "2단계: order: 2 추가 → 전 열 2줄로 확장"
        : "3단계: order: 1 추가 → 전 열 3줄 확장 · 맨 위 정렬"
    : step === 0
      ? "Step 1: 1 booking at 09:00 (1 line)"
      : step === 1
        ? "Step 2: Added order: 2 → all columns grow to 2 lines"
        : "Step 3: Added order: 1 → 3 lines, sorted to top";

  return (
    <div className="scene-stage scene-stage--elastic">
      <div className="scene-header">
        <span className="scene-title">{stageText}</span>
        <div className="scene-badges">
          <span className="badge badge--active">
            {isKo ? `09:00 행 높이: ${lines}줄` : `09:00 height: ${lines} line${lines > 1 ? "s" : ""}`}
          </span>
          <span className="badge">R2 · S1 · S2</span>
        </div>
      </div>
      <div className="scene-frame">
        <ElasticTimetable
          className="et-theme-astryx-neutral et--light"
          items={items}
          columns={columns}
          start="09:00"
          end="09:40"
          step={10}
          itemClassName={(item) => (item.highlight ? "elastic-new" : undefined)}
        />
      </div>
    </div>
  );
}

function BehaviorModesScene() {
  const { step } = useMediaState();
  const columns: ColumnDef[] = isKo
    ? [
        { id: "a", label: "A 스튜디오" },
        { id: "b", label: "B 스튜디오" },
      ]
    : [
        { id: "a", label: "Studio A" },
        { id: "b", label: "Studio B" },
      ];

  const items: Booking[] = isKo
    ? [
        { id: "m1", column: "a", start: "09:00", end: "09:40", title: "김 · 장기 촬영 (40분)", order: 1 },
        { id: "m2", column: "a", start: "09:10", end: "09:30", title: "박 · 집중 케어 (20분)", order: 2 },
        { id: "m3", column: "a", start: "09:10", end: "09:40", title: "조 · 전체 점검 (30분)", order: 3 },
        { id: "m4", column: "b", start: "09:00", end: "09:20", title: "이 · 가족 촬영 (20분)", order: 1 },
        { id: "m5", column: "b", start: "09:30", end: "09:40", title: "윤 · 마무리", order: 1 },
      ]
    : [
        { id: "m1", column: "a", start: "09:00", end: "09:40", title: "Kim · Long shoot (40m)", order: 1 },
        { id: "m2", column: "a", start: "09:10", end: "09:30", title: "Park · Care (20m)", order: 2 },
        { id: "m3", column: "a", start: "09:10", end: "09:40", title: "Cho · Checkup (30m)", order: 3 },
        { id: "m4", column: "b", start: "09:00", end: "09:20", title: "Lee · Family shoot (20m)", order: 1 },
        { id: "m5", column: "b", start: "09:30", end: "09:40", title: "Yoon · Wrap-up", order: 1 },
      ];

  const mode: SpanMode = step === 2 ? "repeat" : "start";
  const maxBarLanes = step === 1 ? 1 : Number.POSITIVE_INFINITY;
  const layout = computeLayout(items, columns, { start: "09:00", end: "09:40", step: 10, mode, maxBarLanes });
  const hidden = layout.hiddenBars.a ?? 0;

  return (
    <div className="scene-stage scene-stage--modes">
      <div className="scene-header">
        <span className="scene-title">
          {step === 0
            ? isKo
              ? 'mode="start" — 시작 행 카드 + 옆 막대 레인 3개'
              : 'mode="start" — 1 card + 3 side bar lanes'
            : step === 1
              ? isKo
                ? 'mode="start", maxBarLanes={1} — 막대 상한 제한'
                : 'mode="start", maxBarLanes={1} — bar lane cap'
              : isKo
                ? 'mode="repeat" — 걸친 모든 행에 카드 반복 · 막대 없음'
                : 'mode="repeat" — card in every covered row'}
        </span>
        <div className="scene-badges">
          <span className={`badge${step === 0 ? " badge--active" : ""}`}>start</span>
          <span className={`badge${step === 1 ? " badge--warn" : ""}`}>
            {step === 1 ? `hiddenBars: ${hidden}` : "maxBarLanes: ∞"}
          </span>
          <span className={`badge${step === 2 ? " badge--ok" : ""}`}>repeat</span>
        </div>
      </div>
      <div className="scene-frame">
        <ElasticTimetable
          className="et-theme-astryx-neutral et--light"
          items={items}
          columns={columns}
          start="09:00"
          end="09:40"
          step={10}
          mode={mode}
          maxBarLanes={maxBarLanes}
        />
      </div>
    </div>
  );
}

function BehaviorOvernightScene() {
  const columns: ColumnDef[] = isKo
    ? [
        {
          id: "d1",
          label: "Day 1 (12/01)",
          children: [
            { id: "d1/r1", label: "1번 방 (175px)", width: 175 },
            { id: "d1/r2", label: "2번 방 (1fr)" },
          ],
        },
        {
          id: "d2",
          label: "Day 2 (12/02)",
          children: [
            { id: "d2/r1", label: "1번 방 (175px)", width: 175 },
            { id: "d2/r2", label: "2번 방 (1fr)" },
          ],
        },
      ]
    : [
        {
          id: "d1",
          label: "Day 1 (Dec 1)",
          children: [
            { id: "d1/r1", label: "Room 1 (175px)", width: 175 },
            { id: "d1/r2", label: "Room 2 (1fr)" },
          ],
        },
        {
          id: "d2",
          label: "Day 2 (Dec 2)",
          children: [
            { id: "d2/r1", label: "Room 1 (175px)", width: 175 },
            { id: "d2/r2", label: "Room 2 (1fr)" },
          ],
        },
      ];

  const items: Booking[] = isKo
    ? [
        { id: "n1", column: "d1/r1", start: "08:00", end: "12:00", title: "주간 점검" },
        { id: "n2", column: "d1/r2", start: "20:00", end: "04:00", title: "야간 촬영 (20:00–04:00)" },
        { id: "n3", column: "d2/r1", start: "12:00", end: "16:00", title: "세팅 · 리허설" },
      ]
    : [
        { id: "n1", column: "d1/r1", start: "08:00", end: "12:00", title: "Day check" },
        { id: "n2", column: "d1/r2", start: "20:00", end: "04:00", title: "Night shoot (20:00–04:00)" },
        { id: "n3", column: "d2/r1", start: "12:00", end: "16:00", title: "Setup · Rehearsal" },
      ];

  return (
    <div className="scene-stage scene-stage--wide">
      <div className="scene-header">
        <span className="scene-title">
          {isKo
            ? "중첩 열(C1–C2) · 열별 너비(C5) · 밤샘 다음 날 이월(P6–P7)"
            : "Nested columns (C1–C2) · Column widths (C5) · Next-day carry-over (P6–P7)"}
        </span>
        <div className="scene-badges">
          <span className="badge badge--active">carriedOver: true</span>
          <span className="badge">clippedEnd / clippedStart</span>
        </div>
      </div>
      <div className="scene-frame scene-frame--overnight">
        <ElasticTimetable
          className="et-theme-astryx-neutral et--light"
          items={items}
          columns={columns}
          start="00:00"
          end="24:00"
          step={240}
          itemClassName={(item) => (item.id === "n2" ? "carried-item" : undefined)}
          renderItem={({ item, placement }) => (
            <span>{placement.carriedOver ? (isKo ? "야간 촬영 ↳ 이월" : "Night shoot ↳ carried") : item.title}</span>
          )}
        />
      </div>
    </div>
  );
}

function ApiEditingScene() {
  const initialItems: Booking[] = useMemo(
    () =>
      isKo
        ? [
            { id: "e1", column: "a", start: "10:00", end: "10:30", title: "김 · 상담" },
            { id: "e2", column: "b", start: "11:30", end: "12:00", title: "이 · 피팅" },
          ]
        : [
            { id: "e1", column: "a", start: "10:00", end: "10:30", title: "Kim · Consult" },
            { id: "e2", column: "b", start: "11:30", end: "12:00", title: "Lee · Fitting" },
          ],
    [],
  );

  const [items, setItems] = useState<Booking[]>(initialItems);
  const reset = useCallback(() => setItems(initialItems), [initialItems]);
  const { cursor, banner } = useMediaState(reset);

  const columns: ColumnDef[] = isKo
    ? [
        { id: "a", label: "A실" },
        { id: "b", label: "B실" },
        { id: "c", label: "C실" },
      ]
    : [
        { id: "a", label: "Room A" },
        { id: "b", label: "Room B" },
        { id: "c", label: "Room C" },
      ];

  const applyChange = useCallback((e: ItemChangeEvent<Booking>) => {
    setItems((list) =>
      list.map((x) => (x.id === e.item.id ? { ...x, column: e.column, start: e.start, end: e.end } : x)),
    );
  }, []);

  const handleRangeSelect = useCallback((e: RangeSelectEvent) => {
    const startLabel = formatMinutes(e.start);
    const endLabel = formatMinutes(e.end);
    window.__docMedia?.setBanner(
      isKo ? `범위 선택 완료: ${startLabel}–${endLabel}` : `Selected range: ${startLabel}–${endLabel}`,
      "ok",
    );
  }, []);

  return (
    <div className="scene-stage">
      <div className="scene-header">
        <span className="scene-title">
          {isKo
            ? "이동 · 거부 사유 · 양쪽 리사이즈 · 범위 선택"
            : "Move · Refusal reason · Both-edge resize · Range select"}
        </span>
        <div className="scene-badges">
          <span
            className={`badge${
              banner?.tone === "active"
                ? " badge--active"
                : banner?.tone === "warn"
                  ? " badge--warn"
                  : banner?.tone === "ok"
                    ? " badge--ok"
                    : ""
            }`}
          >
            {banner?.text ?? (isKo ? "대기 중" : "Ready")}
          </span>
        </div>
      </div>
      <div className="scene-frame scene-frame--editing">
        <ElasticTimetable
          className="et-theme-astryx-neutral et--light"
          items={items}
          columns={columns}
          start="10:00"
          end="13:00"
          step={30}
          resizeEdges="both"
          cellClassName={(cell) => (cell.start === 720 ? "lunch-cell" : undefined)}
          canDropItem={(e) => (e.start <= 720 && e.end > 720 ? (isKo ? "점심시간 · 예약 불가" : "Lunch break") : true)}
          onItemMove={applyChange}
          onItemResize={applyChange}
          onRangeSelect={handleRangeSelect}
        />
      </div>
      <CursorOverlay cursor={cursor} />
    </div>
  );
}

function ThemingLightDarkScene() {
  const columns: ColumnDef[] = isKo
    ? [
        { id: "a", label: "A 스튜디오" },
        { id: "b", label: "B 스튜디오" },
      ]
    : [
        { id: "a", label: "Studio A" },
        { id: "b", label: "Studio B" },
      ];

  const items: Booking[] = isKo
    ? [
        { id: "t1", column: "a", start: "09:00", end: "09:30", title: "김 · 촬영", order: 1 },
        { id: "t2", column: "a", start: "09:00", end: "09:10", title: "박 · 접수", order: 2 },
        { id: "t3", column: "b", start: "09:10", end: "09:20", title: "이 · 검토" },
        { id: "t4", column: "b", start: "09:20", end: "09:30", title: "윤 · 피팅" },
      ]
    : [
        { id: "t1", column: "a", start: "09:00", end: "09:30", title: "Kim · Shoot", order: 1 },
        { id: "t2", column: "a", start: "09:00", end: "09:10", title: "Park · Check-in", order: 2 },
        { id: "t3", column: "b", start: "09:10", end: "09:20", title: "Lee · Review" },
        { id: "t4", column: "b", start: "09:20", end: "09:30", title: "Yoon · Fitting" },
      ];

  return (
    <div className="scene-stage">
      <div className="dual-grid">
        <div className="dual-panel">
          <div className="dual-label">{isKo ? "라이트 모드 (.et--light)" : "Light mode (.et--light)"}</div>
          <ElasticTimetable
            className="et--light"
            items={items}
            columns={columns}
            start="09:00"
            end="09:40"
            step={10}
            now="09:10"
          />
        </div>
        <div className="dual-panel dual-panel--dark">
          <div className="dual-label">{isKo ? "다크 모드 (.et--dark)" : "Dark mode (.et--dark)"}</div>
          <ElasticTimetable
            className="et--dark"
            items={items}
            columns={columns}
            start="09:00"
            end="09:40"
            step={10}
            now="09:10"
          />
        </div>
      </div>
    </div>
  );
}

function CustomizingRecipesScene() {
  const columns: ColumnDef[] = isKo
    ? [
        { id: "room-1", label: "1번 회의실" },
        { id: "room-2", label: "2번 상담실" },
        { id: "room-3", label: "3번 강조 열" },
      ]
    : [
        { id: "room-1", label: "Room 1" },
        { id: "room-2", label: "Room 2" },
        { id: "room-3", label: "Room 3 (accent)" },
      ];

  const items: Booking[] = isKo
    ? [
        {
          id: "r1",
          column: "room-1",
          start: "09:00",
          end: "09:30",
          title: "제품 회의 (kind-meeting)",
          kind: "meeting",
        },
        {
          id: "r2",
          column: "room-2",
          start: "09:10",
          end: "09:20",
          title: "고객 상담 (kind-consult)",
          kind: "consult",
        },
        { id: "r3", column: "room-3", start: "09:00", end: "09:20", title: "강조 열 예약", kind: "meeting" },
        { id: "r4", column: "room-3", start: "09:20", end: "09:30", title: "점검", kind: "consult" },
      ]
    : [
        {
          id: "r1",
          column: "room-1",
          start: "09:00",
          end: "09:30",
          title: "Team sync (kind-meeting)",
          kind: "meeting",
        },
        { id: "r2", column: "room-2", start: "09:10", end: "09:20", title: "Consult (kind-consult)", kind: "consult" },
        { id: "r3", column: "room-3", start: "09:00", end: "09:20", title: "Highlighted room", kind: "meeting" },
        { id: "r4", column: "room-3", start: "09:20", end: "09:30", title: "Check", kind: "consult" },
      ];

  return (
    <div className="scene-stage">
      <div className="scene-header">
        <span className="scene-title">
          {isKo ? "종류별 카드 색 · 열 강조 · repeat 점선" : "Card kinds · Column accent · Dashed repeat"}
        </span>
        <div className="scene-badges">
          <span className="badge badge--active">.kind-meeting</span>
          <span className="badge badge--warn">.kind-consult</span>
          <span className="badge">[data-column="room-3"]</span>
        </div>
      </div>
      <div className="scene-frame recipe-wrap">
        <ElasticTimetable
          className="et--light"
          items={items}
          columns={columns}
          start="09:00"
          end="09:40"
          step={10}
          mode="repeat"
          itemClassName={(item) => (item.kind ? `kind-${item.kind}` : undefined)}
        />
      </div>
    </div>
  );
}

type ClinicStatus = "done" | "active" | "wait";

interface ClinicItem extends Booking {
  readonly patient: string;
  readonly procedure: string;
  readonly status: ClinicStatus;
}

function StorybookShowcasesScene() {
  const columns: ColumnDef[] = isKo
    ? [
        { id: "r1", label: "1진료실 · 상담" },
        { id: "r2", label: "2진료실 · 레이저" },
        { id: "r3", label: "3진료실 · 케어" },
        { id: "r4", label: "4진료실 · 검사" },
      ]
    : [
        { id: "r1", label: "Room 1 · Consult" },
        { id: "r2", label: "Room 2 · Laser" },
        { id: "r3", label: "Room 3 · Care" },
        { id: "r4", label: "Room 4 · Lab" },
      ];

  const statusLabel: Record<ClinicStatus, string> = isKo
    ? { done: "완료", active: "진료 중", wait: "대기" }
    : { done: "Done", active: "Active", wait: "Wait" };

  const items: ClinicItem[] = isKo
    ? [
        {
          id: "c1",
          column: "r1",
          start: "10:00",
          end: "10:30",
          title: "김민수",
          patient: "김민수",
          procedure: "초진",
          status: "done",
          order: 1,
        },
        {
          id: "c2",
          column: "r1",
          start: "10:30",
          end: "11:00",
          title: "박서연",
          patient: "박서연",
          procedure: "경과",
          status: "active",
          order: 1,
        },
        {
          id: "c3",
          column: "r1",
          start: "10:30",
          end: "11:00",
          title: "이지훈",
          patient: "이지훈",
          procedure: "문진",
          status: "wait",
          order: 2,
        },
        {
          id: "c4",
          column: "r2",
          start: "10:30",
          end: "11:30",
          title: "최유진",
          patient: "최유진",
          procedure: "시술",
          status: "active",
          order: 1,
        },
        {
          id: "c5",
          column: "r3",
          start: "10:30",
          end: "11:00",
          title: "정도현",
          patient: "정도현",
          procedure: "진정",
          status: "wait",
          order: 1,
        },
        {
          id: "c6",
          column: "r4",
          start: "11:00",
          end: "11:30",
          title: "한지민",
          patient: "한지민",
          procedure: "혈액",
          status: "wait",
          order: 1,
        },
      ]
    : [
        {
          id: "c1",
          column: "r1",
          start: "10:00",
          end: "10:30",
          title: "M. Kim",
          patient: "M. Kim",
          procedure: "Checkup",
          status: "done",
          order: 1,
        },
        {
          id: "c2",
          column: "r1",
          start: "10:30",
          end: "11:00",
          title: "S. Park",
          patient: "S. Park",
          procedure: "Follow-up",
          status: "active",
          order: 1,
        },
        {
          id: "c3",
          column: "r1",
          start: "10:30",
          end: "11:00",
          title: "J. Lee",
          patient: "J. Lee",
          procedure: "Vitals",
          status: "wait",
          order: 2,
        },
        {
          id: "c4",
          column: "r2",
          start: "10:30",
          end: "11:30",
          title: "Y. Choi",
          patient: "Y. Choi",
          procedure: "Laser",
          status: "active",
          order: 1,
        },
        {
          id: "c5",
          column: "r3",
          start: "10:30",
          end: "11:00",
          title: "D. Jung",
          patient: "D. Jung",
          procedure: "Care",
          status: "wait",
          order: 1,
        },
        {
          id: "c6",
          column: "r4",
          start: "11:00",
          end: "11:30",
          title: "J. Han",
          patient: "J. Han",
          procedure: "Lab",
          status: "wait",
          order: 1,
        },
      ];

  return (
    <div className="scene-stage">
      <div className="showcase-toolbar">
        <div className="showcase-actions">
          <span className="showcase-btn showcase-btn--primary">{isKo ? "현재 시각 이동" : "Scroll to now"}</span>
          <span className="showcase-btn">{isKo ? "검색 포커스" : "Focus item"}</span>
          <span className="showcase-btn">{isKo ? "되돌리기" : "Undo"}</span>
        </div>
        <div className="scene-badges">
          <span className="badge badge--active">{isKo ? "병원 접수 데스크" : "Clinic reception"}</span>
          <span className="badge">{isKo ? "Ctrl+F (until-found) 지원" : "Ctrl+F (until-found)"}</span>
        </div>
      </div>
      <div className="scene-frame scene-frame--showcase">
        <ElasticTimetable
          className="et--light"
          items={items}
          columns={columns}
          start="10:00"
          end="12:30"
          step={30}
          now="10:42"
          isCellDisabled={(cell) => cell.start === 720}
          cellClassName={(cell) => (cell.start === 720 ? "lunch-disabled" : undefined)}
          itemClassName={(item) => `clinic-${(item as ClinicItem).status}`}
          renderItem={({ item }) => {
            const c = item as ClinicItem;
            return (
              <div className="clinic-card">
                <span className="clinic-card-main">
                  {c.patient} · {c.procedure}
                </span>
                <span className="clinic-pill">{statusLabel[c.status]}</span>
              </div>
            );
          }}
        />
      </div>
    </div>
  );
}

function SceneApp() {
  switch (scene) {
    case "behavior-elastic":
      return <BehaviorElasticScene />;
    case "behavior-modes":
      return <BehaviorModesScene />;
    case "behavior-overnight":
      return <BehaviorOvernightScene />;
    case "api-editing":
      return <ApiEditingScene />;
    case "theming-light-dark":
      return <ThemingLightDarkScene />;
    case "customizing-recipes":
      return <CustomizingRecipesScene />;
    case "storybook-showcases":
      return <StorybookShowcasesScene />;
    default:
      return <BehaviorElasticScene />;
  }
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(<SceneApp />);
}

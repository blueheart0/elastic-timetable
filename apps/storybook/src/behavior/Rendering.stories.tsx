import {
  applyColumnResize,
  arMessages,
  type ColumnDef,
  createIntlTimeAdapter,
  enMessages,
  formatMinutes,
  jaMessages,
  koMessages,
  type PinnedTopItem,
  splitMinutes,
  type TimeAdapter,
  type TimetableMessages,
} from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Example, item, plainColumns, type TitledItem } from "../helpers";
import { bi } from "../i18n";

/** React rendering — docs/behavior.md V1–V10. */
const meta: Meta = {
  title: "Behavior/V - React rendering",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          "Every column in a row gets the row's line count, so times stay aligned. Table roles are always used; buttons only appear with click handlers, and then the arrow keys move between them. Rules V1–V10 in [docs/behavior.md](https://blueheart0.github.io/elastic-timetable/docs/behavior#rendering-contract-v1-v10).",
          "한 행의 모든 열이 같은 줄 수를 공유해 시각선이 맞습니다. 표 역할(role)은 항상 유지하고, 버튼은 클릭 핸들러가 있을 때만 생성되며 방향키로 이동합니다. 규칙 V1–V10은 [docs/behavior.ko.md](https://blueheart0.github.io/elastic-timetable/ko/docs/behavior#렌더링-계약-v1-v10)에 있습니다.",
        ),
      },
    },
  },
};
export default meta;
type Story = StoryObj;

const items = [
  item("a1", "A", "09:00", "09:10", "Kim"),
  item("a2", "A", "09:00", "09:10", "Lee"),
  item("a3", "A", "09:00", "09:20", "Park"),
  item("b1", "B", "09:10", "09:40", "Choi"),
];

export const V1AlignedRows: Story = {
  name: "V1 · Aligned rows",
  render: () => (
    <Example
      note={{
        en: "The busy 09:00 cell in A makes the whole row three lines tall; the 09:10 line is at the same height in A and B.",
        ko: "A열의 붐비는 09:00 셀 때문에 행 전체가 세 줄 높이가 되고, 09:10 줄은 A와 B에서 같은 높이입니다.",
      }}
      columns={plainColumns("A", "B", "C")}
      items={items}
      start="09:00"
      end="09:50"
      step={10}
    />
  ),
};

function Clickable() {
  const [log, setLog] = useState("Click a card or an empty cell, or Tab in and use the arrow keys.");
  return (
    <Example<TitledItem>
      note={{
        en: "With onItemClick / onCellClick, cards and cells become real buttons. Cards carry their time range for screen readers; cell buttons are named after the column and time; bars are aria-hidden.",
        ko: "onItemClick / onCellClick을 주면 카드와 셀이 진짜 버튼이 됩니다. 카드는 스크린 리더용으로 시간 범위를 담고, 셀 버튼은 열 이름과 시각으로 이름이 붙으며, 막대는 aria-hidden입니다.",
      }}
      columns={plainColumns("A", "B")}
      items={items}
      start="09:00"
      end="09:50"
      step={10}
      aria-label="Clickable timetable"
      onItemClick={(it) => setLog(`item: ${it.title}`)}
      onCellClick={(cell) => setLog(`cell: ${cell.column} ${formatMinutes(cell.start)}–${formatMinutes(cell.end)}`)}
      footer={log}
    />
  );
}

export const V2Accessibility: Story = {
  name: "V2 · Buttons only with click handlers",
  render: () => <Clickable />,
};

export const V2NoHandlers: Story = {
  name: "V2 · No handlers: plain cells",
  render: () => (
    <Example
      note={{
        en: "Without click handlers there are no buttons; the table still uses table roles.",
        ko: "클릭 핸들러가 없으면 버튼도 없고, 표는 표 역할(role)만 씁니다.",
      }}
      columns={plainColumns("A", "B")}
      items={items}
      start="09:00"
      end="09:50"
      step={10}
    />
  ),
};

function KeyboardGrid() {
  const [log, setLog] = useState("Tab into the table, then use the arrow keys, Home / End and Page Up / Down.");
  return (
    <Example<TitledItem>
      note={{
        en: "One Tab stop for the whole table. Down walks through a cell's own button and then its cards, and on into the next row; Left / Right go to the neighbouring column. Ctrl+Home / Ctrl+End jump to the corners. Enter or Space activates.",
        ko: "표 전체에서 Tab 정지점은 하나입니다. 아래 방향키는 셀 버튼, 그 셀의 카드, 다음 행 순으로 내려가고, 왼쪽/오른쪽은 옆 열로 옮깁니다. Ctrl+Home / Ctrl+End는 표의 양 끝 모서리로 갑니다. Enter나 Space로 누릅니다.",
      }}
      columns={[
        {
          id: "mon",
          label: "Mon",
          children: [
            { id: "A", label: "Room A" },
            { id: "B", label: "Room B" },
          ],
        },
        { id: "tue", label: "Tue", children: [{ id: "C", label: "Room A" }] },
      ]}
      items={items.map((it) => (it.column === "A" || it.column === "B" ? it : { ...it, column: "C" }))}
      start="09:00"
      end="09:50"
      step={10}
      now="09:15"
      aria-label="Keyboard timetable"
      onItemClick={(it) => setLog(`item: ${it.title}`)}
      onCellClick={(cell) => setLog(`cell: ${cell.column} ${formatMinutes(cell.start)}`)}
      footer={log}
    />
  );
}

export const V3Keyboard: Story = {
  name: "V3 · Keyboard navigation",
  render: () => <KeyboardGrid />,
};

function LinkedHighlightDemo() {
  const [activeId, setActiveId] = useState<string | null>("l1");
  const [log, setLog] = useState(
    "Hover a card or duration bar, double-click a card or cell, or click a column header.",
  );
  const demoItems: TitledItem[] = [
    item("l1", "A", "09:00", "09:40", "Kim (40m)"),
    item("l2", "A", "09:00", "09:40", "Lee (40m)"),
    item("l3", "A", "09:10", "09:40", "Park (30m)"),
    item("l4", "B", "09:00", "09:30", "Choi (30m)"),
  ];
  return (
    <Example<TitledItem>
      note={{
        en: "Hovering or focusing a card highlights its duration bars (and vice versa). maxBarLanes={1} draws a +2 badge on Room A's header, and onHeaderClick receives { barLanes, hiddenBars, itemCount }.",
        ko: "카드에 마우스를 올리거나 포커스하면 기간 막대도 함께 강조되며(반대도 동일), maxBarLanes={1}에서 Room A 헤더에 +2 배지가 표시됩니다. onHeaderClick은 { barLanes, hiddenBars, itemCount } 메타를 받습니다.",
      }}
      columns={[
        {
          id: "d1",
          label: "Day 1",
          children: [
            { id: "A", label: "Room A" },
            { id: "B", label: "Room B" },
          ],
        },
      ]}
      items={demoItems}
      start="09:00"
      end="10:00"
      step={10}
      maxBarLanes={1}
      activeItemId={activeId}
      onItemClick={(it) => {
        setActiveId(it.id);
        setLog(`active: ${it.title}`);
      }}
      onItemDoubleClick={(it) => setLog(`double-click item: ${it.title}`)}
      onCellDoubleClick={(cell) => setLog(`double-click cell: ${cell.column} ${formatMinutes(cell.start)}`)}
      onHeaderClick={(cell, info) =>
        setLog(`header: ${cell.label} (items=${info.meta.itemCount}, hiddenBars=${info.meta.hiddenBars})`)
      }
      onItemHover={(it) => {
        if (it) setLog(`hover: ${it.title}`);
      }}
      footer={log}
    />
  );
}

export const V10LinkedHighlightAndCallbacks: Story = {
  name: "V10 · Linked highlight, hiddenBars badge & callbacks",
  render: () => <LinkedHighlightDemo />,
};

function RangesAndNowLineDemo() {
  const [collapse, setCollapse] = useState(true);
  const [indicator, setIndicator] = useState<"row" | "line">("line");
  const [log, setLog] = useState("Click the collapsed lunch band or toggle modes below.");
  const demoItems: TitledItem[] = [
    item("m1", "A", "09:00", "09:30", "Kim · Consult"),
    item("m2", "B", "09:30", "10:00", "Lee · Follow-up"),
    item("a1", "A", "13:00", "13:30", "Park · Therapy"),
    item("a2", "B", "13:30", "14:00", "Choi · Checkup"),
  ];
  return (
    <div>
      <div style={{ display: "flex", gap: 12, marginBottom: 8, alignItems: "center", fontSize: 13 }}>
        <label>
          <input type="checkbox" checked={collapse} onChange={(e) => setCollapse(e.target.checked)} /> Collapse empty /
          lunch
        </label>
        <label>
          Now:{" "}
          <select value={indicator} onChange={(e) => setIndicator(e.target.value as "row" | "line")}>
            <option value="row">Row</option>
            <option value="line">Line</option>
          </select>
        </label>
      </div>
      <Example<TitledItem>
        note={{
          en: "Declarative business, collapsible break, and blocked maintenance ranges. Blocked cells automatically disable clicks and surface refusal reasons. nowIndicator='line' places a proportional line while keeping aria-current='time'.",
          ko: "선언적 영업시간·접을 수 있는 휴식 시간·차단(점검) 배경 시간대입니다. blocked 셀은 클릭을 차단하고 거부 사유를 표시하며, nowIndicator='line'은 비례 위치 가로선을 그리면서 aria-current='time'을 유지합니다.",
        }}
        columns={[
          { id: "A", label: "Room A" },
          { id: "B", label: "Room B" },
        ]}
        items={demoItems}
        start="09:00"
        end="15:00"
        step={30}
        now="13:15"
        nowIndicator={indicator}
        collapseEmptyRanges={collapse}
        backgroundRanges={[
          { id: "biz", start: "09:00", end: "14:30", kind: "business", label: "Open" },
          { id: "lunch", start: "12:00", end: "13:00", kind: "break", label: "Lunch", collapsible: true },
          { column: "B", start: "10:00", end: "10:30", kind: "blocked", label: "Cleaning", reason: "Maintenance" },
        ]}
        onCellClick={(cell) => setLog(`cell: ${cell.column} ${formatMinutes(cell.start)}`)}
        onItemMove={() => {}}
        onCollapsedRangeToggle={(range, expanded) =>
          setLog(`toggled ${formatMinutes(range.start)}–${formatMinutes(range.end)} (expanded=${expanded})`)
        }
        footer={log}
      />
    </div>
  );
}

export const V12BackgroundRangesCollapsedAndNowLine: Story = {
  name: "V12 · Background ranges, collapsed empty & now line",
  render: () => <RangesAndNowLineDemo />,
};

const PRESETS = {
  en: enMessages,
  ko: koMessages,
  ja: jaMessages,
} as const;

function A11yAndMessagesDemo() {
  const [locale, setLocale] = useState<"en" | "ko" | "ja">(() =>
    typeof document !== "undefined" && document.documentElement.dataset.locale === "ko" ? "ko" : "en",
  );
  const [cols, setCols] = useState<ColumnDef[]>([
    { id: "A", label: "Room A", width: 170 },
    { id: "B", label: "Room B", width: 170 },
  ]);
  const demoItems: TitledItem[] = [
    item("m1", "A", "09:00", "10:00", "Kim · Consult", 0),
    item("m2", "A", "09:00", "10:00", "Lee · Intake", 1),
    item("m3", "A", "09:00", "10:00", "Park · Follow-up", 2),
    item("m4", "B", "11:30", "12:00", "Choi · Review"),
  ];
  const pinned: (PinnedTopItem & { readonly title: string })[] = [
    { id: "p1", column: "A", order: 0, title: "Equipment check" },
    { id: "p2", column: "A", order: 1, title: "VIP standby" },
  ];
  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "center", fontSize: 13 }}>
        <span>messages:</span>
        {(["en", "ko", "ja"] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setLocale(key)}
            style={{
              padding: "3px 10px",
              borderRadius: 6,
              border: "1px solid #cbd5e1",
              background: locale === key ? "#1e293b" : "transparent",
              color: locale === key ? "#ffffff" : "inherit",
              cursor: "pointer",
            }}
          >
            {key}Messages
          </button>
        ))}
      </div>
      <Example<TitledItem>
        note={{
          en: "Stacked cards in each cell and pinned-top cell are grouped in role='list' / role='listitem' with aria-posinset and aria-setsize. Switch enMessages / koMessages / jaMessages to localize static labels, hidden-bar badges, collapsed range labels, resize handles, and live-region announcements.",
          ko: "각 셀과 상단 고정 셀의 쌓인 카드는 role='list' / role='listitem'으로 묶여 aria-posinset / aria-setsize를 노출합니다. enMessages / koMessages / jaMessages를 전환해 정적 라벨, 숨겨진 막대 배지, 접힌 구간, 리사이즈 핸들, 라이브 리전 안내가 즉시 현지화되는 것을 확인하세요.",
        }}
        columns={cols}
        items={demoItems}
        pinnedTopItems={pinned}
        start="09:00"
        end="12:00"
        step={30}
        maxBarLanes={1}
        collapseEmptyRanges
        messages={PRESETS[locale]}
        renderColumnFooter={(_col, meta) => <span>{meta.itemCount}</span>}
        onItemClick={() => {}}
        onColumnResize={(ev) => setCols((prev) => applyColumnResize(prev, ev))}
      />
    </div>
  );
}

export const V16A11yAndMessages: Story = {
  name: "V16 · aria-posinset/aria-setsize & i18n presets",
  render: () => <A11yAndMessagesDemo />,
};

/** A hand-written adapter: any object with `formatTime` works, with no library at all. */
const customTimeAdapter: TimeAdapter = {
  formatTime: (minutes) => {
    const { hour, minute } = splitMinutes(minutes);
    return `${hour}h${String(minute).padStart(2, "0")}`;
  },
  formatTimeRange: (start, end) => `${customTimeAdapter.formatTime(start)} → ${customTimeAdapter.formatTime(end)}`,
};

// Adapters are created once, outside the component, so their references stay stable between renders.
const TIME_PRESETS = {
  en: {
    label: "en-US · 12h",
    adapter: createIntlTimeAdapter("en-US", { hour12: true }),
    messages: enMessages,
    dir: "ltr",
  },
  ko: { label: "ko-KR", adapter: createIntlTimeAdapter("ko-KR"), messages: koMessages, dir: "ltr" },
  ar: {
    label: "ar-SA · RTL",
    adapter: createIntlTimeAdapter("ar-SA", { numberingSystem: "arab" }),
    messages: arMessages,
    dir: "rtl",
  },
  custom: { label: "custom DI", adapter: customTimeAdapter, messages: enMessages, dir: "ltr" },
} as const satisfies Record<
  string,
  { label: string; adapter: TimeAdapter; messages: TimetableMessages; dir: "ltr" | "rtl" }
>;

type TimePreset = keyof typeof TIME_PRESETS;

function TimeAdapterDemo() {
  const [preset, setPreset] = useState<TimePreset>(() =>
    typeof document !== "undefined" && document.documentElement.dataset.locale === "ko" ? "ko" : "en",
  );
  const [demoItems, setDemoItems] = useState<TitledItem[]>([
    item("t1", "A", "09:00", "10:00", "Kim · Consult", 0),
    item("t2", "A", "09:00", "09:30", "Lee · Intake", 1),
    item("t3", "B", "13:00", "14:00", "Choi · Review"),
  ]);
  const { adapter, messages, dir } = TIME_PRESETS[preset];
  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8, alignItems: "center", fontSize: 13 }}>
        <span>timeAdapter:</span>
        {(Object.keys(TIME_PRESETS) as TimePreset[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={preset === key}
            onClick={() => setPreset(key)}
            style={{
              padding: "3px 10px",
              borderRadius: 6,
              border: "1px solid #cbd5e1",
              background: preset === key ? "#1e293b" : "transparent",
              color: preset === key ? "#ffffff" : "inherit",
              cursor: "pointer",
            }}
          >
            {TIME_PRESETS[key].label}
          </button>
        ))}
      </div>
      <div dir={dir}>
        <Example<TitledItem>
          note={{
            en: "timeAdapter formats the time axis, accessible names, collapsed ranges, drag previews and announcements. Switch between Intl adapters (12-hour, Korean, Arabic digits with arMessages and RTL) and a hand-written adapter.",
            ko: "timeAdapter는 시간축, 접근성 이름, 접힌 구간, 드래그 미리보기와 안내 문구의 시간 표기를 바꿉니다. Intl 어댑터(12시간제, 한국어, arMessages와 RTL을 조합한 아랍 숫자)와 직접 작성한 어댑터를 전환해 보세요.",
          }}
          columns={plainColumns("A", "B")}
          items={demoItems}
          start="09:00"
          end="15:00"
          step={30}
          collapseEmptyRanges
          timeAdapter={adapter}
          messages={messages}
          onItemClick={() => {}}
          onCellClick={() => {}}
          onItemMove={(event) =>
            setDemoItems((list) =>
              list.map((it) =>
                it.id === event.item.id ? { ...it, column: event.column, start: event.start, end: event.end } : it,
              ),
            )
          }
        />
      </div>
    </div>
  );
}

export const V17TimeAdapterAndArabicRtl: Story = {
  name: "V17 · TimeAdapter injection & Arabic RTL",
  render: () => <TimeAdapterDemo />,
};

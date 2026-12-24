// Fine-grained accessibility (aria-posinset / aria-setsize) and built-in i18n message presets in Chromium.

import {
  applyColumnResize,
  type ColumnDef,
  type ElasticTimetableHandle,
  type ItemChangeEvent,
  jaMessages,
  koMessages,
  type PinnedTopItem,
  type TimetableItem,
  type TimetableMessages,
} from "@blueheart0/elastic-timetable";
import axe from "axe-core";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";
import {
  arMessages,
  createIntlTimeAdapter,
  defaultTimeAdapter,
  ElasticTimetable,
  resolveTimeAdapter,
  type TimeAdapter,
} from "./index.js";

const cols: ColumnDef[] = [
  { id: "a", label: "Room A", width: 160 },
  { id: "b", label: "Room B", width: 160 },
];

const stackedItems: TimetableItem[] = [
  { id: "1", column: "a", start: "09:00", end: "10:00", order: 0 },
  { id: "2", column: "a", start: "09:00", end: "10:00", order: 1 },
  { id: "3", column: "a", start: "09:00", end: "10:00", order: 2 },
  { id: "4", column: "b", start: "11:30", end: "12:00" },
];

const pinnedItems: PinnedTopItem[] = [
  { id: "p1", column: "a", order: 0 },
  { id: "p2", column: "a", order: 1 },
];

const settle = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

afterEach(async () => {
  await cleanup();
});

function LocalizedInteractiveDemo({
  messages,
  ariaLabel,
  pinnedTopLabel,
}: {
  messages: Partial<TimetableMessages>;
  ariaLabel?: string;
  pinnedTopLabel?: string;
}) {
  const [columns, setColumns] = useState(cols);
  const [items, setItems] = useState(stackedItems);
  return (
    <main>
      <ElasticTimetable
        items={items}
        columns={columns}
        pinnedTopItems={pinnedItems}
        start="09:00"
        end="12:00"
        step={30}
        maxBarLanes={1}
        collapseEmptyRanges
        messages={messages}
        {...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel })}
        {...(pinnedTopLabel === undefined ? {} : { pinnedTopLabel })}
        renderColumnFooter={(_col, meta) => <span>{meta.itemCount}</span>}
        onItemMove={(ev) =>
          setItems((prev) =>
            prev.map((it) => (it.id === ev.item.id ? { ...it, column: ev.column, start: ev.start, end: ev.end } : it)),
          )
        }
        onColumnResize={(ev) => setColumns((prev) => applyColumnResize(prev, ev))}
      />
    </main>
  );
}

describe("aria-posinset / aria-setsize and i18n message presets", () => {
  it("exposes listitem aria-posinset/aria-setsize on body and pinned-top cards in read-only and interactive modes with axe-core", async () => {
    await render(
      <main>
        <ElasticTimetable
          items={stackedItems}
          columns={cols}
          pinnedTopItems={pinnedItems}
          start="09:00"
          end="12:00"
          step={30}
        />
      </main>,
    );
    await settle();

    const bodyListItems = [
      ...document.querySelectorAll('.et-cell[data-column="a"][data-row="0"] > .et-card-list > [role="listitem"]'),
    ];
    expect(bodyListItems.map((el) => [el.getAttribute("aria-posinset"), el.getAttribute("aria-setsize")])).toEqual([
      ["1", "3"],
      ["2", "3"],
      ["3", "3"],
    ]);

    const pinnedListItems = [
      ...document.querySelectorAll('.et-pinned-cell[data-pinned-column="a"] > .et-card-list > [role="listitem"]'),
    ];
    expect(pinnedListItems.map((el) => [el.getAttribute("aria-posinset"), el.getAttribute("aria-setsize")])).toEqual([
      ["1", "2"],
      ["2", "2"],
    ]);

    const readOnlyAudit = await axe.run(document.querySelector(".et") as HTMLElement, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(readOnlyAudit.violations).toEqual([]);
    await cleanup();

    await render(<LocalizedInteractiveDemo messages={koMessages} />);
    await settle();

    const interactiveItems = [
      ...document.querySelectorAll('.et-cell[data-column="a"][data-row="0"] > .et-card-list > [role="listitem"]'),
    ];
    expect(interactiveItems.map((el) => [el.getAttribute("aria-posinset"), el.getAttribute("aria-setsize")])).toEqual([
      ["1", "3"],
      ["2", "3"],
      ["3", "3"],
    ]);
    const interactiveAudit = await axe.run(document.querySelector(".et") as HTMLElement, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(interactiveAudit.violations).toEqual([]);
  });

  it("localizes static labels, resize handle, collapsed ranges, hidden bars, and live announcements with koMessages and jaMessages", async () => {
    await render(<LocalizedInteractiveDemo messages={koMessages} />);
    await settle();

    const root = document.querySelector(".et") as HTMLElement;
    expect(root.getAttribute("aria-label")).toBe("시간표");
    expect(document.querySelector(".et-corner")?.textContent).toBe("시간");
    expect(document.querySelector(".et-pinned-label")?.textContent).toBe("종일");
    expect(document.querySelector(".et-footer-label")?.textContent).toBe("요약");
    expect(document.querySelector(".et-header-badge")?.getAttribute("title")).toBe("숨겨진 기간 막대 2개");
    expect(document.querySelector(".et-collapsed-toggle")?.textContent).toContain("빈 슬롯 3개");
    expect(document.querySelector('[data-et-col-resize="a"]')?.getAttribute("aria-label")).toBe("Room A 너비 조절");

    // Keyboard column resize emits localized live-region announcement.
    const handle = document.querySelector('[data-et-col-resize="a"]') as HTMLElement;
    handle.focus();
    await userEvent.keyboard("{ArrowRight}");
    await settle();
    expect(document.querySelector('[role="status"]')?.textContent).toContain("Room A 너비 176px로 변경됨");

    await cleanup();

    // Explicit props take precedence over messages preset; jaMessages localizes remaining strings.
    await render(<LocalizedInteractiveDemo messages={jaMessages} ariaLabel="カスタム" pinnedTopLabel="終日カスタム" />);
    await settle();

    expect(document.querySelector(".et")?.getAttribute("aria-label")).toBe("カスタム");
    expect(document.querySelector(".et-pinned-label")?.textContent).toBe("終日カスタム");
    expect(document.querySelector(".et-corner")?.textContent).toBe("時刻");
    expect(document.querySelector(".et-footer-label")?.textContent).toBe("集計");
    expect(document.querySelector(".et-header-badge")?.getAttribute("title")).toBe("非表示の期間バー 2件");
    expect(document.querySelector(".et-collapsed-toggle")?.textContent).toContain("空き枠 3件");
    expect(document.querySelector('[data-et-col-resize="a"]')?.getAttribute("aria-label")).toBe("Room Aの幅を変更");
  });
});

describe("time adapters", () => {
  it("localizes RTL time labels and ranges in Arabic and passes axe-core", async () => {
    const timeAdapter = createIntlTimeAdapter("ar-SA", { numberingSystem: "arab", hourCycle: "h23" });
    const { formatTimeRange } = resolveTimeAdapter(timeAdapter);
    await render(
      <main>
        <ElasticTimetable
          dir="rtl"
          items={[{ id: "localized", column: "a", start: "09:00", end: "09:30" }]}
          columns={cols}
          start="09:00"
          end="12:00"
          step={30}
          collapseEmptyRanges
          messages={arMessages}
          timeAdapter={timeAdapter}
        />
      </main>,
    );
    await settle();

    const root = document.querySelector(".et") as HTMLElement;
    expect(root.getAttribute("dir")).toBe("rtl");
    expect(root.getAttribute("aria-label")).toBe("الجدول الزمني");
    expect(root.querySelector(".et-corner")?.textContent?.trim()).toBe("الوقت");
    expect(root.querySelector('.et-time[data-row="0"]')?.textContent?.trim()).toBe("٠٩:٠٠");
    expect(root.querySelector('.et-card[data-item="localized"] .et-sr-only')?.textContent?.trim()).toBe(
      formatTimeRange(540, 570),
    );
    const collapsedTime = formatTimeRange(570, 720);
    expect(root.querySelector(".et-time--collapsed")?.textContent?.trim()).toBe(collapsedTime);
    expect(root.querySelector(".et-collapsed-toggle")?.textContent?.trim()).toBe(
      `${collapsedTime} · الفترات الفارغة: 5`,
    );
    expect((await axe.run(root)).violations).toEqual([]);
  });

  it("uses an injected time adapter for layout, now, accessible names and keyboard moves", async () => {
    const formatTime = (minutes: number) => `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}`;
    const timeAdapter: TimeAdapter = {
      formatTime,
      formatTimeRange: (start, end) => `${formatTime(start)} to ${formatTime(end)}`,
      parseTime: (input) => {
        if (typeof input === "string") {
          const match = /^(\d+)h(\d{2})$/.exec(input);
          if (match) return Number(match[1]) * 60 + Number(match[2]);
        }
        return defaultTimeAdapter.parseTime(input);
      },
    };
    const onItemMove = vi.fn<(event: ItemChangeEvent<TimetableItem>) => void>();
    const handle = { current: null as ElasticTimetableHandle | null };
    await render(
      <ElasticTimetable
        ref={handle}
        items={[{ id: "custom", column: "a", start: "9h00", end: "9h30" }]}
        columns={cols}
        start="9h00"
        end="12h00"
        step={30}
        now="9h45"
        nowIndicator="line"
        backgroundRanges={[{ column: "b", start: "10h00", end: "10h30", kind: "blocked" }]}
        onCellClick={() => {}}
        onItemMove={onItemMove}
        timeAdapter={timeAdapter}
      />,
    );

    expect(document.querySelector('.et-time[data-row="0"]')?.textContent?.trim()).toBe("9h00");
    expect(
      document.querySelector('.et-cell[data-column="b"][data-row="0"] .et-cell-hit')?.getAttribute("aria-label"),
    ).toBe("Room B, 9h00");
    const card = document.querySelector(
      '.et-cell[data-column="a"][data-row="0"] .et-card[data-item="custom"]',
    ) as HTMLElement;
    expect(card.querySelector(".et-sr-only")?.textContent?.trim()).toBe("9h00 to 9h30");
    expect(document.querySelector('.et-time[data-row="1"]')?.getAttribute("aria-current")).toBe("time");
    const nowLine = document.querySelector<HTMLElement>(".et-now-line");
    expect(nowLine?.dataset.nowRow).toBe("1");
    expect(nowLine?.style.getPropertyValue("--et-now-offset")).toBe("50.0000%");
    expect(document.querySelector('.et-cell[data-column="b"][data-row="2"]')?.hasAttribute("data-disabled")).toBe(true);
    expect(handle.current?.scrollToTime("10h30")).toBe(true);
    expect(handle.current?.scrollToNow()).toBe(true);

    card.focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(() => document.querySelector(".et-drop-label")?.textContent?.trim()).toBe("9h30 to 10h00");
    expect(document.querySelector('[role="status"]')?.textContent).toContain("9h30 to 10h00");
    await userEvent.keyboard("{Enter}");
    expect(onItemMove).toHaveBeenCalledWith(expect.objectContaining({ start: 570, end: 600, via: "keyboard" }));
  });
});

// Fine-grained accessibility (aria-posinset / aria-setsize) and built-in i18n message presets in Chromium.

import {
  applyColumnResize,
  type ColumnDef,
  jaMessages,
  koMessages,
  type PinnedTopItem,
  type TimetableItem,
  type TimetableMessages,
} from "@blueheart0/elastic-timetable";
import axe from "axe-core";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";
import { ElasticTimetable } from "./ElasticTimetable.js";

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

import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import {
  type BackgroundRange,
  type CollapsedRangeSummary,
  type ColumnDef,
  ElasticTimetable,
  type ElasticTimetableHandle,
  type TimetableItem,
} from "./index.js";

const cols: ColumnDef[] = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

const pointer = (type: string, target: EventTarget, x: number, y: number, extra: PointerEventInit = {}) =>
  target.dispatchEvent(
    new PointerEvent(type, {
      pointerId: 1,
      isPrimary: true,
      bubbles: true,
      cancelable: true,
      button: 0,
      clientX: x,
      clientY: y,
      ...extra,
    }),
  );

const center = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

const dragData = (text: string) => {
  const dt = new DataTransfer();
  dt.setData("text/plain", text);
  return dt;
};

function CollapseBoard({
  onToggle,
  initialCollapse = true,
  customLabel = false,
  virtualize = false,
  handleRef,
}: {
  onToggle?: (range: CollapsedRangeSummary, expanded: boolean) => void;
  initialCollapse?: boolean;
  customLabel?: boolean;
  virtualize?: boolean;
  handleRef?: { current: ElasticTimetableHandle | null };
}) {
  const [collapse, setCollapse] = useState(initialCollapse);
  const items: (TimetableItem & { title: string })[] = [
    { id: "m1", column: "a", start: "09:00", end: "09:30", title: "Morning" },
    { id: "a1", column: "b", start: "11:30", end: "12:00", title: "Afternoon" },
  ];
  const ranges: BackgroundRange[] = [
    { id: "biz", start: "09:00", end: "12:00", kind: "business", label: "Open" },
    { id: "lunch", start: "10:00", end: "11:00", kind: "break", label: "Lunch", collapsible: true },
  ];
  return (
    <div>
      <button type="button" data-toggle-collapse onClick={() => setCollapse((v) => !v)}>
        Toggle
      </button>
      <div style={virtualize ? { height: 260, overflow: "auto" } : undefined}>
        <ElasticTimetable
          {...(handleRef ? { ref: handleRef } : {})}
          items={items}
          columns={cols}
          start="09:00"
          end="12:00"
          step={30}
          virtualize={virtualize}
          backgroundRanges={ranges}
          collapseEmptyRanges={collapse}
          now="11:45"
          nowIndicator="line"
          onCellClick={() => {}}
          onItemClick={() => {}}
          {...(onToggle ? { onCollapsedRangeToggle: onToggle } : {})}
          {...(customLabel
            ? { renderCollapsedRange: (r: CollapsedRangeSummary) => `Expand ${r.label ?? r.rowCount} (${r.rowCount})` }
            : {})}
        />
      </div>
    </div>
  );
}

afterEach(() => cleanup());

describe("backgroundRanges, collapseEmptyRanges, and nowIndicator", () => {
  it("blocks cell clicks and surfaces refusal reasons across move, resize, range select, external drop, and pinned schedule", async () => {
    const onCellClick = vi.fn();
    const onItemMove = vi.fn();
    const onItemResize = vi.fn();
    const onRangeSelect = vi.fn();
    const onExternalDrop = vi.fn();
    const onPinnedTopItemSchedule = vi.fn();

    const items: (TimetableItem & { title: string })[] = [
      { id: "i1", column: "a", start: "09:00", end: "09:30", title: "Checkup" },
    ];
    const backgroundRanges: BackgroundRange[] = [
      { id: "open", start: "09:00", end: "11:00", kind: "business", label: "Clinic hours" },
      { column: "b", start: "09:30", end: "10:00", kind: "blocked", label: "Cleaning", reason: "Maintenance" },
    ];

    await render(
      <ElasticTimetable
        items={items}
        columns={cols}
        start="09:00"
        end="11:00"
        step={30}
        backgroundRanges={backgroundRanges}
        pinnedTopItems={[{ id: "q1", column: "b", title: "Waitlist", duration: 30 }]}
        onCellClick={onCellClick}
        onItemMove={onItemMove}
        onItemResize={onItemResize}
        onRangeSelect={onRangeSelect}
        onExternalDrop={onExternalDrop}
        onPinnedTopItemSchedule={onPinnedTopItemSchedule}
      />,
    );
    await nextFrame();

    expect(document.querySelectorAll('.et-bg-range[data-range-kind="business"]').length).toBe(2);
    expect(document.querySelector('.et-bg-range[data-range-kind="blocked"] .et-bg-range-label')?.textContent).toBe(
      "Cleaning",
    );

    const blockedCell = document.querySelector('.et-cell[data-column="b"][data-row="1"]') as HTMLElement;
    expect(blockedCell.dataset.disabled).toBe("");
    (blockedCell.querySelector(".et-cell-hit") as HTMLButtonElement).click();
    expect(onCellClick).not.toHaveBeenCalled();

    // Drag item onto blocked cell -> refused with reason "Maintenance"
    const card = document.querySelector('.et-card[data-item="i1"]') as HTMLElement;
    const from = center(card);
    const toBlocked = center(blockedCell);
    pointer("pointerdown", card, from.x, from.y);
    pointer("pointermove", window, toBlocked.x, toBlocked.y);
    await nextFrame();
    expect(document.querySelector(".et-drop--refused .et-drop-reason")?.textContent).toContain("Maintenance");
    pointer("pointerup", window, toBlocked.x, toBlocked.y);
    await nextFrame();
    expect(onItemMove).not.toHaveBeenCalled();

    // Resize item into row 1 on col a allowed, then move card to col b row 0 and resize into blocked row 1
    const resizeTarget = document.querySelector('.et-cell[data-column="a"][data-row="1"]') as HTMLElement;
    const handle = card.querySelector('[data-et-resize="end"]') as HTMLElement;
    const hCenter = center(handle);
    const rTarget = center(resizeTarget);
    pointer("pointerdown", handle, hCenter.x, hCenter.y);
    pointer("pointermove", window, rTarget.x, rTarget.y);
    await nextFrame();
    pointer("pointerup", window, rTarget.x, rTarget.y);
    await nextFrame();
    expect(onItemResize).toHaveBeenCalledTimes(1);

    // Range select starting/dragging over blocked cell -> refused with reason
    const freeB0 = document.querySelector('.et-cell[data-column="b"][data-row="0"]') as HTMLElement;
    const freeHit = freeB0.querySelector(".et-cell-hit") as HTMLElement;
    const b0 = center(freeB0);
    pointer("pointerdown", freeHit, b0.x, b0.y);
    pointer("pointermove", window, toBlocked.x, toBlocked.y);
    await nextFrame();
    expect(document.querySelector(".et-select--refused .et-drop-reason")?.textContent).toContain("Maintenance");
    pointer("pointerup", window, toBlocked.x, toBlocked.y);
    await nextFrame();
    expect(onRangeSelect).not.toHaveBeenCalled();

    // External drag over blocked cell -> refused with reason
    const dt = dragData("Walk-in");
    blockedCell.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
    await nextFrame();
    expect(document.querySelector(".et-drop--refused .et-drop-reason")?.textContent).toContain("Maintenance");
    blockedCell.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
    await nextFrame();
    expect(onExternalDrop).not.toHaveBeenCalled();

    // Pinned top item drag onto blocked cell -> refused with reason
    const pinnedCard = document.querySelector('.et-pinned-card[data-pinned-item="q1"]') as HTMLElement;
    const pFrom = center(pinnedCard);
    pointer("pointerdown", pinnedCard, pFrom.x, pFrom.y);
    pointer("pointermove", window, toBlocked.x, toBlocked.y);
    await nextFrame();
    expect(document.querySelector(".et-drop--refused .et-drop-reason")?.textContent).toContain("Maintenance");
    pointer("pointerup", window, toBlocked.x, toBlocked.y);
    await nextFrame();
    expect(onPinnedTopItemSchedule).not.toHaveBeenCalled();
  });

  it("collapses, expands, re-collapses, skips hidden rows with keyboard, maps scrollToTime, and draws now line", async () => {
    const onToggle = vi.fn();
    const handleRef: { current: ElasticTimetableHandle | null } = { current: null };
    await render(<CollapseBoard onToggle={onToggle} customLabel handleRef={handleRef} />);
    await nextFrame();

    // Rows 2-3 (10:00-11:00 Lunch) collapsed; row 3 omitted; row 5 has now line at 50%.
    expect(document.querySelector('[data-collapsed-range="2:3"]')).not.toBeNull();
    expect(document.querySelector('.et-time[data-row="3"]')).toBeNull();
    const nowLine = document.querySelector(".et-now-line") as HTMLElement;
    expect(nowLine).not.toBeNull();
    expect(nowLine.dataset.nowRow).toBe("5");
    expect(nowLine.style.getPropertyValue("--et-now-offset")).toBe("50.0000%");
    expect(document.querySelector(".et-cell--now")).toBeNull();
    expect(document.querySelector('.et-time[data-row="5"]')?.getAttribute("aria-current")).toBe("time");

    const toggleBtn = document.querySelector(".et-collapsed-toggle") as HTMLButtonElement;
    expect(toggleBtn.textContent).toBe("Expand Lunch (2)");
    expect(toggleBtn.getAttribute("aria-expanded")).toBe("false");

    // scrollToTime targeting collapsed hidden row 3 maps to summary row 2
    expect(handleRef.current?.scrollToTime("10:40")).toBe(true);
    expect(handleRef.current?.scrollToTime("08:00")).toBe(false);

    // Keyboard: ArrowDown from row 1 -> row 2 toggle; ArrowLeft/ArrowRight ignored; ArrowDown -> row 4 (skips row 3)
    const row1Hit = document.querySelector('[data-et-pos="1:0:0"]') as HTMLElement;
    row1Hit.focus();
    row1Hit.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    await nextFrame();
    expect(document.activeElement).toBe(toggleBtn);
    toggleBtn.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    toggleBtn.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true }));
    await nextFrame();
    expect(document.activeElement).toBe(toggleBtn);
    toggleBtn.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    await nextFrame();
    expect(document.activeElement?.getAttribute("data-et-pos")).toBe("4:0:0");

    // Expand via click
    toggleBtn.click();
    await nextFrame();
    expect(onToggle).toHaveBeenCalledWith(
      { rowStart: 2, rowEnd: 3, start: 600, end: 660, rowCount: 2, label: "Lunch" },
      true,
    );
    expect(document.querySelector('[data-collapsed-range="2:3"]')).toBeNull();
    expect(document.querySelector('.et-time[data-row="3"]')).not.toBeNull();

    // Toggling collapseEmptyRanges off -> on resets expandedKeys and re-collapses
    const modeToggle = document.querySelector("[data-toggle-collapse]") as HTMLButtonElement;
    modeToggle.click();
    await nextFrame();
    modeToggle.click();
    await nextFrame();
    expect(document.querySelector('[data-collapsed-range="2:3"]')).not.toBeNull();
  });

  it("supports virtualized collapse and expand with 0px hidden row tracks", async () => {
    await render(<CollapseBoard virtualize />);
    await nextFrame();

    const root = document.querySelector(".et") as HTMLElement;
    expect(root.classList.contains("et--virtual")).toBe(true);
    expect(root.style.gridTemplateRows).toContain("0px");
    expect(document.querySelector('[data-collapsed-range="2:3"]')).not.toBeNull();

    (document.querySelector(".et-collapsed-toggle") as HTMLButtonElement).click();
    await nextFrame();
    expect(document.querySelector('[data-collapsed-range="2:3"]')).toBeNull();
    expect(root.style.gridTemplateRows).not.toContain("0px");
  });
});

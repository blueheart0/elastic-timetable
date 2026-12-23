// Interactive column width resize and sibling column reorder in real Chromium.

import {
  applyColumnReorder,
  applyColumnResize,
  type ColumnDef,
  type TimetableItem,
} from "@blueheart0/elastic-timetable";
import axe from "axe-core";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";
import { ElasticTimetable } from "./ElasticTimetable.js";

const initialCols: ColumnDef[] = [
  { id: "p", label: "Pinned", pinned: "start", width: 120 },
  { id: "a", label: "Room A", width: 150, minWidth: 80 },
  { id: "b", label: "Room B", width: 150 },
  { id: "c", label: "Room C", width: 150 },
];

const items: TimetableItem[] = [{ id: "1", column: "a", start: "09:00", end: "09:30" }];

const settle = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

const firePointer = (type: string, target: EventTarget, clientX: number, clientY: number) =>
  target.dispatchEvent(
    new PointerEvent(type, {
      pointerId: 1,
      isPrimary: true,
      bubbles: true,
      cancelable: true,
      button: 0,
      clientX,
      clientY,
    }),
  );

afterEach(() => {
  cleanup();
});

function ResizeDemo({ onHeaderClick }: { onHeaderClick: () => void }) {
  const [cols, setCols] = useState(initialCols);
  return (
    <ElasticTimetable
      items={items}
      columns={cols}
      start="09:00"
      end="10:00"
      step={30}
      resizableColumns={true}
      onHeaderClick={onHeaderClick}
      onColumnResize={(ev) => setCols((prev) => applyColumnResize(prev, ev))}
    />
  );
}

function ReorderDemo({ blockC = false }: { blockC?: boolean }) {
  const [cols, setCols] = useState(initialCols);
  return (
    <ElasticTimetable
      items={items}
      columns={cols}
      start="09:00"
      end="10:00"
      step={30}
      onColumnReorder={(ev) => setCols((prev) => applyColumnReorder(prev, ev))}
      canReorderColumn={(ev) => (blockC && ev.toIndex === 2 ? "End locked" : true)}
    />
  );
}

function RtlResizeDemo() {
  const [cols, setCols] = useState<ColumnDef[]>([
    { id: "a", label: "Room A", width: 160 },
    { id: "b", label: "Room B", width: 160 },
  ]);
  return (
    <div dir="rtl">
      <ElasticTimetable
        items={items}
        columns={cols}
        start="09:00"
        end="10:00"
        step={30}
        onColumnResize={(ev) => setCols((prev) => applyColumnResize(prev, ev))}
      />
    </div>
  );
}

describe("interactive column resize and reorder", () => {
  it("resizes columns via pointer drag and keyboard, supports Escape cancel, and suppresses trailing click", async () => {
    const onHeaderClick = vi.fn();
    render(<ResizeDemo onHeaderClick={onHeaderClick} />);
    await settle();

    const root = document.querySelector(".et") as HTMLElement;
    const handle = document.querySelector('[data-et-col-resize="a"]') as HTMLElement;
    const headerA = document.querySelector('.et-header[data-column="a"]') as HTMLElement;
    const startRect = headerA.getBoundingClientRect();

    // Pointer resize +60px
    firePointer("pointerdown", handle, startRect.right - 2, startRect.top + 10);
    firePointer("pointermove", window, startRect.right + 58, startRect.top + 10);
    await settle();
    expect(root.classList.contains("et--col-resizing")).toBe(true);
    firePointer("pointerup", window, startRect.right + 58, startRect.top + 10);
    await settle();
    expect(Math.round(headerA.getBoundingClientRect().width)).toBe(210);

    // Trailing click after resize is suppressed
    handle.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(onHeaderClick).not.toHaveBeenCalled();

    // Escape cancels active resize without committing
    const afterRect = headerA.getBoundingClientRect();
    firePointer("pointerdown", handle, afterRect.right - 2, afterRect.top + 10);
    firePointer("pointermove", window, afterRect.right + 80, afterRect.top + 10);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await settle();
    expect(Math.round(headerA.getBoundingClientRect().width)).toBe(210);

    // Keyboard resize (+16 / +48 with Shift)
    handle.focus();
    await userEvent.keyboard("{ArrowRight}");
    await settle();
    expect(Math.round(headerA.getBoundingClientRect().width)).toBe(226);
    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
    await settle();
    expect(Math.round(headerA.getBoundingClientRect().width)).toBe(274);

    // Live region announces resize & axe-core stays clean
    expect(document.querySelector('[role="status"]')?.textContent).toContain("274px");
    expect((await axe.run(root, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });

  it("reorders sibling columns via pointer drag and Alt+Arrow while honoring canReorderColumn and pin boundaries", async () => {
    render(<ReorderDemo blockC={true} />);
    await settle();

    const headerOrder = () =>
      [...document.querySelectorAll<HTMLElement>(".et-header--leaf")].map((el) => el.dataset.column);
    expect(headerOrder()).toEqual(["p", "a", "b", "c"]);

    // Refused pointer drag onto index 2 shows refused drop line
    const ha = document.querySelector('.et-header[data-column="a"]') as HTMLElement;
    const hc = document.querySelector('.et-header[data-column="c"]') as HTMLElement;
    const ra = ha.getBoundingClientRect();
    const rc = hc.getBoundingClientRect();
    firePointer("pointerdown", ha, ra.left + ra.width / 2, ra.top + ra.height / 2);
    firePointer("pointermove", window, rc.right - 2, rc.top + rc.height / 2);
    await settle();
    expect(document.querySelector(".et-col-drop-line--refused")).not.toBeNull();
    firePointer("pointerup", window, rc.right - 2, rc.top + rc.height / 2);
    await settle();
    expect(headerOrder()).toEqual(["p", "a", "b", "c"]);

    // Allowed pointer drag swapping a -> b
    const hb = document.querySelector('.et-header[data-column="b"]') as HTMLElement;
    const rb = hb.getBoundingClientRect();
    firePointer("pointerdown", ha, ra.left + ra.width / 2, ra.top + ra.height / 2);
    firePointer("pointermove", window, rb.right - 4, rb.top + rb.height / 2);
    await settle();
    expect(document.querySelector(".et-col-drop-line")).not.toBeNull();
    firePointer("pointerup", window, rb.right - 4, rb.top + rb.height / 2);
    await settle();
    expect(headerOrder()).toEqual(["p", "b", "a", "c"]);

    // Keyboard Alt+ArrowLeft moves a back before b
    const haAfter = document.querySelector('.et-header[data-column="a"]') as HTMLElement;
    haAfter.focus();
    await userEvent.keyboard("{Alt>}{ArrowLeft}{/Alt}");
    await settle();
    expect(headerOrder()).toEqual(["p", "a", "b", "c"]);

    // Pinned column "p" is sole sibling in its pin region so not reorderable
    expect(document.querySelector('.et-header[data-column="p"]')?.hasAttribute("data-et-col-reorder")).toBe(false);

    const a11y = await axe.run(document.querySelector(".et") as HTMLElement, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(a11y.violations).toEqual([]);
  });

  it("reverses keyboard column resize in RTL", async () => {
    render(<RtlResizeDemo />);
    await settle();
    const handle = document.querySelector('[data-et-col-resize="a"]') as HTMLElement;
    const headerA = document.querySelector('.et-header[data-column="a"]') as HTMLElement;
    handle.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await settle();
    expect(Math.round(headerA.getBoundingClientRect().width)).toBe(176);
  });
});

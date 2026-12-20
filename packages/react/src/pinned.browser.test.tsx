import {
  applyPinnedTopMove,
  type ColumnDef,
  type MoveToPinnedTopEvent,
  type PinnedTopItem,
  type PinnedTopMoveEvent,
  type ScheduleFromPinnedTopEvent,
  type TimetableItem,
} from "@blueheart0/elastic-timetable";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";
import { ElasticTimetable } from "./ElasticTimetable.js";

interface Booking extends TimetableItem {
  readonly title: string;
}

interface QueueItem extends PinnedTopItem {
  readonly title: string;
}

const columns: ColumnDef[] = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];

const nestedColumns: ColumnDef[] = [
  {
    id: "d1",
    label: "Day 1",
    children: columns,
  },
];

const pointer = (type: string, target: EventTarget, init: PointerEventInit = {}) =>
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      isPrimary: true,
      button: 0,
      buttons: type === "pointerup" ? 0 : 1,
      pointerType: "mouse",
      ...init,
    }),
  );

const center = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

afterEach(() => cleanup());

function BidirectionalBoard({
  onPinMove,
  onSchedule,
  onBodyMove,
}: {
  readonly onPinMove?: (ev: PinnedTopMoveEvent<QueueItem>) => void;
  readonly onSchedule?: (ev: ScheduleFromPinnedTopEvent<QueueItem>) => void;
  readonly onBodyMove?: (ev: MoveToPinnedTopEvent<Booking>) => void;
}) {
  const [items, setItems] = useState<Booking[]>([
    { id: "b1", column: "a", start: "09:00", end: "09:20", title: "Booked" },
  ]);
  const [pinned, setPinned] = useState<QueueItem[]>([
    { id: "q1", column: "a", order: 0, duration: 20, title: "Queue 1" },
    { id: "q2", column: "a", order: 1, duration: 20, title: "Queue 2" },
    { id: "q3", column: "b", order: 0, duration: 20, title: "Queue B" },
  ]);

  return (
    <ElasticTimetable
      items={items}
      columns={columns}
      pinnedTopItems={pinned}
      pinnedTopLabel="Queue"
      start="09:00"
      end="10:00"
      step={10}
      isCellDisabled={(cell) => cell.column === "b" && cell.row === 4}
      onItemMove={(ev) => {
        setItems((prev) =>
          prev.map((it) => (it.id === ev.item.id ? { ...it, column: ev.column, start: ev.start, end: ev.end } : it)),
        );
      }}
      onItemMoveToPinnedTop={(ev) => {
        onBodyMove?.(ev);
        setItems((prev) => prev.filter((it) => it.id !== ev.item.id));
        setPinned((prev) => [...prev, { id: ev.item.id, column: ev.column, title: ev.item.title, duration: 20 }]);
      }}
      canMoveToPinnedTop={(ev) => (ev.column === "b" && ev.item.id === "blocked" ? "Band full" : true)}
      onPinnedTopItemSchedule={(ev) => {
        onSchedule?.(ev);
        setPinned((prev) => prev.filter((it) => it.id !== ev.item.id));
        setItems((prev) => [
          ...prev,
          { id: ev.item.id, column: ev.column, start: ev.start, end: ev.end, title: ev.item.title },
        ]);
      }}
      canScheduleFromPinnedTop={(ev) => (ev.column === "b" && ev.row === 2 ? "Lunch" : true)}
      onPinnedTopItemMove={(ev) => {
        onPinMove?.(ev);
        setPinned((prev) => applyPinnedTopMove(prev, ev));
      }}
      canMovePinnedTopItem={(ev) =>
        ev.item.id === "q2" && ev.toIndex === 0 && ev.column === "a" ? "VIP pinned" : true
      }
    />
  );
}

function EdgeBoard({
  onItemClick,
  onSchedule,
  onPinMove,
  onBodyPin,
}: {
  readonly onItemClick: () => void;
  readonly onSchedule: (ev: ScheduleFromPinnedTopEvent<QueueItem>) => void;
  readonly onPinMove: (ev: PinnedTopMoveEvent<QueueItem>) => void;
  readonly onBodyPin: (ev: MoveToPinnedTopEvent<Booking>) => void;
}) {
  const [body, setBody] = useState<Booking[]>([
    { id: "b1", column: "a", start: "09:00", end: "09:20", title: "Body 1" },
    { id: "blocked", column: "a", start: "09:00", end: "09:10", title: "Blocked" },
  ]);
  const [pinned, setPinned] = useState<QueueItem[]>([
    { id: "q1", column: "a", order: 0, duration: 20, title: "Queue 1" },
    { id: "q2", column: "a", order: 1, duration: 20, title: "Queue 2" },
    { id: "solo", column: "b", order: 0, duration: 20, title: "Solo" },
  ]);
  return (
    <div>
      <button type="button" id="remove-q1" onClick={() => setPinned((p) => p.filter((x) => x.id !== "q1"))}>
        Remove Q1
      </button>
      <div style={{ width: 600, height: 180, overflow: "auto" }}>
        <ElasticTimetable
          items={body}
          columns={columns}
          pinnedTopItems={pinned}
          pinnedTopLabel="Queue"
          start="09:00"
          end="12:00"
          step={10}
          isCellDisabled={(cell) => cell.column === "b" && cell.row === 5}
          onPinnedTopItemClick={onItemClick}
          onItemMove={(ev) =>
            setBody((prev) =>
              prev.map((it) =>
                it.id === ev.item.id ? { ...it, column: ev.column, start: ev.start, end: ev.end } : it,
              ),
            )
          }
          onItemMoveToPinnedTop={(ev) => {
            onBodyPin(ev);
            setBody((prev) => prev.filter((x) => x.id !== ev.item.id));
          }}
          canMoveToPinnedTop={(ev) => {
            if (ev.item.id === "blocked" && ev.column === "b") return "No room";
            if (ev.item.id === "blocked" && ev.column === "a") return false;
            return true;
          }}
          onPinnedTopItemSchedule={onSchedule}
          canScheduleFromPinnedTop={(ev) => {
            if (ev.column === "a" && ev.row === 1) return "Busy";
            if (ev.column === "a" && ev.row === 2) return false;
            return true;
          }}
          onPinnedTopItemMove={(ev) => {
            onPinMove(ev);
            setPinned((prev) => applyPinnedTopMove(prev, ev));
          }}
          canMovePinnedTopItem={(ev) => {
            if (ev.item.id === "q2" && ev.column === "a" && ev.toIndex === 0) return "Locked top";
            if (ev.item.id === "q2" && ev.column === "b") return "Cross refused";
            return true;
          }}
        />
      </div>
      <button type="button" id="outside-btn">
        Outside
      </button>
    </div>
  );
}

describe("pinned top band and bidirectional drag (React)", () => {
  it("measures sticky offset under nested headers and handles activeItemId and click callbacks", async () => {
    const onItemClick = vi.fn();
    const onItemDbl = vi.fn();
    const onCellClick = vi.fn();
    await render(
      <ElasticTimetable
        items={[{ id: "b1", column: "a", start: "09:00", end: "09:20", title: "Booked" }]}
        columns={nestedColumns}
        pinnedTopItems={[{ id: "q1", column: "a", title: "Holiday" }]}
        activeItemId="q1"
        start="09:00"
        end="10:00"
        step={10}
        onPinnedTopItemClick={onItemClick}
        onPinnedTopItemDoubleClick={onItemDbl}
        onPinnedTopCellClick={onCellClick}
      />,
    );

    const root = document.querySelector(".et") as HTMLElement;
    const corner = document.querySelector(".et-corner") as HTMLElement;
    expect(Number.parseFloat(root.style.getPropertyValue("--_et-pinned-top-offset"))).toBeCloseTo(
      corner.getBoundingClientRect().height,
      1,
    );
    expect(root.getAttribute("role")).toBe("table");

    const card = document.querySelector('.et-pinned-card[data-pinned-item="q1"]') as HTMLElement;
    expect(card.classList.contains("et-card--active")).toBe(true);
    card.click();
    expect(onItemClick).toHaveBeenCalledTimes(1);
    card.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, detail: 2 }));
    expect(onItemDbl).toHaveBeenCalledTimes(1);

    (document.querySelector('.et-pinned-cell[data-pinned-column="b"] .et-cell-hit') as HTMLElement).click();
    expect(onCellClick).toHaveBeenCalledTimes(1);
    expect(onCellClick.mock.calls[0]?.[0].id).toBe("b");
  });

  it("supports pointer drag from body to pinned top, pinned top to body, same-column reorder, and cross-column move", async () => {
    const onBodyMove = vi.fn();
    const onSchedule = vi.fn();
    const onPinMove = vi.fn();
    await render(<BidirectionalBoard onBodyMove={onBodyMove} onSchedule={onSchedule} onPinMove={onPinMove} />);

    // Touch drag on pinned card is ignored.
    const q1 = document.querySelector('.et-pinned-card[data-pinned-item="q1"]') as HTMLElement;
    const q1Pos = center(q1);
    pointer("pointerdown", q1, { pointerType: "touch", clientX: q1Pos.x, clientY: q1Pos.y });
    expect(document.querySelector(".et--dragging")).toBeNull();

    // Same-column pointer reorder q1 -> below q2.
    const q2 = document.querySelector('.et-pinned-card[data-pinned-item="q2"]') as HTMLElement;
    const q2Rect = q2.getBoundingClientRect();
    pointer("pointerdown", q1, { clientX: q1Pos.x, clientY: q1Pos.y });
    pointer("pointermove", window, { clientX: q1Pos.x, clientY: q2Rect.bottom - 1 });
    await vi.waitFor(() => expect(document.querySelector(".et-drop-line")).not.toBeNull());
    pointer("pointerup", window, { clientX: q1Pos.x, clientY: q2Rect.bottom - 1 });
    await vi.waitFor(() => {
      const ids = [...document.querySelectorAll('.et-pinned-cell[data-pinned-column="a"] .et-pinned-card')].map(
        (el) => (el as HTMLElement).dataset.pinnedItem,
      );
      expect(ids).toEqual(["q2", "q1"]);
    });
    expect(onPinMove).toHaveBeenCalledTimes(1);

    // Cross-column pointer move q1 -> column b.
    const q1After = document.querySelector('.et-pinned-card[data-pinned-item="q1"]') as HTMLElement;
    const q1AfterPos = center(q1After);
    const cellB = document.querySelector('.et-pinned-cell[data-pinned-column="b"]') as HTMLElement;
    const cellBPos = center(cellB);
    pointer("pointerdown", q1After, { clientX: q1AfterPos.x, clientY: q1AfterPos.y });
    pointer("pointermove", window, { clientX: cellBPos.x, clientY: cellBPos.y });
    await vi.waitFor(() => expect(cellB.classList.contains("et-pinned-cell--drop")).toBe(true));
    pointer("pointerup", window, { clientX: cellBPos.x, clientY: cellBPos.y });
    await vi.waitFor(() => {
      expect(document.querySelector('.et-pinned-cell[data-pinned-column="b"] [data-pinned-item="q1"]')).not.toBeNull();
    });

    // Drag q1 from pinned top onto refused body cell (b, row 2) shows reason, then disabled cell (b, row 4), then valid cell (b, row 0).
    const q1InB = document.querySelector(
      '.et-pinned-cell[data-pinned-column="b"] [data-pinned-item="q1"]',
    ) as HTMLElement;
    const q1InBPos = center(q1InB);
    const refusedBody = document.querySelector('.et-cell[data-column="b"][data-row="2"]') as HTMLElement;
    const refusedPos = center(refusedBody);
    const disabledBody = document.querySelector('.et-cell[data-column="b"][data-row="4"]') as HTMLElement;
    const disabledPos = center(disabledBody);
    const validBody = document.querySelector('.et-cell[data-column="b"][data-row="0"]') as HTMLElement;
    const validPos = center(validBody);

    pointer("pointerdown", q1InB, { clientX: q1InBPos.x, clientY: q1InBPos.y });
    pointer("pointermove", window, { clientX: refusedPos.x, clientY: refusedPos.y });
    await vi.waitFor(() => {
      expect(document.querySelector(".et-drop--refused")).not.toBeNull();
      expect(document.querySelector(".et-drop-reason")?.textContent).toContain("Lunch");
    });
    pointer("pointermove", window, { clientX: disabledPos.x, clientY: disabledPos.y });
    await vi.waitFor(() => expect(document.querySelector(".et-drop--refused")).not.toBeNull());
    pointer("pointermove", window, { clientX: validPos.x, clientY: validPos.y });
    await vi.waitFor(() => expect(document.querySelector(".et-drop:not(.et-drop--refused)")).not.toBeNull());
    pointer("pointerup", window, { clientX: validPos.x, clientY: validPos.y });
    await vi.waitFor(() => {
      expect(document.querySelector('.et-cell[data-column="b"] .et-card[data-item="q1"]')).not.toBeNull();
    });
    expect(onSchedule).toHaveBeenCalledTimes(1);

    // Drag body card b1 up into pinned top cell b.
    const b1 = document.querySelector('.et-card[data-item="b1"]') as HTMLElement;
    const b1Pos = center(b1);
    pointer("pointerdown", b1, { clientX: b1Pos.x, clientY: b1Pos.y });
    pointer("pointermove", window, { clientX: cellBPos.x, clientY: cellBPos.y });
    await vi.waitFor(() => expect(cellB.classList.contains("et-pinned-cell--drop")).toBe(true));
    pointer("pointerup", window, { clientX: cellBPos.x, clientY: cellBPos.y });
    await vi.waitFor(() => {
      expect(document.querySelector('.et-pinned-cell[data-pinned-column="b"] [data-pinned-item="b1"]')).not.toBeNull();
      expect(document.querySelector('.et-card[data-item="b1"]')).toBeNull();
    });
    expect(onBodyMove).toHaveBeenCalledTimes(1);
  });

  it("supports keyboard bidirectional drag, Alt+Arrow reorder, refusal reasons, and Escape cancel", async () => {
    await render(<BidirectionalBoard />);

    // Alt+ArrowUp on q2 is refused with reason.
    const q2 = document.querySelector('.et-pinned-card[data-pinned-item="q2"]') as HTMLElement;
    q2.focus();
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    await vi.waitFor(() => {
      expect(document.querySelector('[role="status"]')?.textContent).toContain("VIP pinned");
    });

    // Alt+ArrowDown on q1 moves it to index 1.
    const q1 = document.querySelector('.et-pinned-card[data-pinned-item="q1"]') as HTMLElement;
    q1.focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await vi.waitFor(() => {
      const ids = [...document.querySelectorAll('.et-pinned-cell[data-pinned-column="a"] .et-pinned-card')].map(
        (el) => (el as HTMLElement).dataset.pinnedItem,
      );
      expect(ids).toEqual(["q2", "q1"]);
    });

    // Keyboard pickup from pinned top -> ArrowDown to body -> ArrowUp back -> ArrowRight to b -> ArrowDown -> Enter to schedule.
    const q1Focused = document.querySelector('.et-pinned-card[data-pinned-item="q1"]') as HTMLElement;
    q1Focused.focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(document.querySelector(".et-drop")).not.toBeNull());
    await userEvent.keyboard("{ArrowUp}");
    await vi.waitFor(() => expect(document.querySelector(".et-drop")).toBeNull());
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => {
      expect(document.querySelector('.et-cell[data-column="b"] .et-card[data-item="q1"]')).not.toBeNull();
    });

    // Keyboard pickup from body b1 at row 0 -> ArrowUp into pinned top -> ArrowRight -> Escape cancel -> pickup -> ArrowUp -> Enter.
    const b1 = document.querySelector('.et-card[data-item="b1"]') as HTMLElement;
    b1.focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowUp}");
    await vi.waitFor(() =>
      expect(
        document.querySelector('.et-pinned-cell[data-pinned-column="a"]')?.classList.contains("et-pinned-cell--drop"),
      ).toBe(true),
    );
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(document.querySelector(".et-pinned-cell--drop")).toBeNull());

    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => {
      expect(document.querySelector('.et-pinned-cell[data-pinned-column="a"] [data-pinned-item="b1"]')).not.toBeNull();
    });
  });

  it("supports virtualized scrolling and findInPage row offset with pinned top band", async () => {
    const bigCols: ColumnDef[] = Array.from({ length: 18 }, (_, i) => ({ id: `c${i}`, label: `Room ${i}` }));
    const bigItems: Booking[] = Array.from({ length: 100 }, (_, i) => ({
      id: `it${i}`,
      column: `c${i % 18}`,
      start: 6 * 60 + i * 10,
      end: 6 * 60 + i * 10 + 10,
      title: `Needle${i}`,
    }));
    await render(
      <div style={{ width: 600, height: 360, overflow: "auto" }}>
        <ElasticTimetable
          items={bigItems}
          columns={bigCols}
          pinnedTopItems={[{ id: "allday", column: "c0", title: "All Day" }]}
          start="06:00"
          end="23:00"
          step={10}
          virtualize
          findInPage
        />
      </div>,
    );

    await vi.waitFor(() => {
      expect(document.querySelectorAll(".et-find").length).toBeGreaterThan(0);
    });
    // All leaf columns stay mounted in the pinned top row even when virtualized horizontally.
    expect(document.querySelectorAll(".et-pinned-cell")).toHaveLength(18);
    // Find row for index 90 starts at header (1) + pinned band (1) + 90 + 1 = 93.
    const findRow = document.querySelector('.et-find[data-row="90"]') as HTMLElement | null;
    expect(findRow?.style.gridRowStart).toBe("93");
  });

  it("covers refusal, outside drop, Escape/cancel/blur, click suppression, and reconcile in pinned and body drags", async () => {
    const onItemClick = vi.fn();
    const onSchedule = vi.fn();
    const onPinMove = vi.fn();
    const onBodyPin = vi.fn();

    await render(
      <EdgeBoard onItemClick={onItemClick} onSchedule={onSchedule} onPinMove={onPinMove} onBodyPin={onBodyPin} />,
    );

    const cellA = document.querySelector('.et-pinned-cell[data-pinned-column="a"]') as HTMLElement;
    const cellB = document.querySelector('.et-pinned-cell[data-pinned-column="b"]') as HTMLElement;
    const cellAPos = center(cellA);
    const cellBPos = center(cellB);

    // Body drag into refused pinned cells (both boolean false and string reason).
    const blocked = document.querySelector('.et-card[data-item="blocked"]') as HTMLElement;
    const blockedPos = center(blocked);
    pointer("pointerdown", blocked, { clientX: blockedPos.x, clientY: blockedPos.y });
    pointer("pointermove", window, { clientX: cellBPos.x, clientY: cellBPos.y });
    await vi.waitFor(() => {
      expect(cellB.classList.contains("et-pinned-cell--drop-refused")).toBe(true);
      expect(cellB.querySelector(".et-drop-reason")?.textContent).toContain("No room");
    });
    pointer("pointermove", window, { clientX: cellAPos.x, clientY: cellAPos.y });
    await vi.waitFor(() => expect(cellA.classList.contains("et-pinned-cell--drop-refused")).toBe(true));
    pointer("pointerup", window, { clientX: cellAPos.x, clientY: cellAPos.y });
    expect(onBodyPin).not.toHaveBeenCalled();

    // Body keyboard drag ArrowUp into refused pinned cell announces reason and does not commit.
    blocked.focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowUp}");
    await vi.waitFor(() => expect(document.querySelector('[role="status"]')?.textContent).toContain("not allowed"));
    await userEvent.keyboard("{ArrowRight}");
    await vi.waitFor(() => expect(document.querySelector('[role="status"]')?.textContent).toContain("No room"));
    await userEvent.keyboard("{Enter}");
    expect(onBodyPin).not.toHaveBeenCalled();

    // Pinned reorder refused preview (.et-drop-line--refused) + gap 0 + click suppression after drag.
    const q1 = document.querySelector('.et-pinned-card[data-pinned-item="q1"]') as HTMLElement;
    const q2 = document.querySelector('.et-pinned-card[data-pinned-item="q2"]') as HTMLElement;
    const q1Rect = q1.getBoundingClientRect();
    const q2Pos = center(q2);
    pointer("pointerdown", q2, { clientX: q2Pos.x, clientY: q2Pos.y });
    pointer("pointermove", window, { clientX: q1Rect.left + q1Rect.width / 2, clientY: q1Rect.top + 1 });
    await vi.waitFor(() => {
      expect(document.querySelector(".et-drop-line--refused")).not.toBeNull();
      expect(document.querySelector(".et-drop-line .et-drop-reason")?.textContent).toContain("Locked top");
    });
    // Move slightly back to own midpoint (toIndex === null), then drag outside timetable and drop.
    pointer("pointermove", window, { clientX: q2Pos.x, clientY: q2Pos.y });
    const outsideBtn = document.querySelector("#outside-btn") as HTMLElement;
    const outsidePos = center(outsideBtn);
    pointer("pointermove", window, { clientX: outsidePos.x, clientY: outsidePos.y });
    pointer("pointerup", window, { clientX: outsidePos.x, clientY: outsidePos.y });
    // Post-drag click is suppressed.
    q2.click();
    expect(onItemClick).not.toHaveBeenCalled();
    expect(onPinMove).not.toHaveBeenCalled();

    // Pointer drag solo card inside single-item column B stays no-op, Escape cancels, pointercancel/blur/lostpointercapture cancel.
    const solo = document.querySelector('.et-pinned-card[data-pinned-item="solo"]') as HTMLElement;
    const soloPos = center(solo);
    pointer("pointerdown", solo, { clientX: soloPos.x, clientY: soloPos.y });
    pointer("pointermove", window, { clientX: soloPos.x, clientY: soloPos.y + 8 });
    await vi.waitFor(() => expect(document.querySelector(".et--dragging")).not.toBeNull());
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await vi.waitFor(() => expect(document.querySelector(".et--dragging")).toBeNull());

    pointer("pointerdown", solo, { clientX: soloPos.x, clientY: soloPos.y });
    pointer("pointermove", window, { clientX: soloPos.x, clientY: soloPos.y + 8 });
    window.dispatchEvent(new PointerEvent("pointercancel", { pointerId: 1 }));
    await vi.waitFor(() => expect(document.querySelector(".et--dragging")).toBeNull());

    pointer("pointerdown", solo, { clientX: soloPos.x, clientY: soloPos.y });
    pointer("pointermove", window, { clientX: soloPos.x, clientY: soloPos.y + 8 });
    window.dispatchEvent(new Event("blur"));
    await vi.waitFor(() => expect(document.querySelector(".et--dragging")).toBeNull());

    pointer("pointerdown", solo, { clientX: soloPos.x, clientY: soloPos.y });
    pointer("pointermove", window, { clientX: soloPos.x, clientY: soloPos.y + 8 });
    solo.dispatchEvent(new Event("lostpointercapture"));
    await vi.waitFor(() => expect(document.querySelector(".et--dragging")).toBeNull());

    // Keyboard drag cross-column refusal ("Cross refused"), body refusal ("Busy" & false), and blur cancel.
    q2.focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowRight}");
    await vi.waitFor(() => expect(document.querySelector('[role="status"]')?.textContent).toContain("Cross refused"));
    await userEvent.keyboard("{ArrowLeft}");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(document.querySelector('[role="status"]')?.textContent).toContain("Busy"));
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(document.querySelector('[role="status"]')?.textContent).toContain("not allowed"));
    // Blur cancels keyboard drag.
    outsideBtn.focus();
    await vi.waitFor(() => expect(document.querySelector(".et-drop")).toBeNull());

    // Reconcile cancels active drag when item disappears mid-drag.
    const q1Card = document.querySelector('.et-pinned-card[data-pinned-item="q1"]') as HTMLElement;
    const q1Pos = center(q1Card);
    pointer("pointerdown", q1Card, { clientX: q1Pos.x, clientY: q1Pos.y });
    pointer("pointermove", window, { clientX: q1Pos.x, clientY: q1Pos.y + 10 });
    await vi.waitFor(() => expect(document.querySelector(".et--dragging")).not.toBeNull());
    (document.querySelector("#remove-q1") as HTMLElement).click();
    await vi.waitFor(() => expect(document.querySelector(".et--dragging")).toBeNull());

    // Pinned drag near bottom edge of scrollable container triggers edge auto-scroll, and Escape cancels keyboard drag.
    const scroller = document.querySelector(".et")?.parentElement as HTMLElement;
    const scrollerRect = scroller.getBoundingClientRect();
    const q2Now = document.querySelector('.et-pinned-card[data-pinned-item="q2"]') as HTMLElement;
    const q2NowPos = center(q2Now);
    const beforeScroll = scroller.scrollTop;
    pointer("pointerdown", q2Now, { clientX: q2NowPos.x, clientY: q2NowPos.y });
    pointer("pointermove", window, { clientX: q2NowPos.x, clientY: scrollerRect.bottom - 5 });
    await vi.waitFor(() => expect(scroller.scrollTop).toBeGreaterThan(beforeScroll));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await vi.waitFor(() => expect(document.querySelector(".et--dragging")).toBeNull());
    expect(onSchedule).not.toHaveBeenCalled();

    // Pinned drag to disabled body cell is refused.
    const disabledBody = document.querySelector('.et-cell[data-column="b"][data-row="5"]') as HTMLElement;
    disabledBody.scrollIntoView({ block: "center" });
    const disPos = center(disabledBody);
    pointer("pointerdown", q2Now, { clientX: center(q2Now).x, clientY: center(q2Now).y });
    pointer("pointermove", window, { clientX: disPos.x, clientY: disPos.y });
    pointer("pointerup", window, { clientX: disPos.x, clientY: disPos.y });
    expect(onSchedule).not.toHaveBeenCalled();

    // Keyboard Escape cancel and Alt+ArrowUp/Down on pinned card in EdgeBoard.
    q2Now.focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Tab}");
    q2Now.focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(document.querySelector('[role="status"]')?.textContent).toContain("cancelled"));

    // Keyboard drag on body card at row 0 -> ArrowUp into pinned -> ArrowRight -> ArrowDown back -> ArrowUp -> Enter.
    const b1 = document.querySelector('.et-card[data-item="b1"]') as HTMLElement;
    b1.scrollIntoView({ block: "center" });
    b1.focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(onBodyPin).toHaveBeenCalledTimes(1));
  });

  it("supports reorder-only, schedule-only, and RTL keyboard pinned top modes", async () => {
    const onMove = vi.fn();
    const onSchedule = vi.fn();

    // Reorder-only mode: dragging down into body sets outside; Space + ArrowDown/Up reorders; Enter picks up.
    await render(
      <div dir="rtl">
        <ElasticTimetable
          items={[{ id: "b1", column: "a", start: "09:00", end: "09:20", title: "Booked" }]}
          columns={columns}
          pinnedTopItems={[
            { id: "q1", column: "a", order: 0, duration: 20, title: "Queue 1" },
            { id: "q2", column: "a", order: 1, duration: 20, title: "Queue 2" },
          ]}
          start="09:00"
          end="10:00"
          step={10}
          onPinnedTopItemMove={onMove}
          canMovePinnedTopItem={(e) => (e.toIndex === 1 && e.column === "a" ? "Blocked pos" : true)}
        />
      </div>,
    );
    const q1 = document.querySelector('.et-pinned-card[data-pinned-item="q1"]') as HTMLElement;
    const q1Pos = center(q1);
    const bodyCell = document.querySelector('.et-cell[data-column="a"][data-row="2"]') as HTMLElement;
    const bodyPos = center(bodyCell);
    pointer("pointerdown", q1, { clientX: q1Pos.x, clientY: q1Pos.y });
    pointer("pointermove", window, { clientX: bodyPos.x, clientY: bodyPos.y });
    await vi.waitFor(() => expect(document.querySelector(".et-drop")).toBeNull());
    pointer("pointerup", window, { clientX: bodyPos.x, clientY: bodyPos.y });
    expect(onMove).not.toHaveBeenCalled();

    // Enter pickup (no click handler) + ArrowDown reorder refused + ArrowUp back + ArrowLeft (RTL -> next col b) + Enter commits.
    q1.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(document.querySelector('[role="status"]')?.textContent).toContain("Blocked pos"));
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.keyboard("{ArrowLeft}");
    await vi.waitFor(() => expect(document.querySelector('[role="status"]')?.textContent).toContain("Room B"));
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(onMove).toHaveBeenCalledTimes(1));
    expect(onMove.mock.calls[0]?.[0].column).toBe("b");
    await cleanup();

    // Schedule-only mode: dragging over pinned band sets outside; keyboard ArrowDown -> Enter schedules.
    await render(
      <ElasticTimetable
        items={[]}
        columns={columns}
        pinnedTopItems={[{ id: "s1", column: "a", title: "Standby", duration: 20 }]}
        start="09:00"
        end="10:00"
        step={10}
        onPinnedTopItemSchedule={onSchedule}
      />,
    );
    const s1 = document.querySelector('.et-pinned-card[data-pinned-item="s1"]') as HTMLElement;
    const s1Pos = center(s1);
    const pinnedB = document.querySelector('.et-pinned-cell[data-pinned-column="b"]') as HTMLElement;
    const pinnedBPos = center(pinnedB);
    pointer("pointerdown", s1, { clientX: s1Pos.x, clientY: s1Pos.y });
    pointer("pointermove", window, { clientX: pinnedBPos.x, clientY: pinnedBPos.y });
    await vi.waitFor(() => expect(pinnedB.classList.contains("et-pinned-cell--drop")).toBe(false));
    pointer("pointerup", window, { clientX: pinnedBPos.x, clientY: pinnedBPos.y });
    expect(onSchedule).not.toHaveBeenCalled();

    s1.focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(onSchedule).toHaveBeenCalledTimes(1));
  });

  it("ignores sub-threshold presses, other pointerIds, non-drag keys, and computes middle-gap drop lines", async () => {
    const onMove = vi.fn();
    await render(
      <ElasticTimetable
        items={[]}
        columns={columns}
        pinnedTopItems={[
          { id: "m1", column: "a", order: 0, title: "One" },
          { id: "m2", column: "a", order: 1, title: "Two" },
          { id: "m3", column: "a", order: 2, title: "Three" },
        ]}
        start="09:00"
        end="10:00"
        step={10}
        onPinnedTopItemMove={onMove}
      />,
    );

    const m1 = document.querySelector('.et-pinned-card[data-pinned-item="m1"]') as HTMLElement;
    const m2 = document.querySelector('.et-pinned-card[data-pinned-item="m2"]') as HTMLElement;
    const m3 = document.querySelector('.et-pinned-card[data-pinned-item="m3"]') as HTMLElement;
    const m1Pos = center(m1);

    // Sub-threshold press (1px move) stays a non-drag press.
    pointer("pointerdown", m1, { clientX: m1Pos.x, clientY: m1Pos.y });
    pointer("pointermove", window, { clientX: m1Pos.x + 1, clientY: m1Pos.y });
    pointer("pointerup", window, { clientX: m1Pos.x + 1, clientY: m1Pos.y });
    expect(document.querySelector(".et--dragging")).toBeNull();
    expect(onMove).not.toHaveBeenCalled();

    // Non-pickup key on card is ignored; Home key during keyboard pickup is ignored.
    m1.focus();
    await userEvent.keyboard("a");
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Home}");
    await userEvent.keyboard("{Escape}");

    // Drag m3 to middle gap between m1 and m2 (gap 1); ignore unrelated pointerId: 2.
    const m3Pos = center(m3);
    const gapY = (m1.getBoundingClientRect().bottom + m2.getBoundingClientRect().top) / 2;
    pointer("pointerdown", m3, { clientX: m3Pos.x, clientY: m3Pos.y });
    pointer("pointermove", window, { pointerId: 2, clientX: m3Pos.x, clientY: gapY });
    pointer("pointerup", window, { pointerId: 2, clientX: m3Pos.x, clientY: gapY });
    pointer("pointermove", window, { clientX: m3Pos.x, clientY: gapY });
    await vi.waitFor(() => {
      const line = document.querySelector(".et-drop-line") as HTMLElement | null;
      expect(line?.dataset.gap).toBe("1");
      expect(line?.style.getPropertyValue("--et-drop-line-top")).not.toBe("");
    });
    pointer("pointerup", window, { clientX: m3Pos.x, clientY: gapY });
    await vi.waitFor(() => expect(onMove).toHaveBeenCalledTimes(1));
    expect(onMove.mock.calls[0]?.[0].toIndex).toBe(1);
  });
});

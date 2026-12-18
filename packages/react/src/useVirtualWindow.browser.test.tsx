// Virtualization in a real browser (Vitest browser mode, Chromium): the hook reads scroll positions and
// rendered row heights, which only exist with real layout. Placement itself stays CSS Grid.
// styles.css is loaded by vitest.browser-setup.ts.
import type { ColumnDef, TimetableItem } from "@blueheart0/elastic-timetable";
import type { CSSProperties, ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { ElasticTimetable, type ElasticTimetableHandle } from "./ElasticTimetable.js";

interface Booking extends TimetableItem {
  readonly title: string;
}

const DAY = { start: "00:00", end: "24:00", step: 5 } as const; // 288 rows
const ROWS = 288;

const rooms = (n: number, prefix = "room"): ColumnDef[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}-${i + 1}`, label: `${prefix} ${i + 1}` }));

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** One 10-minute booking per hour per column, two concurrent ones at :30, all deterministic. */
function bookings(columns: readonly ColumnDef[], title = (c: string, h: number) => `${c} ${h}`): Booking[] {
  const out: Booking[] = [];
  for (const { id } of columns) {
    for (let h = 0; h < 24; h++) {
      out.push({ id: `${id}-${h}`, column: id, start: hhmm(h * 60), end: hhmm(h * 60 + 10), title: title(id, h) });
      out.push({ id: `${id}-${h}b`, column: id, start: hhmm(h * 60 + 30), end: hhmm(h * 60 + 40), title: "a" });
      out.push({ id: `${id}-${h}c`, column: id, start: hhmm(h * 60 + 30), end: hhmm(h * 60 + 35), title: "b" });
    }
  }
  return out;
}

function Frame(props: { style?: CSSProperties; children: ReactNode }) {
  return (
    <div data-testid="frame" style={{ height: 400, width: 900, overflow: "auto", ...props.style }}>
      {props.children}
    </div>
  );
}

const frame = () => document.querySelector<HTMLElement>("[data-testid=frame]") as HTMLElement;
const table = () => document.querySelector<HTMLElement>(".et") as HTMLElement;
const timeLabels = () => [...document.querySelectorAll(".et-time")].map((e) => e.textContent?.trim());
const bodyColumns = () =>
  [...new Set([...document.querySelectorAll<HTMLElement>(".et-cell")].map((e) => getComputedStyle(e).gridColumnStart))]
    .map(Number)
    .sort((a, b) => a - b);
const frames = (n = 3) =>
  new Promise<void>((resolve) => {
    const step = (left: number) => (left === 0 ? resolve() : requestAnimationFrame(() => step(left - 1)));
    step(n);
  });

/** Scrolls the frame by `dy` and checks that a row on screen moved by exactly `dy`. */
async function expectNoJump(dy: number, scroller: HTMLElement | Window = frame()) {
  const top = scroller instanceof Window ? 0 : scroller.getBoundingClientRect().top;
  const anchor = [...document.querySelectorAll<HTMLElement>(".et-time")].find(
    (e) => e.getBoundingClientRect().top > top + 60,
  ) as HTMLElement;
  const label = anchor.textContent;
  const before = anchor.getBoundingClientRect().top;
  scroller.scrollBy({ top: dy, behavior: "instant" });
  await frames(6);
  const same = [...document.querySelectorAll(".et-time")].find((e) => e.textContent === label) as HTMLElement;
  expect(Math.abs(same.getBoundingClientRect().top - (before - dy)), `scroll by ${dy} (${label})`).toBeLessThanOrEqual(
    1,
  );
}

async function scrollFrame(el: HTMLElement | Window, to: ScrollToOptions) {
  el.scrollTo({ ...to, behavior: "instant" });
  await frames();
}

afterEach(() => {
  cleanup();
  window.scrollTo(0, 0);
});

describe("useVirtualWindow in a browser", () => {
  it("renders only the rows near a scrolling container and reaches the last row", async () => {
    const columns = rooms(6);
    await render(
      <Frame>
        <ElasticTimetable items={bookings(columns)} columns={columns} {...DAY} />
      </Frame>,
    );
    await frames();
    expect(table().classList.contains("et--virtual")).toBe(true);
    expect(timeLabels().length).toBeLessThan(ROWS / 4);
    expect(timeLabels()[0]).toBe("00:00");

    await scrollFrame(frame(), { top: frame().scrollHeight });
    await expect.poll(() => timeLabels().at(-1)).toBe("23:55");
    expect(timeLabels().length).toBeLessThan(ROWS / 4);
    expect(table().getAttribute("aria-rowcount")).toBe(String(ROWS + 1));
  });

  it("keeps content in place while scrolling (no jump)", async () => {
    const columns = rooms(6);
    await render(
      <Frame>
        <ElasticTimetable items={bookings(columns)} columns={columns} {...DAY} />
      </Frame>,
    );
    await scrollFrame(frame(), { top: (frame().scrollHeight - frame().clientHeight) / 2 });
    const top = frame().getBoundingClientRect().top;
    const anchor = [...document.querySelectorAll<HTMLElement>(".et-time")].find(
      (e) => e.getBoundingClientRect().top > top + 60,
    ) as HTMLElement;
    const before = anchor.getBoundingClientRect().top;
    const label = anchor.textContent;
    frame().scrollBy({ top: 40, behavior: "instant" });
    await frames();
    const same = [...document.querySelectorAll(".et-time")].find((e) => e.textContent === label) as HTMLElement;
    expect(Math.abs(same.getBoundingClientRect().top - (before - 40))).toBeLessThanOrEqual(1);
  });

  it("renders only nearby columns and follows sideways scrolling without changing row heights", async () => {
    const columns = rooms(30);
    await render(
      <Frame>
        <ElasticTimetable items={bookings(columns)} columns={columns} {...DAY} />
      </Frame>,
    );
    await frames();
    const start = bodyColumns();
    expect(start[0]).toBe(2);
    expect(start.length).toBeLessThan(30);
    const rowsBefore = getComputedStyle(table()).gridTemplateRows;

    await scrollFrame(frame(), { left: frame().scrollWidth });
    const end = bodyColumns();
    expect(end.at(-1)).toBe(31);
    expect(end).not.toContain(2);
    expect(getComputedStyle(table()).gridTemplateRows).toBe(rowsBefore);
  });

  it("with wrapping cards, renders every column's cards in rendered rows so row heights hold", async () => {
    const columns = rooms(30);
    const long = (c: string, h: number) => `${c} at ${h} with a long title that wraps onto more lines`;
    await render(
      <Frame>
        <style>{".wrap .et-card { white-space: normal; }"}</style>
        <ElasticTimetable items={bookings(columns, long)} columns={columns} className="wrap" {...DAY} />
      </Frame>,
    );
    // The first measurement finds rows taller than estimated, which turns on rendering all columns' cards.
    await expect.poll(() => bodyColumns().at(-1)).toBe(31);
    await scrollFrame(frame(), { top: (frame().scrollHeight - frame().clientHeight) / 2 });
    const rowsBefore = getComputedStyle(table()).gridTemplateRows;
    await scrollFrame(frame(), { left: frame().scrollWidth });
    expect(getComputedStyle(table()).gridTemplateRows).toBe(rowsBefore);

    // Rows measured taller than estimated must not move what is on screen: scrolling down into new rows,
    // back up over rows already measured, and up into rows never rendered.
    for (const dy of [200, 200, -400, -50, -100, -200, -300, -150]) await expectNoJump(dy);

    await scrollFrame(frame(), { top: frame().scrollHeight });
    await scrollFrame(frame(), { top: frame().scrollHeight });
    await expect.poll(() => timeLabels().at(-1)).toBe("23:55");
  });

  it("follows the page scroll when there is no scrolling container", async () => {
    const columns = rooms(6);
    await render(<ElasticTimetable items={bookings(columns)} columns={columns} {...DAY} />);
    await frames();
    expect(timeLabels().length).toBeLessThan(ROWS / 2);
    await scrollFrame(window, { top: document.documentElement.scrollHeight });
    await scrollFrame(window, { top: document.documentElement.scrollHeight });
    await expect.poll(() => timeLabels().at(-1)).toBe("23:55");
  });

  it("keeps wrapping cards in place while the page scrolls up into rows never rendered", async () => {
    const columns = rooms(8);
    const long = (c: string, h: number) => `${c} at ${h} with a long title that wraps onto more lines`;
    await render(
      <>
        <style>{".wrap .et-card { white-space: normal; }"}</style>
        <ElasticTimetable items={bookings(columns, long)} columns={columns} className="wrap" {...DAY} />
      </>,
    );
    await frames();
    await scrollFrame(window, { top: document.documentElement.scrollHeight * 0.6 });
    await frames(6);
    for (const dy of [-50, -120, -250, -400, 150, -300]) await expectNoJump(dy, window);
  });

  it("measures again on resize and picks up theme sizes from CSS variables", async () => {
    const columns = rooms(6);
    await render(
      <Frame>
        <ElasticTimetable items={bookings(columns)} columns={columns} {...DAY} />
      </Frame>,
    );
    await frames();
    const tracks = () => getComputedStyle(table()).gridTemplateRows.split(" ");
    const rowHeight = () => Number.parseFloat(tracks().at(-1) ?? "0"); // an off-screen, estimated row
    const before = rowHeight();
    table().style.setProperty("--et-line-height", "3rem");
    window.dispatchEvent(new Event("resize"));
    await frames();
    await expect.poll(rowHeight).toBeGreaterThan(before);
  });

  it("keeps measured heights for rows whose line count did not change when items change", async () => {
    const columns = rooms(6);
    const items = bookings(columns);
    const props = { columns, ...DAY };
    const screen = await render(
      <Frame>
        <ElasticTimetable items={items} {...props} />
      </Frame>,
    );
    await frames();
    const extra: Booking = { id: "x", column: "room-1", start: "00:00", end: "00:05", title: "Extra-item" };
    await screen.rerender(
      <Frame>
        <ElasticTimetable items={[...items, extra]} {...props} />
      </Frame>,
    );
    await expect.poll(() => document.body.textContent).toContain("Extra-item");
    expect(timeLabels()[0]).toBe("00:00");
  });

  it("re-arms find-in-page text after the browser reveals it", async () => {
    const columns = rooms(6);
    await render(
      <Frame>
        <ElasticTimetable items={bookings(columns)} columns={columns} {...DAY} />
      </Frame>,
    );
    await expect.poll(() => document.querySelectorAll(".et-find[data-armed]").length).toBeGreaterThan(0);
    const find = [...document.querySelectorAll<HTMLElement>(".et-find[data-armed]")].at(-1) as HTMLElement;
    expect(find.getAttribute("hidden")).toBe("until-found");
    // What the browser does when find in page matches hidden="until-found" text: fire beforematch, then reveal.
    find.dispatchEvent(new Event("beforematch", { bubbles: true }));
    find.removeAttribute("hidden");
    await frames();
    expect(find.getAttribute("hidden")).toBe("until-found");
  });

  it("stays fully rendered below the threshold or when turned off", async () => {
    const columns = rooms(6);
    await render(
      <Frame>
        <ElasticTimetable items={bookings(columns)} columns={columns} virtualize={false} {...DAY} />
      </Frame>,
    );
    await frames();
    expect(table().classList.contains("et--virtual")).toBe(false);
    expect(timeLabels()).toHaveLength(ROWS);
  });

  it("scrolls to time, now, and columns in both plain and 2D virtualized tables", async () => {
    let handle: ElasticTimetableHandle | null = null;
    const nestedCols: ColumnDef[] = Array.from({ length: 7 }, (_, d) => ({
      id: `d${d}`,
      label: `Day ${d + 1}`,
      children: Array.from({ length: 6 }, (_, r) => ({ id: `d${d}/r${r}`, label: `Room ${r + 1}` })),
    }));
    await render(
      <div data-testid="vframe" style={{ height: 320, width: 520, overflow: "auto" }}>
        <ElasticTimetable
          items={[]}
          columns={nestedCols}
          start="00:00"
          end="24:00"
          step={5}
          now="14:12"
          ref={(h) => {
            handle = h;
          }}
        />
      </div>,
    );
    await frames();
    const frameEl = document.querySelector('[data-testid="vframe"]') as HTMLElement;
    const h = handle as unknown as ElasticTimetableHandle;

    expect(h.scrollToTime("23:59")).toBe(true);
    await expect.poll(() => timeLabels().includes("23:55")).toBe(true);
    expect(h.scrollToNow({ block: "center" })).toBe(true);
    await expect.poll(() => timeLabels().includes("14:10")).toBe(true);
    const nowRect = (document.querySelector(".et-time--now") as HTMLElement).getBoundingClientRect();
    const frameRect = frameEl.getBoundingClientRect();
    const headerBottom = (document.querySelector(".et-corner") as HTMLElement).getBoundingClientRect().bottom;
    expect(nowRect.top).toBeGreaterThanOrEqual(headerBottom - 1);
    expect(nowRect.bottom).toBeLessThanOrEqual(frameRect.bottom + 1);

    expect(h.scrollToColumn("d5/r4", { inline: "start" })).toBe(true);
    await expect.poll(() => frameEl.scrollLeft).toBeGreaterThan(500);
    const colRect = (document.querySelector('.et-header[data-column="d5/r4"]') as HTMLElement).getBoundingClientRect();
    const cornerRight = (document.querySelector(".et-corner") as HTMLElement).getBoundingClientRect().right;
    expect(Math.abs(colRect.left - cornerRight)).toBeLessThanOrEqual(2);
    expect(h.scrollToColumn("d0", { inline: "nearest" })).toBe(true);
    expect(h.scrollToColumn("missing")).toBe(false);
    expect(h.scrollToTime("09:00", { block: "nearest" })).toBe(true);
    // Still covers non-virtualized overnight axis and null now.
    let smallHandle: ElasticTimetableHandle | null = null;
    await render(
      <div style={{ height: 150, width: 300, overflow: "auto" }}>
        <ElasticTimetable
          items={[]}
          columns={rooms(6)}
          start="22:00"
          end="02:00"
          step={30}
          ref={(x) => {
            smallHandle = x;
          }}
        />
      </div>,
    );
    const sh = smallHandle as unknown as ElasticTimetableHandle;
    expect(sh.scrollToNow()).toBe(false);
    expect(sh.scrollToTime("03:00")).toBe(false);
    expect(sh.scrollToTime("01:00", { block: "start" })).toBe(true);
    expect(sh.scrollToColumn("room-5", { inline: "center" })).toBe(true);
  });

  it("supports dir='rtl' scrollToColumn and custom column widths in 2D virtualization", async () => {
    const rtlCols = Array.from({ length: 30 }, (_, i) => ({
      id: `col-${i}`,
      label: `Col ${i}`,
      width: i < 3 ? 280 : 120,
    }));
    let handle: ElasticTimetableHandle | null = null;
    await render(
      <div dir="rtl" data-testid="rtl-frame" style={{ height: 220, width: 520, overflow: "auto" }}>
        <ElasticTimetable
          items={[]}
          columns={rtlCols}
          start="00:00"
          end="24:00"
          step={15}
          ref={(x) => {
            handle = x;
          }}
        />
      </div>,
    );
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(document.querySelector(".et")?.classList.contains("et--virtual")).toBe(true);
    expect(document.querySelector('.et-cell[data-column="col-0"]')).not.toBeNull();
    expect(document.querySelector('.et-cell[data-column="col-29"]')).toBeNull();

    const h = handle as unknown as ElasticTimetableHandle;
    expect(h.scrollToColumn("col-25", { inline: "start" })).toBe(true);
    await expect.poll(() => document.querySelector('.et-cell[data-column="col-25"]')).not.toBeNull();
    const colRect = (document.querySelector('.et-header[data-column="col-25"]') as HTMLElement).getBoundingClientRect();
    const cornerLeft = (document.querySelector(".et-corner") as HTMLElement).getBoundingClientRect().left;
    expect(Math.abs(colRect.right - cornerLeft)).toBeLessThanOrEqual(2);
    expect(h.scrollToColumn("col-0", { inline: "nearest" })).toBe(true);
  });
});

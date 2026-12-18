// Arrow-key navigation in a real browser: real key presses, real focus, and a virtualized table where the
// target row has to be rendered and scrolled into view first.
import type { ColumnDef, TimetableItem } from "@blueheart0/elastic-timetable";
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";
import { ElasticTimetable } from "./ElasticTimetable.js";

const columns: ColumnDef[] = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];
const items: TimetableItem[] = [
  { id: "a1", column: "a", start: "09:00", end: "09:10", order: 1 },
  { id: "a2", column: "a", start: "09:00", end: "09:10", order: 2 },
];
const small = { items, columns, start: "09:00", end: "10:00", step: 10 } as const;

const focused = () => (document.activeElement as HTMLElement | null)?.dataset.etPos;
const tabStops = () => document.querySelectorAll('.et [tabindex="0"]').length;

afterEach(() => {
  cleanup();
  window.scrollTo(0, 0);
});

describe("keyboard navigation", () => {
  it("tabs into the grid once, then moves with the arrow keys", async () => {
    const clicked: string[] = [];
    await render(
      <>
        <button type="button">before</button>
        <ElasticTimetable
          {...small}
          onCellClick={(c) => clicked.push(`${c.column}@${c.row}`)}
          onItemClick={(item) => clicked.push(item.id)}
        />
        <button type="button">after</button>
      </>,
    );
    (document.querySelector("button") as HTMLElement).focus();
    await userEvent.tab();
    expect(focused()).toBe("0:0:0");
    await userEvent.keyboard("{ArrowDown}");
    expect(focused()).toBe("0:0:1");
    expect((document.activeElement as HTMLElement).dataset.item).toBe("a1");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(focused()).toBe("1:0:0");
    await userEvent.keyboard("{ArrowUp}");
    expect((document.activeElement as HTMLElement).dataset.item).toBe("a2");
    await userEvent.keyboard("{ArrowRight}");
    expect(focused()).toBe("0:1:0");
    await userEvent.keyboard("{Enter}");
    expect(clicked).toEqual(["b@0"]);
    expect(tabStops()).toBe(1);

    // Tab leaves the grid instead of walking through every cell.
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe("after");
    await userEvent.tab({ shift: true });
    expect(focused()).toBe("0:1:0");
  });

  it("follows a mouse click, so the arrow keys continue from there", async () => {
    await render(<ElasticTimetable {...small} onCellClick={() => {}} />);
    await userEvent.click(document.querySelector('[data-et-pos="3:1:0"]') as HTMLElement);
    expect(focused()).toBe("3:1:0");
    expect(tabStops()).toBe(1);
    await userEvent.keyboard("{ArrowLeft}");
    expect(focused()).toBe("3:0:0");
  });

  it("renders and scrolls to rows and columns outside a virtualized window", async () => {
    const many: ColumnDef[] = Array.from({ length: 30 }, (_, i) => ({ id: `c${i}`, label: `Col ${i}` }));
    await render(
      <div data-testid="frame" style={{ height: 300, width: 600, overflow: "auto" }}>
        <ElasticTimetable items={[]} columns={many} start="00:00" end="24:00" step={5} onCellClick={() => {}} />
      </div>,
    );
    const frame = document.querySelector<HTMLElement>("[data-testid=frame]") as HTMLElement;
    expect(document.querySelector(".et")?.classList.contains("et--virtual")).toBe(true);
    (document.querySelector('[data-et-pos="0:0:0"]') as HTMLElement).focus();

    await userEvent.keyboard("{Control>}{End}{/Control}");
    await expect.poll(focused).toBe("287:29:0");
    await expect.poll(() => frame.scrollTop).toBeGreaterThan(1000);
    await expect.poll(() => frame.scrollLeft).toBeGreaterThan(1000);

    {
      // Coming back up from the bottom-right corner: the cell must not be under the sticky header.
      await userEvent.keyboard(
        "{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}",
      );
      await expect.poll(focused).toBe("277:29:0");
      const header = (document.querySelector(".et-corner") as HTMLElement).getBoundingClientRect();
      expect((document.activeElement as HTMLElement).getBoundingClientRect().top).toBeGreaterThanOrEqual(
        header.bottom - 1,
      );
    }

    await userEvent.keyboard("{Control>}{Home}{/Control}");
    await expect.poll(focused).toBe("0:0:0");
    await expect.poll(() => frame.scrollTop).toBe(0);
    for (let i = 0; i < 5; i++) await userEvent.keyboard("{PageDown}");
    await expect.poll(focused).toBe("50:0:0");
    const cell = document.activeElement as HTMLElement;
    const box = cell.getBoundingClientRect();
    const view = frame.getBoundingClientRect();
    // Not hidden behind the sticky header or time column.
    const header = (document.querySelector(".et-corner") as HTMLElement).getBoundingClientRect();
    expect(box.top).toBeGreaterThanOrEqual(header.bottom - 1);
    expect(box.left).toBeGreaterThanOrEqual(header.right - 1);
    expect(box.bottom).toBeLessThanOrEqual(view.bottom);
  });

  it("walks through disabled cells with arrow keys without invoking onCellClick", async () => {
    const clicked: string[] = [];
    await render(
      <ElasticTimetable
        {...small}
        isCellDisabled={(cell) => cell.column === "b" && cell.row === 0}
        onCellClick={(c) => clicked.push(`${c.column}@${c.row}`)}
      />,
    );
    (document.querySelector('[data-et-pos="0:0:0"]') as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(focused()).toBe("0:1:0");
    expect((document.activeElement as HTMLElement).getAttribute("aria-disabled")).toBe("true");
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(clicked).toEqual([]);
    await userEvent.keyboard("{ArrowDown}");
    expect(focused()).toBe("1:1:0");
    await userEvent.keyboard("{Enter}");
    expect(clicked).toEqual(["b@1"]);
  });

  it("reverses ArrowLeft and ArrowRight inside a dir='rtl' container", async () => {
    await render(
      <div dir="rtl">
        <ElasticTimetable {...small} onCellClick={() => {}} />
      </div>,
    );
    (document.querySelector('[data-et-pos="0:0:0"]') as HTMLElement).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(focused()).toBe("0:1:0");
    await userEvent.keyboard("{ArrowRight}");
    expect(focused()).toBe("0:0:0");
  });
});

// Automated browser/axe-core accessibility tests for v0.8.0 features:
//   - bufferBefore/bufferAfter rendering
//   - groupId linked highlighting
//   - collapsible column groups
//   - mobile responsive presets ("snap", "compact")
import { type ColumnDef, type TimeInput, type TimetableItem, toMinutes } from "@blueheart0/elastic-timetable";
import axe from "axe-core";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";
import { ElasticTimetable } from "./ElasticTimetable.js";

const nested: ColumnDef[] = [
  {
    id: "d1",
    label: "Mon",
    children: [
      { id: "a", label: "Room A" },
      { id: "b", label: "Room B" },
    ],
  },
  {
    id: "d2",
    label: "Tue",
    children: [
      { id: "c", label: "Room A" },
      { id: "d", label: "Room B" },
    ],
  },
];
const items: (TimetableItem & { title: string; groupId?: string })[] = [
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1, groupId: "g1" },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2, groupId: "g1" },
  { id: "3", column: "c", start: "23:30", end: "00:30", title: "Night shift" },
];

async function violations(ui: ReactNode) {
  await render(<main>{ui}</main>);
  const result = await axe.run(document.querySelector(".et") as HTMLElement, {
    rules: { "color-contrast": { enabled: true } },
  });
  return result.violations.map(
    (v) =>
      `${v.id}: ${v.nodes.length} × ${v.help} ${v.nodes.map((n) => n.html + (n.any[0]?.message ?? "")).join(" | ")}`,
  );
}

afterEach(() => cleanup());

describe("booking features (axe-core)", () => {
  const base = { items, columns: nested, start: "09:00", end: "12:00", step: 10 } as const;

  it("bufferBefore renders .et-buffer--before", async () => {
    const itemsWithBuffer = [
      {
        id: "1",
        column: "a",
        start: "09:00",
        end: "09:30",
        title: "Kim · Fitting",
        order: 1,
        groupId: "g1",
        bufferBefore: 15,
      },
    ] as const;
    expect(await violations(<ElasticTimetable {...base} items={itemsWithBuffer} />)).toEqual([]);
    const before = document.querySelector<HTMLElement>(".et-card-buffer--before");
    expect(before).not.toBeNull();
    expect(before?.textContent).toContain("-15");
  });

  it("bufferAfter renders .et-buffer--after", async () => {
    const itemsWithBuffer = [
      {
        id: "1",
        column: "a",
        start: "09:00",
        end: "09:30",
        title: "Kim · Fitting",
        order: 1,
        groupId: "g1",
        bufferAfter: 10,
      },
    ] as const;
    expect(await violations(<ElasticTimetable {...base} items={itemsWithBuffer} />)).toEqual([]);
    const after = document.querySelector<HTMLElement>(".et-card-buffer--after");
    expect(after).not.toBeNull();
    expect(after?.textContent).toContain("+10");
  });

  const linkedItems = [
    ...items.slice(0, 2),
    { id: "3", column: "c", start: "09:00", end: "09:30", title: "Unrelated" },
  ];
  const findCard = (id: string) => document.querySelector<HTMLElement>(`.et-card[data-item="${id}"]`);

  it("groupId linked highlighting: activeItemId highlights siblings with same groupId", async () => {
    expect(await violations(<ElasticTimetable {...base} items={linkedItems} activeItemId="1" />)).toEqual([]);
    expect(findCard("1")?.classList.contains("et-card--active")).toBe(true);
    expect(findCard("2")?.classList.contains("et-card--group-linked")).toBe(true);
    expect(findCard("3")?.classList.contains("et-card--group-linked")).toBe(false);
  });

  it("groupId linked highlighting: hover highlights siblings with same groupId", async () => {
    await render(<ElasticTimetable {...base} items={linkedItems} onItemHover={vi.fn()} />);
    const from = findCard("1");
    if (!from) throw new Error("Missing source card");
    const rect = from.getBoundingClientRect();
    from.dispatchEvent(
      new PointerEvent("pointerover", {
        bubbles: true,
        pointerType: "mouse",
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      }),
    );
    await vi.waitFor(() => {
      expect(findCard("2")?.classList.contains("et-card--group-linked")).toBe(true);
    });
    expect(findCard("3")?.classList.contains("et-card--group-linked")).toBe(false);
  });

  const collapsibleColumns: ColumnDef[] = [
    { id: "d1", label: "Mon", collapsible: true, children: [{ id: "a", label: "Room A" }] },
  ];
  const findToggle = () => {
    const toggle = document.querySelector<HTMLElement>(".et-header-collapse-btn");
    if (!toggle) throw new Error("Missing column group toggle");
    return toggle;
  };

  it("collapsible column groups: defaultCollapsedGroupIds uncontrolled", async () => {
    expect(
      await violations(<ElasticTimetable {...base} columns={collapsibleColumns} defaultCollapsedGroupIds={["d1"]} />),
    ).toEqual([]);
    expect(findToggle().getAttribute("aria-expanded")).toBe("false");
    findToggle().click();
    await vi.waitFor(() => expect(findToggle().getAttribute("aria-expanded")).toBe("true"));
    findToggle().click();
    await vi.waitFor(() => expect(findToggle().getAttribute("aria-expanded")).toBe("false"));
  });

  it("collapsible column groups: controlled collapsedGroupIds + onCollapsedGroupIdsChange", async () => {
    const onChange = vi.fn();
    const table = (ids: readonly string[]) => (
      <ElasticTimetable
        {...base}
        columns={collapsibleColumns}
        collapsedGroupIds={ids}
        onCollapsedGroupIdsChange={onChange}
      />
    );
    const view = await render(table(["d1"]));
    expect((await axe.run(document.querySelector(".et") as HTMLElement)).violations).toEqual([]);
    expect(findToggle().getAttribute("aria-expanded")).toBe("false");
    findToggle().click();
    expect(onChange).toHaveBeenCalledWith([]);
    expect(findToggle().getAttribute("aria-expanded")).toBe("false");
    await view.rerender(table([]));
    expect(findToggle().getAttribute("aria-expanded")).toBe("true");
  });

  it("responsive='snap' adds et--snap-columns", async () => {
    expect(await violations(<ElasticTimetable {...base} columns={nested} responsive="snap" />)).toEqual([]);
    const root = document.querySelector<HTMLElement>(".et");
    expect(root?.classList.contains("et--snap-columns")).toBe(true);
  });

  it("responsive='compact' adds et--snap-columns and et--compact-mobile", async () => {
    expect(await violations(<ElasticTimetable {...base} columns={nested} responsive="compact" />)).toEqual([]);
    const root = document.querySelector<HTMLElement>(".et");
    expect(root?.classList.contains("et--snap-columns")).toBe(true);
    expect(root?.classList.contains("et--compact-mobile")).toBe(true);
  });
});

describe("adapter regressions", () => {
  const base = { items: [], columns: [{ id: "a", label: "Room A" }], start: "09:00", end: "10:00", step: 10 };

  it("checks disabled carry-over cells when moving a booking within a collapsed group", async () => {
    const onItemMove = vi.fn();
    await render(
      <ElasticTimetable
        {...{
          columns: [
            { id: "group", label: "First day", collapsible: true, children: [{ id: "a", label: "Room A" }] },
            { id: "b", label: "Second day" },
          ],
          defaultCollapsedGroupIds: ["group"],
          items: [{ id: "late", column: "a", start: "23:00", end: "23:45" }],
          start: "00:00",
          end: "24:00",
          step: 30,
          virtualize: false,
          nextDayColumn: (id: string) => (id === "group" ? "b" : undefined),
          backgroundRanges: [{ start: "00:00", end: "00:30", column: "b", disabled: true, reason: "Room closed" }],
          onItemMove,
        }}
      />,
    );
    const card = document.querySelector<HTMLElement>('.et-cell[data-column="group"] [data-item="late"]');
    expect(card).not.toBeNull();
    card?.focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("First day, 23:30–00:15, not allowed: Room closed");
    await userEvent.keyboard("{Enter}");
    expect(onItemMove).not.toHaveBeenCalled();
  });

  it.each(["keyboard", "click"])("restores focus after expanding an empty range using %s", async (input) => {
    await render(
      <ElasticTimetable
        {...{
          ...base,
          items: [{ id: "first", column: "a", start: "09:00", end: "09:10" }],
          collapseEmptyRanges: true,
          virtualize: true,
          ...(input === "click" ? { onRangeSelect: vi.fn() } : {}),
        }}
      />,
    );
    const toggle = document.querySelector<HTMLButtonElement>(".et-collapsed-toggle");
    expect(toggle).not.toBeNull();
    if (input === "keyboard") {
      toggle?.focus();
      await userEvent.keyboard("{Enter}");
    } else {
      await page.getByRole("button").click();
    }
    const destination =
      input === "keyboard"
        ? page.getByRole("rowheader", { name: "09:10", exact: true })
        : document.querySelector<HTMLElement>('.et-cell[data-row="1"][data-column="a"]');
    await expect.element(destination).toHaveFocus();
  });

  it("announces range-only selection start, updates, refusal and completion", async () => {
    const onRangeSelect = vi.fn();
    await render(
      <ElasticTimetable
        {...{
          ...base,
          onRangeSelect,
          backgroundRanges: [{ start: "09:30", end: "09:40", disabled: true, reason: "Room closed" }],
        }}
      />,
    );
    const status = page.getByRole("status");
    await expect.element(status).toHaveAttribute("aria-live", "polite");
    const cell = document.querySelector<HTMLElement>('.et-cell[data-row="0"][data-column="a"]');
    expect(cell).not.toBeNull();
    cell?.focus();
    await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
    await expect.element(status).toHaveTextContent("Range selection started for 09:00–09:20.");
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(status).toHaveTextContent("Range updated to 09:00–09:30.");
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(status).toHaveTextContent("Range selection unavailable. Room closed");
    await userEvent.keyboard("{Enter}");
    expect(onRangeSelect).not.toHaveBeenCalled();
    await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
    await userEvent.keyboard("{Enter}");
    await expect.element(status).toHaveTextContent("Range selected for 09:00–09:20.");
    expect(onRangeSelect).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ start: 540, end: 560 }));
  });

  it.each([false, true])("resolves parseTime with adapter parser present=%s", async (hasAdapterParser) => {
    const parseTime = (input: TimeInput) => (input === "09:00" ? 550 : toMinutes(input));
    const timeAdapter = {
      formatTime: (minutes: number) => `t${minutes}`,
      ...(hasAdapterParser ? { parseTime: toMinutes } : {}),
    };
    await render(
      <ElasticTimetable
        {...{
          ...base,
          start: "08:50",
          items: [{ id: "custom", column: "a", start: "09:00", end: "09:30" }],
          now: "09:00",
          parseTime,
          timeAdapter,
        }}
      />,
    );
    const expectedMinutes = hasAdapterParser ? 540 : 550;
    const card = document.querySelector<HTMLElement>('.et-card[data-item="custom"]');
    expect(card?.textContent).toContain(`t${expectedMinutes}–t570`);
    expect(card?.closest(".et-row")?.querySelector('[aria-current="time"]')?.textContent).toBe(`t${expectedMinutes}`);
  });

  it("announces buffers and highlights body reservations from pinned-card hover and focus", async () => {
    await render(
      <ElasticTimetable
        {...{
          ...base,
          items: [
            {
              id: "body",
              column: "a",
              groupId: "linked",
              start: "09:00",
              end: "09:10",
              bufferBefore: 5,
              bufferAfter: 10,
            },
          ],
          pinnedTopItems: [{ id: "pinned", column: "a", groupId: "linked" }],
          onPinnedTopItemClick: vi.fn(),
        }}
      />,
    );
    const pinned = page.getByRole("button", { name: "pinned", exact: true });
    const groupLinked = () => document.querySelector('.et-card[data-item="body"]')?.getAttribute("data-group-linked");
    const accessibleText = document.querySelector('.et-card[data-item="body"] .et-sr-only')?.textContent;
    expect(accessibleText).toContain("5 minutes of buffer before");
    expect(accessibleText).toContain("10 minutes of buffer after");
    await pinned.hover();
    await expect.poll(groupLinked).toBe("true");
    await page.getByRole("columnheader", { name: "Room A" }).hover();
    await expect.poll(groupLinked).toBeNull();
    await pinned.element().focus();
    await expect.poll(groupLinked).toBe("true");
  });
});

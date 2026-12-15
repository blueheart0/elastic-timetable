import type { Meta, StoryObj } from "@storybook/react-vite";
import { Example, item, plainColumns } from "../helpers";
import { bi } from "../i18n";

/** Which rows an item occupies — docs/behavior.md P1–P7. */
const meta: Meta = {
  title: "Behavior/P - Which rows an item occupies",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          "An item belongs to the row containing its start, its end is exclusive, and parts outside the axis are clipped. Items that cannot be placed are listed under the table (`skipped`). Overnight items continue past midnight, also into the next day's column. Rules P1–P7 in [docs/behavior.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.md#which-rows-an-item-occupies).",
          "일정은 시작 시각이 속한 행에 놓이고, 끝 시각은 포함하지 않으며, 축 밖의 부분은 잘립니다. 놓을 수 없는 일정은 표 아래에 나옵니다(`skipped`). 밤을 넘기는 일정은 자정 뒤로 이어지고, 다음 날 열에도 그려집니다. 규칙 P1–P7은 [docs/behavior.ko.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.ko.md#일정이-차지하는-행)에 있습니다.",
        ),
      },
    },
  },
};
export default meta;
type Story = StoryObj;

const AB = plainColumns("A", "B");

export const P1StartRow: Story = {
  name: "P1 · Snaps into its start row",
  render: () => (
    <Example
      note={{
        en: "09:07 starts inside the 09:00 row, so the card sits in that row.",
        ko: "09:07은 09:00 행 안에서 시작하므로 카드가 그 행에 놓입니다.",
      }}
      columns={AB}
      items={[item("mid", "A", "09:07", "09:09", "09:07–09:09")]}
      start="09:00"
      end="09:30"
      step={10}
    />
  ),
};

export const P2EndExclusive: Story = {
  name: "P2 · End is exclusive",
  render: () => (
    <Example
      note={{
        en: "09:00–09:10 ends on the boundary and does not touch the 09:10 row (no bar there).",
        ko: "09:00–09:10은 경계에서 끝나므로 09:10 행에는 닿지 않습니다(막대도 없습니다).",
      }}
      columns={AB}
      items={[item("x", "A", "09:00", "09:10", "09:00–09:10"), item("y", "B", "09:00", "09:11", "09:00–09:11")]}
      start="09:00"
      end="09:30"
      step={10}
    />
  ),
};

export const P3ZeroLength: Story = {
  name: "P3 · Zero length takes one row",
  render: () => (
    <Example
      note={{
        en: "09:10–09:10 still gets a card in the 09:10 row.",
        ko: "09:10–09:10처럼 길이가 0이어도 09:10 행에 카드가 그려집니다.",
      }}
      columns={AB}
      items={[item("z", "A", "09:10", "09:10", "Reminder")]}
      start="09:00"
      end="09:30"
      step={10}
    />
  ),
};

export const P4Clipping: Story = {
  name: "P4 · Clipping and out-of-range",
  render: () => (
    <Example
      note={{
        en: "Axis 09:00–10:00. The first item starts at 08:30 (clippedStart), the second ends at 10:30 (clippedEnd), the third is entirely outside and listed in skipped.",
        ko: "축은 09:00–10:00입니다. 첫 일정은 08:30에 시작해서 앞이 잘리고(clippedStart), 두 번째는 10:30에 끝나서 뒤가 잘리며(clippedEnd), 세 번째는 완전히 밖이라 skipped에 올라갑니다.",
      }}
      columns={AB}
      items={[
        item("early", "A", "08:30", "09:20", "From 08:30"),
        item("late", "B", "09:40", "10:30", "Until 10:30"),
        item("outside", "A", "11:00", "11:30", "Outside"),
      ]}
      start="09:00"
      end="10:00"
      step={10}
      showSkipped
    />
  ),
};

export const P5UnknownColumn: Story = {
  name: "P5 · Unknown column (including a group id)",
  render: () => (
    <Example
      note={{
        en: 'An item in "Z" (no such column) and one in "Day 1" (a group, not a leaf) are skipped.',
        ko: '"Z"(없는 열)와 "Day 1"(리프가 아닌 그룹)에 넣은 일정은 건너뜁니다.',
      }}
      columns={[{ id: "Day 1", label: "Day 1", children: plainColumns("Room 1", "Room 2") }]}
      items={[
        item("ok", "Room 1", "09:00", "09:10", "Placed"),
        item("nowhere", "Z", "09:00", "09:10"),
        item("group", "Day 1", "09:00", "09:10"),
      ]}
      start="09:00"
      end="09:30"
      step={10}
      showSkipped
    />
  ),
};

export const P6PastMidnightClipped: Story = {
  name: "P6 · Overnight item on an axis ending at midnight",
  render: () => (
    <Example
      note={{
        en: '"23:30"–"00:30" runs into the next day; this axis ends at 24:00, so it is clipped (clippedEnd).',
        ko: '"23:30"–"00:30"은 다음 날로 넘어가지만 이 축은 24:00에서 끝나서 잘립니다(clippedEnd).',
      }}
      columns={plainColumns("A")}
      items={[item("night", "A", "23:30", "00:30", "Night shift")]}
      start="22:00"
      end="24:00"
      step={30}
    />
  ),
};

export const P6PastMidnightContinues: Story = {
  name: "P6 · Overnight item on an axis past midnight",
  render: () => (
    <Example
      note={{
        en: "Same item, axis 22:00–02:00: it continues into the rows after 24:00.",
        ko: "같은 일정을 22:00–02:00 축에 놓으면 24:00 뒤의 행으로 이어집니다.",
      }}
      columns={plainColumns("A")}
      items={[item("night", "A", "23:30", "00:30", "Night shift")]}
      start="22:00"
      end="02:00"
      step={30}
    />
  ),
};

const days = ["Mon", "Tue", "Wed"].map((d) => ({
  id: d,
  label: d,
  children: [
    { id: `${d}/R1`, label: "Room 1" },
    { id: `${d}/R2`, label: "Room 2" },
  ],
}));

export const P7NextDayColumn: Story = {
  name: "P7 · Carried into the next day's column",
  render: () => (
    <Example
      note={{
        en: "Mon Room 2, 22:00–02:00: the part after midnight is also drawn in Tue Room 2 (carriedOver), from Tue's axis start (00:00).",
        ko: "월요일 Room 2의 22:00–02:00에서 자정 뒤 부분은 화요일 Room 2에도 화요일 축의 시작(00:00)부터 그려집니다(carriedOver).",
      }}
      columns={days}
      items={[
        item("overnight", "Mon/R2", "22:00", "02:00", "Overnight"),
        item("tue", "Tue/R1", "01:00", "01:30", "Tue"),
      ]}
      start="00:00"
      end="24:00"
      step={60}
    />
  ),
};

export const P7NextDayColumnOff: Story = {
  name: "P7 · nextDayColumn: false",
  render: () => (
    <Example
      note={{
        en: "Same data with nextDayColumn={false}: nothing is carried over to Tue.",
        ko: "같은 데이터에 nextDayColumn={false}를 주면 화요일로 이어지지 않습니다.",
      }}
      columns={days}
      items={[item("overnight", "Mon/R2", "22:00", "02:00", "Overnight")]}
      start="00:00"
      end="24:00"
      step={60}
      nextDayColumn={false}
    />
  ),
};

import { computeLayout } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Example, item, plainColumns, Throws } from "../helpers";
import { bi } from "../i18n";

/** Rows and the time axis — docs/behavior.md R1–R4. */
const meta: Meta = {
  title: "Behavior/R - Rows and the time axis",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          "Rows have a fixed step and grow to fit their busiest cell. The row height is shared by every column, and the axis can run past midnight. Rules R1–R4 in [docs/behavior.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.md#rows-and-the-time-axis).",
          "행은 간격이 고정이고 가장 붐비는 셀에 맞춰 늘어납니다. 행 높이는 모든 열이 함께 쓰고, 축은 자정을 넘길 수 있습니다. 규칙 R1–R4는 [docs/behavior.ko.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.ko.md#행과-시간-축)에 있습니다.",
        ),
      },
    },
  },
};
export default meta;
type Story = StoryObj;

export const R1FixedStep: Story = {
  name: "R1 · Fixed step (short last row)",
  render: () => (
    <Example
      note={{
        en: "09:00–10:25 in 30-minute rows: the last row (10:00) only covers 25 minutes.",
        ko: "09:00–10:25를 30분 행으로 나누면 마지막 행(10:00)은 25분만 덮습니다.",
      }}
      columns={plainColumns("A")}
      items={[item("a", "A", "10:00", "10:25", "10:00–10:25")]}
      start="09:00"
      end="10:25"
      step={30}
    />
  ),
};

export const R2ElasticHeight: Story = {
  name: "R2 · Elastic height shared by the row",
  render: () => (
    <Example
      note={{
        en: "Three bookings at 09:00 in column A make the 09:00 row three lines tall in every column, so B and C stay aligned.",
        ko: "A열에 09:00 예약이 세 개 있으면 09:00 행이 모든 열에서 세 줄 높이가 되어 B와 C도 같은 위치에 맞춰집니다.",
      }}
      columns={plainColumns("A", "B", "C")}
      items={[
        item("a1", "A", "09:00", "09:10", "Kim"),
        item("a2", "A", "09:00", "09:10", "Lee"),
        item("a3", "A", "09:05", "09:10", "Park"),
        item("b1", "B", "09:00", "09:10", "Choi"),
        item("c1", "C", "09:10", "09:20", "Jung"),
      ]}
      start="09:00"
      end="09:40"
      step={10}
    />
  ),
};

export const R3MinLinesZero: Story = {
  name: "R3 · minLines: 0 collapses empty rows",
  render: () => (
    <div style={{ display: "grid", gap: "1.5rem" }}>
      <Example
        note={{
          en: "minLines 1 (default): empty rows keep one line.",
          ko: "minLines 1(기본값)이면 빈 행도 한 줄을 유지합니다.",
        }}
        columns={plainColumns("A", "B")}
        items={[item("a", "A", "09:00", "09:10"), item("b", "B", "09:40", "09:50")]}
        start="09:00"
        end="10:00"
        step={10}
      />
      <Example
        note={{ en: "minLines 0: rows without cards collapse.", ko: "minLines 0이면 카드가 없는 행이 접힙니다." }}
        columns={plainColumns("A", "B")}
        items={[item("a", "A", "09:00", "09:10"), item("b", "B", "09:40", "09:50")]}
        start="09:00"
        end="10:00"
        step={10}
        minLines={0}
      />
    </div>
  ),
};

export const R4PastMidnightString: Story = {
  name: "R4 · Axis past midnight (string)",
  render: () => (
    <Example
      note={{
        en: 'start "22:00", end "02:00": the axis runs into the next day, and "00:30" is placed after midnight.',
        ko: 'start "22:00", end "02:00"이면 축이 다음 날로 이어지고 "00:30"은 자정 뒤에 놓입니다.',
      }}
      columns={plainColumns("Bar", "Kitchen")}
      items={[
        item("late", "Bar", "23:00", "23:30", "Last order"),
        item("after", "Kitchen", "00:30", "01:00", "Clean-up"),
      ]}
      start="22:00"
      end="02:00"
      step={30}
    />
  ),
};

export const R4PastMidnightNumeric: Story = {
  name: "R4 · Axis past midnight (numeric minutes)",
  render: () => (
    <Example
      note={{
        en: "start 1320 (22:00), end 1560 (02:00 next day). Labels wrap to 00:00, 01:00.",
        ko: "start 1320(22:00), end 1560(다음 날 02:00)입니다. 라벨은 00:00, 01:00으로 이어집니다.",
      }}
      columns={plainColumns("A")}
      items={[item("n", "A", 1410, 1470, "23:30–00:30")]}
      start={1320}
      end={1560}
      step={30}
    />
  ),
};

export const R4EqualEndRejected: Story = {
  name: "R4 · end equal to start is rejected",
  render: () => (
    <Throws
      note={{ en: 'start "09:00", end "09:00" throws.', ko: 'start "09:00", end "09:00"은 에러를 던집니다.' }}
      fn={() => computeLayout([], plainColumns("A"), { start: "09:00", end: "09:00", step: 10 })}
    />
  ),
};

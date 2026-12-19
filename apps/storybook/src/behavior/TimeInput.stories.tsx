import { computeLayout } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Example, item, plainColumns, Throws } from "../helpers";
import { bi } from "../i18n";

/** Time input and input validation — docs/behavior.md T1–T3, I1–I2. */
const meta: Meta = {
  title: "Behavior/T, I - Time input and validation",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          "Every time form is reduced to minutes since 00:00 (the date comes from the column). Malformed times, duplicate item ids and non-finite `order` throw; these stories show the error message. Rules T1–T3 and I1–I2 in [docs/behavior.md](https://blueheart0.github.io/elastic-timetable/docs/behavior#time-input-and-validation-t1-t3-i1-i2).",
          "어떤 형식의 시각이든 00:00 기준 분으로 변환됩니다(날짜는 열이 결정합니다). 형식이 잘못된 시각, 중복된 일정 ID, 유한하지 않은 `order`는 오류를 던지며 이 스토리는 해당 오류 메시지를 보여 줍니다. 규칙 T1–T3과 I1–I2는 [docs/behavior.ko.md](https://blueheart0.github.io/elastic-timetable/ko/docs/behavior#시간-입력과-검증-t1-t3-i1-i2)에 있습니다.",
        ),
      },
    },
  },
};
export default meta;
type Story = StoryObj;

const cols = plainColumns("A");
const axis = { start: "09:00", end: "10:00", step: 10 } as const;

export const T1AcceptedForms: Story = {
  name: "T1/T2 · Every accepted form",
  render: () => (
    <Example
      note={{
        en: "Minutes, HH:mm, HH:mm:ss (seconds become a fraction), ISO date-time with offset, Date and {hour, minute}. Only the time of day is used.",
        ko: "분 단위 숫자, HH:mm, HH:mm:ss(초는 소수로 바뀝니다), 오프셋이 붙은 ISO 날짜시간, Date, {hour, minute}를 받습니다. 시각 부분만 씁니다.",
      }}
      columns={plainColumns("min", "HH:mm", "HH:mm:ss", "ISO", "Date", "{hour}")}
      items={[
        item("a", "min", 540, 560, "540–560"),
        item("b", "HH:mm", "09:10", "09:30", '"09:10"'),
        item("c", "HH:mm:ss", "09:20:30", "09:40", '"09:20:30"'),
        item("d", "ISO", "2026-12-01T09:30+09:00", "2026-12-01T09:50+09:00", "ISO 09:30"),
        item("e", "Date", new Date(2026, 11, 1, 9, 40), new Date(2026, 11, 1, 9, 50), "Date 09:40"),
        item("f", "{hour}", { hour: 9, minute: 50 }, { hour: 10, minute: 0 }, "{9, 50}"),
      ]}
      {...axis}
    />
  ),
};

export const T3Malformed: Story = {
  name: 'T3 · "25:99" throws',
  render: () => <Throws fn={() => computeLayout([item("x", "A", "25:99", "26:00")], cols, axis)} />,
};

export const T3TrailingText: Story = {
  name: 'T3 · "9:30abc" throws',
  render: () => <Throws fn={() => computeLayout([item("x", "A", "9:30abc", "10:00")], cols, axis)} />,
};

export const I1DuplicateItemIds: Story = {
  name: "I1 · Duplicate item ids throw",
  render: () => (
    <Throws
      fn={() => computeLayout([item("x", "A", "09:00", "09:10"), item("x", "A", "09:10", "09:20")], cols, axis)}
    />
  ),
};

export const I2NonFiniteOrder: Story = {
  name: "I2 · NaN order throws",
  render: () => <Throws fn={() => computeLayout([item("x", "A", "09:00", "09:10", "x", Number.NaN)], cols, axis)} />,
};

import type { Meta, StoryObj } from "@storybook/react-vite";
import { Example, item, plainColumns } from "../helpers";
import { bi } from "../i18n";

/** Items that cover several rows — docs/behavior.md M1–M3. */
const meta: Meta = {
  title: "Behavior/M - Items that cover several rows",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          '`mode="start"` shows one card and a duration bar; bars share lanes. `mode="repeat"` shows the card in every row. Rules M1–M3 in [docs/behavior.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.md#items-that-cover-several-rows).',
          '`mode="start"`는 카드 하나와 길이를 나타내는 막대를 그리고, 막대는 레인을 나눠 씁니다. `mode="repeat"`는 걸친 모든 행에 카드를 그립니다. 규칙 M1–M3은 [docs/behavior.ko.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.ko.md#여러-행에-걸친-일정)에 있습니다.',
        ),
      },
    },
  },
};
export default meta;
type Story = StoryObj;

const items = [
  item("long", "A", "09:00", "09:50", "Long session"),
  item("mid", "A", "09:10", "09:30", "Overlaps"),
  item("third", "A", "09:20", "10:00", "Third"),
  item("b", "B", "09:10", "09:20", "One row"),
];

export const M1StartMode: Story = {
  name: "M1 · Start mode: one card and a bar",
  render: () => (
    <Example
      note={{
        en: 'mode "start" (default): each long item has one card in its start row and a bar alongside the rows it covers. Only the start row grows.',
        ko: 'mode "start"(기본값)는 긴 일정마다 시작 행에 카드 하나를 그리고, 걸친 행 옆에 막대를 그립니다. 커지는 것은 시작 행뿐입니다.',
      }}
      columns={plainColumns("A", "B")}
      items={items}
      start="09:00"
      end="10:00"
      step={10}
    />
  ),
};

export const M2BarLanes: Story = {
  name: "M2 · Bar lanes",
  render: () => (
    <Example
      note={{
        en: '"Long session", "Overlaps" and "Third" overlap, so column A needs three bar lanes. "Next" starts at 09:50 when "Long session" has ended and takes the first lane again.',
        ko: '"Long session", "Overlaps", "Third"가 겹쳐서 A열에는 막대 레인이 세 개 필요합니다. "Next"는 "Long session"이 끝난 09:50에 시작하므로 첫 번째 레인을 다시 씁니다.',
      }}
      columns={plainColumns("A", "B")}
      items={[...items, item("next", "A", "09:50", "10:10", "Next")]}
      start="09:00"
      end="10:20"
      step={10}
    />
  ),
};

export const M3RepeatMode: Story = {
  name: "M3 · Repeat mode: a card in every row",
  render: () => (
    <Example
      note={{
        en: 'mode "repeat": a card in every row the item covers, and each of those rows grows. No bars.',
        ko: 'mode "repeat"는 일정이 걸친 모든 행에 카드를 그리고, 그 행들이 각각 커집니다. 막대는 없습니다.',
      }}
      columns={plainColumns("A", "B")}
      items={items}
      start="09:00"
      end="10:00"
      step={10}
      mode="repeat"
    />
  ),
};

import type { Meta, StoryObj } from "@storybook/react-vite";
import { Example, item, plainColumns } from "../helpers";
import { bi } from "../i18n";

/** Stacking inside a cell — docs/behavior.md S1–S4. */
const meta: Meta = {
  title: "Behavior/S - Stacking inside a cell",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          "Cards in the same cell are stacked full width, one per line, ordered by `order` and then input order. They never sit side by side. Rules S1–S4 in [docs/behavior.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.md#stacking-inside-a-cell) (S3, line numbering without gaps, is covered by unit tests).",
          "같은 셀의 카드는 한 줄에 하나씩 가로 전체로 쌓이고, `order`와 입력 순서대로 정렬됩니다. 나란히 놓이는 일은 없습니다. 규칙 S1–S4는 [docs/behavior.ko.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/behavior.ko.md#셀-안에서-쌓기)에 있습니다(줄 번호에 빈 칸이 없어야 한다는 S3는 단위 테스트가 확인합니다).",
        ),
      },
    },
  },
};
export default meta;
type Story = StoryObj;

export const S1FullWidth: Story = {
  name: "S1 · Full width, never side by side",
  render: () => (
    <Example
      note={{
        en: "Four overlapping bookings in one cell: each takes a full-width line. Nothing gets narrower.",
        ko: "한 셀에 겹치는 예약 네 개가 각자 가로 전체 한 줄씩을 차지합니다. 폭이 줄어드는 카드는 없습니다.",
      }}
      columns={plainColumns("A", "B")}
      items={["Kim", "Lee", "Park", "Choi"].map((n, i) => item(`s${i}`, "A", "09:00", "09:10", n))}
      start="09:00"
      end="09:30"
      step={10}
    />
  ),
};

export const S2Order: Story = {
  name: "S2 · Stacking order",
  render: () => (
    <Example
      note={{
        en: "Input order: no-order-1, order 5, order 1, no-order-2, order 1 (second). Shown: order 1, order 1 (second), order 5, no-order-1, no-order-2.",
        ko: "입력 순서는 no-order-1, order 5, order 1, no-order-2, order 1 (second)입니다. 화면에는 order 1, order 1 (second), order 5, no-order-1, no-order-2 순서로 나옵니다.",
      }}
      columns={plainColumns("A")}
      items={[
        item("n1", "A", "09:00", "09:10", "no-order-1"),
        item("o5", "A", "09:00", "09:10", "order 5", 5),
        item("o1", "A", "09:00", "09:10", "order 1", 1),
        item("n2", "A", "09:00", "09:10", "no-order-2"),
        item("o1b", "A", "09:00", "09:10", "order 1 (second)", 1),
      ]}
      start="09:00"
      end="09:20"
      step={10}
    />
  ),
};

export const S4RepeatRepacks: Story = {
  name: "S4 · Repeat mode re-packs lines per row",
  render: () => (
    <Example
      note={{
        en: 'mode "repeat": "Long" is on line 2 at 09:00 (after Short 1) but moves up to line 1 at 09:10 once Short 1 has ended. Rows stay compact.',
        ko: 'mode "repeat"에서 "Long"은 09:00에는 Short 1 다음인 2번 줄이지만, Short 1이 끝난 09:10에는 1번 줄로 올라옵니다. 행이 필요 이상으로 커지지 않습니다.',
      }}
      columns={plainColumns("A")}
      items={[item("short", "A", "09:00", "09:10", "Short 1", 1), item("long", "A", "09:00", "09:30", "Long", 2)]}
      start="09:00"
      end="09:40"
      step={10}
      mode="repeat"
    />
  ),
};

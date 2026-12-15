import { ElasticTimetable, type ElasticTimetableProps, formatMinutes } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { timetableArgTypes } from "./argTypes";
import { bi } from "./i18n";
import { type Booking, studioBookings, studioColumns, weekBookings, weekColumns } from "./samples";

/**
 * The React component. Change props in the **Controls** panel; click handlers are logged in the **Actions** panel.
 * Every prop is described in the table below.
 */
const meta = {
  title: "ElasticTimetable",
  component: ElasticTimetable<Booking>,
  tags: ["autodocs"],
  argTypes: timetableArgTypes,
  args: {
    items: studioBookings,
    columns: studioColumns,
    start: "09:00",
    end: "10:20",
    step: 10,
    mode: "start",
    minLines: 1,
    now: "09:23",
    virtualize: "auto",
    virtualizeThreshold: 1500,
    findInPage: true,
    "aria-label": "Studio bookings",
  },
  parameters: {
    docs: {
      description: {
        component: bi(
          'Rows have a fixed step. When several items fall into the same row, the row grows in every column and the cards are stacked full width, in `order`. Items that cover several rows get a card in their start row and a duration bar (`mode="start"`), or a card in every row (`mode="repeat"`).',
          '행은 간격이 고정입니다. 일정 여러 개가 같은 행에 들어가면 그 행은 모든 열에서 함께 늘어나고, 카드는 `order` 순서대로 가로 전체로 쌓입니다. 여러 행에 걸치는 일정은 시작 행에 카드를 그리고 길이를 나타내는 막대를 붙이거나(`mode="start"`), 걸친 모든 행에 카드를 그립니다(`mode="repeat"`).',
        ),
      },
    },
  },
} satisfies Meta<ElasticTimetableProps<Booking>>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Basic: Story = {
  parameters: {
    docs: {
      description: {
        story: bi(
          "Three bookings start in the 09:00 row of Studio A, so that row is three lines tall in every column. Long sessions (Kim, Lee, Kang) show a bar beside the rows they cover. The row containing `now` is highlighted.",
          "Studio A의 09:00 행에 예약 세 개가 시작하므로 그 행은 모든 열에서 세 줄 높이입니다. 긴 세션(Kim, Lee, Kang)은 걸친 행 옆에 막대가 붙습니다. `now`가 들어 있는 행은 강조됩니다.",
        ),
      },
    },
  },
};

export const RepeatMode: Story = {
  name: 'mode="repeat"',
  args: { mode: "repeat" },
  parameters: {
    docs: {
      description: {
        story: bi(
          "The same data with the card repeated in every row an item covers, instead of a bar.",
          "같은 데이터에서 막대 대신 일정이 걸친 모든 행에 카드를 반복해서 그립니다.",
        ),
      },
    },
  },
};

export const NestedColumns: Story = {
  name: "Nested columns (day × room)",
  args: { items: weekBookings, columns: weekColumns, end: "10:00", now: null },
  parameters: {
    docs: {
      description: {
        story: bi(
          'Columns with `children` are groups. Items use leaf ids such as `"Tue 12/15/b"`. Rows still grow across every day at once, so times stay aligned.',
          '`children`이 있는 열은 그룹입니다. 일정은 `"Tue 12/15/b"` 같은 리프 id를 씁니다. 행은 여전히 모든 날짜에서 함께 늘어나므로 시간이 맞춰집니다.',
        ),
      },
    },
  },
};

export const CustomRendering: Story = {
  name: "Custom rendering",
  args: {
    mode: "repeat",
    renderItem: ({ item, placement }) => (
      <span>
        <strong>{item.customer}</strong> {item.service}
        {placement.isFirst ? "" : " (cont.)"}
      </span>
    ),
    renderTime: (row) =>
      row.start % 30 === 0 ? <strong>{formatMinutes(row.start)}</strong> : formatMinutes(row.start),
    renderColumnHeader: (cell) => <span title={cell.id}>{cell.label.toUpperCase()}</span>,
  },
  parameters: {
    docs: {
      description: {
        story: bi(
          "`renderItem`, `renderTime` and `renderColumnHeader` replace the content of cards, time labels and header cells. Here cards show the customer in bold and mark repeated cards (`placement.isFirst`), and half-hour labels are bold. Layout does not change: rows are still measured in lines.",
          "`renderItem`, `renderTime`, `renderColumnHeader`는 카드, 시간 라벨, 머리글 셀의 내용을 바꿉니다. 여기서는 카드에 고객 이름을 굵게 보여 주고 반복된 카드를 표시하며(`placement.isFirst`), 30분 단위 라벨을 굵게 합니다. 배치는 달라지지 않아서 행은 여전히 줄 수로 계산됩니다.",
        ),
      },
    },
  },
};

export const Clickable: Story = {
  args: { onItemClick: fn(), onCellClick: fn() },
  parameters: {
    docs: {
      description: {
        story: bi(
          "With `onItemClick` / `onCellClick`, cards and the empty part of each cell become buttons: Tab moves between them, Enter or Space activates. Calls appear in the Actions panel.",
          "`onItemClick` / `onCellClick`을 주면 카드와 각 셀의 빈 부분이 버튼이 됩니다. Tab으로 옮겨 다니고 Enter나 Space로 누릅니다. 호출은 Actions 패널에 나옵니다.",
        ),
      },
    },
  },
};

export const MinLinesZero: Story = {
  name: "minLines={0}",
  args: { minLines: 0, end: "12:00" },
  parameters: {
    docs: {
      description: {
        story: bi(
          "Empty rows collapse to their time label, so a sparse afternoon takes little space.",
          "빈 행은 시간 라벨만 남기고 접히므로 일정이 드문 오후도 자리를 거의 차지하지 않습니다.",
        ),
      },
    },
  },
};

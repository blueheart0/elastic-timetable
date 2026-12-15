import { ElasticTimetable, type ElasticTimetableProps, formatMinutes } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { timetableArgTypes } from "./argTypes";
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
        component:
          'Rows have a fixed step. When several items fall into the same row, the row grows in every column and the cards are stacked full width, in `order`. Items that cover several rows get a card in their start row and a duration bar (`mode="start"`), or a card in every row (`mode="repeat"`).',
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
        story:
          "Three bookings start in the 09:00 row of Studio A, so that row is three lines tall in every column. Long sessions (Kim, Lee, Kang) show a bar beside the rows they cover. The row containing `now` is highlighted.",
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
        story: "The same data with the card repeated in every row an item covers, instead of a bar.",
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
        story:
          'Columns with `children` are groups. Items use leaf ids such as `"Tue 12/15/b"`. Rows still grow across every day at once, so times stay aligned.',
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
        story:
          "`renderItem`, `renderTime` and `renderColumnHeader` replace the content of cards, time labels and header cells. Here cards show the customer in bold and mark repeated cards (`placement.isFirst`), and half-hour labels are bold. Layout does not change: rows are still measured in lines.",
      },
    },
  },
};

export const Clickable: Story = {
  args: { onItemClick: fn(), onCellClick: fn() },
  parameters: {
    docs: {
      description: {
        story:
          "With `onItemClick` / `onCellClick`, cards and the empty part of each cell become buttons: Tab moves between them, Enter or Space activates. Calls appear in the Actions panel.",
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
        story: "Empty rows collapse to their time label, so a sparse afternoon takes little space.",
      },
    },
  },
};

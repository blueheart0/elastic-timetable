import type { Meta, StoryObj } from "@storybook/react-vite";
import { dayRoomColumns, leafIds, makeBookings, roomColumns } from "./data";
import { Example } from "./helpers";

interface Args {
  readonly columnLayout: "rooms" | "days × rooms";
  readonly perColumn: number;
  readonly step: number;
  readonly mode: "start" | "repeat";
  readonly minLines: number;
  readonly virtualize: "auto" | "on" | "off";
  readonly findInPage: boolean;
  readonly wrap: boolean;
}

/** Try the options together. */
const meta: Meta<Args> = {
  title: "Playground",
  args: {
    columnLayout: "rooms",
    perColumn: 20,
    step: 10,
    mode: "start",
    minLines: 1,
    virtualize: "auto",
    findInPage: true,
    wrap: false,
  },
  argTypes: {
    columnLayout: { control: "inline-radio", options: ["rooms", "days × rooms"] },
    perColumn: { control: { type: "range", min: 1, max: 200 } },
    step: { control: "select", options: [5, 10, 15, 30, 60] },
    mode: { control: "inline-radio", options: ["start", "repeat"] },
    minLines: { control: { type: "number", min: 0, max: 4 } },
    virtualize: { control: "inline-radio", options: ["auto", "on", "off"] },
  },
};
export default meta;

export const Playground: StoryObj<Args> = {
  render: (args) => {
    const columns = args.columnLayout === "rooms" ? roomColumns(5) : dayRoomColumns(3, 3);
    const items = makeBookings(leafIds(columns), {
      from: 9 * 60,
      to: 18 * 60,
      perColumn: args.perColumn,
      longTitles: args.wrap,
    });
    return (
      <div className={args.wrap ? "sb-wrap" : undefined}>
        <Example
          columns={columns}
          items={items}
          start="09:00"
          end="18:00"
          step={args.step}
          mode={args.mode}
          minLines={args.minLines}
          virtualize={args.virtualize === "auto" ? "auto" : args.virtualize === "on"}
          findInPage={args.findInPage}
          now="11:23"
          frameHeight={560}
        />
      </div>
    );
  },
};

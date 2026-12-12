import type { Meta, StoryObj } from "@storybook/react-vite";
import { dayRoomColumns, leafIds, makeBookings, NEEDLE } from "../data";
import { Example, SearchWord, type TitledItem } from "../helpers";

/**
 * Find in page (Ctrl+F / Cmd+F) on virtualized tables. Open a story in its own tab ("Open canvas in new tab")
 * so the find bar searches the table, then search for the word in the note.
 */
const meta: Meta = { title: "Large tables/Find in page" };
export default meta;
type Story = StoryObj;

const DAY = { start: "00:00", end: "24:00", step: 5 } as const;
const columns = dayRoomColumns(7, 6);
const ids = leafIds(columns);

interface Booking extends TitledItem {
  readonly guest: string;
}

/** A unique item far away from the first screen: last day, last room, 23:30. */
const target: TitledItem = {
  id: "target",
  column: "day-7/room-6",
  start: "23:30",
  end: "23:45",
  title: `${NEEDLE} Night check`,
};
const base = makeBookings(ids, { from: 0, to: 1440, perColumn: 40, seed: 5 });
const items = [...base, target];

export const FarAwayItem: Story = {
  name: "Far-away item (default getItemText)",
  render: () => (
    <Example
      note={
        <>
          Search for <SearchWord text={NEEDLE} />. It is in Day 7 / Room 6 at 23:30, far outside the first screen, so it
          is not rendered at first. The browser should reveal it, scroll there both ways, and show the real card.
        </>
      }
      columns={columns}
      items={items}
      {...DAY}
      frameHeight={520}
    />
  ),
};

const guests: Booking[] = items.map((it, i) => ({ ...it, guest: it.id === "target" ? "Guest Quokka" : `Guest ${i}` }));

export const CustomItemText: Story = {
  name: "getItemText (search a field that is not the title)",
  render: () => (
    <Example<Booking>
      note={
        <>
          Cards show the guest name, and getItemText returns it too. Search for <SearchWord text="Quokka" />.
        </>
      }
      columns={columns}
      items={guests}
      {...DAY}
      frameHeight={520}
      renderItem={({ item }) => item.guest}
      getItemText={(item) => item.guest}
    />
  ),
};

export const WrappingCards: Story = {
  name: "Far-away item with wrapping cards",
  render: () => (
    <div className="sb-wrap">
      <Example
        note={
          <>
            Same as the first story with long, wrapping titles. Search for <SearchWord text={NEEDLE} />.
          </>
        }
        columns={columns}
        items={[...makeBookings(ids, { from: 0, to: 1440, perColumn: 40, seed: 5, longTitles: true }), target]}
        {...DAY}
        frameHeight={520}
      />
    </div>
  ),
};

export const Disabled: Story = {
  name: "findInPage={false}",
  render: () => (
    <Example
      note={
        <>
          With findInPage off, <SearchWord text={NEEDLE} /> is not found until its row and column are scrolled into
          view.
        </>
      }
      columns={columns}
      items={items}
      {...DAY}
      frameHeight={520}
      findInPage={false}
    />
  ),
};

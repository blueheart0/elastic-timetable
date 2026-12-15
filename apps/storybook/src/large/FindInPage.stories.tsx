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
      note={{
        en: (
          <>
            Search for <SearchWord text={NEEDLE} />. It is in Day 7 / Room 6 at 23:30, far outside the first screen, so
            it is not rendered at first. The browser should reveal it, scroll there both ways, and show the real card.
          </>
        ),
        ko: (
          <>
            <SearchWord text={NEEDLE} />를 찾아 보세요. Day 7 / Room 6의 23:30에 있어서 첫 화면에서 한참 떨어져 있고,
            처음에는 그려지지 않은 상태입니다. 브라우저가 이 일정을 드러내고 가로와 세로로 스크롤해서 진짜 카드를 보여
            주면 정상입니다.
          </>
        ),
      }}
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
      note={{
        en: (
          <>
            Cards show the guest name, and getItemText returns it too. Search for <SearchWord text="Quokka" />.
          </>
        ),
        ko: (
          <>
            카드에는 손님 이름이 나오고 getItemText도 같은 이름을 돌려줍니다. <SearchWord text="Quokka" />를 찾아
            보세요.
          </>
        ),
      }}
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
        note={{
          en: (
            <>
              Same as the first story with long, wrapping titles. Search for <SearchWord text={NEEDLE} />.
            </>
          ),
          ko: (
            <>
              첫 번째 스토리와 같지만 제목이 길어서 줄바꿈이 생깁니다. <SearchWord text={NEEDLE} />를 찾아 보세요.
            </>
          ),
        }}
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
      note={{
        en: (
          <>
            With findInPage off, <SearchWord text={NEEDLE} /> is not found until its row and column are scrolled into
            view.
          </>
        ),
        ko: (
          <>
            findInPage를 끄면 <SearchWord text={NEEDLE} />는 그 행과 열이 화면에 들어올 때까지 검색되지 않습니다.
          </>
        ),
      }}
      columns={columns}
      items={items}
      {...DAY}
      frameHeight={520}
      findInPage={false}
    />
  ),
};

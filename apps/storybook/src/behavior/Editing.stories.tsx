import type { ItemChangeEvent } from "@blueheart0/elastic-timetable-react";
import { formatMinutes } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Example, item, plainColumns, type TitledItem } from "../helpers";
import { bi } from "../i18n";

/** Moving and resizing items — docs/api.md, "Moving and resizing items". */
const meta: Meta = {
  title: "Behavior/E - Moving and resizing",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          "`onItemMove` lets people drag a card, `onItemResize` adds a handle at the bottom of its last card. The table never changes `items`: it reports the new `column`, `start` and `end` and your state applies them. Space, arrow keys and Enter do the same from the keyboard. See [docs/api.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/api.md#moving-and-resizing-items).",
          "`onItemMove`를 주면 카드를 끌 수 있고, `onItemResize`를 주면 마지막 카드 아래에 핸들이 생깁니다. 표는 `items`를 바꾸지 않고 새 `column`, `start`, `end`만 알려 주며, 상태에 반영하는 일은 사용자가 합니다. 키보드에서는 Space, 방향키, Enter로 같은 일을 할 수 있습니다. [docs/api.ko.md](https://github.com/blueheart0/elastic-timetable/blob/main/docs/api.ko.md#항목-옮기기와-길이-바꾸기)를 보세요.",
        ),
      },
    },
  },
};
export default meta;
type Story = StoryObj;

const apply = (list: TitledItem[], e: ItemChangeEvent<TitledItem>): TitledItem[] =>
  list.map((x) => (x.id === e.item.id ? { ...x, column: e.column, start: e.start, end: e.end } : x));
const describe = (e: ItemChangeEvent<TitledItem>) =>
  `${e.kind}: ${e.item.title} → ${e.column} ${formatMinutes(e.start)}–${formatMinutes(e.end)} (${e.via})`;

const initial = [
  item("talk", "A", "09:30", "10:30", "Talk"),
  item("break", "B", "10:00", "10:30", "Break"),
  item("night", "A", "23:00", "01:00", "Late show"),
];

function Movable({ mode }: { readonly mode: "start" | "repeat" }) {
  const [items, setItems] = useState(initial.slice(0, 2));
  const [log, setLog] = useState("—");
  const change = (e: ItemChangeEvent<TitledItem>) => {
    setItems((list) => apply(list, e));
    setLog(describe(e));
  };
  return (
    <Example<TitledItem>
      note={{
        en: "Drag a card to another cell, or pull the handle at the bottom of a card to change its end. Keyboard: focus a card, Space to pick up, arrow keys, Enter to drop, Escape to cancel, Shift+Space to resize.",
        ko: "카드를 다른 칸으로 끌거나 카드 아래의 핸들을 끌어 끝 시각을 바꿉니다. 키보드는 카드에 포커스를 두고 Space로 집고, 방향키로 옮기고, Enter로 놓고, Escape로 취소하고, Shift+Space로 길이를 바꿉니다.",
      }}
      columns={plainColumns("A", "B", "C")}
      items={items}
      start="09:00"
      end="13:00"
      step={30}
      mode={mode}
      aria-label="Movable timetable"
      onItemMove={change}
      onItemResize={change}
      footer={log}
    />
  );
}

export const E1Move: Story = {
  name: "E1 · Drag to move, handle to resize",
  render: () => <Movable mode="start" />,
};

export const E2Repeat: Story = {
  name: "E2 · Repeat mode: the handle is on the last card",
  render: () => <Movable mode="repeat" />,
};

function Guarded() {
  const [items, setItems] = useState([
    item("talk", "A", "09:00", "10:00", "Talk"),
    item("locked", "B", "09:30", "10:30", "Locked"),
  ]);
  return (
    <Example<TitledItem>
      note={{
        en: 'Column C is closed: dragging there shows a red preview and dropping does nothing (canDropItem). "Locked" cannot be moved or resized (canDragItem).',
        ko: 'C열은 닫혀 있습니다. 거기로 끌면 빨간 미리보기가 나오고 놓아도 아무 일도 일어나지 않습니다(canDropItem). "Locked"는 옮기거나 길이를 바꿀 수 없습니다(canDragItem).',
      }}
      columns={plainColumns("A", "B", "C")}
      items={items}
      start="09:00"
      end="12:00"
      step={30}
      onItemMove={(e) => setItems((list) => apply(list, e))}
      onItemResize={(e) => setItems((list) => apply(list, e))}
      canDropItem={(e) => e.column !== "C"}
      canDragItem={(it) => it.id !== "locked"}
    />
  );
}

export const E3CanDrop: Story = {
  name: "E3 · Refusing targets and locking items",
  render: () => <Guarded />,
};

function Overnight() {
  const [items, setItems] = useState(initial.slice(2));
  const [log, setLog] = useState("—");
  const change = (e: ItemChangeEvent<TitledItem>) => {
    setItems((list) => apply(list, e));
    setLog(describe(e));
  };
  return (
    <Example<TitledItem>
      note={{
        en: "An overnight item continues in the next day's column. The first part moves and resizes; the part after midnight (Day 2) has a handle of its own that changes the end, but cannot be moved.",
        ko: "밤을 넘기는 일정은 다음 날 열에서 이어집니다. 앞부분은 옮기고 길이를 바꿀 수 있고, 자정 뒤 조각(Day 2)은 자기 핸들로 끝 시각만 바꿀 수 있으며 옮길 수는 없습니다.",
      }}
      columns={[
        { id: "d1", label: "Day 1", children: [{ id: "A", label: "Room" }] },
        { id: "d2", label: "Day 2", children: [{ id: "B", label: "Room" }] },
      ]}
      items={items}
      start="00:00"
      end="24:00"
      step={60}
      nextDayColumn={(id) => (id === "A" ? "B" : undefined)}
      onItemMove={change}
      onItemResize={change}
      footer={log}
    />
  );
}

export const E4Overnight: Story = {
  name: "E4 · Overnight items",
  render: () => <Overnight />,
};

function WithMenu() {
  const [items] = useState(initial.slice(0, 2));
  const [menu, setMenu] = useState<{ title: string; x: number; y: number } | null>(null);
  const [log, setLog] = useState("—");
  return (
    <Example<TitledItem>
      note={{
        en: "Click an item to run your own code (a modal, for example); right click, the ContextMenu key or Shift+F10 opens your own menu at the pointer or at the card. The info argument has the card to anchor to.",
        ko: "항목을 클릭하면 직접 만든 코드(예를 들어 모달)가 실행되고, 오른쪽 클릭이나 ContextMenu 키, Shift+F10은 포인터나 카드 위치에 직접 만든 메뉴를 엽니다. info 인자에 붙일 카드가 들어 있습니다.",
      }}
      columns={plainColumns("A", "B")}
      items={items}
      start="09:00"
      end="12:00"
      step={30}
      onItemClick={(it, _p, info) => setLog(`click: ${it.title} (${info.via})`)}
      onItemContextMenu={(it, _p, info) => {
        const box = info.anchor.getBoundingClientRect();
        setMenu({ title: it.title, x: info.point?.x ?? box.left, y: info.point?.y ?? box.bottom });
      }}
      footer={
        <>
          {log}
          {menu && (
            <div
              role="menu"
              style={{
                position: "fixed",
                left: menu.x,
                top: menu.y,
                background: "Canvas",
                border: "1px solid",
                padding: 4,
              }}
            >
              <button type="button" role="menuitem" onClick={() => setMenu(null)}>
                {menu.title}: Edit
              </button>
              <button type="button" role="menuitem" onClick={() => setMenu(null)}>
                {menu.title}: Delete
              </button>
            </div>
          )}
        </>
      }
    />
  );
}

export const E5Menu: Story = {
  name: "E5 · Click and context menu",
  render: () => <WithMenu />,
};

<script lang="ts">
  import {
    applyColumnReorder,
    applyColumnResize,
    applyItemReorder,
    applyItemsMove,
    applyPinnedTopMove,
    type BackgroundRange,
    type BatchItemMoveEvent,
    type CardPlacement,
    type CellInfo,
    type CollapsedRangeSummary,
    type ColumnDef,
    type ColumnHeaderMeta,
    type ElasticTimetableHandle,
    type ExternalDropEvent,
    findOverlappingItems,
    type HeaderActionInfo,
    type HeaderCell,
    type ItemActionInfo,
    type ItemChangeEvent,
    type ItemReorderEvent,
    jaMessages,
    koMessages,
    type MoveToPinnedTopEvent,
    type PinnedTopItem,
    type PinnedTopMoveEvent,
    type RangeSelectEvent,
    type RenderPinnedTopItemContext,
    type Row,
    type ScheduleFromPinnedTopEvent,
    type SelectionChangeEvent,
    type TimetableItem,
  } from "@blueheart0/elastic-timetable";
  import ElasticTimetable from "./ElasticTimetable.svelte";
  import type { ElasticTimetableProps } from "./types.js";

  interface Booking extends TimetableItem {
    readonly title: string;
  }

  interface QueueItem extends PinnedTopItem {
    readonly title: string;
  }

  let {
    mode = "slots",
    timetable,
    onHandle,
    onRangeSelect,
    onExternalDrop,
    onItemClick,
    onItemDoubleClick,
    onItemHover,
    onCellClick,
    onCellDoubleClick,
    onHeaderClick,
    onItemContextMenu,
    onCollapsedRangeToggle,
    onSelectionChange,
    onItemsMove,
  }: {
    timetable?: ElasticTimetableProps<TimetableItem>;
    mode?:
      | "slots"
      | "interactive"
      | "virtual"
      | "a11y"
      | "guards"
      | "overnight"
      | "reorder"
      | "a2"
      | "a2-slot"
      | "pinned"
      | "pinned-slot"
      | "pinned-readonly"
      | "ranges"
      | "selection"
      | "pinned-columns"
      | "column-edit"
      | "a11y-messages"
      | "a11y-messages-ja";
    onHandle?: (handle: ElasticTimetableHandle | undefined) => void;
    onRangeSelect?: (event: RangeSelectEvent) => void;
    onExternalDrop?: (event: ExternalDropEvent) => void;
    onItemClick?: () => void;
    onItemDoubleClick?: (item: TimetableItem, placement: CardPlacement, info: ItemActionInfo) => void;
    onItemHover?: (item: TimetableItem | null, placement: CardPlacement | null) => void;
    onCellClick?: () => void;
    onCellDoubleClick?: (cell: CellInfo) => void;
    onHeaderClick?: (cell: HeaderCell, info: HeaderActionInfo) => void;
    onItemContextMenu?: () => void;
    onCollapsedRangeToggle?: (range: CollapsedRangeSummary, expanded: boolean) => void;
    onSelectionChange?: (ids: readonly string[], ev: SelectionChangeEvent<TimetableItem>) => void;
    onItemsMove?: (ev: BatchItemMoveEvent<TimetableItem>) => void;
  } = $props();

  let tableRef = $state.raw<ElasticTimetableHandle | undefined>(undefined);
  $effect(() => {
    onHandle?.(tableRef);
  });

  const nested: ColumnDef[] = [
    {
      id: "d1",
      label: "Day 1",
      children: [
        { id: "a", label: "Room A", width: 220 },
        { id: "b", label: "Room B", minWidth: 160 },
      ],
    },
  ];
  const columns: ColumnDef[] = [
    { id: "a", label: "Room A" },
    { id: "b", label: "Room B" },
  ];
  const overnightCols: ColumnDef[] = [
    { id: "d1", label: "Day 1" },
    { id: "d2", label: "Day 2" },
  ];
  const bigCols: ColumnDef[] = Array.from({ length: 12 }, (_, i) => ({ id: `c${i}`, label: `Col ${i}` }));
  let editableCols = $state.raw<ColumnDef[]>([
    { id: "p", label: "Pinned", pinned: "start", width: 120 },
    { id: "a", label: "Room A", width: 150, minWidth: 80 },
    { id: "b", label: "Room B", width: 150 },
    { id: "c", label: "Room C", width: 150 },
  ]);
  const pinnedCols: ColumnDef[] = [
    { id: "c0", label: "Pinned Start", pinned: "start", width: 140 },
    { id: "c1", label: "Room 1", width: 160 },
    { id: "c2", label: "Room 2", width: 160 },
    { id: "c3", label: "Room 3", width: 160 },
    { id: "c4", label: "Pinned End", pinned: "end", width: 140 },
  ];
  const pinnedColItems: Booking[] = [
    { id: "s1", column: "c0", start: "09:00", end: "10:00", title: "Start Span" },
    { id: "e1", column: "c4", start: "09:00", end: "09:30", title: "End Span" },
  ];

  let items = $state.raw<Booking[]>([
    { id: "1", column: "a", start: "09:10", end: "09:20", title: "Alpha" },
  ]);

  let reorderItems = $state.raw<Booking[]>([
    { id: "r1", column: "a", start: "09:00", end: "09:30", order: 0, title: "First" },
    { id: "r2", column: "a", start: "09:00", end: "09:30", order: 1, title: "Second" },
    { id: "r3", column: "a", start: "09:00", end: "09:30", order: 2, title: "Third" },
  ]);

  let pinnedBodyItems = $state.raw<Booking[]>([
    { id: "b1", column: "a", start: "09:00", end: "09:20", title: "Booked" },
  ]);

  let pinnedTopItems = $state.raw<QueueItem[]>([
    { id: "q1", column: "a", order: 0, duration: 20, title: "Queue 1" },
    { id: "q2", column: "a", order: 1, duration: 20, title: "Queue 2" },
    { id: "q3", column: "b", order: 0, duration: 20, title: "Queue B" },
  ]);

  const a2Items: Booking[] = [
    { id: "1", column: "a", start: "09:00", end: "09:50", title: "One" },
    { id: "2", column: "a", start: "09:00", end: "09:50", title: "Two" },
    { id: "3", column: "a", start: "09:10", end: "09:50", title: "Three" },
    { id: "4", column: "b", start: "09:00", end: "09:30", title: "Four" },
  ];

  const slotItems: Booking[] = [
    { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim" },
    { id: "2", column: "a", start: "09:00", end: "09:30", title: "Park" },
  ];

  const bigItems: Booking[] = [
    { id: "far", column: "c10", start: "16:00", end: "16:10", title: "FarNeedle" },
    { id: "near", column: "c0", start: "09:00", end: "09:10", title: "NearItem" },
  ];

  const a11yItems: Booking[] = [
    { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Consult", order: 1 },
    { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2 },
    { id: "3", column: "b", start: "09:10", end: "09:20", title: "Lee · Review" },
  ];

  const overnightItems: Booking[] = [
    { id: "ov", column: "d1", start: "20:00", end: "02:00", title: "Night shift" },
  ];

  function handleMove(e: ItemChangeEvent<TimetableItem>) {
    items = items.map((it) => (it.id === e.item.id ? { ...it, column: e.column, start: e.start, end: e.end } : it));
  }

  function handleResize(e: ItemChangeEvent<TimetableItem>) {
    items = items.map((it) => (it.id === e.item.id ? { ...it, start: e.start, end: e.end } : it));
  }

  function handleReorder(e: ItemReorderEvent<TimetableItem>) {
    reorderItems = applyItemReorder(reorderItems, e);
  }

  function handlePinnedBodyMove(e: ItemChangeEvent<TimetableItem>) {
    pinnedBodyItems = pinnedBodyItems.map((it) =>
      it.id === e.item.id ? { ...it, column: e.column, start: e.start, end: e.end } : it,
    );
  }

  function handleMoveToPinnedTop(e: MoveToPinnedTopEvent<TimetableItem>) {
    const moved = e.item as Booking;
    pinnedBodyItems = pinnedBodyItems.filter((it) => it.id !== moved.id);
    pinnedTopItems = [...pinnedTopItems, { id: moved.id, column: e.column, title: moved.title, duration: 20 }];
  }

  function handleScheduleFromPinnedTop(e: ScheduleFromPinnedTopEvent<PinnedTopItem>) {
    const scheduled = e.item as QueueItem;
    pinnedTopItems = pinnedTopItems.filter((it) => it.id !== scheduled.id);
    pinnedBodyItems = [
      ...pinnedBodyItems,
      { id: scheduled.id, column: e.column, start: e.start, end: e.end, title: scheduled.title },
    ];
  }

  function handlePinnedTopMove(e: PinnedTopMoveEvent<PinnedTopItem>) {
    pinnedTopItems = applyPinnedTopMove(pinnedTopItems, e) as QueueItem[];
  }
  let selectionItems = $state.raw<Booking[]>([
    { id: "m1", column: "a", start: "09:00", end: "10:00", title: "Alpha" },
    { id: "m2", column: "b", start: "09:30", end: "10:00", title: "Beta" },
    { id: "busy", column: "b", start: "09:00", end: "09:30", title: "Busy" },
  ]);
  let selectedIds = $state.raw<readonly string[]>(["m1", "m2"]);

  function handleSelectionChange(ids: readonly string[], ev: SelectionChangeEvent<TimetableItem>) {
    selectedIds = ids;
    onSelectionChange?.(ids, ev);
  }

  function handleSelectionBatchMove(ev: BatchItemMoveEvent<TimetableItem>) {
    selectionItems = applyItemsMove(selectionItems, ev) as Booking[];
    onItemsMove?.(ev);
  }
</script>

{#if timetable}
  <main>
    <ElasticTimetable bind:this={tableRef} {...timetable} />
  </main>
{:else if mode === "selection"}
  <ElasticTimetable
    items={selectionItems}
    columns={[
      { id: "a", label: "Room A" },
      { id: "b", label: "Room B" },
      { id: "c", label: "Room C" },
    ]}
    start="09:00"
    end="11:00"
    step={30}
    {selectedIds}
    onSelectionChange={handleSelectionChange}
    onItemClick={() => onItemClick?.()}
    onCellClick={() => onCellClick?.()}
    onItemsMove={handleSelectionBatchMove}
    canDropItems={(ev) => {
      const excluded = new Set(ev.changes.map((c) => c.item.id));
      for (const change of ev.changes) {
        if (
          findOverlappingItems(
            selectionItems,
            { id: change.item.id, column: change.column, start: change.start, end: change.end },
            { excludeIds: excluded },
          ).length > 0
        ) {
          return "Overlap detected";
        }
      }
      return true;
    }}
  />
{:else if mode === "slots"}
  <ElasticTimetable
    items={slotItems}
    columns={nested}
    start="09:00"
    end="10:00"
    step={10}
    mode="start"
    maxBarLanes={1}
    now="09:15"
    itemClassName={(it) => `item-${it.id}`}
    cellClassName={(cell) => (cell.row === 0 ? "first-row" : undefined)}
    isCellDisabled={(cell) => cell.column === "b" && cell.row === 2}
    aria-label="Studio schedule"
    class="custom-table"
    style={{ "--et-card-radius": "10px" }}
  >
    {#snippet item({ item: it, placement }: { item: TimetableItem; placement: CardPlacement })}
      <span class="slot-item">{(it as Booking).title}#{placement.line}</span>
    {/snippet}
    {#snippet time(row: Row)}
      <span class="slot-time">T{row.start}</span>
    {/snippet}
    {#snippet columnHeader(cell: HeaderCell)}
      <span class="slot-hdr">[{cell.label}]</span>
    {/snippet}
  </ElasticTimetable>
{:else if mode === "interactive"}
  <ElasticTimetable
    bind:this={tableRef}
    {items}
    {columns}
    start="09:00"
    end="10:00"
    step={10}
    resizeEdges="both"
    onItemMove={handleMove}
    onItemResize={handleResize}
    onRangeSelect={(e) => onRangeSelect?.(e)}
    onExternalDrop={(e) => onExternalDrop?.(e)}
    externalDropDuration={20}
    canDropItem={(e) => (e.column === "b" && e.start === 540 ? "Room busy" : true)}
  />
{:else if mode === "guards"}
  <ElasticTimetable
    bind:this={tableRef}
    items={a11yItems}
    {columns}
    start="09:00"
    end="10:00"
    step={10}
    mode="repeat"
    isCellDisabled={(cell) => cell.column === "b" && cell.row === 4}
    canDropExternal={(e) => (e.column === "b" && e.row === 2 ? "Blocked slot" : true)}
    canSelectRange={(e) => (e.column === "b" && e.endRow >= 3 ? "Lunch" : true)}
    onRangeSelect={(e) => onRangeSelect?.(e)}
    onExternalDrop={(e) => onExternalDrop?.(e)}
    onItemClick={() => onItemClick?.()}
    onItemContextMenu={() => onItemContextMenu?.()}
    onItemMove={() => {}}
    onCellClick={() => onCellClick?.()}
  />
{:else if mode === "reorder"}
  <ElasticTimetable
    items={reorderItems}
    {columns}
    start="09:00"
    end="10:00"
    step={30}
    onItemMove={() => {}}
    onItemReorder={handleReorder}
    canReorderItem={(e) => (e.toIndex === 0 && e.item.id === "r3" ? "Pinned top" : true)}
  />
{:else if mode === "a2"}
  <main>
    <ElasticTimetable
      items={a2Items}
      columns={nested}
      start="09:00"
      end="10:00"
      step={10}
      maxBarLanes={1}
      activeItemId="1"
      isCellDisabled={(cell) => cell.column === "b" && cell.row === 3}
      onItemHover={(it, p) => onItemHover?.(it, p)}
      onItemDoubleClick={(it, p, info) => onItemDoubleClick?.(it, p, info)}
      onCellDoubleClick={(cell) => onCellDoubleClick?.(cell)}
      onHeaderClick={(cell, info) => onHeaderClick?.(cell, info)}
      onItemResize={() => {}}
    />
  </main>
{:else if mode === "a2-slot"}
  <ElasticTimetable items={a2Items} columns={nested} start="09:00" end="10:00" step={10} maxBarLanes={1}>
    {#snippet columnHeader(cell: HeaderCell, meta: ColumnHeaderMeta)}
      <span class="svelte-meta">{cell.label}:{meta.itemCount}:{meta.hiddenBars}</span>
    {/snippet}
  </ElasticTimetable>
{:else if mode === "pinned"}
  <ElasticTimetable
    items={pinnedBodyItems}
    {columns}
    {pinnedTopItems}
    pinnedTopLabel="Queue"
    start="09:00"
    end="10:00"
    step={10}
    onItemMove={handlePinnedBodyMove}
    onItemMoveToPinnedTop={handleMoveToPinnedTop}
    canMoveToPinnedTop={(e) => (e.column === "a" ? "Band full" : true)}
    onPinnedTopItemSchedule={handleScheduleFromPinnedTop}
    canScheduleFromPinnedTop={(e) => (e.column === "b" && e.row === 2 ? "Lunch" : true)}
    onPinnedTopItemMove={handlePinnedTopMove}
    canMovePinnedTopItem={(e) => (e.item.id === "q1" && e.toIndex === 0 && e.column === "a" ? "VIP pinned" : true)}
  />
{:else if mode === "pinned-slot"}
  <ElasticTimetable
    items={[{ id: "b1", column: "a", start: "09:00", end: "09:20", title: "Booked" }]}
    {columns}
    pinnedTopItems={[{ id: "q1", column: "a", order: 0, title: "Queue 1" }]}
    activeItemId="q1"
    start="09:00"
    end="10:00"
    step={10}
    onPinnedTopItemClick={() => onItemClick?.()}
    onPinnedTopItemDoubleClick={() => onItemClick?.()}
    onPinnedTopCellClick={() => onCellClick?.()}
  >
    {#snippet pinnedTopItem(ctx: RenderPinnedTopItemContext<PinnedTopItem>)}
      <span class="svelte-pinned">{(ctx.item as QueueItem).title}#{ctx.index}</span>
    {/snippet}
  </ElasticTimetable>
{:else if mode === "pinned-readonly"}
  <ElasticTimetable
    items={[{ id: "b1", column: "a", start: "09:00", end: "09:20", title: "Booked" }]}
    {columns}
    pinnedTopItems={[{ id: "ro1", column: "a", title: "Static" }]}
    start="09:00"
    end="10:00"
    step={10}
  >
    {#snippet pinnedTopItem(ctx: RenderPinnedTopItemContext<PinnedTopItem>)}
      <span>{(ctx.item as QueueItem).title}</span>
    {/snippet}
  </ElasticTimetable>
{:else if mode === "ranges"}
  {@const bg: BackgroundRange[] = [
    { id: "biz", start: "09:00", end: "12:00", kind: "business", label: "Open" },
    { id: "lunch", start: "10:00", end: "11:00", kind: "break", label: "Lunch", collapsible: true },
    { column: "b", start: "09:30", end: "10:00", kind: "blocked", reason: "Maintenance" },
  ]}
  <ElasticTimetable
    items={[
      { id: "m1", column: "a", start: "09:00", end: "09:30", title: "Morning" },
      { id: "a1", column: "b", start: "11:30", end: "12:00", title: "Afternoon" },
    ]}
    {columns}
    start="09:00"
    end="12:00"
    step={30}
    now="11:45"
    nowIndicator="line"
    collapseEmptyRanges
    backgroundRanges={bg}
    onCellClick={() => onCellClick?.()}
    onCollapsedRangeToggle={(range, expanded) => onCollapsedRangeToggle?.(range, expanded)}
  >
    {#snippet collapsedRange(summary: CollapsedRangeSummary)}
      <span class="svelte-collapsed">{summary.label} ({summary.rowCount})</span>
    {/snippet}
  </ElasticTimetable>
{:else if mode === "overnight"}
  <ElasticTimetable
    items={overnightItems}
    columns={overnightCols}
    start="00:00"
    end="24:00"
    step={120}
    mode="start"
    nextDayColumn={(id) => (id === "d1" ? "d2" : undefined)}
    onItemMove={() => {}}
    onItemResize={() => {}}
  />
{:else if mode === "a11y-messages" || mode === "a11y-messages-ja"}
  <main>
    <ElasticTimetable
      items={[
        { id: "1", column: "a", start: "09:00", end: "10:00", order: 0, title: "One" },
        { id: "2", column: "a", start: "09:00", end: "10:00", order: 1, title: "Two" },
        { id: "3", column: "a", start: "09:00", end: "10:00", order: 2, title: "Three" },
        { id: "4", column: "b", start: "11:30", end: "12:00", title: "Four" },
      ]}
      columns={editableCols.slice(1, 3)}
      pinnedTopItems={[
        { id: "p1", column: "a", order: 0, title: "Pin 1" },
        { id: "p2", column: "a", order: 1, title: "Pin 2" },
      ]}
      start="09:00"
      end="12:00"
      step={30}
      maxBarLanes={1}
      collapseEmptyRanges
      messages={mode === "a11y-messages-ja" ? jaMessages : koMessages}
      aria-label={mode === "a11y-messages-ja" ? "カスタム" : undefined}
      onColumnResize={(ev) => {
        editableCols = applyColumnResize(editableCols, ev);
      }}
    >
      {#snippet columnFooter(_col: ColumnDef, meta: ColumnHeaderMeta)}
        <span>{meta.itemCount}</span>
      {/snippet}
    </ElasticTimetable>
  </main>
{:else if mode === "column-edit"}
  <ElasticTimetable
    {items}
    columns={editableCols}
    start="09:00"
    end="10:00"
    step={30}
    resizableColumns={true}
    onColumnResize={(ev) => {
      editableCols = applyColumnResize(editableCols, ev);
    }}
    onColumnReorder={(ev) => {
      editableCols = applyColumnReorder(editableCols, ev);
    }}
  />
{:else if mode === "pinned-columns"}
  <div class="scroller" style="width: 480px; height: 320px; overflow: auto">
    <ElasticTimetable
      bind:this={tableRef}
      items={pinnedColItems}
      columns={pinnedCols}
      start="09:00"
      end="11:00"
      step={30}
      columnFooterLabel="Total"
    >
      {#snippet columnFooter(col: ColumnDef, meta: ColumnHeaderMeta)}
        <span data-footer-summary={col.id}>
          {meta.itemCount}/{meta.totalMinutes}m/{Math.round(meta.occupancy * 100)}%
        </span>
      {/snippet}
    </ElasticTimetable>
  </div>
{:else if mode === "virtual"}
  <div style="width: 600px; height: 400px; overflow: auto">
    <ElasticTimetable
      bind:this={tableRef}
      items={bigItems}
      columns={bigCols}
      start="09:00"
      end="18:00"
      step={10}
      now="12:00"
      virtualize={true}
      findInPage={true}
    />
  </div>
{:else}
  <main dir="rtl" class="et-theme-astryx-neutral et--dark">
    <ElasticTimetable
      items={a11yItems}
      {columns}
      start="09:00"
      end="10:00"
      step={10}
      now="09:10"
      onItemClick={() => onItemClick?.()}
      onItemMove={() => {}}
      onItemResize={() => {}}
      onCellClick={() => onCellClick?.()}
      onItemContextMenu={() => onItemContextMenu?.()}
      isCellDisabled={(cell) => cell.column === "b" && cell.row === 2}
    />
  </main>
{/if}

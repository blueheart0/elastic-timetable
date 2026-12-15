import { ElasticTimetable } from "@blueheart0/elastic-timetable-react";
import "@blueheart0/elastic-timetable-react/styles.css";
import { createRef, type ReactElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { AbsoluteTimetable, type RelayoutHandle } from "./AbsoluteTimetable";
import "./bench.css";
import { type Dataset, makeDataset } from "./data";
import { GridVariant, type SyncHandle } from "./GridVariants";

/** Renderers under test. */
export const IMPLS = [
  "grid",
  "abs",
  "grid-cv",
  "grid-band",
  "grid-virtual",
  "grid-virtual-band",
  "grid-virtual-2d",
  "lib-virtual",
  "lib-virtual-nofind",
] as const;
export type Impl = (typeof IMPLS)[number];

const viewport = document.getElementById("viewport") as HTMLElement;
const host = document.getElementById("root") as HTMLElement;
const root = createRoot(host);
const scrollElement = () => viewport;

let impl: Impl = "grid";
let data: Dataset;
let long = false;
const absRef = createRef<RelayoutHandle>();
const syncRef = createRef<SyncHandle>();

function element(d: Dataset): ReactElement {
  switch (impl) {
    case "grid":
      return (
        <ElasticTimetable
          virtualize={false}
          items={d.items}
          columns={d.columns}
          start={d.start}
          end={d.end}
          step={d.step}
        />
      );
    case "lib-virtual-nofind":
      return (
        <ElasticTimetable
          virtualize
          findInPage={false}
          items={d.items}
          columns={d.columns}
          start={d.start}
          end={d.end}
          step={d.step}
        />
      );
    case "lib-virtual":
      return (
        <ElasticTimetable virtualize items={d.items} columns={d.columns} start={d.start} end={d.end} step={d.step} />
      );
    case "grid-cv":
      return (
        <ElasticTimetable
          virtualize={false}
          className="bench-cv"
          items={d.items}
          columns={d.columns}
          start={d.start}
          end={d.end}
          step={d.step}
        />
      );
    case "abs":
      return <AbsoluteTimetable ref={absRef} data={d} />;
    case "grid-band":
      return <GridVariant ref={syncRef} data={d} options={{ band: true }} scrollElement={scrollElement} />;
    case "grid-virtual":
      return <GridVariant ref={syncRef} data={d} options={{ virtual: true }} scrollElement={scrollElement} />;
    case "grid-virtual-band":
      return (
        <GridVariant ref={syncRef} data={d} options={{ virtual: true, band: true }} scrollElement={scrollElement} />
      );
    case "grid-virtual-2d":
      return (
        <GridVariant
          ref={syncRef}
          data={d}
          options={{ virtual: true, band: true, virtualColumns: true }}
          scrollElement={scrollElement}
        />
      );
  }
}

/** Forces style recalculation and layout of the whole document. */
const forceLayout = () => {
  void document.documentElement.getBoundingClientRect();
  void host.offsetHeight;
};

/** Resolves after the next frame has been produced (rAF, then a task after paint). */
const nextFrame = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => resolve();
      ch.port2.postMessage(null);
    }),
  );

const domNodes = () => host.getElementsByTagName("*").length;

interface Timing {
  /** Synchronous work: React render + commit + (abs: measuring) + style + layout. */
  sync: number;
  /** Until the next frame is painted. */
  frame: number;
}

async function timed(action: () => void): Promise<Timing> {
  const t0 = performance.now();
  action();
  forceLayout();
  const t1 = performance.now();
  await nextFrame();
  const t2 = performance.now();
  return { sync: t1 - t0, frame: t2 - t0 };
}

const bench = {
  /** Builds the dataset outside of any timing. */
  prepare(name: Impl, rows: number, cols: number, isLong: boolean, width?: number) {
    impl = name;
    long = isLong;
    data = makeDataset(rows, cols, isLong);
    host.className = long ? "bench-long" : "";
    host.style.width = width ? `${width}px` : "";
    return { items: data.items.length, cells: rows * cols };
  },
  async mount() {
    const t = await timed(() => flushSync(() => root.render(element(data))));
    return { ...t, nodes: domNodes(), height: host.scrollHeight };
  },
  async resize(width: number) {
    return timed(() => {
      host.style.width = `${width}px`;
      // The JS renderer has to re-measure. Called directly (no ResizeObserver delay) to give it its best case.
      absRef.current?.relayout();
    });
  },
  async update(n: number) {
    const extra = { id: `extra${n}`, column: "c0", start: 600, end: 660, title: `추가 ${n}` };
    data = { ...data, items: [...data.items, extra] };
    return timed(() => flushSync(() => root.render(element(data))));
  },
  /** Scrolls down `steps` times by `delta` px, one frame each. Returns the mean per step. */
  async scroll(steps: number, delta: number) {
    viewport.scrollTop = 0;
    await nextFrame();
    let sync = 0;
    let frame = 0;
    for (let i = 0; i < steps; i++) {
      const t = await timed(() => {
        viewport.scrollTop += delta;
        syncRef.current?.sync();
      });
      sync += t.sync;
      frame += t.frame;
    }
    return { sync: sync / steps, frame: frame / steps, nodes: domNodes() };
  },
  /** For eyeballing in a browser: `bench.show("grid-virtual", 144, 20, false)`. */
  async show(name: Impl, rows: number, cols: number, isLong: boolean) {
    bench.prepare(name, rows, cols, isLong);
    return bench.mount();
  },
};

declare global {
  interface Window {
    bench: typeof bench;
  }
}
window.bench = bench;

const params = new URLSearchParams(location.search);
const showImpl = params.get("show") as Impl | null;
if (showImpl) {
  void bench.show(
    showImpl,
    Number(params.get("rows") ?? 144),
    Number(params.get("cols") ?? 10),
    params.get("long") === "1",
  );
}

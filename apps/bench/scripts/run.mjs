// Runs the renderer benchmark in headless Chromium and prints a Markdown summary.
//
//   pnpm --filter bench bench            # full run
//   pnpm --filter bench bench:quick      # small sizes, fewer iterations
//   node scripts/run.mjs --only=grid,abs --sizes=M,L --runs=3
//
// Set CHROMIUM_PATH to use a specific Chromium/Chrome binary.
import { createReadStream, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import os from "node:os";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, "..", "dist");
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "1"];
  }),
);
const quick = Boolean(args.quick);

const SIZES = {
  S: { rows: 48, cols: 10 },
  // In between S and M, used to pick the virtualize="auto" threshold.
  T960: { rows: 48, cols: 20 },
  T1440: { rows: 72, cols: 20 },
  T1920: { rows: 96, cols: 20 },
  M: { rows: 144, cols: 20 },
  L: { rows: 144, cols: 50 },
  XL: { rows: 288, cols: 60 },
};
const IMPLS = [
  "grid",
  "abs",
  "grid-cv",
  "grid-band",
  "grid-virtual",
  "grid-virtual-band",
  "grid-virtual-2d",
  "lib-virtual",
  "lib-virtual-nofind",
];
const sizes = (args.sizes ?? (quick ? "S,M" : "S,M,L,XL")).split(",");
const impls = (args.only ?? IMPLS.join(",")).split(",");
const contents = (args.content ?? "fixed,long").split(",");
const runs = Number(args.runs ?? (quick ? 2 : 5));

if (!existsSync(join(dist, "index.html"))) {
  console.error("dist/ not found. Run `pnpm --filter bench build` first.");
  process.exit(1);
}

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = createServer((req, res) => {
  const path = normalize(new URL(req.url, "http://x").pathname).replace(/^(\.\.[/\\])+/, "");
  const file = join(dist, path === "/" ? "index.html" : path);
  if (!file.startsWith(dist) || !existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  // Unlock the frame rate so "until next frame" is not rounded up to 16.7 ms vsync ticks.
  args: ["--enable-precise-memory-info", "--js-flags=--expose-gc", "--disable-gpu-vsync", "--disable-frame-rate-limit"],
});

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const metric = (list, name) => list.metrics.find((m) => m.name === name)?.value ?? 0;

async function runOnce(impl, size, content) {
  const { rows, cols } = SIZES[size];
  const minWidth = 72 + cols * 144;
  const wide = Math.round(Math.max(1400, minWidth * 1.4));
  const narrow = Math.round(minWidth * 1.05);
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  await page.goto(url);
  await page.waitForFunction(() => window.bench);
  await page.evaluate(
    ([i, r, c, l, w]) => window.bench.prepare(i, r, c, l, w),
    [impl, rows, cols, content === "long", wide],
  );
  await page.evaluate(() => globalThis.gc?.());

  const before = await cdp.send("Performance.getMetrics");
  const mount = await page.evaluate(() => window.bench.mount());
  const after = await cdp.send("Performance.getMetrics");
  mount.layoutMs = (metric(after, "LayoutDuration") - metric(before, "LayoutDuration")) * 1000;
  mount.styleMs = (metric(after, "RecalcStyleDuration") - metric(before, "RecalcStyleDuration")) * 1000;
  mount.heapMB = metric(after, "JSHeapUsedSize") / 1e6;

  const resize = [];
  for (let i = 0; i < 4; i++) resize.push(await page.evaluate((w) => window.bench.resize(w), i % 2 ? wide : narrow));
  const update = [];
  for (let i = 0; i < 3; i++) update.push(await page.evaluate((n) => window.bench.update(n), i));
  const scroll = await page.evaluate(() => window.bench.scroll(15, 700));
  await page.close();
  return {
    mount,
    resize: { sync: median(resize.map((r) => r.sync)), frame: median(resize.map((r) => r.frame)) },
    update: { sync: median(update.map((r) => r.sync)), frame: median(update.map((r) => r.frame)) },
    scroll,
  };
}

const results = [];
// Warm-up page so the first measured configuration does not pay for browser start-up.
await runOnce("grid", "S", "fixed");
for (const content of contents) {
  for (const size of sizes) {
    for (const impl of impls) {
      const samples = [];
      for (let i = 0; i < runs; i++) samples.push(await runOnce(impl, size, content));
      const pick = (f) => median(samples.map(f));
      const row = {
        content,
        size,
        cells: SIZES[size].rows * SIZES[size].cols,
        impl,
        nodes: samples[0].mount.nodes,
        mountSync: pick((s) => s.mount.sync),
        mountFrame: pick((s) => s.mount.frame),
        mountStyle: pick((s) => s.mount.styleMs),
        mountLayout: pick((s) => s.mount.layoutMs),
        heapMB: pick((s) => s.mount.heapMB),
        resizeSync: pick((s) => s.resize.sync),
        resizeFrame: pick((s) => s.resize.frame),
        updateSync: pick((s) => s.update.sync),
        updateFrame: pick((s) => s.update.frame),
        scrollFrame: pick((s) => s.scroll.frame),
        scrollNodes: samples[0].scroll.nodes,
      };
      results.push(row);
      console.error(
        `${content.padEnd(5)} ${size.padEnd(2)} ${impl.padEnd(18)} mount ${row.mountFrame.toFixed(1)}ms  resize ${row.resizeFrame.toFixed(1)}ms  update ${row.updateFrame.toFixed(1)}ms  scroll ${row.scrollFrame.toFixed(1)}ms  nodes ${row.nodes}`,
      );
    }
  }
}

await browser.close();
server.close();

const env = {
  date: new Date().toISOString(),
  browser: `Chromium ${browser.version()}`,
  cpu: `${os.cpus()[0]?.model ?? "?"} x${os.cpus().length}`,
  platform: `${os.platform()} ${os.release()}`,
  node: process.version,
  runs,
};
const outDir = join(here, "..", "results");
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, args.out ?? "latest.json");
writeFileSync(outFile, `${JSON.stringify({ env, results }, null, 2)}\n`);

const f = (x) => x.toFixed(1);
const lines = [
  `환경: ${env.browser}, ${env.cpu}, ${env.platform}, 반복 ${runs}회 중앙값 (ms)`,
  "",
  "| 내용 | 규모(셀) | 방식 | DOM 노드 | 초기 렌더 | (스타일 / 레이아웃) | 리사이즈 | 아이템 추가 | 스크롤 1스텝 |",
  "|---|---|---|---:|---:|---|---:|---:|---:|",
  ...results.map(
    (r) =>
      `| ${r.content} | ${r.size} (${r.cells.toLocaleString()}) | ${r.impl} | ${r.nodes.toLocaleString()} | ${f(r.mountFrame)} | ${f(r.mountStyle)} / ${f(r.mountLayout)} | ${f(r.resizeFrame)} | ${f(r.updateFrame)} | ${f(r.scrollFrame)} |`,
  ),
];
console.log(lines.join("\n"));
console.error(`\nSaved ${outFile}`);

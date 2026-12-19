import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer, defaultClientConditions } from "vite";
import { generateSvgs } from "./doc-media/svg.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "docs/images");
const requireFromSite = createRequire(join(root, "apps/site/package.json"));
const reactPlugin = requireFromSite("@vitejs/plugin-react").default;

mkdirSync(outDir, { recursive: true });
generateSvgs(outDir);

const tmp = mkdtempSync(join(tmpdir(), "et-doc-media-"));

function buildGif(framePaths, durationsMs, outPath) {
  const py = `
import json, sys
from PIL import Image, ImageChops

paths = json.loads(sys.argv[1])
durations = json.loads(sys.argv[2])
out_path = sys.argv[3]

frames = []
merged_durations = []
for p, d in zip(paths, durations):
    im = Image.open(p).convert("RGB")
    if frames and ImageChops.difference(frames[-1], im).getbbox() is None:
        merged_durations[-1] += d
    else:
        frames.append(im)
        merged_durations.append(d)

# Quantize against the first frame's union palette (fast, sharp for flat UI).
palette_img = frames[0].quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
# Sample across frames to preserve highlight/warning/refused colors.
strip_h = sum(im.height for im in frames)
strip = Image.new("RGB", (frames[0].width, min(strip_h, frames[0].height * 8)))
step = max(1, len(frames) // 8)
y = 0
for im in frames[::step][:8]:
    strip.paste(im, (0, y))
    y += im.height
strip = strip.crop((0, 0, frames[0].width, y))
shared_palette = strip.quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)

q_frames = [im.quantize(palette=shared_palette, dither=Image.Dither.NONE) for im in frames]
q_frames[0].save(
    out_path,
    save_all=True,
    append_images=q_frames[1:],
    duration=merged_durations,
    loop=0,
    optimize=True,
    disposal=2,
)
`;
  execFileSync("python3", ["-c", py, JSON.stringify(framePaths), JSON.stringify(durationsMs), outPath], {
    stdio: "inherit",
  });
  console.log(`gif: ${outPath.split("/").pop()} (${Math.round(statSync(outPath).size / 1024)} KB)`);
}

async function waitFrames(page, count = 2) {
  await page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let i = 0;
        const tick = () => {
          if (++i >= n) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    count,
  );
}

async function capturePng(page, url, outName) {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await waitFrames(page, 3);
  const target = page.locator(".scene-stage");
  const outPath = join(outDir, outName);
  await target.screenshot({ path: outPath });
  console.log(`png: ${outName} (${Math.round(statSync(outPath).size / 1024)} KB)`);
}

async function captureStepGif(page, url, steps, durations, outName) {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const target = page.locator(".scene-stage");
  const frames = [];
  for (let i = 0; i < steps.length; i++) {
    await page.evaluate((s) => window.__docMedia?.setStep(s), steps[i]);
    await waitFrames(page, 3);
    const framePath = join(tmp, `${outName}-${i}.png`);
    await target.screenshot({ path: framePath });
    frames.push(framePath);
  }
  buildGif(frames, durations, join(outDir, outName));
}

async function captureEditingGif(page, baseUrl, lang, outName) {
  const isKo = lang === "ko";
  await page.goto(`${baseUrl}/?scene=api-editing&lang=${lang}`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await waitFrames(page, 4);

  const stage = page.locator(".scene-stage");
  const frames = [];
  const durations = [];
  const snap = async (dur) => {
    await waitFrames(page, 2);
    const p = join(tmp, `${outName}-${frames.length}.png`);
    await stage.screenshot({ path: p });
    frames.push(p);
    durations.push(dur);
  };

  const centerOf = async (locator) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error("Missing bounding box for capture locator");
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
  };

  // 0: Idle state
  await snap(1000);

  // 1: Drag "e1" from Room A 10:00 -> Room B 10:30
  const card1 = page.locator('.et-card[data-item="e1"]');
  const start1 = await centerOf(card1);
  const cellB1030 = page.locator('.et-cell[data-column="b"][data-row="1"]');
  const end1 = await centerOf(cellB1030);

  await page.evaluate(([x, y]) => window.__docMedia?.setCursor(x, y, false, true), [start1.x, start1.y]);
  await page.evaluate((t) => window.__docMedia?.setBanner(t, "active"), isKo ? "카드 이동 중" : "Dragging card");
  await page.mouse.move(start1.x, start1.y);
  await snap(350);

  await page.mouse.down();
  await page.evaluate(([x, y]) => window.__docMedia?.setCursor(x, y, true, true), [start1.x, start1.y]);
  const movePts1 = [0.45, 1];
  for (const t of movePts1) {
    const nx = start1.x + (end1.x - start1.x) * t;
    const ny = start1.y + (end1.y - start1.y) * t;
    await page.mouse.move(nx, ny, { steps: 6 });
    await page.evaluate(([x, y]) => window.__docMedia?.setCursor(x, y, true, true), [nx, ny]);
    await snap(t < 1 ? 300 : 800);
  }
  await page.mouse.up();
  await page.evaluate(([x, y]) => window.__docMedia?.setCursor(x, y, false, true), [end1.x, end1.y]);
  await page.evaluate(
    (t) => window.__docMedia?.setBanner(t, "ok"),
    isKo ? "이동 완료: B실 10:30" : "Moved to Room B 10:30",
  );
  await snap(950);

  // 2: Drag "e1" over disabled 12:00 lunch row -> refusal reason preview
  const movedCard = page.locator('.et-card[data-item="e1"]');
  const start2 = await centerOf(movedCard);
  const lunchCell = page.locator('.et-cell[data-column="b"][data-row="4"]');
  const end2 = await centerOf(lunchCell);

  await page.mouse.move(start2.x, start2.y);
  await page.mouse.down();
  await page.evaluate(
    (t) => window.__docMedia?.setBanner(t, "warn"),
    isKo ? "드롭 거부: 점심시간" : "Drop refused: Lunch break",
  );
  await page.mouse.move(end2.x, end2.y, { steps: 8 });
  await page.evaluate(([x, y]) => window.__docMedia?.setCursor(x, y, true, true), [end2.x, end2.y]);
  await snap(1500);
  await page.mouse.up();
  await page.evaluate(([x, y]) => window.__docMedia?.setCursor(x, y, false, true), [end2.x, end2.y]);

  // 3: Wait briefly and resize "e2" bottom handle down by 1 row (11:00-11:30 -> 11:00-12:00)
  // Pick card "e1" (now at 10:30-11:00) -> resize down to 11:30 (row 2)
  const card1After = page.locator('.et-card[data-item="e1"]');
  const handle = card1After.locator(".et-resize-handle--end");
  const start3 = await centerOf(handle);
  const cellB1100 = page.locator('.et-cell[data-column="b"][data-row="2"]');
  const end3 = await centerOf(cellB1100);

  await page.evaluate(
    (t) => window.__docMedia?.setBanner(t, "active"),
    isKo ? "끝 가장자리 리사이즈" : "Resizing end edge",
  );
  await page.mouse.move(start3.x, start3.y);
  await page.evaluate(([x, y]) => window.__docMedia?.setCursor(x, y, false, true), [start3.x, start3.y]);
  await snap(350);
  await page.mouse.down();
  await page.mouse.move(end3.x, end3.y + 8, { steps: 8 });
  await page.evaluate(([x, y]) => window.__docMedia?.setCursor(x, y, true, true), [end3.x, end3.y + 8]);
  await snap(800);
  await page.mouse.up();
  await page.evaluate(([x, y]) => window.__docMedia?.setCursor(x, y, false, true), [end3.x, end3.y + 8]);
  await page.evaluate(
    (t) => window.__docMedia?.setBanner(t, "ok"),
    isKo ? "리사이즈 완료: 10:30–11:30" : "Resized: 10:30–11:30",
  );
  await snap(850);

  // 4: Drag empty cells in Room C (rows 0 -> 1) for range selection
  const c0 = await centerOf(page.locator('.et-cell[data-column="c"][data-row="0"]'));
  const c1 = await centerOf(page.locator('.et-cell[data-column="c"][data-row="1"]'));
  await page.evaluate(
    (t) => window.__docMedia?.setBanner(t, "active"),
    isKo ? "빈 셀 범위 선택 중" : "Selecting empty range",
  );
  await page.mouse.move(c0.x, c0.y);
  await page.evaluate(([x, y]) => window.__docMedia?.setCursor(x, y, false, true), [c0.x, c0.y]);
  await snap(300);
  await page.mouse.down();
  await page.mouse.move(c1.x, c1.y, { steps: 8 });
  await page.evaluate(([x, y]) => window.__docMedia?.setCursor(x, y, true, true), [c1.x, c1.y]);
  await snap(1000);
  await page.mouse.up();
  await page.evaluate(([x, y]) => window.__docMedia?.setCursor(x, y, false, false), [c1.x, c1.y]);
  await snap(1000);

  buildGif(frames, durations, join(outDir, outName));
}

let server;
let browser;
try {
  server = await createServer({
    root: join(root, "scripts/doc-media"),
    configFile: false,
    plugins: [reactPlugin()],
    resolve: { conditions: ["elastic-timetable-source", ...defaultClientConditions] },
    server: { host: "127.0.0.1", port: 0, strictPort: false, fs: { allow: [root] } },
    logLevel: "error",
  });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === "string") throw new Error("Failed to resolve Vite server address");
  const baseUrl = `http://127.0.0.1:${address.port}`;

  browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const context = await browser.newContext({ viewport: { width: 880, height: 600 }, deviceScaleFactor: 1 });
  const page = await context.newPage();

  for (const lang of ["ko", "en"]) {
    await page.setViewportSize({ width: 780, height: 500 });
    await captureStepGif(
      page,
      `${baseUrl}/?scene=behavior-elastic&lang=${lang}`,
      [0, 1, 2],
      [1600, 1600, 2100],
      `behavior-elastic-${lang}.gif`,
    );

    await page.setViewportSize({ width: 780, height: 520 });
    await captureStepGif(
      page,
      `${baseUrl}/?scene=behavior-modes&lang=${lang}`,
      [0, 1, 2],
      [1900, 1900, 2100],
      `behavior-modes-${lang}.gif`,
    );

    await page.setViewportSize({ width: 920, height: 520 });
    await capturePng(page, `${baseUrl}/?scene=behavior-overnight&lang=${lang}`, `behavior-overnight-${lang}.png`);

    await page.setViewportSize({ width: 780, height: 520 });
    await captureEditingGif(page, baseUrl, lang, `api-editing-${lang}.gif`);

    await page.setViewportSize({ width: 880, height: 420 });
    await capturePng(page, `${baseUrl}/?scene=theming-light-dark&lang=${lang}`, `theming-light-dark-${lang}.png`);

    await page.setViewportSize({ width: 780, height: 420 });
    await capturePng(page, `${baseUrl}/?scene=customizing-recipes&lang=${lang}`, `customizing-recipes-${lang}.png`);

    await page.setViewportSize({ width: 880, height: 440 });
    await capturePng(page, `${baseUrl}/?scene=storybook-showcases&lang=${lang}`, `storybook-showcases-${lang}.png`);
  }
} finally {
  await browser?.close();
  await server?.close();
  rmSync(tmp, { recursive: true, force: true });
}

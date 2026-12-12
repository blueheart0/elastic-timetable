// Browser checks on the built Storybook, in headless Chromium (Playwright). CI runs this on every push.
//
//   1. Every story and docs page renders without an error (Storybook error screen or uncaught page error), and
//      links between pages point to entries that exist.
//   2. Virtualization: only rows/columns near the view are in the DOM, scrolling reaches the far end,
//      content does not jump while scrolling, and sideways scrolling does not change row heights.
//
// Find in page (Ctrl+F) needs the browser's real find bar and is checked by find-in-page.cjs instead.
//
// Usage: pnpm --filter storybook build-storybook, serve apps/storybook/storybook-static, then
//   node apps/storybook/scripts/browser-checks.cjs [storybook-url]      (default http://localhost:6006)
// CHROMIUM=/path/to/chrome uses that browser instead of Playwright's own download.
const { chromium } = require("playwright");

const base = process.argv[2] ?? "http://localhost:6006";
const DAY_ROWS = 288; // the large stories show 24 h in 5-minute rows

let failed = 0;
function check(ok, message, detail) {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${message}`, detail === undefined ? "" : detail);
}

/** Opens a story in the preview iframe and waits until Storybook has rendered it. */
async function open(page, id, viewMode = "story") {
  const errors = [];
  const onError = (e) => errors.push(e.message);
  page.on("pageerror", onError);
  await page.goto(`${base}/iframe.html?id=${id}&viewMode=${viewMode}`);
  await page.waitForFunction(() => {
    const c = document.body.classList;
    return c.contains("sb-show-main") || c.contains("sb-show-errordisplay") || c.contains("sb-show-nopreview");
  });
  await page.waitForTimeout(300);
  page.off("pageerror", onError);
  const shown = await page.evaluate(() => [...document.body.classList].find((c) => c.startsWith("sb-show-")));
  return { errors, shown };
}

const sleep = (page) => page.waitForTimeout(400);

/** What the virtualizer rendered, read from the DOM. */
function stats() {
  const table = document.querySelector(".et");
  const times = [...document.querySelectorAll(".et-time")].map((e) => e.textContent.trim());
  return {
    virtual: table.classList.contains("et--virtual"),
    timeLabels: times.length,
    firstTime: times[0],
    lastTime: times.at(-1),
    // Headers are always rendered; body cells are windowed. Grid column numbers of the rendered cells:
    bodyColumns: [
      ...new Set([...document.querySelectorAll(".et-cell")].map((e) => getComputedStyle(e).gridColumnStart)),
    ]
      .map(Number)
      .sort((x, y) => x - y),
    gridRows: getComputedStyle(table).gridTemplateRows,
  };
}

/** Scroll position of the frame, or of the page when the story has no frame. */
async function scrollTo(page, { top, left }) {
  await page.evaluate(
    ({ top, left }) => {
      const el = document.querySelector(".sb-frame") ?? document.scrollingElement;
      const t = top === "end" ? el.scrollHeight : top === "middle" ? (el.scrollHeight - el.clientHeight) / 2 : top;
      const l = left === "end" ? el.scrollWidth : left;
      el.scrollTo({ top: t ?? el.scrollTop, left: l ?? el.scrollLeft, behavior: "instant" });
    },
    { top, left },
  );
  await sleep(page);
}

/** Top of the first card visible in the frame, to see if content jumps after a small scroll. */
function anchor() {
  const frame = document.querySelector(".sb-frame").getBoundingClientRect();
  for (const card of document.querySelectorAll(".et-card")) {
    const r = card.getBoundingClientRect();
    if (r.top >= frame.top + 40 && r.bottom <= frame.bottom) return { text: card.textContent, top: r.top };
  }
  return null;
}

async function virtualization(page) {
  const story = (name) => `large-tables-virtualization--${name}`;

  // Above the threshold: windowed rows, and scrolling works to the far end without jumps.
  await open(page, story("auto-on"));
  let s = await page.evaluate(stats);
  check(s.virtual && s.timeLabels < DAY_ROWS / 4, "auto-on: virtualized, few rows in the DOM", s.timeLabels);
  await scrollTo(page, { top: "middle" });
  const a = await page.evaluate(anchor);
  await page.evaluate(() => document.querySelector(".sb-frame").scrollBy({ top: 30, behavior: "instant" }));
  await sleep(page);
  const b = await page.evaluate((text) => {
    const frame = document.querySelector(".sb-frame").getBoundingClientRect();
    const card = [...document.querySelectorAll(".et-card")].find((c) => c.textContent === text);
    return card ? { top: card.getBoundingClientRect().top, frameTop: frame.top } : null;
  }, a?.text);
  check(!!a && !!b && Math.abs(a.top - 30 - b.top) <= 2, "auto-on: content moves with the scroll (no jump)", {
    before: a?.top,
    after: b?.top,
  });
  await scrollTo(page, { top: "end" });
  s = await page.evaluate(stats);
  check(s.lastTime === "23:55" && s.timeLabels < DAY_ROWS / 4, "auto-on: last row reached at the bottom", s.lastTime);

  // Below the threshold: everything rendered.
  await open(page, story("auto-off"));
  s = await page.evaluate(stats);
  check(!s.virtual && s.timeLabels === DAY_ROWS, "auto-off: not virtualized, every row in the DOM", s.timeLabels);

  await open(page, story("forced-off"));
  s = await page.evaluate(stats);
  check(!s.virtual && s.timeLabels === DAY_ROWS, "virtualize={false}: every row in the DOM", s.timeLabels);

  // Rows and columns: only nearby columns, and sideways scroll keeps row heights. With wrapping cards a row's
  // height depends on every column, so rendered rows also render the cards of far columns (useVirtualWindow.ts);
  // there only the row heights are checked.
  for (const [name, windowedColumns] of [
    ["rows-and-columns", true],
    ["wrapping-cards", false],
  ]) {
    await open(page, story(name));
    await scrollTo(page, { top: "middle" });
    const before = await page.evaluate(stats);
    await scrollTo(page, { left: "end" });
    const after = await page.evaluate(stats);
    if (windowedColumns) {
      // 7 days × 6 rooms = 42 leaf columns; grid column 1 is the time axis, so the last one is 43.
      check(before.bodyColumns.length < 42, `${name}: only nearby columns in the DOM`, before.bodyColumns.length);
      check(
        after.bodyColumns.length < 42 && after.bodyColumns.at(-1) === 43 && !after.bodyColumns.includes(2),
        `${name}: scrolling sideways renders the far columns only`,
        after.bodyColumns.join(),
      );
    }
    check(after.gridRows === before.gridRows, `${name}: sideways scroll keeps row heights`);
    await scrollTo(page, { top: "end" });
    s = await page.evaluate(stats);
    check(s.lastTime === "23:55", `${name}: last row reached at the bottom`, s.lastTime);
  }

  // The page itself scrolls.
  await open(page, story("page-scroll"));
  s = await page.evaluate(stats);
  check(s.virtual && s.timeLabels < DAY_ROWS / 2, "page-scroll: virtualized against the window", s.timeLabels);
  await scrollTo(page, { top: "end" });
  s = await page.evaluate(stats);
  check(s.lastTime === "23:55", "page-scroll: last row reached at the bottom of the page", s.lastTime);
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  console.log(`Chromium ${browser.version()}, ${base}`);

  const index = await (await fetch(`${base}/index.json`)).json();
  const stories = Object.values(index.entries).filter((e) => e.type === "story");
  for (const { id } of stories) {
    const { errors, shown } = await open(page, id);
    check(shown === "sb-show-main" && errors.length === 0, `renders: ${id}`, errors.length ? errors : undefined);
  }
  check(stories.length > 0, `${stories.length} stories found`);

  // Docs pages: the MDX guides and the autodocs pages of the component and behavior groups.
  const ids = new Set(Object.keys(index.entries));
  const docs = Object.values(index.entries).filter((e) => e.type === "docs");
  for (const { id } of docs) {
    const { errors, shown } = await open(page, id, "docs");
    const content = await page.evaluate(() => document.querySelector("#storybook-docs")?.textContent.length ?? 0);
    check(
      shown === "sb-show-main" && errors.length === 0 && content > 200,
      `docs page renders: ${id}`,
      errors.length ? errors : undefined,
    );
    // Links to other pages are written as ./?path=/docs/<id> or ./?path=/story/<id>.
    const targets = await page.evaluate(() =>
      [...document.querySelectorAll('#storybook-docs a[href*="?path=/"]')].map((a) => a.getAttribute("href")),
    );
    for (const href of targets) {
      const target = href.replace(/^.*\?path=\/(docs|story)\//, "");
      check(ids.has(target), `link from ${id} to ${target}`);
    }
  }
  check(docs.length > 0, `${docs.length} docs pages found`);

  await virtualization(page);

  await browser.close();
  console.log(failed ? `\n${failed} check(s) failed` : "\nAll browser checks passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

// Checks find in page (Ctrl+F / Cmd+F) on the "Large tables/Find in page" stories with the browser's real find.
//
// Headless browsers cannot open the find bar, so this drives Electron with Playwright and calls
// webContents.findInPage, which runs Chromium's own find-in-page (the code behind Chrome's find bar). That
// is what fires `beforematch` and reveals `hidden="until-found"` content.
//
// Playwright is a dev dependency of apps/storybook; Electron is not (it is large), so install it in a scratch folder:
//   npm i --prefix /tmp/electron electron
//   ELECTRON=/tmp/electron/node_modules/.bin/electron node apps/storybook/scripts/find-in-page.cjs [storybook-url]
// CI runs this on every push (.github/workflows/ci.yml, "browser" job).
// On Linux without a display, prefix the command with `xvfb-run -a`. The default URL is http://localhost:6006.
const { _electron: electron } = require("playwright");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const base = process.argv[2] ?? "http://localhost:6006";
const cases = [
  { id: "large-tables-find-in-page--far-away-item", needle: "Zebra-7731", expectFound: true },
  { id: "large-tables-find-in-page--custom-item-text", needle: "Quokka", expectFound: true },
  { id: "large-tables-find-in-page--wrapping-cards", needle: "Zebra-7731", expectFound: true },
  { id: "large-tables-find-in-page--disabled", needle: "Zebra-7731", expectFound: false },
];

function probe(needle) {
  const card = [...document.querySelectorAll(".et-card")].find((c) => c.textContent.includes(needle));
  const frame = document.querySelector(".sb-frame");
  const f = frame.getBoundingClientRect();
  const r = card?.getBoundingClientRect();
  return {
    cardRendered: !!card,
    cardInView: !!r && r.top >= f.top - 1 && r.bottom <= f.bottom + 1 && r.left >= f.left - 1 && r.right <= f.right + 1,
    scrollTop: Math.round(frame.scrollTop),
    scrollLeft: Math.round(frame.scrollLeft),
    revealedFindText: document.querySelectorAll(".et-find:not([hidden])").length,
  };
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "et-find-"));
  const main = path.join(dir, "main.cjs");
  fs.writeFileSync(
    main,
    `const { app, BrowserWindow } = require("electron");
app.whenReady().then(() => new BrowserWindow({ width: 1200, height: 800 }).loadURL("about:blank"));`,
  );
  const app = await electron.launch({
    ...(process.env.ELECTRON ? { executablePath: process.env.ELECTRON } : {}),
    args: [main, "--no-sandbox"],
  });
  const page = await app.firstWindow();
  console.log(
    `Electron ${await app.evaluate(() => process.versions.electron)}, Chromium ${await app.evaluate(() => process.versions.chrome)}`,
  );
  let failed = 0;
  // Each case runs in both languages: the note of the other language is hidden, so it must not be matched.
  for (const [{ id, needle, expectFound }, locale] of cases.flatMap((c) => ["en", "ko"].map((l) => [c, l]))) {
    await page.goto(`${base}/iframe.html?id=${id}&viewMode=story${locale === "en" ? "" : `&globals=locale:${locale}`}`);
    await page.waitForSelector(".et-card");
    // Find in page reveals and scrolls to a hidden="until-found" match during a rendering update, so it waits
    // for the page to produce frames. Right after a fresh Electron starts on a CI runner, frames can stall for
    // several seconds (seen: up to 8.5 s), which once made this check give up before the browser scrolled.
    // Wait until the page renders frames before searching.
    const stall = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const start = performance.now();
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(Math.round(performance.now() - start))));
        }),
    );
    if (stall > 1000) console.log(`  (waited ${stall} ms for the page to render frames)`);
    await page.waitForTimeout(800);
    // Timeline for diagnosing failures: beforematch, the placeholder's hidden attribute, scrolling.
    await page.evaluate(() => {
      const t0 = performance.now();
      const at = () => `${Math.round(performance.now() - t0)}ms`;
      window.__events = [];
      const log = (text) => window.__events.push(`${at()} ${text}`);
      document.addEventListener("beforematch", (e) => log(`beforematch row ${e.target.dataset?.row}`), true);
      let scrolls = 0;
      document.addEventListener(
        "scroll",
        (e) => {
          if (scrolls++ < 3) log(`scroll ${Math.round(e.target.scrollTop ?? 0)}`);
        },
        true,
      );
      new MutationObserver((records) => {
        for (const r of records) {
          if (r.target.classList?.contains("et-find") && r.attributeName === "hidden") {
            log(`row ${r.target.dataset.row} hidden=${r.target.getAttribute("hidden")}`);
          }
        }
      }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
      let frames = 0;
      const tick = () => {
        if (frames++ < 30) requestAnimationFrame(tick);
        else log("30 frames");
      };
      requestAnimationFrame(tick);
    });
    const before = await page.evaluate(probe, needle);
    const result = await app.evaluate(
      ({ BrowserWindow }, text) =>
        new Promise((resolve) => {
          const wc = BrowserWindow.getAllWindows()[0].webContents;
          const onFound = (_event, r) => {
            if (r.finalUpdate) {
              wc.off("found-in-page", onFound);
              resolve(r);
            }
          };
          wc.on("found-in-page", onFound);
          setTimeout(() => resolve({ matches: -1 }), 5000);
          wc.findInPage(text);
        }),
      needle,
    );
    // Revealing and scrolling to the match takes a few frames (longer on a cold start), so poll for it.
    let after = await page.evaluate(probe, needle);
    for (let waited = 0; expectFound && !after.cardInView && waited < 8000; waited += 250) {
      await page.waitForTimeout(250);
      after = await page.evaluate(probe, needle);
    }
    await page.waitForTimeout(expectFound ? 300 : 1500);
    after = await page.evaluate(probe, needle);
    await page.screenshot({ path: path.join(dir, `${id}-${locale}.png`) });
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].webContents.stopFindInPage("clearSelection"),
    );
    const ok = expectFound
      ? !before.cardRendered && result.matches > 0 && after.cardInView && after.revealedFindText === 0
      : result.matches === 0 && !after.cardRendered;
    if (!ok) failed++;
    if (!ok || process.env.FIND_TIMELINE) console.log("  timeline:", await page.evaluate(() => window.__events));
    console.log(`${ok ? "ok  " : "FAIL"} [${locale}] ${id} "${needle}": matches ${result.matches}`, { before, after });
  }
  console.log(`Screenshots: ${dir}`);
  await app.close();
  process.exit(failed ? 1 : 0);
})();

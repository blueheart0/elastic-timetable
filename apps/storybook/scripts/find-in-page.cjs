// Checks find in page (Ctrl+F / Cmd+F) on the "Large tables/Find in page" stories with the browser's real find.
//
// Headless browsers cannot open the find bar, so this drives Electron with Playwright and calls
// webContents.findInPage, which runs Chromium's own find-in-page (the code behind Chrome's find bar). That
// is what fires `beforematch` and reveals `hidden="until-found"` content.
//
// Electron and Playwright are not dependencies of the repository (Electron is large). In a scratch folder:
//   npm i electron playwright
//   ELECTRON=$PWD/node_modules/.bin/electron NODE_PATH=$PWD/node_modules node <repo>/apps/storybook/scripts/find-in-page.cjs [storybook-url]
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
  for (const { id, needle, expectFound } of cases) {
    await page.goto(`${base}/iframe.html?id=${id}&viewMode=story`);
    await page.waitForSelector(".et-card");
    await page.waitForTimeout(800);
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
    await page.waitForTimeout(1500);
    const after = await page.evaluate(probe, needle);
    await page.screenshot({ path: path.join(dir, `${id}.png`) });
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].webContents.stopFindInPage("clearSelection"),
    );
    const ok = expectFound
      ? !before.cardRendered && result.matches > 0 && after.cardInView && after.revealedFindText === 0
      : result.matches === 0 && !after.cardRendered;
    if (!ok) failed++;
    console.log(`${ok ? "ok  " : "FAIL"} ${id} "${needle}": matches ${result.matches}`, { before, after });
  }
  console.log(`Screenshots: ${dir}`);
  await app.close();
  process.exit(failed ? 1 : 0);
})();

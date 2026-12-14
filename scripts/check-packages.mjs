// Checks the packages exactly as npm would receive them, before any release.
//
// For each publishable package: `pnpm pack` into a temp folder, then on the tarball
//   - publint (--strict): package.json fields, exports and files that would break consumers
//   - are-the-types-wrong (esm-only profile): type declarations resolve for every export condition
//   - the packed package.json has no "workspace:" ranges left (pnpm must replace them)
//   - README.md and LICENSE are in the tarball
//   - every source map (.js.map, .d.ts.map) points only to files that are in the tarball
// Run after `pnpm build`. Exits non-zero on any problem.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const packages = ["packages/core", "packages/react"];
const out = fs.mkdtempSync(path.join(os.tmpdir(), "et-pack-"));

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: "inherit", ...opts });
const bin = (name) => path.join(root, "node_modules", ".bin", name);

let failed = 0;
for (const dir of packages) {
  const pkgDir = path.join(root, dir);
  const before = new Set(fs.readdirSync(out));
  run("pnpm", ["pack", "--pack-destination", out], { cwd: pkgDir, stdio: ["ignore", "ignore", "inherit"] });
  const tarball = path.join(
    out,
    fs.readdirSync(out).find((f) => !before.has(f)),
  );
  console.log(`\n=== ${dir} → ${path.basename(tarball)}`);

  const steps = [
    ["publint", [bin("publint"), "run", "--strict", tarball]],
    // The packages ship ESM only (no CommonJS build), and CSS files have no types.
    [
      "attw",
      [
        bin("attw"),
        tarball,
        "--profile",
        "esm-only",
        "--exclude-entrypoints",
        "styles.css",
        "themes/astryx.css",
        "themes/astryx-neutral.css",
        "themes/astryx-y2k.css",
        "themes/astryx-matcha.css",
      ],
    ],
  ];
  for (const [name, [cmd, ...args]] of steps) {
    try {
      run(cmd, args);
    } catch {
      console.error(`✗ ${name} failed for ${dir}`);
      failed++;
    }
  }

  const manifest = execFileSync("tar", ["-xzOf", tarball, "package/package.json"], { encoding: "utf8" });
  if (manifest.includes("workspace:")) {
    console.error(`✗ ${dir}: packed package.json still has a "workspace:" range`);
    failed++;
  }

  const files = new Set(
    execFileSync("tar", ["-tzf", tarball], { encoding: "utf8" })
      .split("\n")
      .filter(Boolean)
      .map((f) => f.replace(/^package\//, "")),
  );
  for (const required of ["README.md", "LICENSE"]) {
    if (!files.has(required)) {
      console.error(`✗ ${dir}: ${required} is not in the tarball`);
      failed++;
    }
  }
  let maps = 0;
  for (const file of files) {
    if (!file.endsWith(".map")) continue;
    maps++;
    const map = JSON.parse(execFileSync("tar", ["-xzOf", tarball, `package/${file}`], { encoding: "utf8" }));
    for (const source of map.sources) {
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), map.sourceRoot ?? "", source));
      if (!files.has(target)) {
        console.error(`✗ ${dir}: ${file} points to ${target}, which is not in the tarball`);
        failed++;
      }
    }
  }
  console.log(`source maps: ${maps} checked`);
}

fs.rmSync(out, { recursive: true, force: true });
if (failed) {
  console.error(`\n${failed} package check(s) failed`);
  process.exit(1);
}
console.log("\nAll package checks passed");

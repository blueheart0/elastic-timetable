import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "svelte/compiler";

const pkgDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(pkgDir, "src");
const distDir = path.join(pkgDir, "dist");
const checkOnly = process.argv.includes("--check");

function stripSvelteScript(source, filename) {
  const match = /<script\s+lang="ts">([\s\S]*?)<\/script>/.exec(source);
  if (!match) {
    throw new Error(`Expected <script lang="ts"> block in ${filename}`);
  }
  const stripped = stripTypeScriptTypes(match[1], {
    mode: "transform",
    sourceUrl: filename,
  });
  return source.replace(match[0], `<script>${stripped}</script>`);
}

function verifyCompile(code, filename) {
  for (const generate of ["client", "server"]) {
    const result = compile(code, {
      filename,
      generate,
      runes: true,
    });
    const errors = (result.warnings ?? []).filter((w) => w.code.startsWith("a11y_"));
    if (errors.length > 0) {
      throw new Error(
        `Svelte ${generate} warnings in ${filename}:\n${errors.map((w) => `  [${w.code}] ${w.message}`).join("\n")}`,
      );
    }
  }
}

const svelteSrc = fs.readFileSync(path.join(srcDir, "ElasticTimetable.svelte"), "utf8");
const svelteJs = stripSvelteScript(svelteSrc, "ElasticTimetable.svelte");
verifyCompile(svelteJs, "ElasticTimetable.svelte");

if (checkOnly) {
  console.log("Svelte component check passed (client + server compile OK)");
  process.exit(0);
}

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

execFileSync("tsc", ["-p", "tsconfig.build.json"], { cwd: pkgDir, stdio: "inherit" });

fs.writeFileSync(path.join(distDir, "ElasticTimetable.svelte"), svelteJs, "utf8");
fs.writeFileSync(
  path.join(distDir, "ElasticTimetable.d.svelte.ts"),
  [
    'import type { ElasticTimetableComponent } from "./types.js";',
    "declare const ElasticTimetable: ElasticTimetableComponent;",
    "export default ElasticTimetable;",
    "",
  ].join("\n"),
  "utf8",
);

fs.copyFileSync(path.join(pkgDir, "../core/src/styles.css"), path.join(distDir, "styles.css"));
fs.cpSync(path.join(pkgDir, "../core/src/themes"), path.join(distDir, "themes"), { recursive: true });

console.log("Built @blueheart0/elastic-timetable-svelte");

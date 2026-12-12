// Prints coverage/coverage-summary.json (from `pnpm test:coverage`) as a Markdown table, for the CI job summary.
import fs from "node:fs";

const summary = JSON.parse(fs.readFileSync("coverage/coverage-summary.json", "utf8"));
const metrics = ["statements", "branches", "functions", "lines"];
const pct = (m) => `${m.pct.toFixed(1)}% (${m.covered}/${m.total})`;
const row = (name, m) => `| ${name} | ${metrics.map((k) => pct(m[k])).join(" | ")} |`;
const { total, ...files } = summary;
const rows = Object.entries(files)
  .filter(([, m]) => m.lines.total > 0) // index.ts / types.ts have nothing to run
  .map(([file, m]) => row(file.slice(file.indexOf("packages/")), m));
console.log(
  `## Test coverage\n\n| File | Statements | Branches | Functions | Lines |\n| --- | --: | --: | --: | --: |`,
);
console.log([row("**Total**", total), ...rows].join("\n"));

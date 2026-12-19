/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  packageManager: "pnpm",
  testRunner: "command",
  commandRunner: { command: "pnpm test:bdd" },
  coverageAnalysis: "off",
  // The command runner executes full vitest-cucumber scenarios (Given -> When -> Then).
  // Defaults to columns.ts for fast feedback; pass --mutate to target another module.
  mutate: ["packages/core/src/columns.ts"],
  ignorePatterns: ["apps/**", "docs/**", "coverage/**", "reports/**", ".stryker-tmp/**", "packages/*/dist/**"],
  reporters: ["progress", "clear-text", "html", "json"],
  htmlReporter: { fileName: "reports/mutation-bdd/index.html" },
  jsonReporter: { fileName: "reports/mutation-bdd/mutation.json" },
  thresholds: { high: 80, low: 65, break: 65 },
};

/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  packageManager: "pnpm",
  testRunner: "vitest",
  plugins: ["@stryker-mutator/vitest-runner"],
  vitest: {
    configFile: "vitest.stryker.config.ts",
    related: true,
  },
  // @stryker-mutator/vitest-runner always uses perTest filtering against self-contained unit tests.
  // For vitest-cucumber Given/When/Then specs, use `pnpm test:mutation:bdd` (stryker.bdd.config.mjs).
  coverageAnalysis: "perTest",
  ignoreStatic: false,
  // Browser Mode is unsupported by @stryker-mutator/vitest-runner; mutate pure core & react logic modules.
  mutate: [
    "packages/core/src/**/*.ts",
    "!packages/core/src/**/*.test.ts",
    "!packages/core/src/index.ts",
    "!packages/core/src/types.ts",
    "packages/react/src/drag.ts",
    "packages/react/src/keyboard.ts",
    "packages/react/src/virtual.ts",
  ],
  ignorePatterns: ["apps/**", "docs/**", "coverage/**", "reports/**", ".stryker-tmp/**", "packages/*/dist/**"],
  reporters: ["progress", "clear-text", "html", "json"],
  htmlReporter: { fileName: "reports/mutation/index.html" },
  jsonReporter: { fileName: "reports/mutation/mutation.json" },
  thresholds: { high: 92, low: 85, break: 85 },
};

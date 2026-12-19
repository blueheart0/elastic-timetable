import { defaultClientConditions, defaultServerConditions } from "vite";
import { defineConfig } from "vitest/config";

// Resolve workspace packages to their TypeScript sources, matching vitest.config.ts without Browser Mode.
const SOURCE = "elastic-timetable-source";
const resolve = { conditions: [SOURCE, ...defaultClientConditions] };

export default defineConfig({
  resolve,
  ssr: { resolve: { conditions: [SOURCE, ...defaultServerConditions] } },
  test: {
    include: [
      "packages/core/src/**/*.test.ts",
      "packages/react/src/**/*.test.{ts,tsx}",
      "packages/vue/src/**/*.test.ts",
    ],
    // @amiceli/vitest-cucumber splits Given/When/Then into separate test() calls, while
    // @stryker-mutator/vitest-runner always filters perTest. Exclude BDD specs here so
    // unit tests guarantee accurate mutant kills; run `pnpm test:mutation:bdd` for BDD mutation checks.
    exclude: ["**/*.browser.test.{ts,tsx}", "**/features/**/*.test.ts"],
  },
});

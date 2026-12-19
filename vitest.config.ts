import { svelte } from "@sveltejs/vite-plugin-svelte";
import vue from "@vitejs/plugin-vue";
import { playwright } from "@vitest/browser-playwright";
import { defaultClientConditions, defaultServerConditions } from "vite";
import { defineConfig } from "vitest/config";

// Resolve workspace packages to their TypeScript sources, so tests never need a build first.
const SOURCE = "elastic-timetable-source";
const resolve = { conditions: [SOURCE, ...defaultClientConditions] };

export default defineConfig({
  plugins: [vue(), svelte()],
  resolve,
  ssr: { resolve: { conditions: [SOURCE, ...defaultServerConditions] } },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["packages/*/src/**/*.test.{ts,tsx}"],
          exclude: ["**/*.browser.test.{ts,tsx}"],
        },
      },
      // Layout-dependent code (scroll, measured row heights, find in page) runs in real Chromium.
      // CHROMIUM=/path/to/chrome uses that browser instead of Playwright's own download.
      {
        extends: true,
        test: {
          name: "browser",
          include: ["packages/*/src/**/*.browser.test.{ts,tsx}"],
          setupFiles: ["./vitest.browser-setup.ts"],
          browser: {
            enabled: true,
            headless: true,
            viewport: { width: 1280, height: 900 },
            provider: playwright(
              process.env.CHROMIUM ? { launchOptions: { executablePath: process.env.CHROMIUM } } : {},
            ),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["packages/*/src/**/*.{ts,tsx,svelte}"],
      exclude: ["**/*.test.{ts,tsx}", "**/*.d.ts", "**/TestHarness.svelte"],
      reporter: ["text", "json-summary", "html"],
      reportsDirectory: "coverage",
      // A floor a little under the current numbers (unit + browser tests), so coverage cannot quietly drop.
      thresholds: { statements: 95, branches: 87, functions: 95, lines: 97 },
    },
  },
});

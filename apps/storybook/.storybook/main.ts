import type { StorybookConfig } from "@storybook/react-vite";
import { defaultClientConditions, mergeConfig } from "vite";

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.@(ts|tsx)", "../src/**/*.mdx"],
  addons: ["@storybook/addon-docs"],
  // Sidebar order: guides first, then the component, then the rules and the large-table cases.
  storySorts: [
    {
      order: [
        "Introduction",
        "Getting started",
        "Special cases",
        "ElasticTimetable",
        "Theming",
        [
          "Overview",
          "Variables",
          "Dark mode",
          "Themes",
          "Customizing styles",
          "Variable controls",
          "Astryx themes",
          "Style recipes",
        ],
        "Behavior",
        [
          "R - Rows and the time axis",
          "P - Which rows an item occupies",
          "S - Stacking inside a cell",
          "M - Items that cover several rows",
          "C - Columns",
          "T, I - Time input and validation",
          "V - React rendering",
          "E - Moving and resizing",
        ],
        "Large tables",
        ["Virtualization", "Find in page"],
        "Playground",
      ],
    },
  ],
  framework: { name: "@storybook/react-vite", options: {} },
  core: { disableTelemetry: true },
  // Reading component types for the args table needs the TypeScript 6 compiler API, which TypeScript 7 does not
  // ship. The props table is written by hand instead (src/argTypes.ts).
  typescript: { reactDocgen: false },
  features: { docgenServer: false },
  // Use the packages' TypeScript sources directly (same as the demo), so stories reflect library changes
  // without a build step.
  viteFinal: (viteConfig) =>
    mergeConfig(viteConfig, {
      resolve: { conditions: ["elastic-timetable-source", ...defaultClientConditions] },
    }),
};

export default config;

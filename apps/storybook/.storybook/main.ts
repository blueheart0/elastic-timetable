import type { StorybookConfig } from "@storybook/react-vite";
import { defaultClientConditions, mergeConfig } from "vite";

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.@(ts|tsx)", "../src/**/*.mdx"],
  framework: { name: "@storybook/react-vite", options: {} },
  core: { disableTelemetry: true },
  // Stories render the table themselves instead of mapping args to props, so reading component types for the
  // args table adds nothing. It also needs the TypeScript 6 compiler API, which TypeScript 7 does not ship.
  typescript: { reactDocgen: false },
  features: { docgenServer: false },
  // Use the packages' TypeScript sources directly (same as the demo), so stories reflect library changes
  // without a build step.
  viteFinal: (viteConfig) =>
    mergeConfig(viteConfig, {
      resolve: { conditions: ["@elastic-timetable/source", ...defaultClientConditions] },
    }),
};

export default config;

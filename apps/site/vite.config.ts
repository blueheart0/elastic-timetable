import react from "@vitejs/plugin-react";
import { defaultClientConditions, defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // GitHub Pages serves the site under /<repo>/; the Pages workflow sets SITE_BASE.
  base: process.env.SITE_BASE ?? "/",
  // Astryx Markdown blocks all data: URLs, so never inline bundled images/SVGs.
  build: { assetsInlineLimit: 0 },
  // Use the packages' TypeScript sources directly, like the demo and Storybook.
  resolve: { conditions: ["elastic-timetable-source", ...defaultClientConditions] },
  server: { fs: { allow: ["../.."] } },
});

import react from "@vitejs/plugin-react";
import { defaultClientConditions, defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  base: process.env.DEMO_BASE ?? "/",
  // Use the packages' TypeScript sources directly, so the demo hot-reloads library changes.
  resolve: { conditions: ["@elastic-timetable/source", ...defaultClientConditions] },
});

import react from "@vitejs/plugin-react";
import { defaultClientConditions, defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  base: "./",
  // Benchmark the current library sources, not a stale build.
  resolve: { conditions: ["@elastic-timetable/source", ...defaultClientConditions] },
});

import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defaultClientConditions, defineConfig } from "vite";

export default defineConfig({
  plugins: [svelte()],
  base: process.env.DEMO_BASE ?? "/",
  resolve: { conditions: ["elastic-timetable-source", ...defaultClientConditions] },
});

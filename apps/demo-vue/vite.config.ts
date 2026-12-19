import vue from "@vitejs/plugin-vue";
import { defaultClientConditions, defineConfig } from "vite";

export default defineConfig({
  plugins: [vue()],
  base: process.env.DEMO_BASE ?? "/",
  resolve: { conditions: ["elastic-timetable-source", ...defaultClientConditions] },
});

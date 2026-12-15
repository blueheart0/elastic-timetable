import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@astryxdesign/theme-neutral/fonts.css";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import "@astryxdesign/theme-neutral/theme.css";
import "@blueheart0/elastic-timetable-react/styles.css";
import "@blueheart0/elastic-timetable-react/themes/astryx.css";
import "@blueheart0/elastic-timetable-react/themes/astryx-matcha.css";
import "@blueheart0/elastic-timetable-react/themes/astryx-y2k.css";
import "./site.css";
import { App } from "./App";

const root = document.getElementById("root");
if (!root) throw new Error("#root not found");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

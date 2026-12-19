import "@blueheart0/elastic-timetable-svelte/styles.css";
import "@blueheart0/elastic-timetable-svelte/themes/astryx-neutral.css";
import "@blueheart0/elastic-timetable-svelte/themes/astryx-matcha.css";
import "@blueheart0/elastic-timetable-svelte/themes/astryx-y2k.css";
import { mount } from "svelte";
import "./demo.css";
import App from "./App.svelte";

const target = document.getElementById("app");
if (!target) throw new Error("#app not found");
mount(App, { target });

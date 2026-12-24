// GitHub Pages serves files only: give every site route its own index.html (a copy of the app shell), so a link
// to /docs/theming or /ko/ loads with status 200, and use the same shell as 404.html for anything else.
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const site = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(site, "dist");
const docs = readdirSync(join(site, "../../docs"))
  .filter((f) => f.endsWith(".md") && !f.endsWith(".ko.md"))
  .map((f) => f.slice(0, -3));

const pages = ["ko", "theme-builder", "ko/theme-builder"];
const routes = [...pages, ...docs.flatMap((slug) => [`docs/${slug}`, `ko/docs/${slug}`])];
for (const route of routes) {
  mkdirSync(join(dist, route), { recursive: true });
  copyFileSync(join(dist, "index.html"), join(dist, route, "index.html"));
}
copyFileSync(join(dist, "index.html"), join(dist, "404.html"));
console.log(`prerender-routes: ${routes.length} routes + 404.html`);

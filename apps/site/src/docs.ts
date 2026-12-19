import { strings } from "./i18n";
import { href, type Lang } from "./router";

const REPO = "https://github.com/blueheart0/elastic-timetable";

// Every docs/*.md and docs/*.ko.md as text (docs/reviews/ is internal and not published).
const files = import.meta.glob<string>("../../../docs/*.md", { query: "?raw", import: "default", eager: true });

// Bundle docs/images/* so both GitHub repository Markdown and the Pages site resolve the same relative paths.
const imageAssets = import.meta.glob<string>("../../../docs/images/*.{png,gif,webp,svg}", {
  eager: true,
  import: "default",
  query: "?url",
});

const lightToDark = new Map<string, string>();
for (const [key, url] of Object.entries(imageAssets)) {
  if (!/-light(\.[a-z0-9]+)$/i.test(key)) continue;
  const darkKey = key.replace(/-light(\.[a-z0-9]+)$/i, "-dark$1");
  const darkUrl = imageAssets[darkKey];
  if (darkUrl) lightToDark.set(url, darkUrl);
}

function resolveImage(target: string): string {
  if (/^[a-z]+:/i.test(target)) return target;
  const match = /^(?:\.\/)?(?:docs\/)?images\/([^?#]+)$/.exec(target);
  const file = match?.[1];
  if (!file) return target;
  return imageAssets[`../../../docs/images/${file}`] ?? target;
}

/** Returns the bundled dark-mode counterpart for a `*-light.<ext>` asset URL, if present. */
export function resolveDarkImage(src: string): string | undefined {
  return lightToDark.get(src);
}

export interface DocEntry {
  readonly slug: string;
  readonly group: "guide" | "contributing";
}

/** Sidebar order. A slug is shown only when docs/<slug>.md exists. */
const ORDER: readonly DocEntry[] = [
  { slug: "api", group: "guide" },
  { slug: "frameworks", group: "guide" },
  { slug: "behavior", group: "guide" },
  { slug: "theming", group: "guide" },
  { slug: "customizing", group: "guide" },
  { slug: "performance", group: "guide" },
  { slug: "comparison", group: "guide" },
  { slug: "storybook", group: "contributing" },
  { slug: "releasing", group: "contributing" },
];

export interface DocSearchHit {
  readonly slug: string;
  readonly title: string;
  readonly snippet: string;
}

const stripMarkdown = (markdown: string) =>
  markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`#>*_|~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function searchDocs(query: string, lang: Lang): DocSearchHit[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const hits: { hit: DocSearchHit; titleRank: number }[] = [];
  for (const doc of DOCS) {
    const title = docTitle(doc.slug, lang);
    const body = stripMarkdown(raw(doc.slug, lang) ?? "");
    const titleIdx = title.toLowerCase().indexOf(needle);
    const bodyIdx = body.toLowerCase().indexOf(needle);
    if (titleIdx < 0 && bodyIdx < 0) continue;
    const pos = Math.max(bodyIdx, 0);
    const start = Math.max(0, pos - 36);
    const end = Math.min(body.length, pos + needle.length + 64);
    const prefix = start > 0 ? "…" : "";
    const suffix = end < body.length ? "…" : "";
    hits.push({
      hit: { slug: doc.slug, title, snippet: `${prefix}${body.slice(start, end)}${suffix}` },
      titleRank: titleIdx >= 0 ? 0 : 1,
    });
  }
  return hits.sort((a, b) => a.titleRank - b.titleRank).map((x) => x.hit);
}

function raw(slug: string, lang: Lang): string | undefined {
  const ko = files[`../../../docs/${slug}.ko.md`];
  const en = files[`../../../docs/${slug}.md`];
  return lang === "ko" ? (ko ?? en) : en;
}

export const DOCS: readonly DocEntry[] = ORDER.filter((d) => raw(d.slug, "en") !== undefined);

/** The document's own "# Title". */
export function docTitle(slug: string, lang: Lang): string {
  return /^#\s+(.+)$/m.exec(raw(slug, lang) ?? "")?.[1] ?? slug;
}

/** Concise sidebar navigation title so labels never truncate in the left rail. */
export function docNavTitle(slug: string, lang: Lang): string {
  return strings(lang).docs.navTitle[slug] ?? docTitle(slug, lang);
}

/**
 * The document as Markdown for the site: without its "# Title" (the page renders it), with local images
 * resolved to bundled URLs, links to other docs pointing at their site pages, and repo files pointing at GitHub.
 */
export function docBody(slug: string, lang: Lang): string | undefined {
  const text = raw(slug, lang);
  if (text === undefined) return undefined;
  return (
    text
      .replace(/^#\s+.+\n+/, "")
      // The "[English](./x.md)" / "[한국어](./x.ko.md)" line: the site has its own language switch.
      .replace(/^\[(English|한국어)\]\(\.\/[a-z0-9-]+(?:\.ko)?\.md\)\s*\n+/, "")
      .replace(/(!?)\[([^\]]*)\]\(([^)\s]+)\)/g, (match, bang: string, label: string, target: string) => {
        if (bang === "!") {
          const src = resolveImage(target);
          return src === target ? match : `![${label}](${src})`;
        }
        const link = rewriteLink(target, lang);
        if (link === target) return match;
        // A link that shows a file name ("customizing.md") shows the page title instead.
        const doc = /^(?:\.\/)?(?:docs\/)?([a-z0-9-]+?)(?:\.ko)?\.md$/.exec(label.replace(/`/g, ""));
        const docSlug = doc?.[1];
        const linkText = docSlug && raw(docSlug, "en") !== undefined ? docTitle(docSlug, lang) : label;
        return `[${linkText}](${link})`;
      })
  );
}

function rewriteLink(target: string, lang: Lang): string {
  if (/^[a-z]+:/i.test(target) || target.startsWith("#")) return target;
  const [path = "", hash = ""] = target.split("#");
  const anchor = hash ? `#${hash}` : "";
  // Another document in docs/: its page on the site (behavior.ko.md → the Korean page).
  const doc = /^(?:\.\/)?([a-z0-9-]+?)(\.ko)?\.md$/.exec(path);
  const slug = doc?.[1];
  if (slug && raw(slug, "en") !== undefined) return href(doc?.[2] ? "ko" : lang, `docs/${slug}`) + anchor;
  // Anything else is a file in the repository, relative to docs/.
  const url = new URL(path, `${REPO}/blob/main/docs/`);
  if (path.endsWith("/") || !/\.[a-z0-9]+$/i.test(path)) url.pathname = url.pathname.replace("/blob/", "/tree/");
  return url.href + anchor;
}

export const REPO_URL = REPO;
export const NPM_URL = "https://www.npmjs.com/package/@blueheart0/elastic-timetable-react";

import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Markdown } from "@astryxdesign/core/Markdown";
import { createMarkdownHeadingLinks } from "@astryxdesign/core/Markdown/plugins";
import { Outline, useOutlineFromMarkdown } from "@astryxdesign/core/Outline";
import { SideNav, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { Text } from "@astryxdesign/core/Text";
import { useEffect, useMemo, useState } from "react";
import { DOCS, docBody, docTitle, REPO_URL, searchDocs } from "../docs";
import { strings } from "../i18n";
import { href, type Lang } from "../router";

const headingLinks = createMarkdownHeadingLinks();
const plugins = [headingLinks];

export function DocPage({ lang, slug }: { lang: Lang; slug: string }) {
  const t = strings(lang);
  const [query, setQuery] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const body = docBody(slug, lang);
  const outline = useOutlineFromMarkdown(body ?? "", { plugins }).filter((i) => i.level <= 3);
  const title = docTitle(slug, lang);
  const hits = useMemo(() => searchDocs(query, lang), [query, lang]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 문서 이동 시 모바일 메뉴를 닫습니다.
  useEffect(() => {
    setNavOpen(false);
  }, [slug]);

  useEffect(() => {
    document.title = `${title} · elastic-timetable`;
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
  }, [title]);

  if (body === undefined) return <NotFound lang={lang} />;

  const groups = [
    { key: "guide", title: t.docs.guide },
    { key: "contributing", title: t.docs.contributing },
  ] as const;

  const index = DOCS.findIndex((d) => d.slug === slug);
  const prevDoc = index > 0 ? DOCS[index - 1] : undefined;
  const nextDoc = index >= 0 && index < DOCS.length - 1 ? DOCS[index + 1] : undefined;

  return (
    <div className="doc-layout">
      <div className="doc-nav">
        <button
          type="button"
          className="doc-nav-toggle"
          aria-expanded={navOpen}
          aria-controls="doc-nav-panel"
          onClick={() => setNavOpen((v) => !v)}
        >
          <span>{navOpen ? t.docs.menuClose : t.docs.menuOpen}</span>
          <span aria-hidden="true">{navOpen ? "▴" : "▾"}</span>
        </button>
        <div id="doc-nav-panel" className="doc-nav-panel" data-open={navOpen}>
          <div className="doc-search">
            <input
              type="search"
              className="doc-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.docs.searchPlaceholder}
              aria-label={t.docs.searchLabel}
            />
            {query.trim() !== "" && (
              <section className="doc-search-results" aria-label={t.docs.searchLabel}>
                {hits.length === 0 ? (
                  <p className="doc-search-empty">{t.docs.searchEmpty}</p>
                ) : (
                  hits.map((hit) => (
                    <a
                      key={hit.slug}
                      className="doc-search-item"
                      href={href(lang, `docs/${hit.slug}`)}
                      onClick={() => {
                        setQuery("");
                        setNavOpen(false);
                      }}
                    >
                      <span className="doc-search-title">{hit.title}</span>
                      <span className="doc-search-snippet">{hit.snippet}</span>
                    </a>
                  ))
                )}
              </section>
            )}
          </div>
          <SideNav>
            {groups.map((g) => (
              <SideNavSection key={g.key} title={g.title}>
                {DOCS.filter((d) => d.group === g.key).map((d) => (
                  <SideNavItem
                    key={d.slug}
                    label={docTitle(d.slug, lang)}
                    href={href(lang, `docs/${d.slug}`)}
                    isSelected={d.slug === slug}
                  />
                ))}
              </SideNavSection>
            ))}
          </SideNav>
        </div>
      </div>
      <article className="doc-article">
        <Heading level={1}>{title}</Heading>
        <Markdown plugins={plugins} contentWidth="100%">
          {body}
        </Markdown>
        {(prevDoc || nextDoc) && (
          <nav className="doc-pager" aria-label={t.docs.pagerLabel}>
            {prevDoc ? (
              <Link href={href(lang, `docs/${prevDoc.slug}`)} isStandalone className="doc-pager-link">
                ← {t.docs.prev}: {docTitle(prevDoc.slug, lang)}
              </Link>
            ) : (
              <span />
            )}
            {nextDoc && (
              <Link href={href(lang, `docs/${nextDoc.slug}`)} isStandalone className="doc-pager-link doc-pager-next">
                {t.docs.next}: {docTitle(nextDoc.slug, lang)} →
              </Link>
            )}
          </nav>
        )}
        <Link href={`${REPO_URL}/edit/main/docs/${slug}${lang === "ko" ? ".ko" : ""}.md`} isStandalone>
          {t.docs.edit}
        </Link>
      </article>
      {outline.length > 1 && (
        <aside className="doc-outline">
          <Text type="label" color="secondary" display="block">
            {t.docs.onThisPage}
          </Text>
          <Outline items={outline} density="compact" offset={64} label={t.docs.onThisPage} />
        </aside>
      )}
    </div>
  );
}

export function NotFound({ lang }: { lang: Lang }) {
  const t = strings(lang);
  return (
    <div className="not-found">
      <Heading level={1}>{t.docs.notFound}</Heading>
      <Link href={href(lang)} isStandalone>
        {t.docs.home}
      </Link>
    </div>
  );
}

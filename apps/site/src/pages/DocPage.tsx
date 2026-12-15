import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Markdown } from "@astryxdesign/core/Markdown";
import { createMarkdownHeadingLinks } from "@astryxdesign/core/Markdown/plugins";
import { Outline, useOutlineFromMarkdown } from "@astryxdesign/core/Outline";
import { SideNav, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { Text } from "@astryxdesign/core/Text";
import { useEffect } from "react";
import { DOCS, docBody, docTitle, REPO_URL } from "../docs";
import { strings } from "../i18n";
import { href, type Lang } from "../router";

const headingLinks = createMarkdownHeadingLinks();
const plugins = [headingLinks];

export function DocPage({ lang, slug }: { lang: Lang; slug: string }) {
  const t = strings(lang);
  const body = docBody(slug, lang);
  const outline = useOutlineFromMarkdown(body ?? "", { plugins }).filter((i) => i.level <= 3);
  const title = docTitle(slug, lang);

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

  return (
    <div className="doc-layout">
      <div className="doc-nav">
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
      <article className="doc-article">
        <Heading level={1}>{title}</Heading>
        <Markdown plugins={plugins} contentWidth="100%">
          {body}
        </Markdown>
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

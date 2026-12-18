import { Button } from "@astryxdesign/core/Button";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Markdown } from "@astryxdesign/core/Markdown";
import { Text } from "@astryxdesign/core/Text";
import { HeroDemo } from "../demo/HeroDemo";
import { DOCS, docTitle } from "../docs";
import { strings } from "../i18n";
import { BASE, href, type Lang } from "../router";

const USAGE = `import { ElasticTimetable } from "@blueheart0/elastic-timetable-react";
import "@blueheart0/elastic-timetable-react/styles.css";

const columns = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];

const items = [
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2 },
  { id: "3", column: "b", start: "09:10", end: "09:20", title: "Lee · Review" },
];

export function Schedule() {
  return <ElasticTimetable items={items} columns={columns} start="09:00" end="18:00" step={10} />;
}`;

export function HomePage({ lang }: { lang: Lang }) {
  const t = strings(lang);
  return (
    <div className="home">
      <header className="hero">
        <Heading level={1} type="display-2" textWrap="balance">
          {t.hero.title}
        </Heading>
        <Text type="large" color="secondary" as="p" display="block" textWrap="pretty">
          {t.hero.body}
        </Text>
        <div className="hero-actions">
          <Button label={t.hero.start} variant="primary" href={href(lang, "docs/api")} />
          <Button label={t.hero.storybook} href={`${BASE}storybook/`} />
          <CodeBlock
            code="npm install @blueheart0/elastic-timetable-react"
            language="bash"
            hasLanguageLabel={false}
            size="sm"
          />
        </div>
      </header>

      <HeroDemo lang={lang} />

      <section className="quick" aria-labelledby="quick-title">
        <div className="section-head">
          <Heading level={2} id="quick-title">
            {t.quick.title}
          </Heading>
          <Text color="secondary" as="p" display="block" textWrap="pretty">
            <Markdown display="inline">{t.quick.needs}</Markdown>
          </Text>
        </div>
        <CodeBlock code={USAGE} language="tsx" title="Schedule.tsx" width="100%" />
      </section>

      <section className="cases" aria-labelledby="cases-title">
        <div className="section-head">
          <Heading level={2} id="cases-title">
            {t.cases.title}
          </Heading>
          <Text color="secondary" as="p" display="block" textWrap="pretty">
            {t.cases.intro}
          </Text>
        </div>
        <dl className="case-list">
          {t.cases.items.map(([title, body]) => (
            <div key={title} className="case">
              <dt>
                <Text weight="semibold">{title}</Text>
              </dt>
              <dd>
                <Markdown display="inline">{body}</Markdown>
              </dd>
            </div>
          ))}
        </dl>
        <Link href={href(lang, "docs/behavior")} isStandalone className="cases-more">
          {t.cases.rules}
        </Link>
      </section>

      <section className="doc-index" aria-labelledby="docs-title">
        <Heading level={2} id="docs-title">
          {t.docs.title}
        </Heading>
        <ul className="doc-links">
          {DOCS.map((d) => (
            <li key={d.slug}>
              <Link href={href(lang, `docs/${d.slug}`)} isStandalone weight="semibold">
                {docTitle(d.slug, lang)}
              </Link>
              <Text type="supporting" color="secondary" display="block">
                {t.docs.desc[d.slug]}
              </Text>
            </li>
          ))}
        </ul>
      </section>

      <footer className="site-footer">
        <Text type="supporting" color="secondary">
          {t.footer}
        </Text>
      </footer>
    </div>
  );
}

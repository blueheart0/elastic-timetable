import { Button } from "@astryxdesign/core/Button";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Markdown } from "@astryxdesign/core/Markdown";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { useState } from "react";
import { HeroDemo } from "../demo/HeroDemo";
import { DOCS, docTitle } from "../docs";
import { strings } from "../i18n";
import { BASE, href, type Lang } from "../router";

type Framework = "react" | "vue" | "svelte";

const SNIPPETS: Record<Framework, { label: string; install: string; code: string; language: string; title: string }> = {
  react: {
    label: "React 19",
    install: "npm install @blueheart0/elastic-timetable-react",
    language: "tsx",
    title: "Schedule.tsx",
    code: `import { ElasticTimetable } from "@blueheart0/elastic-timetable-react";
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
}`,
  },
  vue: {
    label: "Vue 3",
    install: "npm install @blueheart0/elastic-timetable-vue",
    language: "html",
    title: "Schedule.vue",
    code: `<script setup lang="ts">
import { ElasticTimetable } from "@blueheart0/elastic-timetable-vue";
import "@blueheart0/elastic-timetable-vue/styles.css";

const columns = [
  { id: "a", label: "Room A" },
  { id: "b", label: "Room B" },
];

const items = [
  { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1 },
  { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2 },
  { id: "3", column: "b", start: "09:10", end: "09:20", title: "Lee · Review" },
];
</script>

<template>
  <ElasticTimetable :items="items" :columns="columns" start="09:00" end="18:00" :step="10" />
</template>`,
  },
  svelte: {
    label: "Svelte 5",
    install: "npm install @blueheart0/elastic-timetable-svelte",
    language: "html",
    title: "Schedule.svelte",
    code: `<script lang="ts">
  import { ElasticTimetable } from "@blueheart0/elastic-timetable-svelte";
  import "@blueheart0/elastic-timetable-svelte/styles.css";

  const columns = [
    { id: "a", label: "Room A" },
    { id: "b", label: "Room B" },
  ];

  const items = [
    { id: "1", column: "a", start: "09:00", end: "09:30", title: "Kim · Fitting", order: 1 },
    { id: "2", column: "a", start: "09:00", end: "09:10", title: "Park · Setup", order: 2 },
    { id: "3", column: "b", start: "09:10", end: "09:20", title: "Lee · Review" },
  ];
</script>

<ElasticTimetable {items} {columns} start="09:00" end="18:00" step={10} />`,
  },
};

export function HomePage({ lang }: { lang: Lang }) {
  const t = strings(lang);
  const [framework, setFramework] = useState<Framework>("react");
  const snippet = SNIPPETS[framework];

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
          <Button label={t.hero.themeBuilder} href={href(lang, "theme-builder")} />
          <Button label={t.hero.storybook} href={`${BASE}storybook/`} />
          <Button label={t.hero.vueDemo} variant="ghost" href={`${BASE}demos/vue/`} />
          <Button label={t.hero.svelteDemo} variant="ghost" href={`${BASE}demos/svelte/`} />
        </div>
        <div className="hero-install">
          <CodeBlock code={snippet.install} language="bash" hasLanguageLabel={false} size="sm" />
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
        <div className="quick-controls">
          <SegmentedControl
            size="sm"
            label={t.quick.frameworkLabel}
            value={framework}
            onChange={(v) => setFramework(v as Framework)}
          >
            <SegmentedControlItem value="react" label="React 19" />
            <SegmentedControlItem value="vue" label="Vue 3" />
            <SegmentedControlItem value="svelte" label="Svelte 5" />
          </SegmentedControl>
          <div className="quick-links">
            <Link href={href(lang, "docs/frameworks")} isStandalone>
              {t.quick.guideLink}
            </Link>
            <Link href={`${BASE}demos/vue/`} isStandalone>
              {t.quick.vueDemo}
            </Link>
            <Link href={`${BASE}demos/svelte/`} isStandalone>
              {t.quick.svelteDemo}
            </Link>
          </div>
        </div>
        <div className="quick-snippets">
          <CodeBlock code={snippet.install} language="bash" hasLanguageLabel={false} size="sm" width="100%" />
          <CodeBlock code={snippet.code} language={snippet.language} title={snippet.title} width="100%" />
        </div>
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

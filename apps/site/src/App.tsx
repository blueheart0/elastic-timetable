import { AppShell } from "@astryxdesign/core/AppShell";
import { LinkProvider } from "@astryxdesign/core/Link";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import { useEffect, useState } from "react";
import { NPM_URL, REPO_URL } from "./docs";
import { strings } from "./i18n";
import { DocPage, NotFound } from "./pages/DocPage";
import { HomePage } from "./pages/HomePage";
import { ThemeBuilderPage } from "./pages/ThemeBuilderPage";
import { BASE, href, type Route, RouterLink, useRoute } from "./router";

type Mode = "system" | "light" | "dark";

function routePath(route: Route): string {
  if (route.page === "theme-builder") return "theme-builder";
  return route.page === "doc" ? `docs/${route.slug}` : "";
}

export function App() {
  const route = useRoute();
  const t = strings(route.lang);
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem("et-site-mode") as Mode | null) ?? "system");

  useEffect(() => {
    localStorage.setItem("et-site-mode", mode);
  }, [mode]);
  useEffect(() => {
    document.documentElement.lang = route.lang;
  }, [route.lang]);

  const topNav = (
    <TopNav
      heading={<TopNavHeading heading="elastic-timetable" headingHref={href(route.lang)} />}
      startContent={
        <>
          <TopNavItem label={t.nav.docs} href={href(route.lang, "docs/api")} isSelected={route.page === "doc"} />
          <TopNavItem
            label={t.nav.themeBuilder}
            href={href(route.lang, "theme-builder")}
            isSelected={route.page === "theme-builder"}
          />
          <TopNavItem label={t.nav.storybook} href={`${BASE}storybook/`} />
          <TopNavItem label={t.nav.github} href={REPO_URL} />
          <TopNavItem label={t.nav.npm} href={NPM_URL} />
        </>
      }
      endContent={
        <>
          <SegmentedControl size="sm" label={t.scheme.label} value={mode} onChange={(v) => setMode(v as Mode)}>
            <SegmentedControlItem value="light" label={t.scheme.light} />
            <SegmentedControlItem value="system" label={t.scheme.system} />
            <SegmentedControlItem value="dark" label={t.scheme.dark} />
          </SegmentedControl>
          <TopNavItem label={t.nav.other} href={href(t.nav.otherLang, routePath(route))}>
            <span lang={t.nav.otherLang}>{t.nav.other}</span>
          </TopNavItem>
        </>
      }
    />
  );

  return (
    <Theme theme={neutralTheme} mode={mode}>
      <LinkProvider component={RouterLink}>
        <AppShell topNav={topNav} height="auto" variant="surface">
          {route.page === "home" && <HomePage lang={route.lang} />}
          {route.page === "theme-builder" && <ThemeBuilderPage lang={route.lang} mode={mode} />}
          {route.page === "doc" && <DocPage lang={route.lang} slug={route.slug} mode={mode} />}
          {route.page === "not-found" && <NotFound lang={route.lang} />}
        </AppShell>
      </LinkProvider>
    </Theme>
  );
}

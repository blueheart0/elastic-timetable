import { type AnchorHTMLAttributes, forwardRef, type MouseEvent, useEffect, useState } from "react";

/** Site base path ("/" in dev, "/elastic-timetable/" on GitHub Pages), always with a trailing slash. */
export const BASE = import.meta.env.BASE_URL.endsWith("/") ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;

export type Lang = "en" | "ko";

export type Route = { lang: Lang } & (
  | { page: "home" }
  | { page: "theme-builder" }
  | { page: "doc"; slug: string }
  | { page: "not-found" }
);

/** Path inside the site, without the base: "", "theme-builder", "docs/theming", "ko/", "ko/docs/theming". */
export function parsePath(pathname: string): Route {
  let rest = pathname.startsWith(BASE) ? pathname.slice(BASE.length) : pathname.replace(/^\//, "");
  let lang: Lang = "en";
  if (rest === "ko" || rest.startsWith("ko/")) {
    lang = "ko";
    rest = rest.slice(2).replace(/^\//, "");
  }
  rest = rest.replace(/\/$/, "").replace(/\/index\.html$/, "");
  if (rest === "" || rest === "index.html") return { lang, page: "home" };
  if (rest === "theme-builder") return { lang, page: "theme-builder" };
  const doc = /^docs\/([a-z0-9-]+)$/.exec(rest);
  if (doc?.[1]) return { lang, page: "doc", slug: doc[1] };
  return { lang, page: "not-found" };
}

export function href(lang: Lang, path = ""): string {
  return `${BASE}${lang === "ko" ? "ko/" : ""}${path}`;
}

export function navigate(to: string) {
  window.history.pushState(null, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parsePath(window.location.pathname));
  useEffect(() => {
    const update = () => {
      setRoute(parsePath(window.location.pathname));
      if (!window.location.hash) window.scrollTo(0, 0);
    };
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  return route;
}

/** Link used by every Astryx component (LinkProvider): same-site page links navigate without a reload. */
export const RouterLink = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement>>(function RouterLink(
  { href: to, onClick, target, ...props },
  ref,
) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || !to || target || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const url = new URL(to, window.location.href);
    const inSite =
      url.origin === window.location.origin &&
      url.pathname.startsWith(BASE) &&
      !url.pathname.startsWith(`${BASE}storybook`) &&
      parsePath(url.pathname).page !== "not-found";
    if (!inSite) return;
    e.preventDefault();
    if (url.pathname === window.location.pathname && url.hash) {
      window.history.pushState(null, "", url.hash);
      document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView();
      return;
    }
    navigate(url.pathname + url.hash);
  };
  return <a ref={ref} href={to} target={target} onClick={handle} {...props} />;
});

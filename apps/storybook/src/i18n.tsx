import type { ReactNode } from "react";

/** A text written in both languages. The toolbar's `locale` decides which one is visible (see preview.css). */
export interface L {
  readonly en: ReactNode;
  readonly ko: ReactNode;
}

/** Inline text in both languages. Hidden by CSS when it is not the current locale. */
export function Bi({ en, ko }: L) {
  return (
    <>
      <span lang="en" data-i18n="">
        {en}
      </span>
      <span lang="ko" data-i18n="">
        {ko}
      </span>
    </>
  );
}

/** Block of MDX in English. Put blank lines inside so MDX parses the Markdown. */
export const En = ({ children }: { readonly children?: ReactNode }) => (
  <div lang="en" data-i18n="">
    {children}
  </div>
);

/** Block of MDX in Korean. */
export const Ko = ({ children }: { readonly children?: ReactNode }) => (
  <div lang="ko" data-i18n="">
    {children}
  </div>
);

/**
 * Markdown text in both languages, for places that only take a string (`docs.description`, argTypes).
 * The Markdown renderer keeps the inline HTML.
 */
export const bi = (en: string, ko: string): string =>
  `<span lang="en" data-i18n>${en}</span><span lang="ko" data-i18n>${ko}</span>`;

/**
 * A link to another Storybook page. `target="_top"` reloads the manager, which would forget the language,
 * so the current locale is added to the address when the link is clicked.
 */
export function Go({ to, children }: { readonly to: string; readonly children?: ReactNode }) {
  return (
    <a
      href={`./?path=/${to}`}
      target="_top"
      onClick={(event) => {
        if (document.documentElement.dataset.locale !== "ko") return;
        const link = event.currentTarget;
        link.href = `${link.getAttribute("href")}&globals=locale:ko`;
      }}
    >
      {children}
    </a>
  );
}

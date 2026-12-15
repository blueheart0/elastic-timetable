import type { Decorator, Preview } from "@storybook/react-vite";
import "@blueheart0/elastic-timetable-react/styles.css";
import "@blueheart0/elastic-timetable-react/themes/astryx.css";
import "@blueheart0/elastic-timetable-react/themes/astryx-neutral.css";
import "@blueheart0/elastic-timetable-react/themes/astryx-matcha.css";
import "@blueheart0/elastic-timetable-react/themes/astryx-y2k.css";
// Real Astryx themes, for the bridge stories. They only apply inside [data-astryx-theme].
import "@astryxdesign/theme-neutral/theme.css";
import "@astryxdesign/theme-matcha/theme.css";
import "@astryxdesign/theme-y2k/theme.css";
// The fonts those themes name (vendored woff2 in the theme packages), so stories show the real type.
import "@astryxdesign/theme-neutral/fonts.css";
import "@astryxdesign/theme-matcha/fonts.css";
import "@astryxdesign/theme-y2k/fonts.css";
import "./preview.css";
import { addons } from "storybook/preview-api";

// The toolbar's language goes on the page root (`data-locale`), and preview.css shows one language from there.
// Set here and not in a decorator so docs pages without stories (Introduction) follow it too.
const applyLocale = ({ globals }: { globals: Record<string, unknown> }) => {
  const locale = globals.locale === "ko" ? "ko" : "en";
  document.documentElement.dataset.locale = locale;
  document.documentElement.lang = locale;
};
addons.getChannel().on("setGlobals", applyLocale);
addons.getChannel().on("updateGlobals", applyLocale);
addons
  .getChannel()
  .on("globalsUpdated", ({ globals }: { globals: Record<string, unknown> }) => applyLocale({ globals }));

type Scheme = "system" | "light" | "dark";
const THEMES = ["et-theme-astryx-neutral", "et-theme-astryx-matcha", "et-theme-astryx-y2k"];

/**
 * The toolbar's color scheme, applied the way an app would: `color-scheme` and `--et-color-scheme` on the
 * page root. Every table inherits it unless a story sets its own (class et--light / et--dark or the variable).
 */
const withColorScheme: Decorator = (Story, context) => {
  const scheme = (context.globals.scheme ?? "system") as Scheme;
  const root = document.documentElement;
  if (scheme === "system") {
    root.style.removeProperty("color-scheme");
    root.style.removeProperty("--et-color-scheme");
  } else {
    root.style.setProperty("color-scheme", scheme);
    root.style.setProperty("--et-color-scheme", scheme);
  }
  // The toolbar's theme preset: its class on the page root, so every table inherits it.
  const theme = context.globals.theme as string | undefined;
  root.classList.remove(...THEMES);
  if (theme && THEMES.includes(theme)) root.classList.add(theme);
  return Story();
};

const preview: Preview = {
  parameters: {
    layout: "padded",
    controls: { expanded: true },
  },
  globalTypes: {
    locale: {
      description: "Language of the guides, notes and prop descriptions",
      toolbar: {
        title: "Language",
        icon: "globe",
        items: [
          { value: "en", title: "English" },
          { value: "ko", title: "한국어" },
        ],
        dynamicTitle: true,
      },
    },
    scheme: {
      description: "Color scheme of the tables (sets --et-color-scheme on the page root)",
      toolbar: {
        title: "Color scheme",
        icon: "contrast",
        items: [
          { value: "system", title: "System (OS setting)" },
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
        dynamicTitle: true,
      },
    },
    theme: {
      description: "Theme preset (themes/*.css), applied with its class on the page root",
      toolbar: {
        title: "Theme",
        icon: "paintbrush",
        items: [
          { value: "default", title: "Default" },
          { value: "et-theme-astryx-neutral", title: "Astryx Neutral" },
          { value: "et-theme-astryx-matcha", title: "Astryx Matcha" },
          { value: "et-theme-astryx-y2k", title: "Astryx Y2K" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { locale: "en", scheme: "system", theme: "default" },
  decorators: [withColorScheme],
};

export default preview;

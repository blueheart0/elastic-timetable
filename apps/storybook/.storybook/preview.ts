import type { Decorator, Preview } from "@storybook/react-vite";
import "@elastic-timetable/react/styles.css";
import "@elastic-timetable/react/themes/ledger.css";
import "@elastic-timetable/react/themes/riso.css";
import "@elastic-timetable/react/themes/cyanotype.css";
import "./preview.css";

type Scheme = "system" | "light" | "dark";
const THEMES = ["et-theme-ledger", "et-theme-riso", "et-theme-cyanotype"];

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
  // The toolbar's example theme: its class on the page root, so every table inherits it.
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
      description: "Example theme (themes/*.css), applied with its class on the page root",
      toolbar: {
        title: "Theme",
        icon: "paintbrush",
        items: [
          { value: "default", title: "Default" },
          { value: "et-theme-ledger", title: "Ledger" },
          { value: "et-theme-riso", title: "Riso" },
          { value: "et-theme-cyanotype", title: "Cyanotype" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { scheme: "system", theme: "default" },
  decorators: [withColorScheme],
};

export default preview;

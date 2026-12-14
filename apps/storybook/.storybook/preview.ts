import type { Decorator, Preview } from "@storybook/react-vite";
import "@elastic-timetable/react/styles.css";
import "./preview.css";

type Scheme = "system" | "light" | "dark";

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
  },
  initialGlobals: { scheme: "system" },
  decorators: [withColorScheme],
};

export default preview;

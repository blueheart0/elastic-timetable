// Loaded before every *.browser.test.tsx: the real stylesheet, so layout (grid tracks, card sizes) is the shipped one.
import "./packages/react/src/styles.css";
// The opt-in themes; they only apply under their class (et-theme-astryx, et-theme-astryx-<name>).
import "./packages/react/src/themes/astryx.css";
import "./packages/react/src/themes/astryx-neutral.css";
import "./packages/react/src/themes/astryx-y2k.css";
import "./packages/react/src/themes/astryx-matcha.css";
// Real Astryx themes, for the bridge tests. They only apply inside [data-astryx-theme].
import "@astryxdesign/theme-neutral/theme.css";
import "@astryxdesign/theme-y2k/theme.css";
import "@astryxdesign/theme-matcha/theme.css";

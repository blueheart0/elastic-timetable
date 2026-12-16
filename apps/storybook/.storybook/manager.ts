import { addons } from "storybook/manager-api";

// The Controls panel (argTypes descriptions) lives in the manager, so it needs the locale too.
// preview.css has the same rule for the preview.
addons.register("locale", (api) => {
  const apply = () => {
    const locale = api.getGlobals().locale === "ko" ? "ko" : "en";
    document.documentElement.dataset.locale = locale;
    document.documentElement.lang = locale;
  };
  api.on("globalsUpdated", apply);
  api.on("setGlobals", apply);
  apply();
});

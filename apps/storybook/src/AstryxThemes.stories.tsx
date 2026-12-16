import { ElasticTimetable } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { bi } from "./i18n";
import { studioBookings, studioColumns } from "./samples";

type Name = "neutral" | "matcha" | "y2k";

interface Props {
  /** The Astryx theme. */
  readonly name: Name;
  /** "bridge": inside a real Astryx theme with `et-theme-astryx`. "preset": `et-theme-astryx-<name>` alone. */
  readonly mode: "bridge" | "preset";
}

/** One theme in light and dark, side by side. */
function Pair({ name, mode }: Props) {
  return (
    <div
      style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 34rem), 1fr))" }}
    >
      {(["light", "dark"] as const).map((scheme) => {
        const table = (
          <ElasticTimetable
            className={mode === "bridge" ? "et-theme-astryx" : `et-theme-astryx-${name} et--${scheme}`}
            aria-label={scheme === "light" ? "Light" : "Dark"}
            items={studioBookings}
            columns={studioColumns}
            start="09:00"
            end="10:30"
            step={10}
            now="09:23"
          />
        );
        if (mode === "preset") return <div key={scheme}>{table}</div>;
        // An Astryx app's page: the theme and color scheme come from the app, the table follows them.
        return (
          <div
            key={scheme}
            data-astryx-theme={name}
            data-theme={scheme}
            style={{
              background: "var(--color-background-body)",
              padding: "1rem",
              borderRadius: "var(--radius-container, 0.75rem)",
            }}
          >
            {table}
          </div>
        );
      })}
    </div>
  );
}

const meta: Meta<typeof Pair> = {
  title: "Theming/Astryx themes",
  component: Pair,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          'Themes taken from [Astryx](https://github.com/facebook/astryx), Meta\'s open-source design system. Each preset also takes its Astryx theme\'s own card and header treatment, so they differ in shape and type, not only color.\n\n**In an Astryx app**, use the bridge. It reads the app\'s live Astryx tokens, so the table follows the app\'s theme and its light/dark switch:\n\n```css\n@import "@blueheart0/elastic-timetable-react/styles.css";\n@import "@blueheart0/elastic-timetable-react/themes/astryx.css";\n```\n\nThen add the class `et-theme-astryx` to the table (`className`) or any parent inside `data-astryx-theme`.\n\n**Without Astryx**, use a preset. Each one is what the bridge computes inside that Astryx theme, generated from the theme package by `scripts/build-astryx-themes.mjs`:\n\n```css\n@import "@blueheart0/elastic-timetable-react/themes/astryx-neutral.css"; /* or astryx-matcha.css, astryx-y2k.css */\n```\n\nThen add `et-theme-astryx-neutral` (or `-matcha`, `-y2k`). The toolbar\'s **Theme** button puts a preset on the page root, so every story can be seen with it.',
          'Meta의 오픈소스 디자인 시스템 [Astryx](https://github.com/facebook/astryx)에서 가져온 테마입니다. 프리셋은 색뿐 아니라 해당 Astryx 테마의 카드와 머리글 모양도 따라가서 형태와 글꼴까지 다릅니다.\n\n**Astryx 앱에서는** 브리지를 씁니다. 브리지는 앱에서 쓰는 Astryx 토큰을 그대로 읽으므로 표가 앱의 테마와 라이트/다크 전환을 따라갑니다.\n\n```css\n@import "@blueheart0/elastic-timetable-react/styles.css";\n@import "@blueheart0/elastic-timetable-react/themes/astryx.css";\n```\n\n그다음 표(`className`)나 `data-astryx-theme` 안쪽의 부모 요소에 `et-theme-astryx` 클래스를 붙입니다.\n\n**Astryx 없이 쓸 때는** 프리셋을 씁니다. 프리셋은 해당 Astryx 테마 안에서 브리지가 계산한 값을 `scripts/build-astryx-themes.mjs`로 테마 패키지에서 생성한 것입니다.\n\n```css\n@import "@blueheart0/elastic-timetable-react/themes/astryx-neutral.css"; /* or astryx-matcha.css, astryx-y2k.css */\n```\n\n그다음 `et-theme-astryx-neutral`(또는 `-matcha`, `-y2k`)을 붙입니다. 도구 모음의 **Theme** 버튼이 페이지 루트에 프리셋을 붙여 주므로 모든 스토리에서 적용된 모습을 볼 수 있습니다.',
        ),
      },
    },
  },
  argTypes: {
    name: { control: "inline-radio", options: ["neutral", "matcha", "y2k"] },
    mode: { control: "inline-radio", options: ["bridge", "preset"] },
  },
};
export default meta;

type Story = StoryObj<typeof Pair>;

/** Inside an Astryx app using the Neutral theme: the bridge reads the app's tokens. */
export const BridgeNeutral: Story = { name: "Bridge: Neutral", args: { name: "neutral", mode: "bridge" } };

/** Inside an Astryx app using the Matcha theme. */
export const BridgeMatcha: Story = { name: "Bridge: Matcha", args: { name: "matcha", mode: "bridge" } };

/** Inside an Astryx app using the Y2K theme. */
export const BridgeY2k: Story = { name: "Bridge: Y2K", args: { name: "y2k", mode: "bridge" } };

/** The Neutral preset, for apps without Astryx: filled cards without an outline. */
export const PresetNeutral: Story = { name: "Preset: Neutral", args: { name: "neutral", mode: "preset" } };

/** The Matcha preset: raised rounded cards, a roomier line. */
export const PresetMatcha: Story = { name: "Preset: Matcha", args: { name: "matcha", mode: "preset" } };

/** The Y2K preset: square outlined cards with an accent stripe, a filled header band. */
export const PresetY2k: Story = { name: "Preset: Y2K", args: { name: "y2k", mode: "preset" } };

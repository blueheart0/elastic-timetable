import { ElasticTimetable } from "@blueheart0/elastic-timetable-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { CSSProperties } from "react";
import { bi } from "./i18n";
import { studioBookings, studioColumns } from "./samples";

/** The public custom properties the default stylesheet reads (packages/react/src/styles.css, docs/theming.md). */
const SIZES = {
  "--et-line-height": [
    "1.75rem",
    { en: "Height of one line (one stacked card).", ko: "한 줄(쌓인 카드 하나)의 높이." },
  ],
  "--et-line-gap": ["2px", { en: "Space between stacked cards.", ko: "쌓인 카드 사이의 간격." }],
  "--et-cell-padding": ["2px", { en: "Padding inside a body cell.", ko: "본문 셀 안쪽 여백." }],
  "--et-column-min-width": ["9rem", { en: "Minimum width of a leaf column.", ko: "리프 열의 최소 너비." }],
  "--et-time-width": ["4.5rem", { en: "Width of the time column.", ko: "시간 열의 너비." }],
  "--et-font-size": ["0.8125rem", { en: "Font size inside the table.", ko: "표 안의 글자 크기." }],
  "--et-bar-width": ["4px", { en: "Width of a duration bar.", ko: "길이 막대의 너비." }],
  "--et-bar-gap": ["3px", { en: "Space between duration bars.", ko: "길이 막대 사이의 간격." }],
  "--et-card-radius": ["4px", { en: "Corner radius of a card.", ko: "카드 모서리 반지름." }],
  "--et-header-font-weight": ["600", { en: "Font weight of column headers.", ko: "열 머리글의 글자 굵기." }],
  "--et-header-align": ["center", { en: "text-align of column headers.", ko: "열 머리글의 text-align." }],
  "--et-card-font-weight": ["inherit", { en: "Font weight of card text.", ko: "카드 글자 굵기." }],
  "--et-card-shadow": [
    "none",
    {
      en: "box-shadow of a card: elevation or an inset accent stripe (takes no space).",
      ko: "카드의 box-shadow. 그림자나 안쪽 강조 띠를 줄 수 있습니다(자리를 차지하지 않습니다).",
    },
  ],
} as const;

/** Defaults as [light, dark]. */
const COLORS = {
  "--et-bg": ["#ffffff", "#0d1117", { en: "Table background.", ko: "표 배경." }],
  "--et-fg": ["#1f2328", "#e6edf3", { en: "Text.", ko: "글자색." }],
  "--et-muted": ["#6a737d", "#8b949e", { en: "Time labels.", ko: "시간 라벨." }],
  "--et-border": ["#e1e4e8", "#30363d", { en: "Grid lines.", ko: "격자선." }],
  "--et-header-bg": ["#f6f8fa", "#161b22", { en: "Header and time column background.", ko: "머리글과 시간 열 배경." }],
  "--et-card-bg": ["#e8f0fe", "#1c2d4a", { en: "Card background.", ko: "카드 배경." }],
  "--et-card-fg": ["#1a3a6b", "#cfe0ff", { en: "Card text.", ko: "카드 글자색." }],
  "--et-card-border": ["#b6cdf7", "#2f4f86", { en: "Card border.", ko: "카드 테두리." }],
  "--et-bar": ["#4f86ec", "#6ea2ff", { en: "Duration bar.", ko: "길이 막대." }],
  "--et-now": [
    "#fff4e5",
    "#2b2111",
    { en: "Background of the row containing `now`.", ko: "`now`가 들어 있는 행의 배경." },
  ],
  "--et-now-accent": ["#cf7300", "#f08c00", { en: "Accent line of the `now` row.", ko: "`now` 행의 강조선." }],
  "--et-now-fg": ["#a35200", "#f08c00", { en: "Text of the current time label.", ko: "현재 시각 라벨의 글자색." }],
  "--et-focus": ["#0969da", "#4493f8", { en: "Focus outline.", ko: "포커스 윤곽선." }],
} as const;

const MOTION = {
  "--et-motion-duration": [
    "160ms",
    { en: "Transitions of cards, duration bars, and state changes.", ko: "카드·기간 막대·상태 전환 길이." },
  ],
  "--et-motion-fast": [
    "110ms",
    {
      en: "Transitions of cells, headers, resize handles, and drop feedback.",
      ko: "셀·헤더·리사이즈 핸들·드롭 피드백 전환 길이.",
    },
  ],
  "--et-motion-enter-duration": [
    "220ms",
    {
      en: "Enter motion of non-virtualized cards (`@starting-style`).",
      ko: "비가상화 카드(`@starting-style`) 진입 모션 길이.",
    },
  ],
  "--et-motion-easing": ["cubic-bezier(0.2, 0, 0, 1)", { en: "Standard transition easing.", ko: "표준 전환 이징." }],
  "--et-motion-spring": [
    "cubic-bezier(0.34, 1.56, 0.64, 1)",
    {
      en: "Spring easing for card pickup and duration bar emphasis (`linear()` in supporting browsers).",
      ko: "카드 집기·기간 막대 강조용 스프링 이징 (`linear()` 지원 브라우저에서 물리 스프링 자동 적용).",
    },
  ],
} as const;

type Var = keyof typeof SIZES | keyof typeof COLORS | keyof typeof MOTION;
type Args = { readonly [K in Var]?: string } & { readonly colorScheme: "inherit" | "light" | "dark" };

const sizeArgTypes = Object.fromEntries(
  Object.entries(SIZES).map(([name, [value, description]]) => [
    name,
    {
      control: "text",
      description: bi(description.en, description.ko),
      table: { category: "Sizes", defaultValue: { summary: value } },
    },
  ]),
);
const motionArgTypes = Object.fromEntries(
  Object.entries(MOTION).map(([name, [value, description]]) => [
    name,
    {
      control: "text",
      description: bi(description.en, description.ko),
      table: { category: "Motion", defaultValue: { summary: value } },
    },
  ]),
);
const colorArgTypes = Object.fromEntries(
  Object.entries(COLORS).map(([name, [light, dark, description]]) => [
    name,
    {
      control: "color",
      description: bi(
        `${description.en} Applies to both schemes; write \`light-dark(a, b)\` in CSS for one value per scheme.`,
        `${description.ko} 라이트와 다크에 같은 값이 적용됩니다. 스킴마다 다른 값을 쓰려면 CSS에서 \`light-dark(a, b)\`를 쓰세요.`,
      ),
      table: {
        category: "Colors",
        defaultValue: { summary: (light as string) === dark ? light : `${light} / ${dark}` },
      },
    },
  ]),
);

const meta: Meta<Args> = {
  title: "Theming/Variable controls",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: bi(
          "The default stylesheet (`@blueheart0/elastic-timetable-react/styles.css`) is plain CSS driven by public `--et-*` custom properties. Set them on `.et`, on any parent (`:root`, your app's theme wrapper) or in `style`; the nearest value wins.\n\nDark mode: by default the table follows the OS (`--et-color-scheme: light dark`). Set `--et-color-scheme: light` or `dark` on a parent, or add the class `et--light` / `et--dark`. The toolbar's **Color scheme** button does this on the page root, like an app would.\n\nSizes stay CSS: rows are `--et-line-height` × lines, so changing a size never needs JavaScript. Placement variables (`--et-lines`, `--et-bar-lane`, `--et-bar-lanes`) belong to the renderer and are not part of the theme. See docs/theming.md.",
          "기본 스타일시트(`@blueheart0/elastic-timetable-react/styles.css`)는 공개된 `--et-*` 커스텀 프로퍼티로 움직이는 순수 CSS입니다. `.et`, 부모 요소(`:root`나 앱의 테마 래퍼), `style` 어디에든 지정할 수 있고 가장 가까운 값이 적용됩니다.\n\n다크 모드는 기본적으로 OS 설정을 따릅니다(`--et-color-scheme: light dark`). 부모에 `--et-color-scheme: light` 또는 `dark`를 지정하거나 `et--light` / `et--dark` 클래스를 붙이면 고정됩니다. 도구 모음의 **Color scheme** 버튼이 실제 앱처럼 페이지 루트에 이 값을 지정합니다.\n\n크기도 CSS로 정해집니다. 행 높이는 `--et-line-height` × 줄 수라서 크기를 바꿀 때 JavaScript가 필요 없습니다. 배치용 변수(`--et-lines`, `--et-bar-lane`, `--et-bar-lanes`)는 렌더러가 쓰는 값이라 테마에 속하지 않습니다. docs/theming.ko.md를 참고하세요.",
        ),
      },
    },
  },
  args: { colorScheme: "inherit" },
  argTypes: {
    colorScheme: {
      control: "inline-radio",
      options: ["inherit", "light", "dark"],
      description: bi(
        "`--et-color-scheme` on this table. `inherit`: not set here, so the toolbar's choice (or the OS) applies.",
        "이 표의 `--et-color-scheme`입니다. `inherit`는 여기서 지정하지 않는다는 뜻이라 도구 모음의 선택(또는 OS 설정)이 적용됩니다.",
      ),
      table: { category: "Color scheme", defaultValue: { summary: "light dark (OS)" } },
    },
    ...sizeArgTypes,
    ...motionArgTypes,
    ...colorArgTypes,
  },
  render: ({ colorScheme, ...vars }) => {
    const style = Object.fromEntries(Object.entries(vars).filter(([, value]) => value)) as Record<string, string>;
    if (colorScheme !== "inherit") style["--et-color-scheme"] = colorScheme;
    return (
      <ElasticTimetable
        items={studioBookings}
        columns={studioColumns}
        start="09:00"
        end="10:30"
        step={10}
        now="09:23"
        style={style as CSSProperties}
      />
    );
  },
};
export default meta;

export const CustomProperties: StoryObj<Args> = { name: "Custom properties" };

export const Light: StoryObj<Args> = { args: { colorScheme: "light" } };

export const Dark: StoryObj<Args> = { args: { colorScheme: "dark" } };

/** Light and dark side by side: the same table, one with `et--light`, one with `et--dark`. */
export const SideBySide: StoryObj<Args> = {
  name: "Side by side",
  render: () => (
    <div
      style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 34rem), 1fr))" }}
    >
      {(["et--light", "et--dark"] as const).map((className) => (
        <ElasticTimetable
          key={className}
          className={className}
          aria-label={className === "et--light" ? "Light" : "Dark"}
          items={studioBookings}
          columns={studioColumns}
          start="09:00"
          end="10:00"
          step={10}
          now="09:23"
        />
      ))}
    </div>
  ),
};

export const Compact: StoryObj<Args> = {
  args: {
    "--et-line-height": "1.25rem",
    "--et-line-gap": "1px",
    "--et-column-min-width": "7rem",
    "--et-time-width": "3.5rem",
    "--et-font-size": "0.75rem",
    "--et-card-radius": "2px",
  },
};

/** A custom palette for both schemes in one rule, with `light-dark()` (set on a parent, as an app would). */
export const WarmLightDark: StoryObj<Args> = {
  name: "Warm (light-dark)",
  render: ({ colorScheme }) => (
    <div
      style={
        {
          "--et-card-bg": "light-dark(#fff3bf, #3d2e00)",
          "--et-card-fg": "light-dark(#5c3c00, #ffe8a3)",
          "--et-card-border": "light-dark(#ffd43b, #8a6d00)",
          "--et-bar": "light-dark(#f59f00, #fcc419)",
          "--et-now": "light-dark(#e6fcf5, #0b2e25)",
          "--et-now-accent": "#0ca678",
          "--et-now-fg": "light-dark(#087f5b, #38d9a9)",
          ...(colorScheme !== "inherit" ? { "--et-color-scheme": colorScheme } : {}),
        } as CSSProperties
      }
    >
      <ElasticTimetable
        items={studioBookings}
        columns={studioColumns}
        start="09:00"
        end="10:30"
        step={10}
        now="09:23"
      />
    </div>
  ),
};

/** Compare tuned motion durations against `0ms` (no motion) side by side. */
export const Motion: StoryObj<Args> = {
  name: "Motion",
  render: () => {
    const ko = typeof document !== "undefined" && document.documentElement.dataset.locale === "ko";
    return (
      <div
        style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 34rem), 1fr))" }}
      >
        {(
          [
            {
              label: ko ? "기본 / 느린 모션 (300ms)" : "Expressive motion (300ms)",
              style: {
                "--et-motion-duration": "300ms",
                "--et-motion-fast": "180ms",
                "--et-motion-enter-duration": "420ms",
              },
            },
            {
              label: ko ? "모션 끄기 (0ms)" : "Motion disabled (0ms)",
              style: {
                "--et-motion-duration": "0ms",
                "--et-motion-fast": "0ms",
                "--et-motion-enter-duration": "0ms",
              },
            },
          ] as const
        ).map((preset) => (
          <div key={preset.label} style={preset.style as CSSProperties}>
            <div style={{ fontSize: "0.75rem", fontWeight: 600, marginBlockEnd: "0.5rem" }}>{preset.label}</div>
            <ElasticTimetable
              aria-label={preset.label}
              items={studioBookings}
              columns={studioColumns}
              start="09:00"
              end="10:00"
              step={10}
              now="09:23"
              onItemClick={() => {}}
              onCellClick={() => {}}
            />
          </div>
        ))}
      </div>
    );
  },
};

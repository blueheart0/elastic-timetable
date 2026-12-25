import { Button } from "@astryxdesign/core/Button";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import {
  type ColumnDef,
  ElasticTimetable,
  enMessages,
  formatMinutes,
  type ItemChangeEvent,
  koMessages,
  type NowIndicatorMode,
  type TimetableItem,
} from "@blueheart0/elastic-timetable-react";
import { type CSSProperties, useMemo, useState } from "react";
import { href, type Lang } from "../router";
import {
  buildCss,
  COLOR_TOKENS,
  type ColorName,
  colorValue,
  type Edits,
  editedStyle,
  GROUPS,
  isEdited,
  MOTION_TOKENS,
  NO_EDITS,
  PRESETS,
  type PresetId,
  type Scheme,
  SIZE_TOKENS,
  sizePx,
  swatchValue,
  type TokenName,
} from "./themeTokens";

const en = {
  title: "Theme builder",
  intro:
    "Adjust the public --et-* CSS variables, check them on a live timetable, and copy the CSS. Color edits are kept separately for light and dark.",
  docs: "Theming reference →",
  preset: "Preset",
  scheme: "Preview scheme",
  light: "Light",
  dark: "Dark",
  now: "Current time",
  nowLine: "Line",
  nowRow: "Row",
  groups: {
    surface: "Surface",
    header: "Header & time column",
    card: "Cards & duration bar",
    state: "Focus & selection",
    now: "Current time",
    shape: "Shape, type & spacing",
    motion: "Motion",
  },
  tokens: {
    "--et-bg": "Table background",
    "--et-fg": "Primary text",
    "--et-border": "Grid lines",
    "--et-header-bg": "Header background",
    "--et-header-fg": "Column header text",
    "--et-muted": "Time labels",
    "--et-card-bg": "Card background",
    "--et-card-fg": "Card text",
    "--et-card-border": "Card border",
    "--et-bar": "Duration bar",
    "--et-focus": "Focus & selection accent",
    "--et-selected-bg": "Selected card background",
    "--et-now": "Current row background",
    "--et-now-accent": "Current time line & accent",
    "--et-now-fg": "Current time label",
    "--et-card-radius": "Card corner radius",
    "--et-font-size": "Font size",
    "--et-line-height": "Line height",
    "--et-line-gap": "Gap between cards",
    "--et-cell-padding": "Cell padding",
    "--et-motion-duration": "Transition duration",
    "--et-motion-enter-duration": "Enter duration",
  } satisfies Record<TokenName, string>,
  value: (token: string) => `${token} value`,
  resetToken: (token: string) => `Reset ${token}`,
  resetAll: "Reset to preset",
  preview: "Live preview",
  hint: "Drag a card to move it, drag its bottom edge to resize, click to select.",
  moved: (title: string, time: string) => `Moved: ${title} to ${time}`,
  output: "CSS",
  outputScope: "Include",
  changed: "Changed only",
  all: "All tokens",
  empty: "No changes yet",
  copy: "Copy CSS",
  copied: "Copied",
  copyFailed: "Copy failed. Select the code and copy it manually.",
  rooms: ["Studio A", "Studio B", "Studio C", "Fitting room"],
  names: ["Kim", "Park", "Cho", "Lee", "Han", "Oh", "Jung", "Kang", "Yoon", "Lim", "Seo", "Shin"],
  services: ["Profile shoot", "Check-in", "Consult", "Family shoot", "Fitting", "Review"],
  footerLabel: "Total",
  footer: (count: number, minutes: number) => `${count} bookings · ${minutes} min`,
};

const ko: typeof en = {
  title: "테마 빌더",
  intro:
    "공개 --et-* CSS 변수를 조정해 실시간 시간표로 확인하고 CSS를 복사합니다. 색상 변경은 라이트와 다크를 따로 저장합니다.",
  docs: "테마 문서 보기 →",
  preset: "프리셋",
  scheme: "미리보기 모드",
  light: "라이트",
  dark: "다크",
  now: "현재 시각 표시",
  nowLine: "선",
  nowRow: "행",
  groups: {
    surface: "배경·표면",
    header: "헤더·시간열",
    card: "카드·기간 막대",
    state: "포커스·선택",
    now: "현재 시각",
    shape: "모서리·글자·간격",
    motion: "모션",
  },
  tokens: {
    "--et-bg": "표 배경",
    "--et-fg": "기본 글자",
    "--et-border": "격자선",
    "--et-header-bg": "헤더 배경",
    "--et-header-fg": "열 헤더 글자",
    "--et-muted": "시간 라벨",
    "--et-card-bg": "카드 배경",
    "--et-card-fg": "카드 글자",
    "--et-card-border": "카드 테두리",
    "--et-bar": "기간 막대",
    "--et-focus": "포커스·선택 강조",
    "--et-selected-bg": "선택 카드 배경",
    "--et-now": "현재 행 배경",
    "--et-now-accent": "현재 시각선·강조",
    "--et-now-fg": "현재 시각 라벨",
    "--et-card-radius": "카드 모서리 반경",
    "--et-font-size": "글자 크기",
    "--et-line-height": "줄 높이",
    "--et-line-gap": "카드 간격",
    "--et-cell-padding": "셀 안쪽 여백",
    "--et-motion-duration": "전환 길이",
    "--et-motion-enter-duration": "진입 모션 길이",
  },
  value: (token) => `${token} 값`,
  resetToken: (token) => `${token} 초기화`,
  resetAll: "프리셋 값으로 초기화",
  preview: "실시간 미리보기",
  hint: "카드를 끌어 옮기고, 아래쪽 가장자리를 끌어 길이를 바꾸고, 눌러서 선택하세요.",
  moved: (title, time) => `옮김: ${title}, ${time}`,
  output: "CSS",
  outputScope: "출력 범위",
  changed: "변경한 값만",
  all: "전체 토큰",
  empty: "아직 변경한 값이 없습니다",
  copy: "CSS 복사",
  copied: "복사됨",
  copyFailed: "복사하지 못했습니다. 코드를 선택해 직접 복사하세요.",
  rooms: ["A 스튜디오", "B 스튜디오", "C 스튜디오", "피팅룸"],
  names: ["김", "박", "조", "이", "한", "오", "정", "강", "윤", "임", "서", "신"],
  services: ["프로필 촬영", "접수", "상담", "가족 촬영", "피팅", "검토"],
  footerLabel: "합계",
  footer: (count, minutes) => `${count}건 · ${minutes}분`,
};

interface Booking extends TimetableItem {
  readonly title: string;
}

const ROOMS = ["a", "b", "c", "fit"] as const;

// [column, start, end, name, service]: stacks at 09:00 and 09:30, long sessions that draw bars.
const BOOKINGS = [
  ["a", "09:00", "10:10", 0, 0],
  ["a", "09:00", "09:10", 1, 1],
  ["a", "09:00", "09:20", 2, 2],
  ["b", "09:00", "09:30", 3, 3],
  ["c", "09:10", "09:20", 4, 5],
  ["fit", "09:00", "09:10", 5, 4],
  ["fit", "09:00", "09:10", 6, 4],
  ["b", "09:30", "10:30", 7, 3],
  ["c", "09:30", "09:40", 8, 2],
  ["c", "09:30", "09:50", 9, 0],
  ["fit", "09:40", "10:20", 10, 4],
  ["a", "10:20", "10:40", 11, 5],
] as const;

function without<R extends object>(record: R, name: string): R {
  return Object.fromEntries(Object.entries(record).filter(([key]) => key !== name)) as R;
}

function ColorControl({
  name,
  label,
  value,
  inputLabel,
  onChange,
}: {
  name: ColorName;
  label: string;
  value: string;
  inputLabel: string;
  onChange: (value: string) => void;
}) {
  // Text being typed; applied once it is a color the browser accepts.
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <>
      <input
        type="color"
        aria-label={`${label} (${name})`}
        value={swatchValue(value)}
        onChange={(e) => {
          setDraft(null);
          onChange(e.target.value);
        }}
      />
      <input
        type="text"
        aria-label={inputLabel}
        spellCheck={false}
        value={draft ?? value}
        onChange={(e) => {
          const next = e.target.value;
          setDraft(next);
          if (CSS.supports("color", next)) onChange(next);
        }}
        onBlur={() => setDraft(null)}
      />
    </>
  );
}

export function ThemeBuilderPage({ lang, mode }: { lang: Lang; mode: "system" | "light" | "dark" }) {
  const t = lang === "ko" ? ko : en;
  const [preset, setPreset] = useState<PresetId>("default");
  const [edits, setEdits] = useState<Edits>(NO_EDITS);
  const [pickedScheme, setPickedScheme] = useState<Scheme | null>(null);
  const [nowIndicator, setNowIndicator] = useState<NowIndicatorMode>("line");
  const [all, setAll] = useState(false);
  const [copy, setCopy] = useState<{ css: string; ok: boolean } | null>(null);
  const [moves, setMoves] = useState<Record<string, { column: string; start: number; end: number }>>({});
  const [selected, setSelected] = useState<readonly string[]>(["4"]);
  const [status, setStatus] = useState<string | null>(null);

  const scheme: Scheme =
    pickedScheme ??
    (mode === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : mode);

  const columns = useMemo<ColumnDef[]>(
    () => ROOMS.map((id, i) => ({ id, label: t.rooms[i] ?? id, ...(i === 0 ? { pinned: "start" as const } : {}) })),
    [t],
  );
  const items = useMemo<Booking[]>(
    () =>
      BOOKINGS.map(([column, start, end, name, service], i) => {
        const id = String(i + 1);
        return { id, column, start, end, title: `${t.names[name]} · ${t.services[service]}`, ...moves[id] };
      }),
    [t, moves],
  );
  const change = (e: ItemChangeEvent<Booking>) => {
    setMoves((prev) => ({ ...prev, [e.item.id]: { column: e.column, start: e.start, end: e.end } }));
    setStatus(t.moved(e.item.title, `${formatMinutes(e.start)}–${formatMinutes(e.end)}`));
  };

  const css = buildCss(preset, edits, all, t.empty);
  const copied = copy?.css === css ? copy : null;
  const copyCss = async () => {
    try {
      await navigator.clipboard.writeText(css);
      setCopy({ css, ok: true });
    } catch {
      setCopy({ css, ok: false });
    }
  };

  const setColor = (name: ColorName, value: string) =>
    setEdits((prev) => ({ ...prev, [scheme]: { ...prev[scheme], [name]: value } }));
  const resetToken = (name: TokenName) =>
    setEdits((prev) => ({
      light: without(prev.light, name),
      dark: without(prev.dark, name),
      sizes: without(prev.sizes, name),
      motion: without(prev.motion, name),
    }));
  const choosePreset = (id: string) => {
    // A preset replaces the whole look, so earlier edits are dropped.
    setPreset(id as PresetId);
    setEdits(NO_EDITS);
  };

  const tokenHead = (name: TokenName) => (
    <div className="tb-token-head">
      <span>
        {t.tokens[name]}
        <code>{name}</code>
      </span>
      {isEdited(name, edits) && (
        <button
          type="button"
          className="tb-token-reset"
          aria-label={t.resetToken(name)}
          onClick={() => resetToken(name)}
        >
          ↺
        </button>
      )}
    </div>
  );

  return (
    <div className="tb">
      <header className="section-head">
        <Heading level={1}>{t.title}</Heading>
        <Text color="secondary" as="p" display="block" textWrap="pretty">
          {t.intro}
        </Text>
        <Link href={href(lang, "docs/theming")} isStandalone>
          {t.docs}
        </Link>
      </header>

      <div className="tb-toolbar">
        <SegmentedControl size="sm" label={t.preset} value={preset} onChange={choosePreset}>
          {Object.entries(PRESETS).map(([id, p]) => (
            <SegmentedControlItem key={id} value={id} label={p.label} />
          ))}
        </SegmentedControl>
        <SegmentedControl size="sm" label={t.scheme} value={scheme} onChange={(v) => setPickedScheme(v as Scheme)}>
          <SegmentedControlItem value="light" label={t.light} />
          <SegmentedControlItem value="dark" label={t.dark} />
        </SegmentedControl>
        <SegmentedControl
          size="sm"
          label={t.now}
          value={nowIndicator}
          onChange={(v) => setNowIndicator(v as NowIndicatorMode)}
        >
          <SegmentedControlItem value="line" label={t.nowLine} />
          <SegmentedControlItem value="row" label={t.nowRow} />
        </SegmentedControl>
        <Button
          label={t.resetAll}
          variant="ghost"
          size="sm"
          onClick={() => setEdits(NO_EDITS)}
          isDisabled={edits === NO_EDITS}
        />
      </div>

      <div className="tb-layout">
        <div className="tb-controls">
          {GROUPS.map((group) => (
            <fieldset key={group}>
              <legend>{t.groups[group]}</legend>
              {COLOR_TOKENS.filter((token) => token.group === group).map(({ name }) => (
                <div key={name} className="tb-token">
                  {tokenHead(name)}
                  <div className="tb-token-inputs">
                    <ColorControl
                      // A new preset or scheme discards half-typed text.
                      key={`${preset}-${scheme}`}
                      name={name}
                      label={t.tokens[name]}
                      inputLabel={t.value(name)}
                      value={colorValue(name, preset, edits, scheme)}
                      onChange={(value) => setColor(name, value)}
                    />
                  </div>
                </div>
              ))}
              {group === "shape" &&
                SIZE_TOKENS.map(({ name, min, max }) => (
                  <div key={name} className="tb-token">
                    {tokenHead(name)}
                    <div className="tb-token-inputs">
                      <input
                        type="range"
                        aria-label={`${t.tokens[name]} (${name})`}
                        min={min}
                        max={max}
                        value={sizePx(name, preset, edits)}
                        onChange={(e) => {
                          const px = Number(e.target.value);
                          setEdits((prev) => ({ ...prev, sizes: { ...prev.sizes, [name]: px } }));
                        }}
                      />
                      <output>{sizePx(name, preset, edits)}px</output>
                    </div>
                  </div>
                ))}
              {group === "motion" &&
                MOTION_TOKENS.map(({ name, min, max, step, ms }) => (
                  <div key={name} className="tb-token">
                    {tokenHead(name)}
                    <div className="tb-token-inputs">
                      <input
                        type="range"
                        aria-label={`${t.tokens[name]} (${name})`}
                        min={min}
                        max={max}
                        step={step}
                        value={edits.motion[name] ?? ms}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          setEdits((prev) => ({ ...prev, motion: { ...prev.motion, [name]: next } }));
                        }}
                      />
                      <output>{edits.motion[name] ?? ms}ms</output>
                    </div>
                  </div>
                ))}
            </fieldset>
          ))}
        </div>

        <div className="tb-main">
          <section aria-label={t.preview} className="tb-preview">
            <div
              className={`tb-table ${PRESETS[preset].className}`}
              style={editedStyle(preset, edits) as CSSProperties}
            >
              <ElasticTimetable<Booking>
                aria-label={t.preview}
                className={`et--${scheme}`}
                items={items}
                columns={columns}
                start="09:00"
                end="11:00"
                step={10}
                now="09:34"
                nowIndicator={nowIndicator}
                messages={lang === "ko" ? koMessages : enMessages}
                selectedIds={selected}
                onSelectionChange={setSelected}
                onItemMove={change}
                onItemResize={change}
                columnFooterLabel={t.footerLabel}
                renderColumnFooter={(_column, meta) => t.footer(meta.itemCount, meta.totalMinutes)}
              />
            </div>
            <Text type="supporting" color="secondary" display="block" as="p">
              <span aria-live="polite">{status ?? t.hint}</span>
            </Text>
          </section>

          <section aria-label={t.output} className="tb-output">
            <div className="tb-toolbar">
              <SegmentedControl
                size="sm"
                label={t.outputScope}
                value={all ? "all" : "changed"}
                onChange={(v) => setAll(v === "all")}
              >
                <SegmentedControlItem value="changed" label={t.changed} />
                <SegmentedControlItem value="all" label={t.all} />
              </SegmentedControl>
              <Button label={copied?.ok ? t.copied : t.copy} variant="primary" size="sm" onClick={copyCss} />
              {/* Success shows on the button; it is repeated here only for screen readers. */}
              <output className={copied?.ok ? "et-sr-only" : "tb-copy-status"}>
                {copied ? (copied.ok ? t.copied : t.copyFailed) : ""}
              </output>
            </div>
            <CodeBlock code={css} language="css" width="100%" hasCopyButton={false} />
          </section>
        </div>
      </div>
    </div>
  );
}

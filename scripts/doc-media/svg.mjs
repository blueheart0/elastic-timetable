import { writeFileSync } from "node:fs";
import { join } from "node:path";

const FONT = `"Noto Sans CJK KR", "Noto Sans KR", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
const MONO = `"Noto Sans Mono CJK KR", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

function themingAnatomy(lang) {
  const ko = lang === "ko";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 390" width="880" height="390" role="img" aria-label="${ko ? "elastic-timetable CSS 변수 해부도" : "elastic-timetable CSS variable anatomy"}">
  <style>
    text { font-family: ${FONT}; fill: #1f2328; }
    .mono { font-family: ${MONO}; font-size: 11.5px; font-weight: 600; fill: #0550ae; }
    .sub { font-size: 11px; fill: #57606a; }
    .head { font-size: 13px; font-weight: 700; fill: #1f2328; }
    .time { font-size: 12px; fill: #6a737d; font-variant-numeric: tabular-nums; }
    .card-t { font-size: 12px; fill: #1a3a6b; font-weight: 500; }
    .line { stroke: #0969da; stroke-width: 1.4; fill: none; stroke-dasharray: 3 2; }
    .dot { fill: #0969da; }
    .chip { fill: #ddf4ff; stroke: #80ccff; stroke-width: 1; }
    .chip-warn { fill: #fff8c5; stroke: #d4a72c; stroke-width: 1; }
    .mono-warn { font-family: ${MONO}; font-size: 11.5px; font-weight: 600; fill: #7d4e00; }
  </style>
  <rect width="880" height="390" rx="10" fill="#ffffff" stroke="#e1e4e8"/>
  <text x="24" y="30" class="head">${ko ? "주요 --et-* CSS 변수 위치 지도 (기본 라이트 테마 기준)" : "Key --et-* CSS variable anatomy (default light palette)"}</text>

  <!-- Timetable mockup -->
  <g transform="translate(175, 78)">
    <rect x="0" y="0" width="500" height="248" rx="6" fill="#ffffff" stroke="#d0d7de" stroke-width="1.2"/>
    <!-- Header -->
    <rect x="0" y="0" width="500" height="36" rx="6" fill="#f6f8fa"/>
    <rect x="0" y="20" width="500" height="16" fill="#f6f8fa"/>
    <line x1="0" y1="36" x2="500" y2="36" stroke="#e1e4e8"/>
    <!-- Time column -->
    <rect x="0" y="36" width="76" height="212" fill="#f6f8fa"/>
    <line x1="76" y1="0" x2="76" y2="248" stroke="#e1e4e8"/>
    <line x1="288" y1="0" x2="288" y2="248" stroke="#e1e4e8"/>
    <!-- Now row (09:10) -->
    <rect x="0" y="132" width="500" height="58" fill="#fff4e5"/>
    <rect x="0" y="132" width="4" height="58" fill="#cf7300"/>
    <!-- Horizontal row lines -->
    <line x1="0" y1="132" x2="500" y2="132" stroke="#e1e4e8"/>
    <line x1="0" y1="190" x2="500" y2="190" stroke="#e1e4e8"/>
    <!-- Header labels -->
    <text x="182" y="23" text-anchor="middle" font-size="12.5" font-weight="600">${ko ? "A 스튜디오" : "Studio A"}</text>
    <text x="394" y="23" text-anchor="middle" font-size="12.5" font-weight="600">${ko ? "B 스튜디오" : "Studio B"}</text>
    <!-- Time labels -->
    <text x="64" y="60" text-anchor="end" class="time">09:00</text>
    <text x="64" y="156" text-anchor="end" class="time" style="fill:#a35200;font-weight:700;">09:10</text>
    <text x="64" y="214" text-anchor="end" class="time">09:20</text>
    <!-- Duration bar -->
    <rect x="82" y="42" width="5" height="142" rx="2.5" fill="#4f86ec"/>
    <!-- Cards row 0 (2 lines) -->
    <rect x="93" y="42" width="189" height="40" rx="4" fill="#e8f0fe" stroke="#b6cdf7"/>
    <text x="103" y="66" class="card-t">${ko ? "김 · 프로필 촬영" : "Kim · Profile"}</text>
    <!-- Resize handle highlight on first card -->
    <rect x="97" y="75" width="181" height="6" rx="2" fill="#0969da" opacity="0.45"/>
    <rect x="93" y="86" width="189" height="40" rx="4" fill="#e8f0fe" stroke="#b6cdf7"/>
    <text x="103" y="110" class="card-t">${ko ? "박 · 접수" : "Park · Check-in"}</text>
    <!-- Card row 1 (now row) -->
    <rect x="294" y="140" width="198" height="40" rx="4" fill="#e8f0fe" stroke="#b6cdf7"/>
    <text x="304" y="164" class="card-t">${ko ? "이 · 가족 촬영" : "Lee · Family"}</text>
    <!-- Card row 2 -->
    <rect x="93" y="198" width="189" height="40" rx="4" fill="#e8f0fe" stroke="#b6cdf7"/>
    <text x="103" y="222" class="card-t">${ko ? "정 · 검토" : "Jung · Review"}</text>
  </g>

  <!-- Callouts: Top -->
  <rect x="175" y="46" width="118" height="22" rx="4" class="chip"/>
  <text x="234" y="61" text-anchor="middle" class="mono">--et-time-width</text>
  <path d="M213 68 L213 78" class="line"/><circle cx="213" cy="78" r="2.8" class="dot"/>

  <rect x="330" y="46" width="116" height="22" rx="4" class="chip"/>
  <text x="388" y="61" text-anchor="middle" class="mono">--et-header-bg</text>
  <path d="M388 68 L388 86" class="line"/><circle cx="388" cy="86" r="2.8" class="dot"/>

  <rect x="468" y="46" width="166" height="22" rx="4" class="chip"/>
  <text x="551" y="61" text-anchor="middle" class="mono">--et-column-min-width</text>
  <path d="M551 68 L551 78" class="line"/><circle cx="551" cy="78" r="2.8" class="dot"/>

  <!-- Callouts: Left -->
  <rect x="18" y="138" width="134" height="22" rx="4" class="chip"/>
  <text x="85" y="153" text-anchor="middle" class="mono">--et-line-height</text>
  <path d="M152 149 L268 140" class="line"/><circle cx="268" cy="140" r="2.8" class="dot"/>

  <rect x="18" y="172" width="112" height="22" rx="4" class="chip"/>
  <text x="74" y="187" text-anchor="middle" class="mono">--et-bar-width</text>
  <path d="M130 183 L257 183" class="line"/><circle cx="257" cy="183" r="2.8" class="dot"/>

  <rect x="18" y="226" width="132" height="22" rx="4" class="chip-warn"/>
  <text x="84" y="241" text-anchor="middle" class="mono-warn">--et-now-accent</text>
  <path d="M150 237 L176 237" stroke="#cf7300" stroke-width="1.4" stroke-dasharray="3 2" fill="none"/><circle cx="176" cy="237" r="2.8" fill="#cf7300"/>

  <!-- Callouts: Right -->
  <rect x="706" y="116" width="144" height="22" rx="4" class="chip"/>
  <text x="778" y="131" text-anchor="middle" class="mono">--et-card-bg / fg</text>
  <path d="M706 127 L458 134" class="line"/><circle cx="458" cy="134" r="2.8" class="dot"/>

  <rect x="706" y="152" width="144" height="22" rx="4" class="chip"/>
  <text x="778" y="167" text-anchor="middle" class="mono">--et-handle-size</text>
  <path d="M706 163 L442 156" class="line"/><circle cx="442" cy="156" r="2.8" class="dot"/>

  <rect x="706" y="188" width="120" height="22" rx="4" class="chip"/>
  <text x="766" y="203" text-anchor="middle" class="mono">--et-line-gap</text>
  <path d="M706 199 L360 162" class="line"/><circle cx="360" cy="162" r="2.8" class="dot"/>

  <rect x="706" y="228" width="108" height="22" rx="4" class="chip-warn"/>
  <text x="760" y="243" text-anchor="middle" class="mono-warn">--et-now</text>
  <path d="M706 239 L667 239" stroke="#cf7300" stroke-width="1.4" stroke-dasharray="3 2" fill="none"/><circle cx="667" cy="239" r="2.8" fill="#cf7300"/>

  <rect x="706" y="278" width="124" height="22" rx="4" class="chip"/>
  <text x="768" y="293" text-anchor="middle" class="mono">--et-card-radius</text>
  <path d="M706 289 L456 296" class="line"/><circle cx="456" cy="296" r="2.8" class="dot"/>

  <!-- Footer note -->
  <text x="24" y="362" class="sub">${ko ? "※ --et-lines, --et-bar-lanes, --et-bar-lane은 렌더러가 직접 쓰는 배치용 변수이므로 덮어쓰지 마세요." : "Note: --et-lines, --et-bar-lanes, and --et-bar-lane are layout variables owned by the renderer. Do not override them."}</text>
</svg>
`;
}

function performanceGridVsAbs(lang) {
  const ko = lang === "ko";
  const rows = [
    { label: ko ? "초기 렌더" : "Initial render", grid: 1009, abs: 1309, ratio: "×1.3" },
    { label: ko ? "리사이즈" : "Resize", grid: 214, abs: 834, ratio: "×3.9" },
    { label: ko ? "아이템 추가" : "Add item", grid: 209, abs: 889, ratio: "×4.2" },
  ];
  const maxVal = 1400;
  const barX = 165;
  const barMaxW = 540;

  const body = rows
    .map((r, i) => {
      const y = 92 + i * 74;
      const gw = Math.max(8, Math.round((r.grid / maxVal) * barMaxW));
      const aw = Math.max(8, Math.round((r.abs / maxVal) * barMaxW));
      return `
  <text x="150" y="${y + 24}" text-anchor="end" class="lbl">${r.label}</text>
  <rect x="${barX}" y="${y}" width="${gw}" height="20" rx="4" fill="#0969da"/>
  <text x="${barX + gw + 8}" y="${y + 14}" class="val-blue">${r.grid.toLocaleString()} ms</text>
  <rect x="${barX}" y="${y + 24}" width="${aw}" height="20" rx="4" fill="#afb8c1"/>
  <text x="${barX + aw + 8}" y="${y + 38}" class="val-gray">${r.abs.toLocaleString()} ms (${r.ratio})</text>`;
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 326" width="840" height="326" role="img" aria-label="${ko ? "CSS Grid와 JS 절대 좌표 성능 비교" : "CSS Grid vs JS absolute positioning benchmark"}">
  <style>
    text { font-family: ${FONT}; fill: #1f2328; }
    .head { font-size: 14px; font-weight: 700; }
    .sub { font-size: 11.5px; fill: #57606a; }
    .lbl { font-size: 13px; font-weight: 600; fill: #24292f; }
    .val-blue { font-size: 12px; font-weight: 700; fill: #0550ae; font-variant-numeric: tabular-nums; }
    .val-gray { font-size: 12px; font-weight: 600; fill: #57606a; font-variant-numeric: tabular-nums; }
  </style>
  <rect width="840" height="326" rx="10" fill="#ffffff" stroke="#e1e4e8"/>
  <text x="24" y="34" class="head">${ko ? "CSS Grid vs JS 절대 좌표 (XL 17,280셀, 한 줄 카드, 낮을수록 빠름)" : "CSS Grid vs JS absolute positioning (XL 17,280 cells, fixed rows, lower is faster)"}</text>
  <!-- Legend -->
  <rect x="24" y="50" width="12" height="12" rx="2" fill="#0969da"/>
  <text x="42" y="60" class="sub">CSS Grid (elastic-timetable)</text>
  <rect x="230" y="50" width="12" height="12" rx="2" fill="#afb8c1"/>
  <text x="248" y="60" class="sub">${ko ? "JS 절대 좌표 (최적 구현 비교군)" : "JS absolute positioning (best-case baseline)"}</text>
  <!-- Subtle gridlines -->
  <line x1="${barX}" y1="80" x2="${barX}" y2="292" stroke="#d0d7de"/>
  <line x1="${barX + Math.round((500 / maxVal) * barMaxW)}" y1="80" x2="${barX + Math.round((500 / maxVal) * barMaxW)}" y2="292" stroke="#f0f3f6"/>
  <line x1="${barX + Math.round((1000 / maxVal) * barMaxW)}" y1="80" x2="${barX + Math.round((1000 / maxVal) * barMaxW)}" y2="292" stroke="#f0f3f6"/>
  ${body}
  <text x="24" y="310" class="sub">${ko ? "출처: apps/bench/results/latest.json (Chromium 158, 5회 중앙값)" : "Source: apps/bench/results/latest.json (Chromium 158, median of 5 runs)"}</text>
</svg>
`;
}

function performanceVirtual2d(lang) {
  const ko = lang === "ko";
  const metrics = [
    { label: ko ? "DOM 노드 수" : "DOM nodes", before: "34,571", after: "280", ratio: "99.2%↓", pct: 0.008 },
    { label: ko ? "초기 렌더" : "Initial render", before: "1,009 ms", after: "71.4 ms", ratio: "14.1×", pct: 0.071 },
    { label: ko ? "리사이즈" : "Resize", before: "214 ms", after: "5.8 ms", ratio: "36.9×", pct: 0.027 },
    { label: ko ? "아이템 추가" : "Add item", before: "209 ms", after: "18.0 ms", ratio: "11.6×", pct: 0.086 },
  ];
  const barX = 165;
  const barMaxW = 480;

  const body = metrics
    .map((m, i) => {
      const y = 88 + i * 62;
      const aw = Math.max(8, Math.round(m.pct * barMaxW));
      return `
  <text x="150" y="${y + 22}" text-anchor="end" class="lbl">${m.label}</text>
  <rect x="${barX}" y="${y}" width="${barMaxW}" height="18" rx="4" fill="#d0d7de"/>
  <text x="${barX + barMaxW + 10}" y="${y + 13}" class="val-gray">${m.before}</text>
  <rect x="${barX}" y="${y + 22}" width="${aw}" height="18" rx="4" fill="#1a7f37"/>
  <text x="${barX + aw + 10}" y="${y + 35}" class="val-green">${m.after}  (${m.ratio})</text>`;
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 364" width="840" height="364" role="img" aria-label="${ko ? "2D 가상화 적용 전후 비교" : "2D virtualization before and after comparison"}">
  <style>
    text { font-family: ${FONT}; fill: #1f2328; }
    .head { font-size: 14px; font-weight: 700; }
    .sub { font-size: 11.5px; fill: #57606a; }
    .lbl { font-size: 13px; font-weight: 600; fill: #24292f; }
    .val-gray { font-size: 12px; font-weight: 600; fill: #57606a; font-variant-numeric: tabular-nums; }
    .val-green { font-size: 12px; font-weight: 700; fill: #116329; font-variant-numeric: tabular-nums; }
  </style>
  <rect width="840" height="364" rx="10" fill="#ffffff" stroke="#e1e4e8"/>
  <text x="24" y="34" class="head">${ko ? "2D 가상화 효과 (XL 17,280셀, 한 줄 카드, 각 항목 기준치=100%)" : "Impact of 2D virtualization (XL 17,280 cells, fixed rows, normalized to baseline)"}</text>
  <rect x="24" y="50" width="12" height="12" rx="2" fill="#d0d7de"/>
  <text x="42" y="60" class="sub">${ko ? "가상화 없음 (grid)" : "No virtualization (grid)"}</text>
  <rect x="195" y="50" width="12" height="12" rx="2" fill="#1a7f37"/>
  <text x="213" y="60" class="sub">${ko ? "행 + 열 2D 가상화 (grid-virtual-2d)" : "Row + column 2D virtualization (grid-virtual-2d)"}</text>
  <line x1="${barX}" y1="78" x2="${barX}" y2="332" stroke="#d0d7de"/>
  ${body}
  <text x="24" y="348" class="sub">${ko ? '※ 1,500셀 이상이면 virtualize="auto"로 자동 활성화됩니다. 스크롤 1스텝도 18.5 ms → 11.0 ms로 줄었습니다.' : 'Note: virtualize="auto" turns on at 1,500+ cells. One scroll step also drops from 18.5 ms to 11.0 ms.'}</text>
</svg>
`;
}

function comparisonDiagram(lang) {
  const ko = lang === "ko";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 310" width="880" height="310" role="img" aria-label="${ko ? "고정축 캘린더와 elastic-timetable 비교" : "Fixed-axis calendar vs elastic-timetable"}">
  <style>
    text { font-family: ${FONT}; fill: #1f2328; }
    .panel-t { font-size: 13.5px; font-weight: 700; }
    .panel-s { font-size: 11.5px; fill: #57606a; }
    .col-h { font-size: 12px; font-weight: 600; fill: #24292f; }
    .time { font-size: 11px; fill: #6a737d; font-variant-numeric: tabular-nums; }
    .tiny { font-size: 10.5px; fill: #57606a; }
    .card-t { font-size: 11.5px; fill: #1a3a6b; font-weight: 500; }
    .bad-t { font-size: 10.5px; fill: #82071e; font-weight: 600; }
  </style>
  <rect width="880" height="310" rx="10" fill="#ffffff" stroke="#e1e4e8"/>

  <!-- Left: Fixed-axis calendar -->
  <g transform="translate(22, 20)">
    <rect width="406" height="270" rx="8" fill="#fafafa" stroke="#d0d7de"/>
    <text x="16" y="26" class="panel-t" style="fill:#82071e;">${ko ? "일반 고정축 캘린더" : "Typical fixed-axis calendar"}</text>
    <text x="16" y="44" class="panel-s">${ko ? "같은 시간 예약 3건 → 가로 분할로 글자 잘림 / 숨김" : "3 overlapping bookings → narrow split or +more popover"}</text>

    <g transform="translate(16, 62)">
      <rect width="374" height="156" rx="5" fill="#ffffff" stroke="#d0d7de"/>
      <rect width="374" height="28" rx="5" fill="#f0f2f5"/>
      <rect y="14" width="374" height="14" fill="#f0f2f5"/>
      <line x1="0" y1="28" x2="374" y2="28" stroke="#d0d7de"/>
      <line x1="56" y1="0" x2="56" y2="156" stroke="#e1e4e8"/>
      <line x1="215" y1="0" x2="215" y2="156" stroke="#e1e4e8"/>
      <line x1="0" y1="92" x2="374" y2="92" stroke="#e1e4e8"/>
      <text x="135" y="18" text-anchor="middle" class="col-h">${ko ? "A 스튜디오" : "Studio A"}</text>
      <text x="294" y="18" text-anchor="middle" class="col-h">${ko ? "B 스튜디오" : "Studio B"}</text>
      <text x="48" y="48" text-anchor="end" class="time">09:00</text>
      <text x="48" y="112" text-anchor="end" class="time">09:10</text>

      <!-- Squeezed 3 cards -->
      <rect x="61" y="34" width="48" height="52" rx="3" fill="#ffebe9" stroke="#ff8182"/>
      <text x="65" y="54" class="bad-t">${ko ? "김…" : "Kim…"}</text>
      <rect x="111" y="34" width="48" height="52" rx="3" fill="#ffebe9" stroke="#ff8182"/>
      <text x="115" y="54" class="bad-t">${ko ? "박…" : "Park…"}</text>
      <rect x="161" y="34" width="48" height="52" rx="3" fill="#ffebe9" stroke="#ff8182"/>
      <text x="165" y="54" class="bad-t">+1</text>

      <!-- Room B -->
      <rect x="221" y="34" width="147" height="52" rx="3" fill="#eef1f4" stroke="#d0d7de"/>
      <text x="230" y="56" class="tiny">${ko ? "이 · 가족 촬영" : "Lee · Family shoot"}</text>
      <rect x="61" y="98" width="148" height="32" rx="3" fill="#eef1f4" stroke="#d0d7de"/>
      <text x="70" y="118" class="tiny">${ko ? "정 · 검토" : "Jung · Review"}</text>
    </g>
    <text x="16" y="246" class="bad-t">${ko ? "✕ 제목이 잘리거나 숨겨지고 접수 순서(order)가 흐려짐" : "✕ Titles truncate or hide; queue order is lost"}</text>
  </g>

  <!-- Right: elastic-timetable -->
  <g transform="translate(452, 20)">
    <rect width="406" height="270" rx="8" fill="#f6fbff" stroke="#80ccff"/>
    <text x="16" y="26" class="panel-t" style="fill:#0550ae;">elastic-timetable</text>
    <text x="16" y="44" class="panel-s">${ko ? "행이 3줄로 늘어나 전폭 스택 · 빈 방도 시각선 일치" : "Row grows to 3 lines · full-width stack · aligned columns"}</text>

    <g transform="translate(16, 62)">
      <rect width="374" height="156" rx="5" fill="#ffffff" stroke="#b6cdf7"/>
      <rect width="374" height="28" rx="5" fill="#f0f6ff"/>
      <rect y="14" width="374" height="14" fill="#f0f6ff"/>
      <line x1="0" y1="28" x2="374" y2="28" stroke="#cfe0ff"/>
      <line x1="56" y1="0" x2="56" y2="156" stroke="#e1e9f5"/>
      <line x1="215" y1="0" x2="215" y2="156" stroke="#e1e9f5"/>
      <line x1="0" y1="118" x2="374" y2="118" stroke="#cfe0ff"/>
      <text x="135" y="18" text-anchor="middle" class="col-h">${ko ? "A 스튜디오" : "Studio A"}</text>
      <text x="294" y="18" text-anchor="middle" class="col-h">${ko ? "B 스튜디오" : "Studio B"}</text>
      <text x="48" y="48" text-anchor="end" class="time">09:00</text>
      <text x="48" y="138" text-anchor="end" class="time" style="fill:#0550ae;font-weight:700;">09:10</text>

      <!-- Full-width stacked 3 cards -->
      <rect x="61" y="34" width="148" height="24" rx="3" fill="#e8f0fe" stroke="#b6cdf7"/>
      <text x="69" y="50" class="card-t">${ko ? "1. 김 · 프로필 촬영" : "1. Kim · Profile shoot"}</text>
      <rect x="61" y="61" width="148" height="24" rx="3" fill="#e8f0fe" stroke="#b6cdf7"/>
      <text x="69" y="77" class="card-t">${ko ? "2. 박 · 접수" : "2. Park · Check-in"}</text>
      <rect x="61" y="88" width="148" height="24" rx="3" fill="#e8f0fe" stroke="#b6cdf7"/>
      <text x="69" y="104" class="card-t">${ko ? "3. 조 · 상담" : "3. Cho · Consult"}</text>

      <!-- Room B aligned -->
      <rect x="221" y="34" width="147" height="24" rx="3" fill="#e8f0fe" stroke="#b6cdf7"/>
      <text x="229" y="50" class="card-t">${ko ? "이 · 가족 촬영" : "Lee · Family shoot"}</text>

      <!-- Next row aligned across both columns -->
      <rect x="61" y="124" width="148" height="24" rx="3" fill="#e8f0fe" stroke="#b6cdf7"/>
      <text x="69" y="140" class="card-t">${ko ? "정 · 검토" : "Jung · Review"}</text>
    </g>
    <text x="16" y="246" style="font-size:10.5px;fill:#116329;font-weight:600;">${ko ? "✓ 카드 제목 전체 표시 · order 순서 고정 · 모든 열 09:10 수평선 일치" : "✓ Full titles visible · explicit order · 09:10 line aligned"}</text>
  </g>
</svg>
`;
}

export function generateSvgs(outDir) {
  const files = [
    ["theming-anatomy-ko.svg", themingAnatomy("ko")],
    ["theming-anatomy-en.svg", themingAnatomy("en")],
    ["performance-grid-vs-abs-ko.svg", performanceGridVsAbs("ko")],
    ["performance-grid-vs-abs-en.svg", performanceGridVsAbs("en")],
    ["performance-virtual-2d-ko.svg", performanceVirtual2d("ko")],
    ["performance-virtual-2d-en.svg", performanceVirtual2d("en")],
    ["comparison-elastic-vs-fixed-ko.svg", comparisonDiagram("ko")],
    ["comparison-elastic-vs-fixed-en.svg", comparisonDiagram("en")],
  ];
  for (const [name, content] of files) {
    writeFileSync(join(outDir, name), content, "utf8");
    console.log(`svg: ${name} (${Buffer.byteLength(content)} B)`);
  }
}

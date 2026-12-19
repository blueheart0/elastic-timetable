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

function apiCoreFlow(lang) {
  const ko = lang === "ko";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 270" width="880" height="270" role="img" aria-label="${ko ? "코어 computeLayout 및 DOM 컨트롤러 파이프라인" : "Core computeLayout and DOM controller pipeline"}">
  <defs>
    <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#57606a"/>
    </marker>
    <marker id="arr-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#0969da"/>
    </marker>
  </defs>
  <style>
    text { font-family: ${FONT}; fill: #1f2328; }
    .head { font-size: 13.5px; font-weight: 700; }
    .bt { font-size: 12.5px; font-weight: 700; }
    .sub { font-size: 10.5px; fill: #57606a; }
    .mono { font-family: ${MONO}; font-size: 10.5px; fill: #0550ae; font-weight: 600; }
    .mono-d { font-family: ${MONO}; font-size: 10.5px; fill: #24292f; }
    .edge { stroke: #57606a; stroke-width: 1.6; fill: none; marker-end: url(#arr); }
    .edge-b { stroke: #0969da; stroke-width: 1.6; fill: none; marker-end: url(#arr-b); }
  </style>
  <rect width="880" height="270" rx="10" fill="#ffffff" stroke="#e1e4e8"/>
  <text x="24" y="30" class="head">${ko ? "공용 코어 엔진 · DOM 컨트롤러 · CSS 파이프라인 (v0.4.0)" : "Shared core engine, DOM controllers, and CSS pipeline (v0.4.0)"}</text>

  <!-- Input -->
  <rect x="22" y="70" width="160" height="136" rx="8" fill="#f6f8fa" stroke="#d0d7de"/>
  <text x="36" y="96" class="bt">${ko ? "1. 입력 데이터" : "1. Input"}</text>
  <text x="36" y="120" class="mono-d">items[]</text>
  <text x="36" y="140" class="mono-d">columns[] (nested)</text>
  <text x="36" y="160" class="mono-d">start, end, step</text>
  <text x="36" y="180" class="mono-d">mode, maxBarLanes</text>

  <path d="M182 138 L208 138" class="edge"/>

  <!-- Core -->
  <rect x="212" y="56" width="204" height="164" rx="8" fill="#ddf4ff" stroke="#54aeff" stroke-width="1.4"/>
  <text x="314" y="80" text-anchor="middle" class="mono">@blueheart0/elastic-timetable</text>
  <rect x="228" y="92" width="172" height="34" rx="5" fill="#ffffff" stroke="#80ccff"/>
  <text x="314" y="113" text-anchor="middle" class="bt" style="fill:#0550ae;">computeLayout()</text>
  <rect x="228" y="134" width="172" height="34" rx="5" fill="#f6fbff" stroke="#80ccff"/>
  <text x="314" y="155" text-anchor="middle" class="mono">/dom · styles.css</text>
  <text x="314" y="188" text-anchor="middle" class="sub">${ko ? "의존성 0개 · ESM 전용" : "0 dependencies · ESM only"}</text>
  <text x="314" y="205" text-anchor="middle" class="sub">${ko ? "드래그·가상화·테마 단일 원본" : "Shared drag · virtual · themes"}</text>

  <path d="M416 138 L440 138" class="edge-b"/>

  <!-- Output -->
  <rect x="444" y="70" width="150" height="136" rx="8" fill="#f6f8fa" stroke="#d0d7de"/>
  <text x="458" y="96" class="bt">${ko ? "2. 배치 · 제어" : "2. Output"}</text>
  <text x="458" y="120" class="mono-d">rows[] (lines)</text>
  <text x="458" y="140" class="mono-d">placements[]</text>
  <text x="458" y="160" class="mono-d">barLanes, skipped</text>
  <text x="458" y="180" class="mono-d">DOM controllers</text>

  <!-- Branches -->
  <path d="M594 100 L610 100 L610 68 L624 68" class="edge-b"/>
  <path d="M594 126 L624 126" class="edge-b"/>
  <path d="M594 152 L610 152 L610 184 L624 184" class="edge-b"/>
  <path d="M594 176 L610 176 L610 226 L624 226" class="edge"/>

  <!-- React -->
  <rect x="628" y="44" width="230" height="44" rx="7" fill="#f6fbff" stroke="#0969da" stroke-width="1.2"/>
  <text x="640" y="63" class="mono" style="font-size:10px;">elastic-timetable-react</text>
  <text x="640" y="79" class="sub">${ko ? "React 19 · render* props · ref" : "React 19 · render* props · ref"}</text>

  <!-- Vue -->
  <rect x="628" y="100" width="230" height="44" rx="7" fill="#edfaf2" stroke="#1a7f37" stroke-width="1.2"/>
  <text x="640" y="119" class="mono" style="fill:#116329;font-size:10px;">elastic-timetable-vue</text>
  <text x="640" y="135" class="sub">${ko ? "Vue 3.5+ · #slots · useTemplateRef" : "Vue 3.5+ · #slots · useTemplateRef"}</text>

  <!-- Svelte -->
  <rect x="628" y="156" width="230" height="44" rx="7" fill="#fff4ed" stroke="#bc4c00" stroke-width="1.2"/>
  <text x="640" y="175" class="mono" style="fill:#953800;font-size:10px;">elastic-timetable-svelte</text>
  <text x="640" y="191" class="sub">${ko ? "Svelte 5 · Snippets · bind:this" : "Svelte 5 · Snippets · bind:this"}</text>

  <!-- Custom -->
  <rect x="628" y="210" width="230" height="32" rx="7" fill="#fafafa" stroke="#d0d7de"/>
  <text x="743" y="230" text-anchor="middle" class="sub">${ko ? "직접 렌더링 (DOM · Canvas · 기타)" : "Custom renderer (DOM · Canvas · any)"}</text>

  <text x="24" y="254" class="sub">${ko ? "React·Vue·Svelte 세 어댑터가 동일한 코어·DOM 컨트롤러·CSS를 공유하므로 모든 동작과 접근성이 100% 일치합니다." : "React, Vue, and Svelte share the exact same core, DOM controllers, and CSS for 100% parity."}</text>
</svg>
`;
}

function customizingSelectors(lang) {
  const ko = lang === "ko";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 410" width="880" height="410" role="img" aria-label="${ko ? "공개 CSS 선택자와 data-* 속성 DOM 위치 지도" : "Public CSS selectors and data-* attributes map"}">
  <style>
    text { font-family: ${FONT}; fill: #1f2328; }
    .head { font-size: 13.5px; font-weight: 700; }
    .sub { font-size: 11px; fill: #57606a; }
    .mono { font-family: ${MONO}; font-size: 10.5px; font-weight: 600; fill: #0550ae; }
    .mono-p { font-family: ${MONO}; font-size: 10.5px; font-weight: 600; fill: #6639ba; }
    .mono-r { font-family: ${MONO}; font-size: 10.5px; font-weight: 600; fill: #9a6700; }
    .chip { fill: #ddf4ff; stroke: #80ccff; stroke-width: 1; }
    .chip-p { fill: #fbefff; stroke: #d8b9ff; stroke-width: 1; }
    .chip-r { fill: #fff8c5; stroke: #d4a72c; stroke-width: 1; }
    .line { stroke: #0969da; stroke-width: 1.3; fill: none; stroke-dasharray: 3 2; }
    .line-p { stroke: #8250df; stroke-width: 1.3; fill: none; stroke-dasharray: 3 2; }
    .line-r { stroke: #bf8700; stroke-width: 1.3; fill: none; stroke-dasharray: 3 2; }
    .col-h { font-size: 11.5px; font-weight: 600; fill: #24292f; }
    .time { font-size: 11px; fill: #6a737d; font-variant-numeric: tabular-nums; }
    .card-t { font-size: 11.5px; fill: #1a3a6b; font-weight: 500; }
  </style>
  <rect width="880" height="410" rx="10" fill="#ffffff" stroke="#e1e4e8"/>
  <text x="24" y="28" class="head">${ko ? "공개 CSS 선택자 · data-* 속성 DOM 위치 지도" : "Public CSS selectors and data-* attribute map"}</text>

  <!-- Timetable mockup -->
  <g transform="translate(215, 78)">
    <rect x="0" y="0" width="450" height="256" rx="6" fill="#ffffff" stroke="#0969da" stroke-width="1.5"/>
    <!-- Group header -->
    <rect x="0" y="0" width="450" height="28" rx="6" fill="#eef2f6"/>
    <rect x="0" y="16" width="450" height="12" fill="#eef2f6"/>
    <!-- Leaf header -->
    <rect x="0" y="28" width="450" height="28" fill="#f6f8fa"/>
    <!-- Corner -->
    <rect x="0" y="0" width="68" height="56" rx="6" fill="#e6ebf1"/>
    <rect x="52" y="0" width="16" height="56" fill="#e6ebf1"/>
    <rect x="0" y="42" width="68" height="14" fill="#e6ebf1"/>
    <!-- Time column -->
    <rect x="0" y="56" width="68" height="200" fill="#f6f8fa"/>
    <!-- Now row -->
    <rect x="0" y="152" width="450" height="52" fill="#fff4e5"/>
    <rect x="0" y="152" width="4" height="52" fill="#cf7300"/>
    <!-- Lines -->
    <line x1="68" y1="0" x2="68" y2="256" stroke="#d0d7de"/>
    <line x1="68" y1="28" x2="450" y2="28" stroke="#d0d7de"/>
    <line x1="0" y1="56" x2="450" y2="56" stroke="#d0d7de"/>
    <line x1="259" y1="28" x2="259" y2="256" stroke="#e1e4e8"/>
    <line x1="0" y1="152" x2="450" y2="152" stroke="#e1e4e8"/>
    <line x1="0" y1="204" x2="450" y2="204" stroke="#e1e4e8"/>

    <!-- Header texts -->
    <text x="259" y="18" text-anchor="middle" class="col-h">Day 1</text>
    <text x="163" y="46" text-anchor="middle" class="col-h">${ko ? "A실" : "Room A"}</text>
    <text x="354" y="46" text-anchor="middle" class="col-h">${ko ? "B실" : "Room B"}</text>
    <!-- Time texts -->
    <text x="58" y="80" text-anchor="end" class="time">09:00</text>
    <text x="58" y="176" text-anchor="end" class="time" style="fill:#a35200;font-weight:700;">09:10</text>
    <text x="58" y="228" text-anchor="end" class="time">09:20</text>

    <!-- Duration bar -->
    <rect x="74" y="62" width="5" height="136" rx="2.5" fill="#4f86ec"/>
    <!-- Card 1 (with start/end resize handles) -->
    <rect x="85" y="62" width="168" height="38" rx="4" fill="#e8f0fe" stroke="#b6cdf7"/>
    <rect x="91" y="62" width="156" height="4" rx="2" fill="#0969da" opacity="0.45"/>
    <rect x="91" y="96" width="156" height="4" rx="2" fill="#0969da" opacity="0.45"/>
    <text x="94" y="85" class="card-t">${ko ? "김 · 상담" : "Kim · Consult"}</text>
    <!-- Card 2 -->
    <rect x="85" y="106" width="168" height="38" rx="4" fill="#e8f0fe" stroke="#b6cdf7"/>
    <text x="94" y="129" class="card-t">${ko ? "박 · 접수" : "Park · Check-in"}</text>
    <!-- Empty clickable cell hint -->
    <rect x="266" y="62" width="177" height="82" rx="4" fill="#f3f8ff" stroke="#b6cdf7" stroke-dasharray="4 3"/>
    <text x="354" y="107" text-anchor="middle" style="font-size:10.5px;fill:#57606a;">${ko ? "클릭 가능 빈 영역" : "Clickable empty area"}</text>
    <!-- Drop preview -->
    <rect x="266" y="158" width="177" height="40" rx="4" fill="#fff0ee" stroke="#cf222e" stroke-width="1.4" stroke-dasharray="4 2"/>
    <text x="354" y="182" text-anchor="middle" style="font-size:10.5px;fill:#cf222e;font-weight:600;">${ko ? "점심시간 · 거부됨" : "Lunch · refused"}</text>
    <!-- Row 2 card -->
    <rect x="85" y="210" width="168" height="38" rx="4" fill="#e8f0fe" stroke="#b6cdf7"/>
    <text x="94" y="233" class="card-t">${ko ? "이 · 검토" : "Lee · Review"}</text>
  </g>

  <!-- Top callouts -->
  <rect x="150" y="42" width="90" height="22" rx="4" class="chip"/>
  <text x="195" y="57" text-anchor="middle" class="mono">.et-corner</text>
  <path d="M225 64 L245 92" class="line"/><circle cx="245" cy="92" r="2.7" fill="#0969da"/>

  <rect x="280" y="42" width="144" height="22" rx="4" class="chip"/>
  <text x="352" y="57" text-anchor="middle" class="mono">.et-header--group</text>
  <path d="M352 64 L352 84" class="line"/><circle cx="352" cy="84" r="2.7" fill="#0969da"/>

  <rect x="444" y="42" width="214" height="22" rx="4" class="chip-p"/>
  <text x="551" y="57" text-anchor="middle" class="mono-p">.et-header--leaf[data-column]</text>
  <path d="M558 64 L568 112" class="line-p"/><circle cx="568" cy="112" r="2.7" fill="#8250df"/>

  <!-- Left callouts -->
  <rect x="18" y="88" width="166" height="22" rx="4" class="chip"/>
  <text x="101" y="103" text-anchor="middle" class="mono">.et (.et--start/--repeat)</text>
  <path d="M184 99 L215 99" class="line"/><circle cx="215" cy="99" r="2.7" fill="#0969da"/>

  <rect x="18" y="160" width="166" height="22" rx="4" class="chip"/>
  <text x="101" y="175" text-anchor="middle" class="mono">.et-bar[data-item]</text>
  <path d="M184 171 L291 171" class="line"/><circle cx="291" cy="171" r="2.7" fill="#0969da"/>

  <rect x="18" y="236" width="166" height="22" rx="4" class="chip"/>
  <text x="101" y="251" text-anchor="middle" class="mono">.et-time / .et-time--now</text>
  <path d="M184 247 L225 247" class="line"/><circle cx="225" cy="247" r="2.7" fill="#0969da"/>

  <rect x="18" y="310" width="166" height="22" rx="4" class="chip-p"/>
  <text x="101" y="325" text-anchor="middle" class="mono-p">.et-cell[data-row]</text>
  <path d="M184 321 L296 321" class="line-p"/><circle cx="296" cy="321" r="2.7" fill="#8250df"/>

  <!-- Right callouts -->
  <rect x="692" y="104" width="168" height="22" rx="4" class="chip"/>
  <text x="776" y="119" text-anchor="middle" class="mono">.et-resize-handle--end</text>
  <path d="M692 115 L455 176" class="line"/><circle cx="455" cy="176" r="2.7" fill="#0969da"/>

  <rect x="692" y="156" width="168" height="22" rx="4" class="chip-p"/>
  <text x="776" y="171" text-anchor="middle" class="mono-p">.et-cell-hit (onCellClick)</text>
  <path d="M692 167 L644 176" class="line-p"/><circle cx="644" cy="176" r="2.7" fill="#8250df"/>

  <rect x="692" y="212" width="168" height="22" rx="4" class="chip"/>
  <text x="776" y="227" text-anchor="middle" class="mono">.et-card[data-item]</text>
  <path d="M692 223 L468 202" class="line"/><circle cx="468" cy="202" r="2.7" fill="#0969da"/>

  <rect x="692" y="264" width="168" height="22" rx="4" class="chip-r"/>
  <text x="776" y="279" text-anchor="middle" class="mono-r">.et-drop / .et-drop-reason</text>
  <path d="M692 275 L650 256" class="line-r"/><circle cx="650" cy="256" r="2.7" fill="#bf8700"/>

  <!-- Footer legend -->
  <rect x="24" y="352" width="832" height="40" rx="6" fill="#f6f8fa" stroke="#e1e4e8"/>
  <text x="38" y="376" class="sub" style="font-weight:600;fill:#24292f;">${ko ? "주요 상태 클래스 · 속성:" : "State classes / attributes:"}</text>
  <text x="${ko ? 192 : 206}" y="376" class="mono">.et--editable  .et--dragging  .et--selecting  .et--resize  .et--drop-refused</text>
  <text x="642" y="376" class="mono-p">[data-disabled]  [aria-current="time"]</text>
</svg>
`;
}

function releasingPipeline(lang) {
  const ko = lang === "ko";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 300" width="880" height="300" role="img" aria-label="${ko ? "CI 검증, Pages 자동 배포, npm 수동 릴리스 흐름도" : "CI checks, automatic Pages deploy, and manual npm release pipeline"}">
  <defs>
    <marker id="rarr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#57606a"/>
    </marker>
    <marker id="rarr-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#0969da"/>
    </marker>
    <marker id="rarr-o" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#bc4c00"/>
    </marker>
  </defs>
  <style>
    text { font-family: ${FONT}; fill: #1f2328; }
    .track { font-size: 12px; font-weight: 700; }
    .bt { font-size: 12px; font-weight: 700; }
    .sub { font-size: 10.5px; fill: #57606a; }
    .mono { font-family: ${MONO}; font-size: 10px; font-weight: 600; fill: #0550ae; }
    .mono-o { font-family: ${MONO}; font-size: 10px; font-weight: 600; fill: #953800; }
  </style>
  <rect width="880" height="300" rx="10" fill="#ffffff" stroke="#e1e4e8"/>

  <!-- Track 1: Automated CI + Pages -->
  <rect x="20" y="20" width="840" height="122" rx="8" fill="#f6fbff" stroke="#b6e3ff"/>
  <text x="36" y="42" class="track" style="fill:#0550ae;">${ko ? "자동 트랙 — PR · main push (ci.yml, mutation.yml, pages.yml)" : "Automated track — PR &amp; main push (ci.yml, mutation.yml, pages.yml)"}</text>

  <rect x="36" y="58" width="150" height="68" rx="6" fill="#ffffff" stroke="#80ccff"/>
  <text x="111" y="84" text-anchor="middle" class="bt">${ko ? "1. PR 생성" : "1. Open PR"}</text>
  <text x="111" y="106" text-anchor="middle" class="sub">${ko ? "버전·CHANGELOG 확인" : "Version &amp; changelog"}</text>

  <path d="M186 92 L214 92" stroke="#0969da" stroke-width="1.5" marker-end="url(#rarr-b)"/>

  <rect x="218" y="58" width="212" height="68" rx="6" fill="#ffffff" stroke="#80ccff"/>
  <text x="324" y="81" text-anchor="middle" class="bt">${ko ? "2. CI 전체 검증" : "2. Full CI checks"}</text>
  <text x="324" y="100" text-anchor="middle" class="sub">${ko ? "Node 22·24·26 · Storybook" : "Node 22·24·26 · Storybook"}</text>
  <text x="324" y="116" text-anchor="middle" class="mono">Stryker mutation</text>

  <path d="M430 92 L458 92" stroke="#0969da" stroke-width="1.5" marker-end="url(#rarr-b)"/>

  <rect x="462" y="58" width="156" height="68" rx="6" fill="#ffffff" stroke="#80ccff"/>
  <text x="540" y="84" text-anchor="middle" class="bt">${ko ? "3. main 병합" : "3. Merge to main"}</text>
  <text x="540" y="106" text-anchor="middle" class="sub">${ko ? "Squash &amp; 브랜치 삭제" : "Squash &amp; auto-delete"}</text>

  <path d="M618 92 L646 92" stroke="#0969da" stroke-width="1.5" marker-end="url(#rarr-b)"/>

  <rect x="650" y="58" width="194" height="68" rx="6" fill="#ddf4ff" stroke="#0969da" stroke-width="1.3"/>
  <text x="747" y="81" text-anchor="middle" class="bt" style="fill:#0550ae;">${ko ? "4. GitHub Pages 배포" : "4. GitHub Pages deploy"}</text>
  <text x="747" y="100" text-anchor="middle" class="sub">${ko ? "문서 사이트 (한·영)" : "Docs site (EN / KO)"}</text>
  <text x="747" y="116" text-anchor="middle" class="mono">+ /storybook/ + /demos/</text>

  <!-- Track 2: Manual npm release -->
  <rect x="20" y="158" width="840" height="122" rx="8" fill="#fffaf0" stroke="#f0d49a"/>
  <text x="36" y="180" class="track" style="fill:#953800;">${ko ? "수동 트랙 — Actions 수동 실행 전용 (release.yml, workflow_dispatch)" : "Manual track — workflow_dispatch only (release.yml)"}</text>

  <rect x="36" y="196" width="234" height="68" rx="6" fill="#ffffff" stroke="#d4a72c"/>
  <text x="153" y="219" text-anchor="middle" class="bt">${ko ? "1. Dry run 사전 검증" : "1. Dry run verification"}</text>
  <text x="153" y="238" text-anchor="middle" class="mono-o">publish = false</text>
  <text x="153" y="254" text-anchor="middle" class="sub">${ko ? "check:packages · npm whoami" : "check:packages · npm whoami"}</text>

  <path d="M270 230 L306 230" stroke="#bc4c00" stroke-width="1.5" marker-end="url(#rarr-o)"/>

  <rect x="310" y="196" width="206" height="68" rx="6" fill="#ffffff" stroke="#d4a72c"/>
  <text x="413" y="219" text-anchor="middle" class="bt">${ko ? "2. 실제 배포 실행" : "2. Publish run"}</text>
  <text x="413" y="238" text-anchor="middle" class="mono-o">publish = true</text>
  <text x="413" y="254" text-anchor="middle" class="sub">${ko ? "NPM_TOKEN 또는 OIDC" : "NPM_TOKEN or OIDC"}</text>

  <path d="M516 230 L552 230" stroke="#bc4c00" stroke-width="1.5" marker-end="url(#rarr-o)"/>

  <rect x="556" y="196" width="288" height="68" rx="6" fill="#fff8c5" stroke="#bc4c00" stroke-width="1.3"/>
  <text x="700" y="219" text-anchor="middle" class="bt" style="fill:#7d4e00;">${ko ? "3. npm 4패키지 동시 배포" : "3. 4-package npm publish"}</text>
  <text x="700" y="238" text-anchor="middle" class="sub">${ko ? "core · react · vue · svelte (provenance)" : "core · react · vue · svelte (provenance)"}</text>
  <text x="700" y="254" text-anchor="middle" class="mono-o">git tag vx.y.z + GitHub Release</text>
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
    ["api-core-flow-ko.svg", apiCoreFlow("ko")],
    ["api-core-flow-en.svg", apiCoreFlow("en")],
    ["customizing-selectors-ko.svg", customizingSelectors("ko")],
    ["customizing-selectors-en.svg", customizingSelectors("en")],
    ["releasing-pipeline-ko.svg", releasingPipeline("ko")],
    ["releasing-pipeline-en.svg", releasingPipeline("en")],
  ];
  for (const [name, content] of files) {
    writeFileSync(join(outDir, name), content, "utf8");
    console.log(`svg: ${name} (${Buffer.byteLength(content)} B)`);
  }
}

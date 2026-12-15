import type { ColumnDef, TimetableItem } from "@blueheart0/elastic-timetable";

export interface BenchItem extends TimetableItem {
  readonly title: string;
}

export interface Dataset {
  readonly columns: ColumnDef[];
  readonly items: BenchItem[];
  readonly start: number;
  readonly end: number;
  readonly step: number;
}

/** mulberry32: small seeded PRNG so every run gets the same data. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WORDS =
  "회의 검토 설계 점검 리뷰 미팅 발표 교육 상담 면담 촬영 리허설 정비 청소 배송 수업 실습 진료 예약 준비".split(" ");

/**
 * `rows` rows of `step` minutes starting at 00:00, `cols` flat columns.
 * About one item starts every three cells, lasting 1 to 9 rows, so rows get 1 to ~4 lines.
 * With `long`, titles are 1 to 14 words so cards wrap to different heights.
 */
export function makeDataset(rows: number, cols: number, long: boolean, seed = 42): Dataset {
  const step = (24 * 60) / rows;
  const random = rng(seed);
  const columns: ColumnDef[] = Array.from({ length: cols }, (_, i) => ({ id: `c${i}`, label: `열 ${i + 1}` }));
  const items: BenchItem[] = [];
  const count = Math.round((rows * cols) / 3);
  for (let i = 0; i < count; i++) {
    const column = `c${Math.floor(random() * cols)}`;
    const startRow = Math.floor(random() * rows);
    const length = 1 + Math.floor(random() * 9);
    const start = startRow * step;
    const end = Math.min(rows, startRow + length) * step;
    const words = long ? 1 + Math.floor(random() * 14) : 1;
    const title = Array.from({ length: words }, () => WORDS[Math.floor(random() * WORDS.length)]).join(" ");
    items.push({ id: `i${i}`, column, start, end, title: `${title} ${i}` });
  }
  return { columns, items, start: 0, end: 24 * 60, step };
}

/**
 * ساخت جدول (ردیف/ستون) از آیتم‌های متنی PDF — بدون وابستگی به پلتفرم.
 *
 * چالش اصلی: بعضی PDFها متن فارسی را «بصری» (برعکس) و بعضی «منطقی» ذخیره می‌کنند،
 * گاهی هم ترتیب خودِ آیتم‌ها برعکس است. اینجا برای هر خانهٔ جدول چهار چیدمان
 * ممکن ساخته می‌شود و با امتیازدهی واژگانی (persianLexicon) در سطح صفحه
 * بهترین حالت انتخاب می‌شود؛ بعد روی همهٔ خانه‌های همان صفحه اعمال می‌گردد.
 */
import { safeNormalize } from './textUtil';
import { persianScore, phraseScore } from './persianLexicon';

export type TextItem = { str: string; x: number; y: number; w: number; h?: number };

const NUM_LATIN = /[0-9A-Za-z\u06f0-\u06f9\u0660-\u0669@._+\-/:\\%#*]/;
const MIRROR: Record<string, string> = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<' };

/** متن بصری (راست‌به‌چپ) را به ترتیب منطقی برمی‌گرداند و اعداد/لاتین را سالم نگه می‌دارد */
export function reverseLogical(s: string): string {
  const t = safeNormalize(String(s || ''));
  const atoms: string[] = [];
  let i = 0;
  while (i < t.length) {
    const ch = t[i];
    // گلیف چندحرفی (مثل «لا») یک واحد است؛ نباید معکوس شود
    if (ch === '\u0001') {
      const end = t.indexOf('\u0002', i + 1);
      const inner = end < 0 ? t.slice(i + 1) : t.slice(i + 1, end);
      atoms.push(inner);
      i = end < 0 ? t.length : end + 1;
      continue;
    }
    if (NUM_LATIN.test(ch)) {
      let j = i;
      while (j < t.length && NUM_LATIN.test(t[j])) j++;
      atoms.push(t.slice(i, j));
      i = j;
    } else {
      atoms.push(MIRROR[ch] || ch);
      i++;
    }
  }
  return atoms
    .reverse()
    .join('')
    .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** امتیاز ساختاری: آیا این خانه شبیه یک دادهٔ معتبر (تلفن/تاریخ/کد ملی) است؟ */
function structureScore(s: string): number {
  const t = safeNormalize(String(s || ''))
    .replace(/[\u06f0-\u06f9]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[\u0660-\u0669]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\u06f0-\u06f9]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  const digits = t.replace(/[\s\-+()]/g, '');
  let score = 0;
  if (/^\+?0?9\d{9}$/.test(digits)) score += 6;
  else if (/^0\d{9,10}$/.test(digits)) score += 3;
  if (/(1[23]\d{2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})/.test(t)) score += 6;
  if (/^\d{8,10}$/.test(digits)) score += 3;
  return score;
}

/** پاکسازی سبک: یکسان‌سازی حروف عربی، حذف کشیده و اعراب */
export function tidy(s: string): string {
  return safeNormalize(String(s || ''))
    .replace(/[\u064A\u0649]/g, 'ی')
    .replace(/\u0643/g, 'ک')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[\u00a0\u2009\u200a\t]/g, ' ')
    .trim();
}

type Cell = { x: number; right: number; items: TextItem[]; gaps: number[] };

function joinCell(cell: Cell, dir: 'asc' | 'desc', wordGap: number): string {
  const { items, gaps } = cell;
  const parts: string[] = [];
  if (dir === 'asc') {
    for (let i = 0; i < items.length; i++) {
      if (i > 0 && gaps[i] > wordGap) parts.push(' ');
      parts.push(items[i].str);
    }
  } else {
    for (let i = items.length - 1; i >= 0; i--) {
      if (i < items.length - 1 && gaps[i + 1] > wordGap) parts.push(' ');
      parts.push(items[i].str);
    }
  }
  return tidy(parts.join('')).replace(/\s+/g, ' ').trim();
}

type Line = { y: number; h: number; items: TextItem[] };

function groupLines(items: TextItem[]): Line[] {
  const valid = items.filter((it) => it && typeof it.str === 'string');
  if (!valid.length) return [];
  const hs = valid.map((it) => it.h || 0).filter((h) => h > 0).sort((a, b) => a - b);
  const medH = hs.length ? hs[Math.floor(hs.length / 2)] : 10;
  const tol = Math.max(2.2, medH * 0.45);

  const sorted = [...valid].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: Line[] = [];
  for (const it of sorted) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - it.y) <= tol) {
      last.items.push(it);
      last.y = (last.y * (last.items.length - 1) + it.y) / last.items.length;
    } else {
      lines.push({ y: it.y, h: it.h || medH, items: [it] });
    }
  }
  return lines;
}

function buildCells(line: Line): Cell[] {
  const h = line.h || 10;
  const cellGap = Math.max(6, h * 0.62);
  const wordGap = Math.max(0.8, h * 0.18);
  const items = [...line.items]
    .filter((it) => (it.str || '').trim().length > 0)
    .sort((a, b) => a.x - b.x);
  const cells: Cell[] = [];
  let cur: Cell | null = null;
  for (const it of items) {
    const width = it.w || Math.max(h * 0.4, (it.str || '').length * h * 0.42);
    const rec: TextItem = { ...it, w: width };
    if (!cur) {
      cur = { x: it.x, right: it.x + width, items: [rec], gaps: [0] };
      continue;
    }
    const prev = cur.items[cur.items.length - 1];
    const gap = it.x - (prev.x + prev.w);
    if (gap > cellGap) {
      cells.push(cur);
      cur = { x: it.x, right: it.x + width, items: [rec], gaps: [0] };
    } else {
      cur.items.push(rec);
      cur.gaps.push(gap);
      cur.right = Math.max(cur.right, it.x + width);
    }
  }
  if (cur) cells.push(cur);
  return cells;
}

/**
 * تبدیل آیتم‌های یک صفحه به ردیف‌ها؛ هر ردیف آرایهٔ خانه‌ها از راست به چپ.
 * جهت متن در سطح صفحه تشخیص داده می‌شود (پایدارتر از تصمیم خانه‌به‌خانه).
 */
/** امتیاز کیفیت کلی متن استخراج‌شده (برای انتخاب بین دو روش استخراج) */
export function rowsQuality(rows: string[][]): number {
  let score = 0;
  let cells = 0;
  for (const r of rows) {
    for (const c of r) {
      const v = String(c || '');
      if (!v) continue;
      cells++;
      score += persianScore(v) + phraseScore(v) * 3;
    }
  }
  return cells ? score / cells + Math.min(rows.length, 40) * 0.05 : 0;
}

export function buildRows(items: TextItem[], opts: { dir?: 'auto' | 'asis' | 'reverse' } = {}): string[][] {
  const lines = groupLines(items);
  const perLine: Cell[][] = lines.map(buildCells);
  const heights = lines.map((l) => l.h || 10);
  const medH = heights.length ? heights.sort((a, b) => a - b)[Math.floor(heights.length / 2)] : 10;
  const wordGap = Math.max(0.8, medH * 0.18);

  // چهار چیدمان ممکن برای هر خانه
  const cand: string[][][] = perLine.map((cells) =>
    cells.map((c) => [
      joinCell(c, 'asc', wordGap), // 0: ترتیب فیزیکی، متن همان‌طور که هست
      reverseLogical(joinCell(c, 'asc', wordGap)), // 1: متن بصری → منطقی
      joinCell(c, 'desc', wordGap), // 2: ترتیب آیتم‌ها برعکس
      reverseLogical(joinCell(c, 'desc', wordGap)), // 3: هر دو برعکس
    ]),
  );

  // امتیاز هر خانه در چهار چیدمان
  const cellScore = (v: string) => persianScore(v) + phraseScore(v) * 4 + structureScore(v);
  const scores: number[][][] = cand.map((line) => line.map((cell) => cell.map(cellScore)));

  // رأی‌گیری در سطح صفحه (برای خانه‌هایی که امتیازشان تفاوتی ندارد)
  const vote = [0, 0, 0, 0];
  for (const line of scores) {
    for (const cellScores of line) {
      const max = Math.max(...cellScores);
      if (max <= 0) continue;
      cellScores.forEach((sv, i) => { if (sv === max) vote[i] += sv; });
    }
  }

  let mode: 0 | 1 | 2 | 3 = 0;
  if (opts.dir === 'reverse') mode = 1;
  else if (opts.dir === 'asis') mode = 0;
  else {
    let best = 0;
    for (let i = 1; i < 4; i++) if (vote[i] > vote[best]) best = i;
    mode = best as 0 | 1 | 2 | 3;
  }

  if (typeof process !== 'undefined' && (process as any).env && (process as any).env.PDF_DEBUG) {
    // eslint-disable-next-line no-console
    console.log('[pdfLayout] vote', vote, 'mode', mode);
    cand.slice(0, 6).forEach((line, i) => {
      line.forEach((c, j) => {
        if (i < 6 && j < 3) console.log('   cell', i, j, c.map((v) => `«${v}»`).join(' | '));
      });
    });
  }

  // انتخاب نهایی هر خانه: بهترین امتیاز همان خانه، و در حالت تساوی، چیدمان صفحه
  const pickFor = (li: number, idx: number): string => {
    const sv = scores[li][idx];
    let best = mode;
    let bestScore = sv[mode];
    for (let i = 0; i < 4; i++) {
      if (sv[i] > bestScore + 0.001) { best = i as 0 | 1 | 2 | 3; bestScore = sv[i]; }
    }
    return cand[li][idx][best] || '';
  };

  const rows: string[][] = [];
  for (let li = 0; li < perLine.length; li++) {
    const cells = perLine[li];
    const order = cells.map((c, idx) => ({ idx, x: c.x })).sort((a, b) => b.x - a.x); // راست به چپ
    const row = order
      .map(({ idx }) => pickFor(li, idx).replace(/[\u0001\u0002]/g, '').replace(/\s+/g, ' ').trim())
      .filter((v, i, arr) => v.length > 0 || (i > 0 && i < arr.length - 1));
    if (row.some((v) => v.length > 0)) rows.push(row);
  }
  return rows;
}

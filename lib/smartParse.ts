/**
 * تشخیص هوشمند ستون‌های فارسی در فایل‌های اکسل، CSV و جدول‌های متنی
 *
 * ویژگی‌ها:
 *  • تطبیق فازی سرستون‌ها: «نامخانوداگی»، «شهرت»، «اسم کوچک»، «شناسه ملی»، «همراه» …
 *  • اگر سرستون نبود یا ناخوانا بود، از روی «شکل خودِ داده‌ها» حدس می‌زند
 *    (۱۰ رقم → کد ملی، 11 رقم با 09 → موبایل، 1390/02/15 → تاریخ تولد)
 *  • ترتیب فیزیکی ستون‌ها مهم نیست: «نام» و «نام خانوادگی» به هر ترتیبی که باشند،
 *    در اپ به شکل درست «نام + نام خانوادگی» ساخته می‌شوند.
 */

import { safeNormalize } from './textUtil';
import { FIRST_NAMES, SURNAMES, normWord, looksSurname } from './persianLexicon';

export type ParsedStudent = {
  name: string;
  firstName?: string;
  lastName?: string;
  fatherName?: string;
  parentPhone?: string;
  /** کد دانش‌آموزی مدرسه */
  studentCode?: string;
  nationalId?: string;
  birthDate?: string;
  className?: string;
};

export type ColRole = 'row' | 'name' | 'first' | 'last' | 'father' | 'scode' | 'nid' | 'phone' | 'birth' | 'class' | 'other';

export const ROLE_LABEL: Record<ColRole, string> = {
  row: 'ردیف',
  name: 'نام و نام خانوادگی',
  first: 'نام',
  last: 'نام خانوادگی',
  father: 'نام پدر',
  scode: 'کد دانش‌آموزی',
  nid: 'کد ملی',
  phone: 'تلفن همراه',
  birth: 'تاریخ تولد',
  class: 'کلاس',
  other: 'نادیده بگیر',
};

export type Mapping = {
  headerRow: number;              // ایندکس ردیف سرستون، یا -۱
  roles: ColRole[];               // نقش هر ستون
  headers: string[];              // عنوان هر ستون (اگر بود)
  columns: { index: number; header: string; role: ColRole }[];
  familyFirst: boolean;
  /** منبع تشخیص ترتیب: سرستون، محتوای فایل، یا انتخاب دستی کاربر */
  orderSource?: 'override' | 'header' | 'data' | 'none';
};

export type SmartResult = {
  students: ParsedStudent[];
  mapping: Mapping;
  warnings: string[];
};

// ---------------------------------------------------------------- پاکسازی
const FA = '\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9';
const AR = '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669';

export function toEnDigits(s: string): string {
  return String(s || '')
    .replace(/[\u06f0-\u06f9]/g, (d) => String(FA.indexOf(d)))
    .replace(/[\u0660-\u0669]/g, (d) => String(AR.indexOf(d)));
}

const cleanText = (s: string) =>
  safeNormalize(String(s ?? ''))
    .replace(/[\u064A\u0649]/g, 'ی')
    .replace(/\u0643/g, 'ک')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[\u200b-\u200f\u202a-\u202e]/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const normalizeFa = cleanText;
export { toEnDigits as digitsToEn };

const compact = (s: string) =>
  cleanText(s)
    .replace(/[\s\u200c\u200d.،,:;؛()«»"'\-_/\\|]/g, '')
    .toLowerCase();

const hasPersian = (s: string) => /[\u0600-\u06FF]/.test(s);

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = new Array(b.length + 1).fill(0).map((_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** «آیا کلیدواژه (با تحمل غلط تایپی/استخراجی) در متن هست؟» */
function fuzzyIncludes(text: string, kw: string): boolean {
  if (!text || !kw) return false;
  if (text.includes(kw)) return true;
  if (kw.length < 3) return false;
  const tol = kw.length >= 6 ? 2 : 1;
  for (let i = 0; i + kw.length <= text.length + tol; i++) {
    const win = text.slice(i, i + kw.length);
    if (Math.abs(win.length - kw.length) <= tol && levenshtein(win, kw) <= tol) return true;
  }
  return false;
}

// ---------------------------------------------------------------- سرستون‌ها
/** تشخیص نقش یک سلول سرستون (مقاوم به غلط املایی/استخراج) */
/** ردیف‌های پانویس/امضا که سطر دانش‌آموز نیستند */
const FOOTER_RE = /^(امضا|امضاء|تاریخ|نام و نام|خانوادگی:|مهر|مدیر|معاون|دبیر|هنرآموز|آموزگار|تایید|تأیید|توجه|توضیح)/;
const NON_NAME = new Set([
  'خوب', 'عالی', 'خیلی', 'نیاز', 'ندارد', 'تلاش', 'ملاحظات', 'حاضر', 'غایب', 'بله', 'خیر',
  'قبول', 'مردود', 'اول', 'دوم', 'نوبت', 'جمع', 'جمعا', 'کل', 'ردیف', 'نام', 'مدرسه', 'کلاس',
  'خوبی', 'بسیار', 'نسبتا', 'تا', 'و', 'در', 'به', 'از',
]);

export function isFooterRow(row: string[]): boolean {
  const cells = row.map((c) => String(c || '').trim()).filter(Boolean);
  if (!cells.length) return false;
  let hits = 0;
  for (const c of cells) {
    if (FOOTER_RE.test(c) || /[:：]\s*$/.test(c)) hits++;
  }
  return hits >= Math.max(2, Math.ceil(cells.length * 0.4));
}

/** آیا این مقدار شبیه «نام آدم» است؟ (به‌جای «خوب/ندارد/تلاش») */
export function looksLikePersonName(v: string): boolean {
  const parts = String(v || '')
    .replace(/[\u200c]/g, ' ')
    .split(/\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (!parts.length) return false;
  if (parts.length === 1) {
    const w = normWord(parts[0]);
    if (NON_NAME.has(w)) return false;
    return w.length >= 3 && (FIRST_NAMES.has(w) || SURNAMES.has(w));
  }
  const meaningful = parts.filter((x) => !NON_NAME.has(normWord(x)));
  if (!meaningful.length) return false;
  // نام‌های چندکلمه‌ای: حداقل یک واژهٔ ۳+ حرفی فارسی
  return meaningful.some((x) => normWord(x).length >= 3);
}

export function headerRole(raw: string): ColRole {
  const t = compact(raw);
  if (!t) return 'other';
  // عددِ کوتاه (۱، ۲، ۳ …) یا برچسب «ردیف» → ستون ردیف؛ ولی عدد بلند (کد/تلفن) سرستون نیست
  if (t === '#' || t === 'no' || t === 'id') return 'row';
  if (/^[\d\u06f0-\u06f9\u0660-\u0669]+$/.test(t)) return t.length <= 3 ? 'row' : 'other';

  // انگلیسی
  if (/^(lastname|surname|familyname|family)$/.test(t)) return 'last';
  if (/^(firstname|givenname|forename)$/.test(t)) return 'first';
  if (/^(father|fathername|parent)$/.test(t)) return 'father';
  if (/(national|nid|melli|shenasename)$/.test(t)) return 'nid';
  if (/(mobile|phone|tel|telephone)/.test(t)) return 'phone';
  if (/(birth|birthday|birthdate|dob)/.test(t)) return 'birth';
  if (/^(name|fullname|student|studentname)$/.test(t)) return 'name';
  if (/(class|grade|level)/.test(t)) return 'class';

  // فارسی — ترتیب مهم است
  const father = fuzzyIncludes(t, 'پدر');
  const nid = fuzzyIncludes(t, 'کدملی') || fuzzyIncludes(t, 'شناسهملی') || fuzzyIncludes(t, 'شمارهملی') || t.includes('ملی');
  const birth = fuzzyIncludes(t, 'تولد') || fuzzyIncludes(t, 'میلاد');
  const phone =
    fuzzyIncludes(t, 'همراه') || fuzzyIncludes(t, 'موبایل') || fuzzyIncludes(t, 'تلفن') ||
    fuzzyIncludes(t, 'تماس') || fuzzyIncludes(t, 'اولیا') || fuzzyIncludes(t, 'ولی') || fuzzyIncludes(t, 'همرا');
  const row = fuzzyIncludes(t, 'ردیف') || t === 'شماره' || t === 'شماره ردیف' || fuzzyIncludes(t, 'سطر');
  const cls = fuzzyIncludes(t, 'کلاس') || fuzzyIncludes(t, 'پایه') || fuzzyIncludes(t, 'مقطع') || fuzzyIncludes(t, 'رشته') || fuzzyIncludes(t, 'شعبه');
  const family = fuzzyIncludes(t, 'خانوادگی') || fuzzyIncludes(t, 'فامیل') || fuzzyIncludes(t, 'شهرت') || fuzzyIncludes(t, 'لقب') || fuzzyIncludes(t, 'سرمایه');
  const nameTok = fuzzyIncludes(t, 'نام') || fuzzyIncludes(t, 'اسم') || fuzzyIncludes(t, 'نسم');

  // «کد دانش‌آموزی» ستون مستقل خودش را دارد (کار ۵۹): با کد ملی خلط نشود
  if (
    (fuzzyIncludes(t, 'کد') || fuzzyIncludes(t, 'شماره') || t.includes('دانش')) &&
    (fuzzyIncludes(t, 'دانش') || fuzzyIncludes(t, 'آموز') || t.includes('آموزی') || fuzzyIncludes(t, 'هنرجو'))
  ) {
    return 'scode';
  }
  if (/(studentcode|studentid|studentno|studentnumber|schoolcode|registration)/.test(t)) return 'scode';

  // ستون‌هایی که «کد» یا «نمره» هستند و نباید با تلفن/کد ملی اشتباه شوند
  if (
    (fuzzyIncludes(t, 'کد') && (fuzzyIncludes(t, 'دانش') || fuzzyIncludes(t, 'آموز') || t.includes('آموزی'))) ||
    fuzzyIncludes(t, 'نمره') || fuzzyIncludes(t, 'نوبت') || fuzzyIncludes(t, 'معدل') ||
    fuzzyIncludes(t, 'ملاحظ') || fuzzyIncludes(t, 'وضعیت') || fuzzyIncludes(t, 'شرح')
  ) {
    return 'other';
  }

  if (father) return 'father';
  if (nid) return 'nid';
  if (birth) return 'birth';
  if (phone) return 'phone';
  if (cls) return 'class';
  if (family) {
    const twice = (t.match(/نام/g) || []).length >= 2 || t.includes('نامو');
    if (twice) return 'name';
    return 'last';
  }
  if (nameTok) {
    if (fuzzyIncludes(t, 'دانش')) return 'name';
    return 'first';
  }
  if (row) return 'row';
  return 'other';
}

// ---------------------------------------------------------------- پاکسازی مقادیر
const stripLabels = (s: string) =>
  cleanText(s)
    .replace(/^(نام(?:\s*و\s*نام\s*خانوادگی)?|نام\s*خانوادگی|نام\s*پدر|پدر|کد\s*ملی|تلفن(?:\s*همراه)?|موبایل|تاریخ\s*تولد|تولد|کلاس|پایه|ردیف)\s*[:：\-–]\s*/i, '')
    .trim();

function cleanPerson(s: string): string {
  return stripLabels(String(s || ''))
    .replace(/[0-9\u06f0-\u06f9\u0660-\u0669]+/g, ' ')
    .replace(/[()[\]{}«»"'*#@:;,،؛_.\-–—/\\|+]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanPhone(raw: string): string | undefined {
  let en = toEnDigits(String(raw || '')).replace(/[^\d+]/g, '');
  en = en.replace(/^\+?0*98/, '0');
  if (/^09\d{9}$/.test(en)) return en;
  if (/^9\d{9}$/.test(en)) return '0' + en;
  if (/^0\d{10}$/.test(en)) return en;
  const digits = en.replace(/\D/g, '');
  if (/^09\d{9}$/.test(digits)) return digits;
  if (/^9\d{9}$/.test(digits)) return '0' + digits;
  if (digits.length >= 8 && digits.length <= 11) return digits;
  return undefined;
}

/** کد دانش‌آموزی مدرسه: عدد ۴ تا ۱۵ رقمی (با صفرِ ابتدای احتمالی) */
export function cleanStudentCode(raw: string): string | undefined {
  const en = toEnDigits(String(raw || '')).trim();
  const digits = en.replace(/\D/g, '');
  if (!digits) return undefined;
  if (digits.length < 4 || digits.length > 15) return undefined;
  if (/^09\d{9}$/.test(digits)) return undefined; // شمارهٔ همراه است، نه کد
  return digits;
}

function cleanNid(raw: string): string | undefined {
  const en = toEnDigits(String(raw || '')).replace(/\D/g, '');
  if (/^\d{8,10}$/.test(en) && !/^09\d{9}$/.test(en)) return en;
  return undefined;
}

/** تاریخ شمسی را به YYYY-MM-DD تبدیل می‌کند (ورودی‌های 1390/2/5 و 1390-02-05 و 13900205) */
export function cleanDate(raw: string): string | undefined {
  const en = toEnDigits(String(raw || '')).trim();
  let m = en.match(/(1[23]\d{2})\s*[\/\-.٫،]\s*(\d{1,2})\s*[\/\-.٫،]\s*(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = en.match(/^(1[23]\d{2})(\d{2})(\d{2})$/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const g = en.match(/(20\d{2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})/);
  if (g) return undefined; // میلادی را ذخیره نمی‌کنیم
  return undefined;
}

/** آیا این سلول واقعاً «سرستون» است؟ (برای جلوگیری از سرستون‌شدن یک ردیف داده) */
const HEADER_HINTS = ['نام', 'پدر', 'کد', 'ملی', 'تلفن', 'همراه', 'موبایل', 'تولد', 'ردیف', 'کلاس', 'پایه', 'شهرت', 'فامیل', 'خانوادگی', 'شناسه', 'مقطع', 'رشته', 'شماره', 'آموز', 'کوچک', 'درس'];
export function looksLikeHeaderCell(raw: string): boolean {
  const t = compact(raw);
  if (!t) return false;
  if (t === 'اسم' || t === 'ردیف' || /^[\d]{1,3}$/.test(t)) return true;
  return HEADER_HINTS.some((h) => t.includes(compact(h)));
}

// ---------------------------------------------------------------- حدس از داده
type ValueInfo = { phone: number; nid: number; date: number; text: number; total: number };

function inspect(values: string[]): ValueInfo {
  const info: ValueInfo = { phone: 0, nid: 0, date: 0, text: 0, total: 0 };
  for (const raw of values) {
    const v = cleanText(raw);
    if (!v) continue;
    info.total++;
    if (cleanPhone(v) && /^\+?0?9|^\+?98/.test(toEnDigits(v).replace(/\s/g, ''))) { info.phone++; continue; }
    if (cleanDate(v)) { info.date++; continue; }
    if (cleanNid(v)) { info.nid++; continue; }
    if (hasPersian(v)) info.text++;
  }
  return info;
}

const ratio = (a: number, b: number) => (b > 0 ? a / b : 0);

// ---------------------------------------------------------------- هستهٔ اصلی
/**
 * @param grid آرایهٔ ردیف‌ها؛ هر ردیف آرایهٔ سلول‌ها (همه رشته‌ای‌شده)
 * @param opts.familyFirst اگر true باشد، نام نهایی «خانوادگی + نام» ساخته می‌شود
 */
/** از سرستون‌ها حدس می‌زند «نام خانوادگی» قبل از «نام» نوشته شده یا نه */
/** «نام خانوادگی + نام» را وقتی در یک سلول نوشته شده به ترتیب درست برمی‌گرداند */
export function splitFamilyFirst(text: string): { first: string; last: string } | null {
  const words = String(text || '').replace(/\u200c/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length < 2) return null;
  let best: { first: string; last: string; score: number } | null = null;
  for (let i = 1; i < words.length; i++) {
    const lastPart = words.slice(0, i);
    const firstPart = words.slice(i);
    const fScore = firstPart.reduce((acc, w) => acc + (FIRST_NAMES.has(normWord(w)) ? 2 : -1), 0);
    const sScore = lastPart.reduce(
      (acc, w) => acc + (SURNAMES.has(normWord(w)) ? 2 : looksSurname(w) ? 1 : -0.5),
      0,
    );
    if (!fScore) continue;
    const score = fScore + sScore - Math.abs(i - 1) * 0.1;
    if (!best || score > best.score) best = { first: firstPart.join(' '), last: lastPart.join(' '), score };
  }
  if (best) return { first: best.first, last: best.last };
  // جایگزین: پیشوند واژه‌های «شهرت‌مانند» را خانوادگی بگیر و بقیه را نام
  let k = 0;
  while (k < words.length - 1 && (SURNAMES.has(normWord(words[k])) || looksSurname(words[k]))) k++;
  if (k > 0 && k < words.length) return { first: words.slice(k).join(' '), last: words.slice(0, k).join(' ') };
  return null;
}

export function detectFamilyFirst(headers: string[]): boolean {
  for (const h of headers) {
    const raw = String(h || '').replace(/\u200c/g, '');
    // «نام خانوادگی» را یک نشانه در نظر بگیر تا با «نام» تنها اشتباه نشود
    const t = raw.replace(/نام\s*خانوادگی/g, '§');
    const iFam = Math.min(...['§', 'شهرت', 'فامیل', 'لقب'].map((k) => (t.indexOf(k) < 0 ? 1e9 : t.indexOf(k))));
    const iName = Math.min(...['نام', 'اسم'].map((k) => (t.indexOf(k) < 0 ? 1e9 : t.indexOf(k))));
    // فقط وقتی خودِ عنوان می‌گوید «نام خانوادگی» اول می‌آید (مثل «نام خانوادگی و نام»)
    if (iFam < 1e9 && iName < 1e9 && iFam < iName) return true;
  }
  return false;
}

/**
 * تشخیص ترتیب نام از «خود داده‌ها» (نه از سرستون).
 *
 * چرا لازم شد: در جدول‌های مدرسه‌ای، سرستون‌ها گاهی وجود ندارند یا جابه‌جا/ناخوانا
 * هستند؛ در نتیجه نام‌ها به شکل «اسعدی رضا» (خانوادگی + نام)
 * وارد اپ می‌شدند. اینجا از واژگان نام/خانوادگی استفاده می‌کنیم: اگر در بیشتر
 * ردیف‌ها کلمهٔ اول «شهرت‌مانند» و کلمهٔ آخر «نام کوچک» باشد، یعنی فایل
 * خانوادگی‌اول است.
 */
export function detectFamilyFirstFromData(names: string[]): boolean {
  let fam = 0;
  let name = 0;
  for (const raw of names) {
    const w = String(raw || '').replace(/\u200c/g, ' ').split(/\s+/).filter(Boolean);
    if (w.length < 2) continue;
    const a = normWord(w[0]);
    const b = normWord(w[w.length - 1]);
    if (!a || !b) continue;
    const aFirst = FIRST_NAMES.has(a);
    const aSurname = !aFirst && (SURNAMES.has(a) || looksSurname(a));
    const bFirst = FIRST_NAMES.has(b);
    const bSurname = !bFirst && (SURNAMES.has(b) || looksSurname(b));
    if (aSurname && bFirst) fam += bSurname ? 1 : 3;
    else if (aFirst && bSurname) name += aSurname ? 1 : 3;
  }
  return fam >= 3 && fam > name * 1.5;
}

export function parseStudentGrid(grid: string[][], opts: { familyFirst?: boolean; roleOverrides?: Record<number, ColRole> } = {}): SmartResult {
  let famFirst = !!opts.familyFirst;
  const rows = (grid || []).map((r) => (r || []).map((c) => cleanText(c == null ? '' : String(c))));
  const width = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const norm = rows.map((r) => Array.from({ length: width }, (_, i) => r[i] || ''));
  const warnings: string[] = [];

  // ۱) پیدا کردن ردیف سرستون
  let headerRow = -1;
  let roles: ColRole[] = new Array(width).fill('other');
  let bestHit = 0;
  for (let i = 0; i < Math.min(norm.length, 15); i++) {
    const r = norm[i];
    const guessed = r.map(headerRole);
    const hit = guessed.filter((k) => k !== 'other' && k !== 'row').length;
    const rowNums = guessed.filter((k) => k === 'row').length;
    // دست‌کم دو سرستون واقعی (متن فارسی/انگلیسی) لازم است تا ردیف داده اشتباهاً سرستون نشود
    const textHeaders = r.filter((c, i) => guessed[i] !== 'other' && guessed[i] !== 'row' && looksLikeHeaderCell(c)).length;
    if (hit >= 2 && textHeaders >= 2 && hit + rowNums > bestHit) {
      bestHit = hit + rowNums;
      headerRow = i;
      roles = guessed;
    }
  }
  const headerCells = headerRow >= 0 ? norm[headerRow] : new Array(width).fill('');
  // اگر کاربر ترتیب را دستی تعیین نکرده، از خود سرستون‌ها حدس بزن
  let orderSource: 'override' | 'header' | 'data' | 'none' = opts.familyFirst === undefined ? 'none' : 'override';
  if (opts.familyFirst === undefined && detectFamilyFirst(headerCells)) { famFirst = true; orderSource = 'header'; }
  // ستون‌هایی که سرستون‌شان صریحاً «کد/نمره/ملاحظات» است، هرگز نباید از روی داده حدس زده شوند
  const blocked = new Set<number>();
  if (headerRow >= 0) {
    headerCells.forEach((h, i) => {
      const t = String(h || '');
      if (/کد|نمره|نوبت|ملاحظ|وضعیت|شرح|تاریخ ثبت|شماره دانش/.test(t)) blocked.add(i);
    });
  }

  // ۲) داده‌ها را از ردیف بعد از سرستون بردار (ردیف‌های تکراری سرستون حذف می‌شوند)
  const dataRows: string[][] = [];
  for (let i = headerRow >= 0 ? headerRow + 1 : 0; i < norm.length; i++) {
    const r = norm[i];
    if (!r.some((c) => c)) continue;
    const guessed = r.map(headerRole);
    const headerLike = r.filter((c, i) => guessed[i] !== 'other' && guessed[i] !== 'row' && looksLikeHeaderCell(c)).length;
    if (headerLike >= 2 && r.filter((c) => c).length >= 2) continue; // سرستون تکرارشده (مثلاً صفحهٔ بعد)
    if (r.filter((c) => c).length < 2 && width >= 3) continue; // ردیف عنوان/امضا در جدول
    dataRows.push(r);
  }

  // ۳) پر کردن ستون‌های ناشناخته از روی داده‌ها
  const colValues = Array.from({ length: width }, (_, c) => dataRows.map((r) => r[c] || ''));
  const infos = colValues.map(inspect);
  const used = new Set<ColRole>(roles.filter((r) => r !== 'other' && r !== 'row'));

  const takeIfFree = (role: ColRole, score: number[]) => {
    if (used.has(role)) return;
    const order = score.map((s, i) => ({ s, i })).filter((x) => x.s > 0.55).sort((a, b) => b.s - a.s);
    for (const { i } of order) {
      if (roles[i] === 'other' && !blocked.has(i)) { roles[i] = role; used.add(role); return; }
    }
  };
  takeIfFree('phone', infos.map((v) => ratio(v.phone, v.total)));
  takeIfFree('nid', infos.map((v) => ratio(v.nid, v.total)));
  takeIfFree('birth', infos.map((v) => ratio(v.date, v.total)));

  // ستون‌های متنی
  const textCols = roles
    .map((r, i) => ({ r, i, score: ratio(infos[i].text, infos[i].total), avgLen: avgLen(colValues[i]) }))
    .filter((x) => x.r === 'other' && x.score >= 0.5)
    .sort((a, b) => a.i - b.i); // از راست به چپ (چون ردیف‌ها راست‌به‌چپ مرتب شده‌اند)

  const hasNameCol = roles.some((r) => r === 'name' || r === 'first' || r === 'last');
  if (!hasNameCol && textCols.length) {
    // تحلیل محتوای ستون‌های متنی: کدام «نام+خانوادگی» یکجاست، کدام نام کوچک، کدام شهرت؟
    const profiles = textCols.map((c) => {
      const vals = colValues[c.i].map((v) => cleanText(v)).filter(Boolean);
      const toks = vals.map((v) => v.split(/\s+/).filter(Boolean));
      const n = Math.max(1, vals.length);
      const multi = toks.filter((t) => t.length >= 2).length / n;
      const firstHit = toks.filter((t) => t[0] && FIRST_NAMES.has(normWord(t[0]))).length / n;
      const lastHit = toks.filter((t) => t[0] && (SURNAMES.has(normWord(t[0])) || looksSurnameToken(t[0]))).length / n;
      const singleLastName = toks.filter((t) => t.length === 1 && looksSurnameToken(t[0]) && !FIRST_NAMES.has(normWord(t[0]))).length / n;
      return { ...c, multi, firstHit, lastHit, singleLastName, idx: c.i };
    });

    const combined = profiles.find((p) => p.multi >= 0.6 && p.lastHit >= 0.3) || null;
    if (combined) {
      roles[combined.idx] = 'name';
      const rest = profiles.filter((p) => p.idx !== combined.idx);
      const fatherPick = rest.find((p) => p.multi < 0.6) || rest[0];
      if (fatherPick) roles[fatherPick.idx] = 'father';
    } else if (profiles.length >= 2) {
      const p0 = profiles[0], p1 = profiles[1];
      let splitName = false;
      if (p0.firstHit >= 0.5 && (p1.singleLastName >= 0.4 || p1.lastHit >= 0.5)) {
        // ستون نام کوچک، سپس ستون شهرت
        roles[p0.idx] = 'first'; roles[p1.idx] = 'last';
        splitName = true;
      } else if (p0.singleLastName >= 0.4 && p1.firstHit >= 0.5) {
        // ستون شهرت اول، سپس نام کوچک — برنامه خودش «نام + نام خانوادگی» می‌چیند
        roles[p0.idx] = 'last'; roles[p1.idx] = 'first';
        splitName = true;
      } else {
        roles[p0.idx] = 'name';
      }
      // نخستین ستون متنیِ باقی‌مانده = نام پدر
      const fatherPick = profiles.find((p) => p.idx !== p0.idx && !(splitName && p.idx === p1.idx));
      if (fatherPick && !roles.includes('father')) roles[fatherPick.idx] = 'father';
    } else {
      roles[profiles[0].idx] = 'name';
    }
  } else if (!roles.some((r) => r === 'father') && textCols.length) {
    roles[textCols[0].i] = 'father';
  }

  if (!roles.some((r) => r === 'name' || r === 'first' || r === 'last')) {
    warnings.push('ستون نام شناسایی نشد؛ بهترین حدس استفاده شد.');
    const candidate = roles.map((r, i) => ({ r, i, score: ratio(infos[i].text, infos[i].total) })).sort((a, b) => b.score - a.score)[0];
    if (candidate) roles[candidate.i] = 'name';
  }

  // ۴) اصلاح دستی نقش ستون‌ها توسط کاربر (بر پیش‌فرض‌ها اولویت دارد)
  if (opts.roleOverrides) {
    for (const [k, v] of Object.entries(opts.roleOverrides)) {
      const i = Number(k);
      if (Number.isFinite(i) && i >= 0 && i < roles.length && v) roles[i] = v as ColRole;
    }
  }

  const idx = (role: ColRole) => roles.indexOf(role);
  const val = (r: string[], role: ColRole) => {
    const i = idx(role);
    return i >= 0 ? cleanText(r[i] || '') : '';
  };

  // ۴) ساخت دانش‌آموزان
  const out: ParsedStudent[] = [];
  for (const r of dataRows) {
    const first = cleanPerson(val(r, 'first'));
    const last = cleanPerson(val(r, 'last'));
    let name = cleanPerson(val(r, 'name'));

    if (!name) {
      if (first && last) name = famFirst ? `${last} ${first}` : `${first} ${last}`;
      else name = first || last;
    }
    if (name && famFirst && !first && !last) {
      const sw = splitFamilyFirst(name);
      if (sw) name = `${sw.first} ${sw.last}`;
    }
    if (!name) {
      // آخرین تلاش: اولین سلول متنی که شماره/تاریخ نیست
      const guess = r.map((c) => cleanPerson(c)).find((c) => c && hasPersian(c));
      name = guess || '';
    }
    if (!name || name.length < 2) continue;
    const rowText = r.join(' ');
    if (/^(جمع|مجموع|تعداد|کل|ردیف|جمع کل|تعداد کل)/.test(name)) continue;
    if (/(جمع\s*کل|مجموع|تعداد\s*کل)/.test(rowText)) continue;
    if (/^(نفر|ردیف)$/.test(name)) continue;
    if (/^(لیست|فهرست|گزارش|جدول|مدرسه|دبیرستان|هنرستان|آموزشگاه)\b/.test(name)) continue;

    // پانویس/امضا و واژه‌های وضعیت («خوب»، «ندارد») دانش‌آموز نیستند
    if (isFooterRow(r)) continue;
    if (r.some((c) => /[:：]\s*$/.test(String(c || '')))) continue; // ردیف‌های برچسبی مثل «نام دبیر:»
    if (!looksLikePersonName(name)) continue;

    const st: ParsedStudent = {
      name,
      firstName: first || undefined,
      lastName: last || undefined,
      fatherName: cleanPerson(val(r, 'father')) || undefined,
      parentPhone: cleanPhone(val(r, 'phone')),
      studentCode: cleanStudentCode(val(r, 'scode')),
      nationalId: cleanNid(val(r, 'nid')),
      birthDate: cleanDate(val(r, 'birth')),
      className: cleanText(val(r, 'class')) || undefined,
    };

    // اگر ستون نام خودش «نام خانوادگی، نام» بود و دو ستون جدا نداریم، دست نمی‌زنیم
    out.push(st);
  }

  // ۴.۴) اگر دو ستون «نام» و «نام خانوادگی» داریم ولی محتوا جابه‌جا شده
  // (فایل‌های مدرسه‌ای که «نام خانوادگی و نام» را در ستون نام می‌نویسند و مدل هم
  // همان ترتیب را در ستون‌ها می‌ریزد) ترتیب را از روی محتوا برمی‌گردانیم.
  if (
    opts.familyFirst === undefined &&
    !opts.roleOverrides &&
    roles.includes('first') &&
    roles.includes('last') &&
    looksSwappedNameColumns(out)
  ) {
    for (const st of out) {
      const f = (st.firstName || '').trim();
      const l = (st.lastName || '').trim();
      if (!f || !l) continue;
      st.firstName = l;
      st.lastName = f;
      st.name = `${l} ${f}`;
    }
    famFirst = true;
    orderSource = 'data';
    warnings.push('ستون‌های نام و نام خانوادگی جابه‌جا بودند؛ ترتیب نام‌ها از روی محتوا اصلاح شد.');
  }

  // ۴.۵) ترتیب نام از محتوای خودِ فایل اصلاح می‌شود
  // (وقتی سرستون نبود یا ناخوانا بود و فایل «خانوادگی + نام» نوشته شده)
  // اگر ستون‌های «نام» و «نام خانوادگی» جدا هستند، ترتیب را همان‌ها تعیین می‌کنند؛
  // ولی وقتی فقط یک ستون نام داریم (حتی اگر اشتباهاً «نام کوچک» برچسب خورده باشد)
  // ترتیب را از محتوای ردیف‌ها می‌فهمیم.
  const splitNameColumns = roles.includes('first') && roles.includes('last');
  if (opts.familyFirst === undefined && !splitNameColumns) {
    if (detectFamilyFirstFromData(out.map((x) => x.name))) {
      for (const st of out) {
        const sw = splitFamilyFirst(st.name);
        if (sw) {
          st.name = `${sw.first} ${sw.last}`;
          st.firstName = sw.first;
          st.lastName = sw.last;
        }
      }
      famFirst = true;
      orderSource = 'data';
      warnings.push('در فایل، نام خانوادگی پیش از نام نوشته شده بود؛ ترتیب نام‌ها اصلاح شد.');
    }
  }

  // ۵) حذف تکراری‌ها
  const seen = new Set<string>();
  const students = out.filter((s) => {
    const k = `${s.name}|${s.fatherName || ''}|${s.parentPhone || ''}|${s.nationalId || ''}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  // هشدارهای کیفیت OCR/XLSX: دادهٔ خوانده‌شده باید قبل از ثبت دیده و تأیید شود.
  const suspiciousPhones = students.filter((s) => s.parentPhone && !/^09\d{9}$/.test(s.parentPhone)).length;
  const suspiciousNids = students.filter((s) => s.nationalId && !/^\d{10}$/.test(s.nationalId)).length;
  if (suspiciousPhones) warnings.push(`${suspiciousPhones} شمارهٔ تلفن ممکن است ناقص یا اشتباه استخراج شده باشد.`);
  if (suspiciousNids) warnings.push(`${suspiciousNids} کد ملی ممکن است ناقص یا اشتباه استخراج شده باشد.`);
  if (headerRow >= 0) {
    const duplicateNames = new Set<string>();
    for (const s of students) {
      const count = students.filter((x) => cleanText(x.name) === cleanText(s.name)).length;
      if (count > 1) duplicateNames.add(cleanText(s.name));
    }
    if (duplicateNames.size) warnings.push('نام تکراری در فهرست وجود دارد؛ پیش از ثبت، موارد هم‌نام را با نام پدر یا کد ملی بازبینی کنید.');
  }

  const mapping: Mapping = {
    headerRow,
    roles,
    headers: headerCells,
    columns: roles
      .map((role, index) => ({ index, header: headerCells[index] || '', role }))
      .filter((c) => !!c.header || (c.role !== 'other' && colValues[c.index].some((v) => v))),
    familyFirst: famFirst,
    orderSource,
  };

  if (headerRow < 0) warnings.push('سرستون پیدا نشد؛ نقش ستون‌ها از روی داده‌ها حدس زده شد.');
  return { students, mapping, warnings };
}

/**
 * آیا ستون‌های «نام» و «نام خانوادگی» جابه‌جا پر شده‌اند؟
 * از روی محتوا رأی می‌گیرد: وقتی ستون نام پر از فامیل و ستون نام خانوادگی پر از
 * نام کوچک باشد، جابه‌جایی را تأیید می‌کند. رأی‌ها باید قاطع باشند تا برای فایل‌های
 * سالم هیچ تغییری ندهیم.
 */
function looksSwappedNameColumns(list: ParsedStudent[]): boolean {
  let swap = 0;
  let keep = 0;
  for (const st of list) {
    const fCell = String(st.firstName || '').replace(/\u200c/g, ' ').trim();
    const lCell = String(st.lastName || '').replace(/\u200c/g, ' ').trim();
    if (!fCell || !lCell) continue;
    const fw = normWord(fCell.split(/\s+/)[0]);
    const lw = normWord(lCell.split(/\s+/)[0]);
    if (!fw || !lw) continue;
    const fIsFirst = FIRST_NAMES.has(fw);
    const lIsFirst = FIRST_NAMES.has(lw);
    const fSur = !fIsFirst && (SURNAMES.has(fw) || looksSurnameToken(fw));
    const lSur = !lIsFirst && (SURNAMES.has(lw) || looksSurnameToken(lw));
    if (lIsFirst && fSur) swap += lSur ? 1 : 3;
    else if (fIsFirst && lSur) keep += fSur ? 1 : 3;
  }
  return swap >= 3 && swap > keep * 1.5;
}

function looksSurnameToken(w: string): boolean {
  const t = normWord(w);
  if (!t) return false;
  if (SURNAMES.has(t)) return true;
  if (FIRST_NAMES.has(t)) return false;
  return /(ی|ان|ایی|پور|زاده|نژاد|وند|مند|آبادی|ده|لو)$/.test(t) && t.length >= 3;
}

function avgLen(values: string[]): number {
  const list = values.map((v) => cleanText(v)).filter(Boolean);
  if (!list.length) return 0;
  return list.reduce((s, v) => s + v.length, 0) / list.length;
}

/** سازگاری با کدهای قبلی */
export function rowsToStudents(rows: any[][]): ParsedStudent[] {
  return parseStudentGrid(rows.map((r) => (r || []).map((c) => (c == null ? '' : String(c))))).students;
}

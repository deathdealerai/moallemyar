/**
 * معلم‌یار — تطبیق نام فارسی (گفتاری/تایپی) با نام دانش‌آموزان
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * منطق محض متنی — بدون وابستگی به react-native تا هم در تشخیص گفتار،
 * هم در فرمان‌های اجرایی هوش مصنوعی و هم در تست‌ها قابل استفاده باشد.
 */

// Normalize Persian text for matching: unify characters, strip diacritics/ZWNJ.
export function normalizeFa(s: string): string {
  return (s || '')
    .replace(/[\u064A\u0649]/g, '\u06cc') // arabic yeh -> persian yeh
    .replace(/\u0643/g, '\u06a9') // arabic kaf -> persian kaf
    .replace(/[\u200c\u200f\u200e]/g, ' ') // zwnj/marks -> space
    .replace(/[\u064b-\u0652\u0670]/g, '') // harakat
    .replace(/[\u06f0-\u06f9]/g, (d) => String('\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9'.indexOf(d)))
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// score how well a spoken transcript matches a student's full name
export function matchScore(transcript: string, name: string): number {
  const t = normalizeFa(transcript);
  const n = normalizeFa(name);
  if (!t || !n) return 0;
  if (t === n) return 100;
  if (t.includes(n) || n.includes(t)) return 85;
  const tw = t.split(' ').filter(Boolean);
  const nw = n.split(' ').filter(Boolean);
  let hits = 0;
  nw.forEach((w) => { if (tw.some((x) => x === w || (w.length > 2 && (x.includes(w) || w.includes(x))))) hits++; });
  return nw.length ? Math.round((hits / nw.length) * 80) : 0;
}

export type MatchPart = 'full' | 'first' | 'last' | 'partial' | 'none';
export type NameMatch = { score: number; part: MatchPart };

const hit = (a: string, b: string) => a === b || (a.length > 2 && (a.includes(b) || b.includes(a)));

/**
 * تطبیق نام گفته‌شده با نام کامل دانش‌آموز.
 * هدف: اگر کاربر فقط نام کوچک یا فقط فامیل را بگوید هم کاندید پیدا شود
 * تا خودش انتخاب کند برای چه کسی و با چه وضعیتی ثبت شود.
 */
export function nameMatch(transcript: string, fullName: string): NameMatch {
  const t = normalizeFa(transcript);
  const n = normalizeFa(fullName);
  if (!t || !n) return { score: 0, part: 'none' };
  if (t === n) return { score: 100, part: 'full' };

  const nw = n.split(' ').filter(Boolean);
  const tw = t.split(' ').filter(Boolean);
  const firstName = nw[0];
  const lastName = nw.length > 1 ? nw[nw.length - 1] : '';

  const firstHit = !!firstName && tw.some((x) => hit(x, firstName));
  const lastHit = !!lastName && tw.some((x) => hit(x, lastName));

  if (firstHit && lastHit) return { score: 95, part: 'full' };
  if (firstHit) return { score: 74, part: 'first' };
  if (lastHit) return { score: 70, part: 'last' };
  if (t.includes(n) || n.includes(t)) return { score: 62, part: 'partial' };

  let hits = 0;
  nw.forEach((w) => { if (tw.some((x) => hit(x, w))) hits++; });
  if (hits > 0) return { score: Math.round((hits / nw.length) * 68), part: 'partial' };
  return { score: 0, part: 'none' };
}

export type Candidate<T> = { item: T; score: number; part: MatchPart };

/** کاندیدهای مشابه از میان همهٔ دانش‌آموزان (اول نام کامل، بعد نام/فامیل) */
export function findCandidates<T extends { name: string }>(transcript: string, items: T[], minScore = 55, limit = 6): Candidate<T>[] {
  return items
    .map((item) => ({ item, ...nameMatch(transcript, item.name) }))
    .filter((m) => m.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export const PART_LABEL: Record<MatchPart, string> = {
  full: 'نام کامل',
  first: 'نام کوچک',
  last: 'نام خانوادگی',
  partial: 'تطبیق نسبی',
  none: 'نامشخص',
};

/**
 * معلم‌یار — مناسبت‌های قمری برای سال‌هایی که تقویم رسمی منتشر نشده (کار ۶۰)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * چرا این فایل: تقویم هجری قمری هر سال ~۱۱ روز جلو می‌رود و تاریخ شمسی‌اش
 * باید محاسبه شود. مرکز تقویم، تقویم رسمی هر سال را جداگانه منتشر می‌کند؛ پس:
 *   • سال‌های ۱۴۰۴ و ۱۴۰۵ → دادهٔ رسمی روز‌به‌روز (lib/calendar/officialOccasions.ts)
 *   • سال‌های دیگر → همین جدول مناسبت‌ها + تبدیل تقویم هجری (پیش‌بینی)
 *
 * دقت: تبدیل با الگوریتم جدولی (Kuwaiti) انجام می‌شود که با تقویم رسمی ایران
 * می‌تواند ±۱ روز اختلاف داشته باشد؛ به همین دلیل در رابط کاربری، مناسبت‌های
 * پیش‌بینی‌شده با برچسب «پیش‌بینی» نشان داده می‌شوند و تعطیل رسمی اعلام نمی‌شوند.
 */
import { toGregorian, toJalali } from '../persian';

export type LunarOccasion = { title: string; holiday: boolean };

/**
 * مناسبت‌های قمری ثابت (ماه/روز هجری قمری) — از تقویم رسمی ایران.
 * کلید: «MM-DD» هجری قمری.  holiday=تعطیل رسمی در ایران.
 */
export const LUNAR_OCCASIONS: Record<string, LunarOccasion[]> = {
  '01-01': [{ title: 'آغاز سال هجری قمری', holiday: false }],
  '01-09': [{ title: 'تاسوعای حسینی', holiday: false }],
  '01-10': [{ title: 'عاشورای حسینی', holiday: true }],
  '02-20': [{ title: 'اربعین حسینی', holiday: false }],
  '02-28': [{ title: 'رحلت پیامبر اکرم (ص) و شهادت امام حسن مجتبی (ع)', holiday: true }],
  '02-30': [{ title: 'شهادت امام رضا (ع)', holiday: true }],
  '03-17': [{ title: 'ولادت پیامبر اکرم (ص) و امام جعفر صادق (ع)', holiday: true }],
  '07-13': [{ title: 'ولادت امام علی (ع)', holiday: true }],
  '07-27': [{ title: 'مبعث پیامبر اکرم (ص)', holiday: true }],
  '08-03': [{ title: 'ولادت امام حسین (ع)', holiday: false }],
  '08-04': [{ title: 'ولادت حضرت ابوالفضل (ع)', holiday: false }],
  '08-15': [{ title: 'ولادت امام مهدی (عج) — نیمهٔ شعبان', holiday: true }],
  '09-19': [{ title: 'شب ضربت خوردن امام علی (ع) — شب قدر', holiday: false }],
  '09-21': [{ title: 'شهادت امام علی (ع)', holiday: true }],
  '10-01': [{ title: 'عید سعید فطر', holiday: true }],
  '10-25': [{ title: 'شهادت امام جعفر صادق (ع)', holiday: true }],
  '11-11': [{ title: 'ولادت امام رضا (ع)', holiday: true }],
  '12-09': [{ title: 'روز عرفه', holiday: false }],
  '12-10': [{ title: 'عید سعید قربان', holiday: true }],
  '12-18': [{ title: 'عید سعید غدیر خم', holiday: true }],
};

/** تاریخ میلادی → شمارهٔ روز جولیَن (برای تبدیل تقویم) */
export function gregorianToJdn(gy: number, gm: number, gd: number): number {
  const a = Math.floor((14 - gm) / 12);
  const y = gy + 4800 - a;
  const m = gm + 12 * a - 3;
  return gd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

/** شمارهٔ روز جولیَن → تاریخ میلادی */
export function jdnToGregorian(jdn: number): [number, number, number] {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return [year, month, day];
}

/** شمارهٔ روز جولیَن → تاریخ هجری قمری (الگوریتم جدولی کویتی) */
export function jdnToHijri(jdn: number): [number, number, number] {
  let l = jdn - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const m = Math.floor((24 * l) / 709);
  const d = l - Math.floor((709 * m) / 24);
  return [30 * n + j - 30, m, d];
}

/** تاریخ هجری قمری → شمارهٔ روز جولیَن (معکوس) */
export function hijriToJdn(hy: number, hm: number, hd: number): number {
  return (
    hd +
    Math.ceil(29.5 * (hm - 1)) +
    (hy - 1) * 354 +
    Math.floor((3 + 11 * hy) / 30) +
    1948440 -
    1
  );
}

/** تاریخ شمسی → هجری قمری */
export function jalaliToHijri(jy: number, jm: number, jd: number): [number, number, number] {
  const [gy, gm, gd] = toGregorian(jy, jm, jd);
  return jdnToHijri(gregorianToJdn(gy, gm, gd));
}

/** تاریخ هجری قمری → شمسی */
export function hijriToJalali(hy: number, hm: number, hd: number): [number, number, number] {
  const [gy, gm, gd] = jdnToGregorian(hijriToJdn(hy, hm, hd));
  return toJalali(gy, gm, gd);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** مناسبت‌های قمری پیش‌بینی‌شده برای یک روز شمسی (سال‌هایی که تقویم رسمی نداریم) */
export function predictedLunarOccasions(jy: number, jm: number, jd: number): LunarOccasion[] {
  const [, hm, hd] = jalaliToHijri(jy, jm, jd);
  return LUNAR_OCCASIONS[`${pad(hm)}-${pad(hd)}`] ?? [];
}

/** فهرست مناسبت‌های قمری یک سال شمسی با تاریخ شمسی‌شان (برای نمایش «مناسبت‌های سال») */
export function lunarOccasionsOfYear(jy: number): Array<{ jm: number; jd: number } & LunarOccasion> {
  const out: Array<{ jm: number; jd: number } & LunarOccasion> = [];
  const [gy, gm, gd] = toGregorian(jy, 1, 1);
  const start = gregorianToJdn(gy, gm, gd);
  const [gy2, gm2, gd2] = toGregorian(jy + 1, 1, 1);
  const end = gregorianToJdn(gy2, gm2, gd2);
  for (let jdn = start; jdn < end; jdn += 1) {
    const [hy, hm, hd] = jdnToHijri(jdn);
    void hy;
    const list = LUNAR_OCCASIONS[`${pad(hm)}-${pad(hd)}`];
    if (!list) continue;
    const [gyy, gmm, gdd] = jdnToGregorian(jdn);
    const [yy, mm, dd] = toJalali(gyy, gmm, gdd);
    if (yy !== jy) continue;
    for (const item of list) out.push({ jm: mm, jd: dd, ...item });
  }
  return out.sort((a, b) => a.jm - b.jm || a.jd - b.jd);
}

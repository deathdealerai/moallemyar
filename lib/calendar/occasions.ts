/**
 * معلم‌یار — مناسبت‌ها، تعطیلات رسمی و مناسبت‌های قمری (کار ۶۰)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * سه لایهٔ داده با هم جمع می‌شوند تا کاربر «همه‌چیز» را یک‌جا ببیند:
 *  ۱) شمسی ثابت — تعطیلات و مناسبت‌های ملی (بدون تغییر سالانه)
 *  ۲) رسمی قمری — از تقویم رسمی منتشرشده (۱۴۰۴ و ۱۴۰۵) با منبع time.ir/holidayapi
 *  ۳) پیش‌بینی قمری — برای بقیهٔ سال‌ها با تبدیل تقویم هجری، با برچسب «پیش‌بینی»
 *
 * قاعدهٔ صادقانه: فقط لایهٔ ۱ و ۲ «تعطیل رسمی» اعلام می‌کنند؛ لایهٔ ۳ هرگز
 * روزی را تعطیل رسمی اعلام نمی‌کند چون ممکن است یک روز جابه‌جا شود.
 */
import { OFFICIAL_OCCASIONS } from './officialOccasions';
import { predictedLunarOccasions, jalaliToHijri, type LunarOccasion } from './lunar';
import { toGregorian } from '../persian';

export type DayOccasion = {
  title: string;
  /** تعطیل رسمی (فقط از تقویم رسمی) */
  holiday: boolean;
  /** مناسبت قمری */
  lunar: boolean;
  /** تاریخش پیش‌بینی شده (تقویم رسمی این سال منتشر نشده) */
  predicted: boolean;
};

/** تعطیلات رسمی ثابت شمسی */
export const SOLAR_HOLIDAYS: Record<string, string> = {
  '01-01': 'عید نوروز', '01-02': 'عید نوروز', '01-03': 'عید نوروز', '01-04': 'عید نوروز',
  '01-12': 'روز جمهوری اسلامی', '01-13': 'روز طبیعت',
  '03-14': 'رحلت امام خمینی (ره)', '03-15': 'قیام ۱۵ خرداد',
  '11-22': 'پیروزی انقلاب اسلامی', '12-29': 'ملی شدن صنعت نفت',
};

/** مناسبت‌های ثابت شمسی (غیر تعطیل) */
export const SOLAR_OCCASIONS: Record<string, string> = {
  '01-01': 'آغاز سال نو',
  '02-01': 'بزرگداشت سعدی', '02-10': 'روز ملی خلیج فارس', '02-12': 'روز معلم', '02-25': 'بزرگداشت فردوسی',
  '03-14': 'رحلت امام خمینی (ره)', '03-15': 'قیام ۱۵ خرداد',
  '06-31': 'آغاز هفته دفاع مقدس',
  '07-01': 'بازگشایی مدارس و آغاز سال تحصیلی', '07-05': 'روز بزرگداشت حافظ', '07-08': 'بزرگداشت مولوی',
  '07-13': 'روز نیروی انتظامی', '07-14': 'روز دامپزشکی', '07-24': 'روز ملی پارالمپیک',
  '08-08': 'روز نوجوان و بسیج دانش‌آموزی', '08-13': 'روز دانش‌آموز', '08-14': 'روز فرهنگ عمومی',
  '08-24': 'روز کتاب و کتابخوانی', '08-26': 'روز کیفیت',
  '09-05': 'روز بسیج مستضعفان', '09-07': 'روز نیروی دریایی', '09-13': 'روز بیمه', '09-16': 'روز دانشجو',
  '09-20': 'روز جهانی معلولان', '09-25': 'هفته پژوهش و روز پژوهش', '09-26': 'روز حمل‌ونقل و رانندگی',
  '09-30': 'شب یلدا (شب چله)',
  '10-05': 'روز ایمنی در برابر زلزله', '10-09': 'روز بصیرت و میثاق امت با ولایت', '10-13': 'روز جهانی زبان مادری',
  '10-19': 'قیام خونین مردم قم', '10-20': 'روز صنعت پتروشیمی',
  '11-12': 'بازگشت امام خمینی (ره) و آغاز دههٔ فجر', '11-19': 'روز نیروی هوایی',
  '11-22': 'پیروزی انقلاب اسلامی', '11-29': 'روز اقتصاد مقاومتی',
  '12-05': 'روز بزرگداشت خواجه نصیر و روز مهندس', '12-15': 'روز درختکاری',
  '12-25': 'روز بزرگداشت پروین اعتصامی', '12-29': 'روز ملی شدن صنعت نفت',
};

const pad = (n: number) => String(n).padStart(2, '0');

/** آیا دو عنوان مناسبت عملاً یکی هستند؟ (یکی در دیگری آمده یا واژه‌های اصلی یکی‌اند) */
const TITLE_ALIASES: Array<[RegExp, string]> = [
  [/جشن نوروز\s*\/?\s*جشن سال نو|عیدنوروز|جشن سال نو/g, 'عید نوروز'],
  [/رحلت حضرت امام خمینی/g, 'رحلت امام خمینی (ره)'],
  [/پیروزی انقلاب اسلامی ایران/g, 'پیروزی انقلاب اسلامی'],
];

function overlaps(a: string, b: string): boolean {
  const norm = (v: string) => {
    let t = String(v || '');
    for (const [re, to] of TITLE_ALIASES) t = t.replace(re, to);
    return t.replace(/[‌‏()«»؛،.:]/g, ' ').replace(/\s+/g, ' ').trim();
  };
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  if (x.includes(y) || y.includes(x)) return true;
  const wordsX = new Set(x.split(' ').filter((w) => w.length > 2));
  const wordsY = y.split(' ').filter((w) => w.length > 2);
  if (!wordsY.length) return false;
  const shared = wordsY.filter((w) => wordsX.has(w)).length;
  return shared / wordsY.length >= 0.7;
}
const key = (m: number, d: number) => `${pad(m)}-${pad(d)}`;

/** آیا تقویم رسمی این سال شمسی در برنامه هست؟ */
export function hasOfficialCalendar(jy: number): boolean {
  return !!OFFICIAL_OCCASIONS[jy];
}

/** همهٔ مناسبت‌های یک روز شمسی (شمسی + رسمی قمری یا پیش‌بینی) */
export function occasionsOn(jy: number, jm: number, jd: number): DayOccasion[] {
  const out: DayOccasion[] = [];
  const k = key(jm, jd);
  const solarHoliday = SOLAR_HOLIDAYS[k];
  const solarOccasion = SOLAR_OCCASIONS[k];
  if (solarHoliday) out.push({ title: solarOccasion && solarOccasion !== solarHoliday ? solarHoliday : solarHoliday, holiday: true, lunar: false, predicted: false });
  if (solarOccasion && solarOccasion !== solarHoliday) out.push({ title: solarOccasion, holiday: false, lunar: false, predicted: false });

  const official = OFFICIAL_OCCASIONS[jy]?.[k];
  if (official) {
    for (const o of official) {
      // عنوان‌های تکراری/هم‌پوشان («رحلت امام خمینی (ره)» و «رحلت حضرت امام خمینی»)
      // یک‌بار نمایش داده می‌شوند؛ نسخهٔ دارای «تعطیل» اولویت دارد.
      const dup = out.find((x) => overlaps(x.title, o.title));
      if (dup) {
        if (o.holiday) dup.holiday = true;
        dup.lunar = dup.lunar || o.religious;
        continue;
      }
      out.push({ title: o.title, holiday: o.holiday, lunar: o.religious, predicted: false });
    }
    return out;
  }
  // سال بدون تقویم رسمی → مناسبت قمری پیش‌بینی‌شده (بدون اعلام تعطیلی)
  const predicted: LunarOccasion[] = predictedLunarOccasions(jy, jm, jd);
  for (const p of predicted) {
    if (out.some((x) => x.title === p.title)) continue;
    out.push({ title: p.title, holiday: false, lunar: true, predicted: true });
  }
  return out;
}

/** آیا این روز تعطیل رسمی است؟ */
export function isHoliday(jy: number, jm: number, jd: number): boolean {
  return occasionsOn(jy, jm, jd).some((o) => o.holiday);
}

/** نام روز/مناسبت کوتاه برای نشان دادن روی خانه‌های تقویم */
export function dayLabel(jy: number, jm: number, jd: number): string {
  const list = occasionsOn(jy, jm, jd);
  return list.length ? list[0].title : '';
}

const HIJRI_MONTHS = [
  'محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی',
  'رجب', 'شعبان', 'رمضان', 'شوال', 'ذی‌القعده', 'ذی‌الحجه',
];

/** تاریخ هجری قمری خوانا برای نمایش زیر تاریخ شمسی («۲۳ ربیع‌الثانی ۱۴۴۸») */
export function hijriLabel(jy: number, jm: number, jd: number): string {
  const [hy, hm, hd] = jalaliToHijri(jy, jm, jd);
  const fa = (n: number) => String(n).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
  return `${fa(hd)} ${HIJRI_MONTHS[hm - 1] ?? ''} ${fa(hy)}`;
}

/** مناسبت‌های n روز آینده از یک تاریخ شمسی (برای کارت «مناسبت‌های پیش رو») */
export function upcomingOccasions(
  jy: number,
  jm: number,
  jd: number,
  days = 30,
): Array<{ jy: number; jm: number; jd: number; occasion: DayOccasion }> {
  const out: Array<{ jy: number; jm: number; jd: number; occasion: DayOccasion }> = [];
  let y = jy;
  let m = jm;
  let d = jd;
  const monthLen = (yy: number, mm: number) => {
    if (mm <= 6) return 31;
    if (mm <= 11) return 30;
    // اسفند: ۲۹ یا ۳۰ (سال کبیسه با تبدیل میلادی سنجیده می‌شود)
    const g1 = toGregorian(yy, 12, 1);
    const g2 = toGregorian(yy + 1, 1, 1);
    const jdn = (g: [number, number, number]) => {
      const [gy, gm, gd] = g;
      const a = Math.floor((14 - gm) / 12);
      const y2 = gy + 4800 - a;
      const m2 = gm + 12 * a - 3;
      return gd + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
    };
    return jdn(g2) - jdn(g1);
  };
  for (let i = 0; i < days; i += 1) {
    d += 1;
    if (d > monthLen(y, m)) {
      d = 1;
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
    for (const occasion of occasionsOn(y, m, d)) {
      out.push({ jy: y, jm: m, jd: d, occasion });
    }
  }
  return out;
}

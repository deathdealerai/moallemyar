// Persian / Jalali utilities

export const faDigits = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];

/**
 * تبدیل ارقام لاتین به فارسی.
 *
 * ورودی «ناشناخته» است، نه فقط رشته/عدد: دادهٔ ذخیره‌شده، پشتیبان دست‌کاری‌شده و
 * رکوردهای نسخه‌های قدیمی می‌توانند عدد، null یا شیء باشند. پیش‌تر `input.replace`
 * روی مقدار غیررشته خطا می‌داد و یک رکورد معیوب، کل صفحه را سفید می‌کرد.
 * اکنون هر ورودی‌ای با String() به رشته تبدیل می‌شود (رفتار رشته/عدد عوض نشده).
 */
export function toFa(input: unknown): string {
  return String(input ?? '').replace(/[0-9]/g, (d) => faDigits[Number(d)]);
}

/** تبدیل ارقام فارسی/عربی به لاتین — ورودی ناشناخته، بدون خطا (همان دلیل toFa) */
export function toEn(input: unknown): string {
  const arDigits = '٠١٢٣٤٥٦٧٨٩';
  return String(input ?? '').replace(/[۰-۹٠-٩]/g, (d) => String(d >= '۰' && d <= '۹' ? faDigits.indexOf(d) : arDigits.indexOf(d)));
}

const div = (a: number, b: number) => Math.floor(a / b);

export function toJalali(gy: number, gm: number, gd: number): [number, number, number] {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let jy: number;
  if (gy <= 1600) { jy = 0; gy -= 621; } else { jy = 979; gy -= 1600; }
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days = 365 * gy + div(gy2 + 3, 4) - div(gy2 + 99, 100) + div(gy2 + 399, 400) - 80 + gd + g_d_m[gm - 1];
  jy += 33 * div(days, 12053); days %= 12053;
  jy += 4 * div(days, 1461); days %= 1461;
  if (days > 365) { jy += div(days - 1, 365); days = (days - 1) % 365; }
  const jm = days < 186 ? 1 + div(days, 31) : 7 + div(days - 186, 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return [jy, jm, jd];
}

export function toGregorian(jy: number, jm: number, jd: number): [number, number, number] {
  let gy: number;
  if (jy <= 979) { gy = 621; } else { jy -= 979; gy = 1600; }
  let days = 365 * jy + div(jy, 33) * 8 + div((jy % 33) + 3, 4) + 78 + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  gy += 400 * div(days, 146097); days %= 146097;
  if (days > 36524) { gy += 100 * div(--days, 36524); days %= 36524; if (days >= 365) days++; }
  gy += 4 * div(days, 1461); days %= 1461;
  if (days > 365) { gy += div(days - 1, 365); days = (days - 1) % 365; }
  let gd = days + 1;
  const sal_a = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 0;
  for (gm = 1; gm <= 12; gm++) { if (gd <= sal_a[gm]) break; gd -= sal_a[gm]; }
  return [gy, gm, gd];
}

export const jMonths = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
export const jWeekDays = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
export const jWeekShort = ['ش','ی','د','س','چ','پ','ج'];

// weekday index for Jalali calendar where Saturday=0
export function jalaliWeekDay(gy: number, gm: number, gd: number): number {
  const d = new Date(gy, gm - 1, gd);
  // JS: Sunday=0 ... Saturday=6 -> Persian Saturday=0
  return (d.getDay() + 1) % 7;
}

export function jMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  // esfand: leap check
  const [gy, gmo, gd] = toGregorian(jy + 1, 1, 1);
  const prev = toGregorian(jy, 12, 1);
  const d1 = Date.UTC(gy, gmo - 1, gd);
  const d0 = Date.UTC(prev[0], prev[1] - 1, prev[2]);
  return Math.round((d1 - d0) / 86400000);
}

export function todayJalali(): [number, number, number] {
  const n = new Date();
  return toJalali(n.getFullYear(), n.getMonth() + 1, n.getDate());
}

export function formatJalali(jy: number, jm: number, jd: number): string {
  return `${toFa(jd)} ${jMonths[jm - 1]} ${toFa(jy)}`;
}

export function jalaliKey(jy: number, jm: number, jd: number): string {
  return `${jy}-${String(jm).padStart(2, '0')}-${String(jd).padStart(2, '0')}`;
}

/** «1405-09-19» → «پنجشنبه» */
export function weekDayNameOfKey(key: string): string {
  const [jy, jm, jd] = key.split('-').map((x) => parseInt(x, 10));
  if (!jy || !jm || !jd) return '';
  const [gy, gm, gd] = toGregorian(jy, jm, jd);
  return jWeekDays[jalaliWeekDay(gy, gm, gd)] ?? '';
}

/** افزودن/کاستن روز به یک کلید شمسی */
export function shiftKey(key: string, days: number): string {
  const [jy, jm, jd] = key.split('-').map((x) => parseInt(x, 10));
  if (!jy || !jm || !jd) return key;
  const [gy, gm, gd] = toGregorian(jy, jm, jd);
  const dt = new Date(gy, gm - 1, gd);
  dt.setDate(dt.getDate() + days);
  return jalaliKey(...toJalali(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()));
}

/** امروز / فردا به‌صورت کلید شمسی */
export function todayKeyJ(): string {
  const [y, m, d] = todayJalali();
  return jalaliKey(y, m, d);
}
export function tomorrowKeyJ(): string { return shiftKey(todayKeyJ(), 1); }

/** ساعت جاری به شکل 24:MM */
export function nowHM(): { h: number; m: number } {
  const n = new Date();
  return { h: n.getHours(), m: n.getMinutes() };
}

/** «1405-09-19» → [۱۴۰۵, ۹, ۱۹] */
export function parseKey(key: string): [number, number, number] {
  const [a, b, c] = String(key || '').replace(/[۰-۹]/g, (d) => String(faDigits.indexOf(d))).split('-').map((x) => parseInt(x, 10));
  return [a || 0, b || 0, c || 0];
}

/** برچسب کوتاه «۱۹ آذر» */
export function shortDateLabel(key: string): string {
  const [y, m, d] = parseKey(key);
  if (!y || !m || !d) return key;
  return `${toFa(d)} ${jMonths[m - 1] ?? ''}`;
}

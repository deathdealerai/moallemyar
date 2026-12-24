/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * ابزارهای خالص «کلید تاریخ» شمسی (YYYY-MM-DD).
 * قبلاً همین محاسبات به‌صورت پراکنده داخل صفحه‌ها تکرار می‌شد؛
 * حالا یک پیاده‌سازی واحد و قابل تست وجود دارد. خروجی عیناً همان است.
 */
import { toEn, toFa, jMonths } from '../persian';
import { todayJalali } from '../persian';
import { jalaliKey } from '../persian';

/** جداکننده‌های «/» و «.» را به خط تیره تبدیل می‌کند: «۱۴۰۵/۰۹/۱۸» → «1405-09-18» */
export function toDateKeyDigits(input: string | undefined | null): string {
  const s = toEn(String(input || '')).trim();
  const parts = s.split(/[\/\-.\u066B]+/).filter((p) => p !== '');
  if (parts.length === 3 && parts[0].length === 4 && parts.every((p) => /^\d{1,4}$/.test(p))) {
    return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
  }
  return s.replace(/[^\d-]/g, '');
}

/** کلید امروز به شکل YYYY-MM-DD */
export function todayDateKey(): string {
  const [y, m, d] = todayJalali();
  return jalaliKey(y, m, d);
}

/** کلید تاریخ ورودی کاربر، و در صورت خالی بودن، کلید امروز */
export function normalizeDateKey(input: string | undefined | null, fallback: string = todayDateKey()): string {
  return toDateKeyDigits(input) || fallback;
}

/** «۱۴۰۵-۰۹-۱۸» → «۱۸ آذر ۱۴۰۵» (ارقام فارسی) */
export function prettyDateKey(key: string): string {
  const [y, m, d] = String(key || '').split('-').map((x) => Number(x));
  if (!y || !m || !d) return key || '—';
  return `${toFa(String(d))} ${jMonths[m - 1] ?? ''} ${toFa(String(y))}`;
}

/* ------------------------- انتخاب سال در تقویم ------------------------- */

/** بازهٔ مجاز سال‌های شمسی در تقویم برنامه (درخواست کاربر در ۱٫۰٫۱۲) */
export const JALALI_YEAR_MIN = 1330;
export const JALALI_YEAR_MAX = 1433;

/** سال را داخل بازهٔ مجاز نگه می‌دارد */
export function clampJalaliYear(year: number): number {
  if (!Number.isFinite(year)) return JALALI_YEAR_MIN;
  return Math.min(JALALI_YEAR_MAX, Math.max(JALALI_YEAR_MIN, Math.trunc(year)));
}

/** فهرست سال‌های قابل انتخاب (نزولی: جدیدترین اول) */
export function jalaliYearOptions(): number[] {
  const out: number[] = [];
  for (let y = JALALI_YEAR_MAX; y >= JALALI_YEAR_MIN; y--) out.push(y);
  return out;
}

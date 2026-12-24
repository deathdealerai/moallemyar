/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * ابزارهای خالص «ساعت» — بدون وابستگی به رابط کاربری (قابل تست).
 * قالب ذخیره‌سازی همان «HH:MM» با ارقام لاتین است (سازگار با دادهٔ قبل).
 */

import { toEn } from '../persian';

/** «۱۰:۳۰» یا «10:30» یا «10.30» → [10, 30] */
export function parseTime(value: string | undefined | null): [number, number] {
  const m = toEn(String(value || '')).trim().match(/^(\d{1,2})\s*[:.]\s*(\d{1,2})$/);
  if (!m) return [0, 0];
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2])));
  return [h, min];
}

/** [8, 5] → «08:05» */
export function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** آیا رشته، ساعت معتبر است؟ */
export function isValidTime(value: string): boolean {
  return /^(\d{1,2})\s*[:.]\s*(\d{1,2})$/.test(toEn(String(value || '')).trim());
}

/**
 * ساعت مؤثر برای باز شدن انتخابگر: اگر مقدار خالی/نامعتبر باشد، از
 * ساعت پیش‌فرض (معمولاً «اکنون») استفاده می‌شود — مثل ساعت اندروید.
 */
export function resolveTime(value: string, fallback: [number, number] = [12, 0]): [number, number] {
  const [h, m] = parseTime(value);
  if (!isValidTime(value)) return fallback;
  return [h, m];
}

/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * اعتبارسنجی فایل پشتیبان پیش از بازیابی.
 *
 * قواعد (بدون تغییر پیام‌های کاربر و بدون تغییر نتیجه برای فایل‌های سالم):
 *  ۱) متن باید JSON معتبر و شیء باشد و آرایهٔ classes داشته باشد (همان شرط قبلی).
 *  ۲) اندازهٔ متن محدود است تا فایل غول‌آسا برنامه را از کار نیندازد.
 *  ۳) کلیدهای خطرناک ساختار پروتوتایپ (__proto__، constructor، prototype) حذف
 *     می‌شوند تا دادهٔ بازیابی‌شده نتواند شیءهای برنامه را دست‌کاری کند.
 *  ۴) کلیدهای کمکی پشتیبان (_app، _savedAt) کنار گذاشته می‌شوند (مثل قبل).
 */

/** سقف اندازهٔ متن پشتیبان (۶ مگابایت متن ≈ دادهٔ چند سال یک مدرسه) */
export const MAX_BACKUP_CHARS = 6 * 1024 * 1024;

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export type BackupParseResult =
  | { ok: true; data: Record<string, any> }
  | { ok: false; reason: 'invalid' | 'too-large' | 'unreadable' };

/** حذف بازگشتی کلیدهای خطرناک از یک ساختار JSON */
export function stripDangerousKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripDangerousKeys);
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(k)) continue;
    out[k] = stripDangerousKeys(v);
  }
  return out;
}

/**
 * تجزیهٔ متن پشتیبان.
 * «invalid» یعنی فایل پشتیبان نیست (پیام قبلی: «فایل پشتیبان نامعتبر است.»)
 * «unreadable» یعنی JSON شکسته است (پیام قبلی: «خطا در خواندن فایل پشتیبان.»)
 */
export function parseBackupText(text: string): BackupParseResult {
  const raw = String(text ?? '');
  if (raw.length > MAX_BACKUP_CHARS) return { ok: false, reason: 'too-large' };
  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !Array.isArray(parsed.classes)) {
    return { ok: false, reason: 'invalid' };
  }
  const { _app, _savedAt, ...rest } = parsed as Record<string, any>;
  return { ok: true, data: stripDangerousKeys(rest) as Record<string, any> };
}

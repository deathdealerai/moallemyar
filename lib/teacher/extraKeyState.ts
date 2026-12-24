/**
 * معلم‌یار — حافظهٔ کوتاه‌مدت وضعیت کلیدهای ارائه‌دهنده‌های افزوده
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * چرا؟ با چند کلید در یک ارائه‌دهنده (مثلاً سه کلید Requesty)، کلیدی که همین
 * الان سهمیه‌اش تمام شده دوباره و دوباره زده می‌شد و هر درخواست معلم یک تلاش
 * بی‌فایده اضافه داشت. این ماژول فقط در حافظهٔ همان نمونهٔ سرور نگه می‌دارد
 * «این کلید تا فلان لحظه در دسترس نیست» و کلیدهای دیگر را جلو می‌اندازد.
 *
 * نکته: هیچ بخشی از کلید ذخیره یا لاگ نمی‌شود — فقط ۶ کاراکتر آخر به‌عنوان
 * شناسهٔ غیرحساس (همان چیزی که self-test ها هم نشان می‌دهند).
 */

type KeyState = { retryAt: number; strikes: number };

const mem = new Map<string, KeyState>();

/** شناسهٔ غیرحساس: ۶ کاراکتر آخر کلید */
export function keyTag(key: string): string {
  const k = String(key || '').trim();
  return k.length <= 6 ? k : k.slice(-6);
}

/** آیا این کلید الان قابل امتحان است؟ */
export function isExtraKeyEligible(key: string, now: number = Date.now()): boolean {
  const s = mem.get(keyTag(key));
  return !s || now >= s.retryAt;
}

/** کلید سهمیه داد: تا مدت اعلام‌شده (پیش‌فرض ۶۰ ثانیه، حداکثر ۱۰ دقیقه) کنار بگذار */
export function markExtraKeyLimit(key: string, retryAfterSec?: number, now: number = Date.now()): void {
  const tag = keyTag(key);
  const prev = mem.get(tag);
  const raw = retryAfterSec && retryAfterSec > 0 ? retryAfterSec : 60;
  const waitSec = Math.max(5, Math.min(600, raw));
  mem.set(tag, { retryAt: now + waitSec * 1000, strikes: (prev?.strikes ?? 0) + 1 });
}

/** کلید نامعتبر: ۱۵ دقیقه کنار بگذار (اگر معلم کلید را عوض کند، کلید تازه شناسهٔ تازه دارد) */
export function markExtraKeyBad(key: string, now: number = Date.now()): void {
  mem.set(keyTag(key), { retryAt: now + 15 * 60_000, strikes: 99 });
}

/** برای تست و بازنشانی */
export function resetExtraKeyState(): void {
  mem.clear();
}

export function extraKeyStateSize(): number {
  return mem.size;
}

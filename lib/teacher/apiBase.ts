/**
 * معلم‌یار — پایهٔ نشانی API برای کلاینت
 * طراحی و توسع: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 *  • وب (مرورگر واقعی): همیشه same-origin — مسیر نسبی، سازگار با CSP connect-src 'self'
 *  • اندروید/iOS بومی (APK بازار): آدرس مطلق سرور — چون fetch با مسیر نسبی در
 *    React Native کار نمی‌کند (Request.Builder().url فقط آدرس مطلق می‌پذیرد).
 *
 * اینجا فقط نشانی عمومی سرور است؛ هیچ کلیدی در این فایل یا هر فایل کلاینت نیست.
 */
const NATIVE_API_ORIGIN = 'https://moallemyar-three.vercel.app';

/** پایهٔ نشانی API: وب → '' (same-origin) · نیتیو/Node → آدرس مطلق سرور */
export function apiOrigin(): string {
  // وب: document/window واقعی مرورگر — same-origin برای CSP
  if (typeof document !== 'undefined' && typeof window !== 'undefined') return '';
  try {
    // دسترسی ایستا تا Expo هنگام build جایگزین کند (مثل keyFeed)
    const env = process.env.EXPO_PUBLIC_API_BASE;
    if (typeof env === 'string' && env.trim()) return env.trim().replace(/\/+$/, '');
  } catch {
    /* محیط بدون process */
  }
  return NATIVE_API_ORIGIN;
}

/** ساخت نشانی کامل یک مسیر API با پایهٔ مناسب پلتفرم */
export function apiUrl(path: string): string {
  const p = path.startsWith('/') ? path : `/${path}`;
  return apiOrigin() + p;
}

/**
 * معلم‌یار — نگهبان مبدأ (Origin) برای درگاه‌های AI (کار ۶۲)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * چرا لازم است؟ این درگاه‌ها کوکی/نشست ندارند، ولی «سوءاستفادهٔ سهمیه» ممکن است:
 * هر سایت دیگری می‌توانست با fetch از مرورگر کاربر، سهمیهٔ کلیدهای سرور را
 * بسوزاند (CSRF برای منابع، نه برای داده). پاسخ برای مبدأ ناشناس هم خوانده
 * نمی‌شود، اما خودِ درخواست اجرا می‌شد و هزینه داشت.
 *
 * قاعده:
 *  • درخواست بدون Origin (اپ نیتیو، اسکریپت سمت سرور، curl) = مجاز. چون مرورگر
 *    همیشه Origin را برای POST بین‌مبدأ می‌فرستد و «بدون Origin» یعنی درخواست
 *    از مرورگرِ سایت دیگر نیامده است.
 *  • Origin هم‌مبدأ (همان میزبان) یا در فهرست مجاز (دامنه‌های خود برنامه) = مجاز.
 *  • localhost فقط برای توسعه.
 *  • بقیه = رد (403).
 */

export type OriginHeaders = Record<string, string | string[] | undefined>;

const ALLOWED_ORIGINS = new Set([
  'https://moallemyar.ir',
  'https://www.moallemyar.ir',
  'https://moallemyar-three.vercel.app',
]);

/**
 * میزبان‌های «خودِ ما»: دامنهٔ رسمی، پیش‌نمایش‌های vercel و localhost.
 * بدون این محدودیت، هر میزبانی که خودش را در هدر Host جا بزند «هم‌مبدأ»
 * حساب می‌شد (جعل میزبان/DNS rebinding در استقرار خودمیزبان).
 */
/** میزبان‌های اضافی از env (دامنهٔ اختصاصی استقرار) — جدا شده با کاما */
function envHosts(): string[] {
  try {
    const raw = process.env.ALLOWED_ORIGIN_HOSTS;
    return typeof raw === 'string'
      ? raw.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean).slice(0, 20)
      : [];
  } catch {
    return [];
  }
}

function trustedHost(host: string): boolean {
  const h = host.toLowerCase().split(':')[0];
  if (!h) return false;
  if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return true;
  if (/(^|\.)moallemyar\.ir$/.test(h) || /\.vercel\.app$/.test(h)) return true;
  // میزبان استقرار فعلی Vercel (پیش‌نمایش‌ها) و میزبان‌های سفارشی از env
  try {
    const vercelUrl = (process.env.VERCEL_URL || '').toLowerCase();
    if (vercelUrl && h === vercelUrl) return true;
  } catch {
    /* محیط بدون process */
  }
  return envHosts().includes(h);
}

function read(headers: OriginHeaders, name: string): string {
  const v = headers[name] ?? headers[name.toLowerCase()];
  const flat = Array.isArray(v) ? v[0] : v;
  return typeof flat === 'string' ? flat.trim() : '';
}

export type OriginVerdict = { ok: true } | { ok: false; origin: string };

/** آیا این مبدأ مجاز است؟ */
export function checkOrigin(headers: OriginHeaders | undefined): OriginVerdict {
  const h = headers || {};
  const origin = read(h, 'origin');
  if (!origin || origin === 'null') {
    // «null» می‌تواند از iframe سندباکس/فایل محلی بیاید؛ مثل بی‌مبدأ رفتار می‌کنیم
    return { ok: true };
  }
  const host = read(h, 'x-forwarded-host') || read(h, 'host');
  if (host && trustedHost(host)) {
    const proto = (read(h, 'x-forwarded-proto') || 'https').split(',')[0];
    if (origin === `https://${host}` || origin === `http://${host}`) return { ok: true };
    if (origin === `${proto.trim()}://${host}`) return { ok: true };
  }
  if (ALLOWED_ORIGINS.has(origin)) return { ok: true };
  if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin)) return { ok: true };
  return { ok: false, origin };
}

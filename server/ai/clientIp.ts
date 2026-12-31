/**
 * معلم‌یار — تشخیص IP کلاینت برای محدودیت نرخ (کار ۶۲)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * چرا ماژول جدا؟ پیش‌تر همین منطق در چهار نقطه کپی شده بود و هر چهار نسخه
 * «اولین» مقدار X-Forwarded-For را می‌گرفتند. اولین مقدار را خودِ کلاینت
 * می‌تواند جعل کند؛ یعنی هر مهاجم با عوض‌کردن یک هدر، برای هر درخواست یک IP
 * تازه نشان می‌داد و سهمیهٔ کلیدهای AI را می‌بلعید.
 *
 * قاعدهٔ امن (استاندارد پراکسی معکوس):
 *  ۱) اگر پلتفرم هدر معتبر `x-real-ip` بدهد (Vercel آن را خودش می‌نویسد و
 *     مقدار کلاینت را جایگزین می‌کند)، همان مرجع است.
 *  ۲) وگرنه آخرین عضو زنجیرهٔ X-Forwarded-For — چون پراکسی معتبر، IP واقعی را
 *     به انتهای زنجیره اضافه می‌کند و مقادیر قبلی از کلاینت آمده‌اند.
 *  ۳) فقط IPv4/IPv6 معتبر پذیرفته می‌شود؛ هر چیز دیگر «unknown».
 */

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const IPV6 = /^[0-9a-f:]+$/i;

/** آیا رشته یک IP معتبر است؟ (بدون وابستگی به کتابخانه) */
export function isIp(value: string): boolean {
  const v = String(value || '').trim();
  if (!v || v.length > 45) return false;
  const v4 = v.match(IPV4);
  if (v4) return v4.slice(1, 5).every((p) => Number(p) <= 255);
  if (!IPV6.test(v)) return false;
  return v.split(':').filter(Boolean).length >= 2 && !v.includes(':::'); // نفی ساده برای IPv6 بی‌معنی
}

type Headers = Record<string, string | string[] | undefined> | undefined;

function header(headers: Headers, name: string): string {
  const v = headers?.[name];
  const flat = Array.isArray(v) ? v.join(',') : v ?? '';
  return String(flat);
}

/**
 * IP قابل اعتماد کلاینت.
 * `trustProxy` فقط برای سرورهای محلی (دسکتاپ) خاموش می‌شود تا هدر جعلی پذیرفته نشود.
 */
export function clientIpFrom(headers: Headers, socketAddress?: string, trustProxy = true): string {
  if (trustProxy) {
    const real = header(headers, 'x-real-ip').trim();
    if (isIp(real)) return real;

    const chain = header(headers, 'x-forwarded-for')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    // از انتها به ابتدا: اولین IP معتبر از سمت پراکسی معتبر
    for (let i = chain.length - 1; i >= 0; i -= 1) {
      const candidate = chain[i].replace(/^\[|\]$/g, '');
      if (isIp(candidate)) return candidate;
    }
  }
  const socket = String(socketAddress || '').replace(/^::ffff:/, '');
  if (isIp(socket)) return socket;
  return 'unknown';
}

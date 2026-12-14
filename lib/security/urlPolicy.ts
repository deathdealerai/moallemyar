/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * سیاست نشانی‌های بیرونی — خالص و بدون وابستگی به پلتفرم (قابل تست).
 *
 * چرا لازم است؟ نشانی‌ها از دو جا می‌آیند: فهرست داخلی برنامه و ورودی خود
 * کاربر (پیوندها، پشتیبان بازیابی‌شده). اگر نشانی‌ای با طرح خطرناک مانند
 * «javascript:» یا «data:» باز شود، می‌تواند در بستر وب به اجرای کد بینجامد.
 * این ماژول فقط طرح‌های شناخته‌شده و بی‌خطر را می‌پذیرد؛ رفتار نشانی‌های
 * معمول (http/https/sms/tel/mailto) دقیقاً مثل قبل است.
 */

/** طرح‌های مجاز برای باز شدن در مرورگر یا برنامه‌های دستگاه */
const SAFE_SCHEMES = ['http:', 'https:', 'sms:', 'tel:', 'mailto:', 'whatsapp:', 'tg:'];

/**
 * طرح نشانی را استخراج می‌کند؛ اگر نشانی طرح نداشته باشد (مثل «eoffice.medu.ir»)
 * رشتهٔ خالی برمی‌گردد تا با پیش‌فرض https تکمیل شود.
 */
export function schemeOf(url: string): string {
  const m = String(url || '').trim().match(/^([a-z][a-z0-9+.-]*):/i);
  return m ? `${m[1].toLowerCase()}:` : '';
}

/** آیا نشانی برای باز شدن امن است؟ */
export function isSafeExternalUrl(url: string): boolean {
  const scheme = schemeOf(url);
  if (!scheme) return true; // نشانی بدون طرح (دامنه) با https تکمیل می‌شود
  return SAFE_SCHEMES.includes(scheme);
}

/**
 * نشانی را برای باز کردن آماده می‌کند: دامنهٔ بی‌طرح با https تکمیل می‌شود و
 * نشانی ناامن «null» برمی‌گردد تا فراخوان هیچ کاری نکند.
 */
export function prepareExternalUrl(url: string, assumeHttps = true): string | null {
  const raw = String(url || '').trim();
  if (!raw) return null;
  if (!isSafeExternalUrl(raw)) return null;
  if (!schemeOf(raw)) return assumeHttps ? `https://${raw}` : raw;
  return raw;
}

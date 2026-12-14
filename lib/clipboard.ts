/**
 * کپی متن در حافظهٔ دستگاه.
 *
 * چرا لازم شد؟ در نسخهٔ وب «تماس» و «پیامک» با نشانی `tel:`/`sms:` باز می‌شوند
 * و اگر مرورگر برنامهٔ مربوط را نداشته باشد، هیچ اتفاقی نمی‌افتد؛ کاربر فکر
 * می‌کند دکمه کار نمی‌کند. حالا شماره/متن کپی می‌شود و پیام «کپی شد» می‌آید.
 */
import { Platform } from 'react-native';

export async function copyText(text: string): Promise<boolean> {
  const value = String(text ?? '');
  if (!value) return false;
  try {
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && (navigator as any).clipboard?.writeText) {
        await (navigator as any).clipboard.writeText(value);
        return true;
      }
      // مرورگرهای قدیمی/بدون اجازه: روش جایگزین با textarea
      if (typeof document !== 'undefined') {
        const el = document.createElement('textarea');
        el.value = value;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        const ok = document.execCommand('copy');
        el.remove();
        return ok;
      }
      return false;
    }
    // در نسخهٔ نصب‌شده، نشانی‌های tel:/sms: کار می‌کنند و کپی معمولاً لازم نیست
    return false;
  } catch {
    return false;
  }
}

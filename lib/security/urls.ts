/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * بازکردن امن نشانی‌های بیرونی.
 *
 * سیاست «چه نشانی‌ای مجاز است» در urlPolicy.ts (خالص و قابل تست) است؛
 * این فایل فقط لایهٔ پلتفرم برای باز کردن نشانی است.
 * رفتار نشانی‌های معمول (http/https/sms/tel/mailto) دقیقاً مثل قبل است.
 */
import { Linking } from 'react-native';
import { prepareExternalUrl } from './urlPolicy';

export { schemeOf, isSafeExternalUrl, prepareExternalUrl } from './urlPolicy';

/** بازکردن امن نشانی؛ اگر ناامن یا خالی باشد، خطا هم پرتاب نمی‌شود */
export function openExternalUrl(url: string, assumeHttps = true): void {
  const safe = prepareExternalUrl(url, assumeHttps);
  if (!safe) return;
  Linking.openURL(safe).catch(() => {});
}

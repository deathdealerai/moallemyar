/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * بررسی به‌روزرسانی برنامه.
 *
 * سازوکار:
 *  ۱) نسخهٔ نصب‌شده از `app.json` (از طریق expo-constants) خوانده می‌شود.
 *  ۲) فایل `version.json` روی سایت رسمی برنامه گذاشته می‌شود:
 *        { "version": "1.0.12", "notes": "…", "url": "https://…/download" }
 *  ۳) اگر نسخهٔ منتشرشده از نسخهٔ نصب‌شده بزرگ‌تر باشد، اعلان و پاپ‌آپ نمایش داده می‌شود.
 *  ۴) نسخه‌ای که کاربر «بعداً» را زده، تا نسخهٔ بعدی دوباره پیشنهاد نمی‌شود.
 *
 * توجه: هیچ داده‌ای از برنامه به بیرون فرستاده نمی‌شود؛ فقط این فایل خوانده می‌شود.
 */
import { loadJSON, saveJSON } from './storage';
import {
  compareVersions,
  isNewerVersion,
  parseUpdateInfo,
  parseVersion,
  shouldAnnounce,
  type UpdateInfo,
} from './domain/versions';
import { Platform } from 'react-native';
import { IS_STORE_BUILD } from './distribution';

/**
 * نسخهٔ جاری برنامه — «مرجع واحد» در کد.
 * نکته: از expo-constants استفاده نمی‌کنیم چون مقدار آن از مانیفست زمانِ
 * بسته‌بندی می‌آید و ممکن است با app.json همگام نباشد؛ test/run.ts همگامی
 * این عدد با app.json را بررسی می‌کند.
 */
export const APP_VERSION = '1.1.16';

/** نشانی پیش‌فرض فایل نسخه (نسخهٔ بومی: سایت رسمی) */
export const DEFAULT_VERSION_URL = 'https://moallemyar-three.vercel.app/version.json';

/** کلید ذخیرهٔ «این نسخه را بعداً» */
export const UPDATE_DISMISS_KEY = 'moallemyar.update.dismissed.v1';

export type { UpdateInfo };

export { compareVersions, parseVersion, parseUpdateInfo };

/** آیا نسخهٔ منتشرشده از نصب‌شده جدیدتر است؟ */
export function isNewerVersionOrSame(remote: string, current: string = APP_VERSION): boolean {
  return isNewerVersion(remote, current);
}

/**
 * آیا برنامه اجازهٔ بررسی به‌روزرسانی از بیرون فروشگاه را دارد؟
 * نسخهٔ کافه‌بازار: خیر — به‌روزرسانی فقط از خود بازار انجام می‌شود.
 * نسخهٔ وب: بله (همیشه از همان میزبان).
 */
export function externalUpdateAllowed(): boolean {
  if (Platform.OS === 'web') return true;
  return !IS_STORE_BUILD;
}

/** نشانی فایل نسخه: در وب از همان میزبان، در نسخهٔ نصب‌شده از سایت رسمی */
export function versionFeedUrl(): string {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
      return `${window.location.origin}/version.json`;
    }
  } catch {
    // میزبان در دسترس نیست → نشانی رسمی
  }
  // نسخهٔ فروشگاه: هیچ نشانی‌ای خوانده نمی‌شود (نشانی خالی)
  return externalUpdateAllowed() ? DEFAULT_VERSION_URL : '';
}

/** خواندن فایل نسخه از سایت (با محدودیت زمانی) */
export async function fetchUpdateInfo(timeoutMs = 6000, url: string = versionFeedUrl()): Promise<UpdateInfo | null> {
  if (!url) return null; // نسخهٔ فروشگاه → بررسی بیرونی انجام نمی‌شود
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    const res = await fetch(url, { cache: 'no-store', signal: controller?.signal as any });
    if (timer) clearTimeout(timer);
    if (!res || !res.ok) return null;
    return parseUpdateInfo(await res.json());
  } catch {
    return null;
  }
}

/** نسخه‌ای که کاربر قبلاً «بعداً» زده است */
export async function dismissedUpdateVersion(): Promise<string> {
  const v = await loadJSON<string>(UPDATE_DISMISS_KEY, '');
  return typeof v === 'string' ? v : '';
}

/** ثبت «بعداً» برای این نسخه */
export async function dismissUpdateVersion(version: string): Promise<void> {
  await saveJSON(UPDATE_DISMISS_KEY, version, 0);
}

export { shouldAnnounce };

import { Platform } from 'react-native';
/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * مسیر توزیع برنامه.
 *
 * `bazaar`  → نسخهٔ منتشرشده در کافه‌بازار. در این حالت برنامه **نباید**
 *              خودش کاربر را به دانلود از بیرون فروشگاه بفرستد (قانون بازار)
 *              و به‌جای آن به صفحهٔ برنامه در بازار راهنمایی می‌کند.
 * `direct`  → نسخهٔ مستقیم/وب؛ به‌روزرسانی از سایت رسمی مجاز است.
 *
 * برای انتشار در بازار این مقدار باید `bazaar` بماند؛ برای ساخت نسخهٔ
 * مستقیم آن را `direct` کن. تست `test/run.ts` همگامی این مقدار با
 * `app.json → expo.extra.distribution` را بررسی می‌کند.
 */
export const DISTRIBUTION: 'bazaar' | 'direct' = 'bazaar';

/**
 * آیا این نسخه از فروشگاه نصب می‌شود؟ (پس خودبه‌روزرسانی بیرونی ندارد)
 * روی وب همیشه «نه» است؛ نسخهٔ وب از همان میزبان به‌روز می‌شود.
 */
export const IS_STORE_APP_BUILD = DISTRIBUTION === 'bazaar' && Platform.OS !== 'web';
export const IS_STORE_BUILD = IS_STORE_APP_BUILD;

/** نام فروشگاه هدف (برای نمایش به کاربر) */
export const STORE_NAME = 'کافه‌بازار';

/** صفحهٔ برنامه در کافه‌بازار — مقصد دکمهٔ «به‌روزرسانی» */
export const STORE_APP_URL = 'https://cafebazaar.ir/app/ir.moallemaneha.moallemyar';

/** بستهٔ برنامه (هم‌نام با app.json) */
export const ANDROID_PACKAGE = 'ir.moallemaneha.moallemyar';

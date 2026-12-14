/**
 * فونت‌های برنامه — نسخهٔ دستگاه (اندروید/iOS/ویندوز).
 *
 * Native به فایل TTF نیاز دارد؛ در وب همین ماژول با fontMap.web.ts جایگزین
 * می‌شود و فونت‌ها از مسیر WOFF2 (در index.html) بارگذاری می‌شوند.
 * علت: TTF کامل ۹۲۶KB بود و هر تلاش برای «زیرمجموعه‌کردن» گلیف‌ها، شکل
 * حروف ک و ی را در فونت‌های نمایشی خراب می‌کرد (اتصال‌ها و نقطه‌ها).
 * WOFF2 همان فونت کامل است، فقط فشرده — بدون هیچ تغییری در شکل حروف.
 */
export const APP_FONTS: Record<string, any> = {
  BTitr: require('../assets/fonts/BTitr.ttf'),
  Lalezar: require('../assets/fonts/Lalezar.ttf'),
  Vazirmatn: require('../assets/fonts/Vazirmatn-Regular.ttf'),
  VazirmatnMedium: require('../assets/fonts/Vazirmatn-Medium.ttf'),
  VazirmatnBold: require('../assets/fonts/Vazirmatn-Bold.ttf'),
};

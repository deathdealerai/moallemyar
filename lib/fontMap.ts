/**
 * فونت‌های برنامه — نسخهٔ دستگاه (اندروید/iOS/ویندوز).
 *
 * Native از فایل‌های TTF کامل استفاده می‌کند؛ وب همین ماژول را با
 * fontMap.web.ts جایگزین می‌کند و فایل‌های WOFF2 کامل را از /fonts می‌خواند.
 * خانواده‌های B Nazanin و B Titr با نام‌های داخلیِ بدون فاصله در useFonts
 * ثبت شده‌اند تا بتوان از آن‌ها در متن و تیترها استفاده کرد.
 */
export const APP_FONTS: Record<string, any> = {
  BNazanin: require('../assets/fonts/borna-rayaneh/BNAZANIN.ttf'),
  BTitr: require('../assets/fonts/borna-rayaneh/BTITRBD.ttf'),
  Lalezar: require('../assets/fonts/Lalezar.ttf'),
  Vazirmatn: require('../assets/fonts/Vazirmatn-Regular.ttf'),
  VazirmatnMedium: require('../assets/fonts/Vazirmatn-Medium.ttf'),
  VazirmatnBold: require('../assets/fonts/Vazirmatn-Bold.ttf'),
};

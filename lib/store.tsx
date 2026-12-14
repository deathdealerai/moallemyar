/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * نقطهٔ ورود یکتای لایهٔ داده (Barrel).
 *
 * ساختار پوشه‌ها پس از بازنویسی:
 *   lib/model/types.ts      → تایپ‌ها و ثابت‌های دامنه
 *   lib/model/ids.ts        → شناسهٔ یکتا
 *   lib/model/seed.ts       → دادهٔ نمونهٔ نصب تازه
 *   lib/model/migrate.ts    → مهاجرت دادهٔ نسخه‌های قبلی
 *   lib/store/persistence.ts→ کلیدها و خواندن/نوشتن بخش‌بخشی
 *   lib/store/provider.tsx  → StoreProvider و useStore
 *
 * همهٔ ماژول‌های برنامه از همین مسیر import می‌کنند تا تغییر ساختار داخلی
 * هیچ اثری روی مصرف‌کننده‌ها نداشته باشد.
 */
export * from './model/types';
export { uid } from './model/ids';
export { migrate } from './model/migrate';
export { StoreProvider, useStore, useFontScaleMode, useFontScaleSetter, FONT_SCALES } from './store/provider';
export type { StoreCtx, ThemeMode, FontScale } from './store/provider';
export { sectionKey, SECTION_KEYS } from './store/persistence';

/* ------------------------------------------------------------------ */
/* ابزار سال تحصیلی — پیاده‌سازی خالص در lib/yearFilter.ts               */
/* ------------------------------------------------------------------ */
export { inYear, filterYear } from './yearFilter';

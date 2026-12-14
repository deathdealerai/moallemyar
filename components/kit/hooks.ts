/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import { useWindowDimensions } from 'react-native';
import { useThemeValue, useFontScaleValue } from '../../lib/store/provider';

/**
 * تم فعال برنامه.
 * از کانال اختصاصی تم خوانده می‌شود تا تغییر داده‌ها باعث رندر دوبارهٔ
 * اجزای ظاهری نشود. مقدار بازگشتی همان مقدار قبلی است.
 */
export function useTheme() { return useThemeValue(); }

/** ضریب اندازهٔ متن انتخاب‌شده در تنظیمات (۱ = عادی) */
export function useFontScale() { return useFontScaleValue(); }

// Responsive helper

export function useLayout() {
  const { width, height } = useWindowDimensions();
  const isTablet = width >= 700;
  const isWide = width >= 1000;
  const isDesktop = width >= 1100;
  const contentWidth = Math.min(width, 820);
  // ستون محتوا وسط صفحه؛ دکمهٔ شناور و نوار پایین هم با همان ستون هم‌تراز می‌مانند
  const gutter = isTablet ? 24 : 16;
  const fabLeft = Math.max(20, (width - contentWidth) / 2 + 6);
  const barWidth = Math.min(width - 24, 620);
  const modalWidth = Math.min(width, 680);
  return { width, height, isTablet, isWide, isDesktop, contentWidth, gutter, fabLeft, barWidth, modalWidth, cols: isWide ? 3 : isTablet ? 2 : 1 };
}

/* ---------------------------------------------------------------------------
 * تایپوگرافی فارسی — دو نقش جدا:
 *   تیتر  → BTitr  (فونت نمایشی، برای عنوان‌ها و اعداد بزرگ)
 *   بدنه  → Vazirmatn (خوانا برای متن‌های بلند فارسی: صورت‌جلسه، پیامک، اسناد)
 *   لوگو  → Lalezar (فقط در Drawer)
 * خانوادهٔ فونت بر اساس اندازه/وزن انتخاب می‌شود تا هیچ صفحه‌ای نیاز به تغییر نداشته باشد.
 * ------------------------------------------------------------------------- */

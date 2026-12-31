/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import { useWindowDimensions } from 'react-native';
import { useThemeValue, useFontScaleValue } from '../../lib/store/provider';
import { BREAKPOINTS, GRID, breakpointOf, gridMetrics } from '../../lib/design/tokens';

/**
 * تم فعال برنامه.
 * از کانال اختصاصی تم خوانده می‌شود تا تغییر داده‌ها باعث رندر دوبارهٔ
 * اجزای ظاهری نشود. مقدار بازگشتی همان مقدار قبلی است.
 */
export function useTheme() { return useThemeValue(); }

/** ضریب اندازهٔ متن انتخاب‌شده در تنظیمات (۱ = عادی) */
export function useFontScale() { return useFontScaleValue(); }

// Responsive helper

/**
 * چیدمان واکنش‌گرا — از توکن‌های شبکهٔ ۱۲ستونی می‌آید (lib/design/tokens.ts).
 * نقاط شکست: موبایل ۰ · تبلت ۶۰۰ · دسکتاپ ۱۰۲۴ · عریض ۱۴۴۰
 * تعداد ستون‌های کارت = ۱۲ تقسیم بر پهنای هر کارت (۴/۶/۱۲)
 */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const bp = breakpointOf(width);
  const g = gridMetrics(width, bp);
  const isTablet = width >= BREAKPOINTS.tablet;
  const isWide = width >= BREAKPOINTS.desktop;
  const isDesktop = width >= BREAKPOINTS.desktop;
  const contentWidth = g.contentWidth;
  // ستون محتوا وسط صفحه؛ دکمهٔ شناور و نوار پایین هم با همان ستون هم‌تراز می‌مانند
  const gutter = GRID.gutter[bp];
  const fabLeft = Math.max(20, (width - contentWidth) / 2 + 6);
  const barWidth = Math.min(width - 24, 620);
  const modalWidth = Math.min(width, 680);
  /** ۱۲ / پهنای هر کارت: موبایل ۱۲، تبلت ۶، دسکتاپ ۴ */
  const span = bp === 'mobile' ? GRID.columns : isWide ? 4 : 6;
  return {
    width, height, bp, isTablet, isWide, isDesktop, contentWidth, gutter, fabLeft, barWidth, modalWidth,
    cols: GRID.columns / span, span,
  };
}

/* ---------------------------------------------------------------------------
 * تایپوگرافی فارسی — دو نقش جدا:
 *   تیتر  → BTitr  (فونت نمایشی، برای عنوان‌ها و اعداد بزرگ)
 *   بدنه  → Vazirmatn (خوانا برای متن‌های بلند فارسی: صورت‌جلسه، پیامک، اسناد)
 *   لوگو  → Lalezar (فقط در Drawer)
 * خانوادهٔ فونت بر اساس اندازه/وزن انتخاب می‌شود تا هیچ صفحه‌ای نیاز به تغییر نداشته باشد.
 * ------------------------------------------------------------------------- */

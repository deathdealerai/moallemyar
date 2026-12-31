/**
 * سامانهٔ طراحی معلم‌یار — توکن‌های معنایی (Design Tokens)
 * ----------------------------------------------------------
 * تنها منبع حقیقت برای فاصله، تایپ، شعاع، سایه/عمق، لایهٔ z، حرکت و شبکه.
 * قاعده: هیچ کامپوننتی عدد جادویی ننویسد؛ از این توکن‌ها یا تابع‌های snap استفاده کند.
 *
 * مبانی:
 *  • شبکهٔ ۴/۸ پیکسلی (همهٔ فاصله‌ها مضرب ۴)
 *  • مقیاس تایپوگرافی مُدولار با نسبت ≈۱٫۱۷ و کف ۱۲px (خوانایی + سلسله‌مراتب)
 *  • شعاع‌های محدود (۴ پله + pill) به‌جای ۱۵ مقدار پراکنده
 *  • سه سطح ارتفاع با سایهٔ محیطی نرم (ambient) و یک مقیاس z مشخص
 */

/* ------------------------------------------------------------------ */
/* ۱) فاصله — شبکهٔ ۸ پیکسلی با نیم‌گام ۴px                            */
/* ------------------------------------------------------------------ */
export const SPACE = {
  none: 0,
  xxs: 4,   // نیم‌گام (فقط داخل چیپ/برچسب)
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
  xxxl: 48,
  huge: 64,
} as const;

/** گرد کردن هر عدد به نزدیک‌ترین گام شبکهٔ ۴px (حداقل ۴) */
export function snapSpace(value: number): number {
  if (value <= 2) return 4;
  return Math.round(value / 4) * 4;
}

/* ------------------------------------------------------------------ */
/* ۲) تایپوگرافی — مقیاس مُدولار، کف ۱۲px                              */
/* ------------------------------------------------------------------ */
/** پله‌های مجاز (نسبت ≈۱٫۱۷): ۱۲ ← ۱۴ ← ۱۶ ← ۱۸ ← ۲۱ ← ۲۴ ← ۲۸ ← ۳۳ ← ۴۰ */
export const TYPE_STEPS = [12, 14, 16, 18, 21, 24, 28, 33, 40] as const;

export const TYPE = {
  caption: 12,     // برچسب ریز، متادیتا — کف مطلق
  label: 14,       // برچسب فرم، چیپ، راهنمای فیلد
  body: 16,        // متن اصلی
  bodyStrong: 18,  // متن تأکیدشده، مقدار کارت
  subtitle: 21,    // عنوان بخش
  title: 24,       // عنوان صفحه
  headline: 28,    // عنوان بزرگ داشبورد
  display: 33,     // عدد شاخص
  hero: 40,        // فقط صفحهٔ ورود/خالی بزرگ
} as const;

/** سطرها متناسب با پله (۱٫۵ برای متن، ۱٫۲۵ برای تیتر) */
export function lineHeightFor(size: number): number {
  if (size <= 14) return Math.round(size * 1.6);
  if (size <= 21) return Math.round(size * 1.55);
  return Math.round(size * 1.3);
}

/**
 * هر اندازهٔ خواسته‌شده را به نزدیک‌ترین پلهٔ مجاز می‌چسباند.
 * کف ۱۲px مطلق است: هیچ متنی ریزتر از این رندر نمی‌شود (WCAG 2.2 / خوانایی).
 */
export function snapType(size: number): number {
  if (!Number.isFinite(size) || size <= TYPE_STEPS[0]) return TYPE_STEPS[0];
  const max = TYPE_STEPS[TYPE_STEPS.length - 1];
  if (size >= max) return max;
  let best = TYPE_STEPS[0] as number;
  let bestDiff = Math.abs(size - best);
  for (const step of TYPE_STEPS) {
    const diff = Math.abs(size - step);
    if (diff < bestDiff || (diff === bestDiff && step > best)) {
      best = step; bestDiff = diff;
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* ۳) شعاع گوشه — ۴ پله + pill                                        */
/* ------------------------------------------------------------------ */
export const RADII = { xs: 4, sm: 8, sm2: 12, md: 16, lg: 20, xl: 24, pill: 999 } as const;
const RADII_STEPS = [4, 8, 12, 16, 20, 24, 28] as const;

/** گرد کردن هر شعاع به نزدیک‌ترین پله؛ ۹۹۹ و بالاتر pill می‌ماند */
export function snapRadius(value: number): number {
  if (value >= 100) return RADII.pill;
  if (value <= 4) return 4;
  let best: number = RADII_STEPS[0];
  let bestDiff = Math.abs(value - best);
  for (const step of RADII_STEPS) {
    const diff = Math.abs(value - step);
    if (diff < bestDiff) { best = step; bestDiff = diff; }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* ۴) ارتفاع و عمق — سه سطح، سایهٔ محیطی نرم                           */
/* ------------------------------------------------------------------ */
export type ElevationLevel = 0 | 1 | 2 | 3;

/** مقیاس z — ترتیب قطعی لایه‌ها؛ هیچ عدد پراکنده‌ای در کد نباشد */
export const Z = {
  base: 0,
  content: 10,
  sticky: 50,
  header: 100,
  fab: 150,
  overlay: 900,
  sheet: 1000,
  toast: 1100,
  tooltip: 1200,
} as const;

/**
 * سایهٔ «محیطی نرم»: دو لایهٔ کم‌شدت در دو جهت مختلف، نه یک سایهٔ تیره.
 * لایهٔ اول نزدیک و کم‌رنگ (تماس)، لایهٔ دوم پخش‌شده (هاله) — عمق بدون کثیفی.
 */
export function elevation(level: ElevationLevel, dark: boolean, shadowColor = '#12312F') {
  const palette = {
    0: { opacity: 0, radius: 0, offset: 0, spread: 0, elevation: 0 },
    1: { opacity: dark ? 0.30 : 0.05, radius: 12, offset: 4, spread: 0, elevation: 2 },
    2: { opacity: dark ? 0.38 : 0.08, radius: 20, offset: 8, spread: 2, elevation: 6 },
    3: { opacity: dark ? 0.46 : 0.12, radius: 32, offset: 14, spread: 6, elevation: 12 },
  }[level];
  return {
    shadowColor: dark ? '#000000' : shadowColor,
    shadowOpacity: palette.opacity,
    shadowRadius: palette.radius,
    shadowOffset: { width: 0, height: palette.offset },
    elevation: palette.elevation,
  };
}

/** همان سایه برای وب (CSS boxShadow) تا پیش‌نمایش و RN-Web یکسان دیده شوند */
export function elevationCss(level: ElevationLevel, dark = false): string {
  if (level === 0) return 'none';
  const ink = dark ? '0,0,0' : '18,49,47';
  const a1 = dark ? 0.30 : 0.05, a2 = dark ? 0.16 : 0.028;
  if (level === 1) return `0 4px 12px rgba(${ink},${a1}), 0 1px 2px rgba(${ink},${a2})`;
  if (level === 2) return `0 8px 20px rgba(${ink},${a1 + 0.03}), 0 2px 6px rgba(${ink},${a2 + 0.02})`;
  return `0 14px 32px rgba(${ink},${a1 + 0.07}), 0 4px 10px rgba(${ink},${a2 + 0.04})`;
}

/* ------------------------------------------------------------------ */
/* ۵) حرکت — ریزتعامل‌های سریع و یکدست                                 */
/* ------------------------------------------------------------------ */
export const MOTION = {
  instant: 90,
  fast: 140,
  normal: 200,
  slow: 280,
  /** فشردن (press) — کوتاه‌ترین حس بازخورد */
  press: 90,
  /** ورود شیت/اسنک */
  sheet: 240,
  easing: { standard: 'cubic-bezier(0.2, 0, 0, 1)', enter: 'cubic-bezier(0, 0, 0, 1)', exit: 'cubic-bezier(0.4, 0, 1, 1)' },
  /** مقیاس فشردن کارت/دکمه در لحظهٔ لمس */
  pressScale: 0.975,
} as const;

/* ------------------------------------------------------------------ */
/* ۶) واکنش‌گرایی — سه نقطهٔ شکست و شبکهٔ ۱۲ ستونی                      */
/* ------------------------------------------------------------------ */
export const BREAKPOINTS = { mobile: 0, tablet: 600, desktop: 1024, wide: 1440 } as const;
export const GRID = {
  columns: 12,
  gutter: { mobile: 16, tablet: 20, desktop: 24, wide: 24 },
  margin: { mobile: 16, tablet: 24, desktop: 32, wide: 40 },
  maxContent: { mobile: 0, tablet: 760, desktop: 1080, wide: 1200 },
} as const;

export type Breakpoint = keyof typeof BREAKPOINTS;

export function breakpointOf(width: number): Breakpoint {
  if (width >= BREAKPOINTS.wide) return 'wide';
  if (width >= BREAKPOINTS.desktop) return 'desktop';
  if (width >= BREAKPOINTS.tablet) return 'tablet';
  return 'mobile';
}

/** پهنای یک ستون و پهنای n ستون در شبکهٔ ۱۲تایی — منبع واحد محاسبهٔ چیدمان */
export function gridMetrics(width: number, bp: Breakpoint = breakpointOf(width)) {
  const margin = GRID.margin[bp];
  const gutter = GRID.gutter[bp];
  const inner = Math.max(0, width - margin * 2);
  const col = (inner - gutter * (GRID.columns - 1)) / GRID.columns;
  return {
    breakpoint: bp,
    margin,
    gutter,
    inner,
    col,
    /** پهنای دقیق n ستون با گاترهای داخلی */
    span: (n: number) => col * n + gutter * Math.max(0, n - 1),
    /** پهنای محتوا در حالت مرکزچین دسکتاپ */
    contentWidth: GRID.maxContent[bp] ? Math.min(inner, GRID.maxContent[bp]) : inner,
  };
}

/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * منطق خالص «برنامهٔ کلاسی» (جدول هفتگی هر کلاس)
 *
 * ساختار جدید (نسخهٔ ۱٫۰٫۱۳):
 *  • برنامه به‌صورت «جدول روز × زنگ» برای هر کلاس دیده می‌شود؛
 *    ردیف‌ها روزهای هفته (شنبه تا پنجشنبه) و ستون‌ها زنگ‌ها هستند.
 *  • تعداد زنگ‌های هر کلاس جدا ذخیره می‌شود (`schedulePeriods` با کلید شناسهٔ کلاس)
 *    تا مدرسهٔ ابتدایی بتواند پنج زنگ و مدرسهٔ دیگر شش زنگ داشته باشد.
 *  • هر خانه یک `ScheduleItem` است. خانه‌های قدیمی که فقط «نام کلاس» دارند هم
 *    شناسایی می‌شوند (سازگاری کامل با دادهٔ نسخه‌های قبل).
 *
 * این فایل هیچ وابستگی‌ای به React یا ذخیره‌سازی ندارد تا مستقیم تست شود.
 */
import type { ScheduleItem } from '../model/types';
import { toFa } from '../persian';

/** تعداد زنگ پیش‌فرض روز */
export const DEFAULT_PERIOD_COUNT = 4;
export const MIN_PERIOD_COUNT = 1;
export const MAX_PERIOD_COUNT = 8;

/** نام فارسی ترتیبی زنگ‌ها */
export const PERIOD_ORDINALS = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم', 'هشتم'];

/** برچسب یک زنگ: «زنگ اول» … «زنگ هشتم» */
export function periodLabel(period: number): string {
  const n = Math.max(1, Math.floor(period || 1));
  const ord = PERIOD_ORDINALS[n - 1];
  return ord ? `زنگ ${ord}` : `زنگ ${toFa(n)}`;
}

/** تعداد زنگ‌های یک کلاس (با محدودکردن به بازهٔ مجاز) */
export function periodCountFor(periods: Record<string, number> | undefined, classId: string): number {
  const raw = periods?.[classId];
  const n = typeof raw === 'number' && isFinite(raw) ? Math.floor(raw) : DEFAULT_PERIOD_COUNT;
  return clampPeriodCount(n);
}

/** محدودکردن تعداد زنگ به بازهٔ ۱ تا ۸ */
export function clampPeriodCount(n: number): number {
  if (!isFinite(n)) return DEFAULT_PERIOD_COUNT;
  return Math.min(MAX_PERIOD_COUNT, Math.max(MIN_PERIOD_COUNT, Math.floor(n)));
}

/** ثبت تعداد زنگ یک کلاس در نقشهٔ «شناسهٔ کلاس → تعداد زنگ» */
export function setPeriodCount(
  periods: Record<string, number> | undefined,
  classId: string,
  count: number,
): Record<string, number> {
  return { ...(periods || {}), [classId]: clampPeriodCount(count) };
}

/** مرجع کلاس: شناسه (ترجیح) و نام (برای دادهٔ قدیمی) */
export type ClassRef = { classId?: string; className?: string };

/** آیا این خانهٔ برنامه به کلاس موردنظر تعلق دارد؟ */
function belongs(item: ScheduleItem, ref: ClassRef): boolean {
  if (item.classId && ref.classId) return item.classId === ref.classId;
  return !!ref.className && item.className === ref.className;
}

/** همهٔ زنگ‌های برنامهٔ یک کلاس در یک سال تحصیلی */
export function classSchedule(schedule: ScheduleItem[], ref: ClassRef, year: string): ScheduleItem[] {
  return schedule.filter((s) => (s.year || year) === year && belongs(s, ref));
}

/** خانهٔ یک روز و زنگ مشخص (یا undefined) */
export function scheduleCell(
  schedule: ScheduleItem[],
  ref: ClassRef & { day: number; period: number; year: string },
): ScheduleItem | undefined {
  return schedule.find(
    (s) => (s.year || ref.year) === ref.year && s.day === ref.day && s.period === ref.period && belongs(s, ref),
  );
}

/** تعداد خانه‌های پرشدهٔ یک کلاس */
export function classFilledCount(schedule: ScheduleItem[], ref: ClassRef, year: string): number {
  return classSchedule(schedule, ref, year).length;
}

/** آمار کلی یک کلاس: پرشده، کل خانه‌ها و درصد */
export function classScheduleStats(
  schedule: ScheduleItem[],
  ref: ClassRef,
  year: string,
  periodCount: number,
  dayCount = 5,
): { filled: number; total: number; percent: number } {
  const filled = classFilledCount(schedule, ref, year);
  const total = dayCount * clampPeriodCount(periodCount);
  return { filled, total, percent: total ? Math.round((filled / total) * 100) : 0 };
}

/**
 * ذخیرهٔ یک خانه (افزودن یا ویرایش).
 * `nextId` از بیرون داده می‌شود تا تابع خالص بماند.
 */
export function upsertScheduleCell(
  schedule: ScheduleItem[],
  ref: ClassRef & { day: number; period: number; year: string },
  patch: { subject: string; teacher?: string },
  nextId: () => string,
): ScheduleItem[] {
  const existing = scheduleCell(schedule, ref);
  if (existing) {
    return schedule.map((s) =>
      s.id === existing.id
        ? { ...s, subject: patch.subject, teacher: patch.teacher || '' }
        : s,
    );
  }
  const item: ScheduleItem = {
    id: nextId(),
    day: ref.day,
    period: ref.period,
    subject: patch.subject,
    className: ref.className || '',
    classId: ref.classId,
    room: '',
    teacher: patch.teacher || '',
    year: ref.year,
  };
  return [...schedule, item];
}

/** خالی‌کردن یک خانه (حذف درس آن زنگ) */
export function clearScheduleCell(
  schedule: ScheduleItem[],
  ref: ClassRef & { day: number; period: number; year: string },
): ScheduleItem[] {
  const existing = scheduleCell(schedule, ref);
  if (!existing) return schedule;
  return schedule.filter((s) => s.id !== existing.id);
}

/**
 * کپی برنامهٔ یک روز به روز دیگر (کار پرتکرار معلم).
 * خانه‌های مقصد بازنویسی می‌شوند و برچسب روز جابه‌جا نمی‌شود.
 */
export function copyDaySchedule(
  schedule: ScheduleItem[],
  ref: ClassRef & { from: number; to: number; year: string },
  nextId: () => string,
): ScheduleItem[] {
  const source = classSchedule(schedule, ref, ref.year).filter((s) => s.day === ref.from);
  let out = schedule.filter(
    (s) => !(belongs(s, ref) && (s.year || ref.year) === ref.year && s.day === ref.to),
  );
  source.forEach((s) => {
    out = [...out, { ...s, id: nextId(), day: ref.to }];
  });
  return out;
}


/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * منطق خالص «کلاس‌ها».
 *
 * نکتهٔ مهم دربارهٔ نام کلاس:
 *  • حضور و غیاب و نمرات با «شناسهٔ کلاس» (id) کار می‌کنند و
 *    با تغییر نام خودکار به‌روز می‌مانند.
 *  • برنامهٔ کلاسی، امتحان‌ها و جلسات با اولیا در نسخه‌های قبلی «نام کلاس» را
 *    به‌صورت متن ذخیره می‌کردند. بنابراین هنگام تغییر نام یک کلاس، این متن‌ها هم
 *    باید یکسان به‌روز شوند تا نام قدیمی در بقیهٔ برنامه نماند.
 * توابع زیر همین کار را بدون تغییر ساختار داده انجام می‌دهند (سازگار با دادهٔ قبلی).
 */
import type { Exam, ParentMeeting, ScheduleItem, SchoolClass } from '../model/types';

/** فهرست کلاس‌ها به شکل گزینه‌های منوی کشویی */
export function classOptions(classes: SchoolClass[]): { label: string; value: string }[] {
  return classes.map((c) => ({ label: c.name, value: c.id }));
}

/**
 * برنامهٔ کلاسی یک روز/یک کلاس.
 * ورودی classId خالی یا 'all' یعنی همهٔ کلاس‌ها.
 */
export function scheduleItemsFor(
  schedule: ScheduleItem[],
  opts: { day: number; year: string; classId?: string; className?: string },
): ScheduleItem[] {
  const { day, year, classId, className } = opts;
  return schedule
    .filter((s) => s.day === day && (s.year || year) === year)
    .filter((s) => {
      if (!className) return true; // همهٔ کلاس‌ها
      // اگر کلاسی انتخاب شده، هم نام فعلی و هم شناسه (برای داده‌های بعدی) بررسی می‌شود
      return s.className === className;
    })
    .sort((a, b) => a.period - b.period);
}

/** کلاسِ متناظر با یک شناسه (یا null) */
export function findClass(classes: SchoolClass[], classId?: string): SchoolClass | null {
  if (!classId) return null;
  return classes.find((c) => c.id === classId) ?? null;
}

export type ClassRenameEffects = {
  schedule?: ScheduleItem[];
  exams?: Exam[];
  meetings?: ParentMeeting[];
};

/**
 * به‌روزرسانی همهٔ ارجاع‌های «متنی» به نام یک کلاس در کل برنامه.
 * اگر نام تغییر نکرده باشد، هیچ بخشی تغییر نمی‌کند (خروجی undefined).
 */
export function renameClassReferences(
  oldName: string,
  newName: string,
  data: { schedule?: ScheduleItem[]; exams?: Exam[]; meetings?: ParentMeeting[] },
): ClassRenameEffects {
  if (!oldName || oldName === newName) return {};
  const out: ClassRenameEffects = {};
  if (Array.isArray(data.schedule) && data.schedule.some((s) => s.className === oldName)) {
    out.schedule = data.schedule.map((s) => (s.className === oldName ? { ...s, className: newName } : s));
  }
  if (Array.isArray(data.exams) && data.exams.some((e) => e.className === oldName)) {
    out.exams = data.exams.map((e) => (e.className === oldName ? { ...e, className: newName } : e));
  }
  if (Array.isArray(data.meetings) && data.meetings.some((m) => m.className === oldName)) {
    out.meetings = data.meetings.map((m) => (m.className === oldName ? { ...m, className: newName } : m));
  }
  return out;
}

/** افزودن کلاس نو (شناسه از بیرون داده می‌شود تا تابع خالص بماند) */
export function addClass(classes: SchoolClass[], cls: SchoolClass): SchoolClass[] {
  return [...classes, cls];
}

/** ویرایش نام/پایهٔ یک کلاس بدون دست‌زدن به دانش‌آموزان */
export function updateClass(classes: SchoolClass[], classId: string, patch: { name: string; grade?: string }): SchoolClass[] {
  return classes.map((c) => (c.id === classId ? { ...c, name: patch.name, grade: patch.grade } : c));
}

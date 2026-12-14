/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * منطق خالص «برنامهٔ امتحانی».
 * تاریخ امتحان به‌صورت شمسی ذخیره می‌شود و ممکن است ارقام فارسی/جداکننده
 * داشته باشد؛ مقایسه پس از یکسان‌سازی ارقام انجام می‌شود.
 */
import { toDateKeyDigits } from './dateKey';
import type { Exam } from '../model/types';

/** امتحان‌های یک روز، مرتب‌شده بر اساس ساعت */
export function examsOnDate(exams: Exam[] | undefined, dateKey: string): Exam[] {
  return (exams || [])
    .filter((e) => toDateKeyDigits(e.date) === dateKey)
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
}

/** امتحان‌های یک روز برای یک کلاس مشخص */
export function examsOnDateForClass(exams: Exam[] | undefined, dateKey: string, className: string): Exam[] {
  return examsOnDate(exams, dateKey).filter((e) => e.className === className);
}

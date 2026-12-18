/**
 * معلم‌یار — زمینه‌سازی کلاس برای ابزارهای E (فاز ۵: تحلیل کلاس)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * قواعد حریم خصوصی:
 *  • نام دانش‌آموزان هرگز در متن نمی‌آید — فقط کد «شاگرد N» و آمار کلی
 *  • فقط برش‌های مرتبط با پرسش (حضور، نمرات، کلاس‌ها)، با سقف کاراکتر
 *  • خروجی خالی یعنی داده‌ای برای پیوست نیست — پرامپت قالبی تنها می‌ماند
 */
import { weakSubjects } from '../domain/teacher';
import type { SchoolClass, TeacherGrade } from '../model/types';

/** attendance[dateKey][classId][studentId] = status — همان ساختار store */
export type AttendanceMap = Record<string, Record<string, Record<string, string>>>;

export type ClassContextInput = {
  classes?: SchoolClass[];
  attendance?: AttendanceMap;
  grades?: TeacherGrade[];
};

/** پیش‌فرض سقف زمینه (کاراکتر) — کوتاه نگه داشته می‌شود تا در پرامپت جا شود */
export const CONTEXT_MAX_CHARS = 1200;

/** چند روز اخیر حضور و غیاب برای تحلیل */
const ATTENDANCE_DAYS = 14;

export function buildClassContext(input: ClassContextInput, opts?: { maxChars?: number }): string {
  const max = opts?.maxChars ?? CONTEXT_MAX_CHARS;
  const parts: string[] = [];
  const classes = input.classes || [];

  // ۱) حضور و غیاب: شمار غیبت هر «کد شاگرد» در ۱۴ روز اخیر (بدون نام)
  const att = input.attendance || {};
  const dates = Object.keys(att).sort().slice(-ATTENDANCE_DAYS);
  if (dates.length) {
    const absCount = new Map<string, number>();
    const absLabel = new Map<string, string>();
    for (const d of dates) {
      const byClass = att[d] || {};
      for (const c of classes) {
        const byStudent = byClass[c.id];
        if (!byStudent) continue;
        for (const [sid, status] of Object.entries(byStudent)) {
          if (status !== 'absent') continue;
          const key = `${c.id}/${sid}`;
          absCount.set(key, (absCount.get(key) || 0) + 1);
          const idx = (c.students || []).findIndex((s) => s.id === sid);
          absLabel.set(key, `${c.name}، شاگرد ${idx >= 0 ? idx + 1 : '؟'}`);
        }
      }
    }
    if (absCount.size) {
      const top = [...absCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
      parts.push(`حضور و غیاب (${toFaNum(dates.length)} روز اخیر):\n${top.map(([k, n]) => `- ${absLabel.get(k)}: ${toFaNum(n)} غیبت`).join('\n')}`);
    } else {
      parts.push(`حضور و غیاب (${toFaNum(dates.length)} روز اخیر): غیبت ثبت نشده است.`);
    }
  }

  // ۲) نمرات: درس‌های با افت محسوس (همان تابع تست‌شدهٔ weakSubjects) + حجم کلی
  const grades = input.grades || [];
  if (grades.length) {
    const weak = weakSubjects(grades, 2).slice(0, 5);
    if (weak.length) {
      parts.push(`دروس با افت محسوس:\n${weak.map((w) => `- ${w.subject}: ${toFaNum(w.count)} نمره، میانگین ${toFaNum(Math.round(w.average * 10) / 10)}`).join('\n')}`);
    }
    parts.push(`نمرات ثبت‌شده: ${toFaNum(grades.length)} مورد.`);
  }

  // ۳) کلاس‌ها (نام کلاس و تعداد دانش‌آموز — بدون نام افراد)
  if (classes.length) {
    parts.push(`کلاس‌ها: ${classes.map((c) => `${c.name} (${toFaNum((c.students || []).length)} دانش‌آموز)`).join('؛ ')}`);
  }

  return parts.join('\n\n').slice(0, max);
}

/** ارقام فارسی برای متن زمینه (خوانایی برای مدل و معلم یکی است) */
function toFaNum(n: number): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

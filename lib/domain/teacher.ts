/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/* ------------------------------------------------------------------ *
 * منطق خالص «میز کار معلم»: کارهای در انتظار امروز، خلاصهٔ کلاس،
 * میانگین و روند نمرات، وضعیت تحویل تکالیف (بدون UI/ذخیره‌سازی).
 * ------------------------------------------------------------------ */
import { toEn } from '../persian';
import { toDateKeyDigits } from './dateKey';
import type { DataShape, Homework, TeacherGrade } from '../model/types';

export type PendingKind = 'attendance' | 'exam' | 'plan' | 'homework' | 'meeting' | 'grade' | 'reminder';
export type PendingTask = {
  id: string;
  kind: PendingKind;
  title: string;
  subtitle: string;
  dateKey?: string;
};

const studentCount = (data: Pick<DataShape, 'classes'>, classId: string) =>
  data.classes.find((c) => c.id === classId)?.students.length || 0;

export function homeworkDeliveredCount(h: Homework): number {
  return new Set(h.deliveredIds || []).size;
}

export function homeworkIsComplete(h: Homework, totalStudents: number): boolean {
  return totalStudents > 0 && homeworkDeliveredCount(h) >= totalStudents;
}

/** کارهایی که معلم «امروز» باید انجام دهد — داشبورد فقط نمایش نمی‌دهد، تکلیف مشخص می‌کند */
export function pendingTasks(
  data: Pick<DataShape, 'classes' | 'attendance' | 'exams' | 'plans' | 'homework' | 'meetings' | 'grades'>,
  todayKey: string,
): PendingTask[] {
  const out: PendingTask[] = [];
  const today = toDateKeyDigits(todayKey);
  const dateKeyOf = (value?: string) => toDateKeyDigits(value);
  const todayAtt = data.attendance?.[todayKey] || {};
  (data.classes || []).forEach((c) => {
    if (c.students.length > 0 && !todayAtt[c.id]) {
      out.push({
        id: `att-${c.id}`, kind: 'attendance',
        title: `ثبت حضور و غیاب کلاس ${c.name}`,
        subtitle: `${c.students.length} دانش‌آموز • هنوز برای امروز ثبت نشده`,
        dateKey: todayKey,
      });
    }
  });
  (data.exams || [])
    .filter((e) => !e.done && dateKeyOf(e.date) && dateKeyOf(e.date) >= today)
    .sort((a, b) => dateKeyOf(a.date).localeCompare(dateKeyOf(b.date)))
    .slice(0, 5)
    .forEach((e) => out.push({
      id: `exam-${e.id}`, kind: 'exam',
      title: `آزمون ${e.subject}${e.className ? ` — ${e.className}` : ''}`,
      subtitle: `${e.type || 'آزمون'} • ${e.date}${e.time ? ` • ساعت ${e.time}` : ''}`,
      dateKey: e.date,
    }));
  (data.plans || [])
    .filter((p) => p.status !== 'done' && dateKeyOf(p.dueDate) && dateKeyOf(p.dueDate) <= today)
    .sort((a, b) => dateKeyOf(a.dueDate).localeCompare(dateKeyOf(b.dueDate)))
    .slice(0, 5)
    .forEach((p) => out.push({
      id: `plan-${p.id}`, kind: 'plan',
      title: p.title,
      subtitle: dateKeyOf(p.dueDate) === today ? 'مهلت امروز' : `عقب‌افتاده از ${p.dueDate}`,
      dateKey: p.dueDate,
    }));
  (data.homework || [])
    .filter((h) => dateKeyOf(h.dueDate) && dateKeyOf(h.dueDate) <= today && !homeworkIsComplete(h, studentCount(data, h.classId)))
    .sort((a, b) => dateKeyOf(a.dueDate).localeCompare(dateKeyOf(b.dueDate)))
    .slice(0, 5)
    .forEach((h) => out.push({
      id: `hw-${h.id}`, kind: 'homework',
      title: `پیگیری تکلیف: ${h.title}`,
      subtitle: `${h.subject} • تحویل ${homeworkDeliveredCount(h)} از ${studentCount(data, h.classId)} دانش‌آموز • مهلت ${h.dueDate}`,
      dateKey: h.dueDate,
    }));
  (data.meetings || [])
    .filter((m) => !m.done && dateKeyOf(m.date) && dateKeyOf(m.date) === today)
    .forEach((m) => out.push({
      id: `meet-${m.id}`, kind: 'meeting',
      title: `ملاقات با اولیا: ${m.student || m.parent}`,
      subtitle: `${m.topic || 'گفت‌وگو با ولی'}${m.time ? ` • ساعت ${m.time}` : ''}`,
      dateKey: m.date,
    }));

  (data.classes || []).forEach((cls) => {
    if (!Array.isArray(data.grades) || data.grades.length === 0) return;
    const gradeCount = (data.grades || []).filter((g) => g.classId === cls.id).length;
    if (cls.students.length > 0 && gradeCount === 0) {
      out.push({
        id: `grade-${cls.id}`, kind: 'grade',
        title: `ثبت شروع نمرهٔ کلاس ${cls.name}`,
        subtitle: 'هنوز نمره‌ای برای این کلاس ثبت نشده است',
        dateKey: todayKey,
      });
    }
  });

  Object.entries(data.attendance?.[todayKey] || {}).forEach(([classId, records]) => {
    const cls = (data.classes || []).find((c) => c.id === classId);
    if (!cls) return;
    const absentIds = Object.entries(records).filter(([, status]) => status === 'absent' || status === 'unexcused').map(([id]) => id);
    const absentCount = absentIds.length;
    if (absentCount >= 3) {
      out.push({
        id: `reminder-${classId}`, kind: 'reminder',
        title: `پیگیری غیبت کلاس ${cls.name}`,
        subtitle: `${absentCount} غیبت امروز؛ وضعیت پیگیری اولیا را بازبینی کنید`,
        dateKey: todayKey,
      });
    }
  });
  return out;
}

export function parseNumeric(value: string): number | null {
  const n = parseFloat(toEn(value || '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export function numericGradesFor(grades: TeacherGrade[] | undefined, studentId: string, classId?: string): TeacherGrade[] {
  return (grades || [])
    .filter((g) => g.studentId === studentId && (!classId || g.classId === classId))
    .filter((g) => parseNumeric(g.value) != null)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}

export function gradeAverage(grades: TeacherGrade[] | undefined, studentId: string): number | null {
  const list = numericGradesFor(grades, studentId).map((g) => parseNumeric(g.value)!);
  if (!list.length) return null;
  return list.reduce((s, v) => s + v, 0) / list.length;
}

/** هشدار افت: میانگین دو نمرهٔ اخیر دست‌کم ۳ نمره کمتر از دو نمرهٔ قبلی (با حداقل ۴ نمره) */
export function hasDecline(grades: TeacherGrade[] | undefined, studentId: string): boolean {
  const list = numericGradesFor(grades, studentId).map((g) => parseNumeric(g.value)!);
  if (list.length < 4) return false;
  const recent = list.slice(-2).reduce((s, v) => s + v, 0) / 2;
  const before = list.slice(-4, -2).reduce((s, v) => s + v, 0) / 2;
  return before - recent >= 3;
}

export type ClassSummary = {
  classId: string;
  name: string;
  grade?: string;
  studentCount: number;
  attendanceToday: number | null; // تعداد ثبت‌شده امروز؛ null یعنی هنوز ثبت نشده
  homeworkPending: number;
  gradeCount: number;
};

export function classSummaries(
  data: Pick<DataShape, 'classes' | 'attendance' | 'homework' | 'grades'>,
  todayKey: string,
): ClassSummary[] {
  const todayAtt = data.attendance?.[todayKey] || {};
  return (data.classes || []).map((c) => ({
    classId: c.id,
    name: c.name,
    grade: c.grade,
    studentCount: c.students.length,
    attendanceToday: todayAtt[c.id] ? Object.keys(todayAtt[c.id]).length : null,
    homeworkPending: (data.homework || []).filter(
      (h) => h.classId === c.id && !homeworkIsComplete(h, c.students.length),
    ).length,
    gradeCount: (data.grades || []).filter((g) => g.classId === c.id).length,
  }));
}

/* ------------------------------------------------------------------ *
 * ماژول ۵ PRD — تصحیح خودکار سؤالات عینی و تحلیل آزمون               *
 * سؤالات تشریحی/تصویری خودکار تصحیح نمی‌شوند و منتظر تأیید معلم‌اند.*
 * ------------------------------------------------------------------ */
import { toEn as _toEn } from '../persian';
import type { TeacherQuestion } from '../model/types';

export const OBJECTIVE_TYPES: TeacherQuestion['type'][] = ['چهارگزینه‌ای', 'صحیح و غلط', 'جای‌خالی'];

export const isObjective = (q: Pick<TeacherQuestion, 'type'>): boolean => OBJECTIVE_TYPES.includes(q.type);

/** یکسان‌سازی پاسخ برای مقایسهٔ خودکار (فارسی/عربی، فاصله، اعداد، نشانه‌ها) */
export function normalizeAnswer(s: string): string {
  return _toEn(s || '')
    .replace(/[ي]/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[\s‌]+/g, '')
    .replace(/[.,;:!؟?'"«»()[\]{}]/g, '')
    .trim()
    .toLowerCase();
}

export type AutoGradeResult = {
  correct: number;
  totalObjective: number;
  percent: number | null;
  /** شناسهٔ سؤال‌های نیازمند تصحیح/تأیید معلم (تشریحی، پاسخ کوتاه، جورکردنی، تصویری) */
  pendingTeacher: string[];
  perQuestion: { questionId: string; correct: boolean | null }[];
};

/** تصحیح خودکار عینی؛ پاسخ خالی = نادرست، تشریحی = در انتظار معلم */
export function autoGradeExam(questions: TeacherQuestion[], answers: Record<string, string>): AutoGradeResult {
  let correct = 0;
  let totalObjective = 0;
  const pendingTeacher: string[] = [];
  const perQuestion: AutoGradeResult['perQuestion'] = [];
  questions.forEach((q) => {
    if (!isObjective(q)) {
      pendingTeacher.push(q.id);
      perQuestion.push({ questionId: q.id, correct: null });
      return;
    }
    totalObjective += 1;
    const given = normalizeAnswer(answers[q.id] || '');
    const ok = given !== '' && given === normalizeAnswer(q.answer || '');
    if (ok) correct += 1;
    perQuestion.push({ questionId: q.id, correct: ok });
  });
  return {
    correct, totalObjective,
    percent: totalObjective ? Math.round((correct / totalObjective) * 1000) / 10 : null,
    pendingTeacher, perQuestion,
  };
}

/** استخراج سؤال‌های شماره‌دار از خروجی دستیار (برای «انتقال به آزمون») */
export function parseNumberedQuestions(body: string): string[] {
  return (body || '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^[\d۰-۹]+[.)、]/.test(l))
    .map((l) => l.replace(/^[\d۰-۹]+[.)、]\s*(?:\[[^\]]*\]\s*)?/, '').trim())
    .filter(Boolean)
    .slice(0, 30);
}

export type WeakTopic = { subject: string; average: number; count: number };

/** مباحث/دروس دارای ضعف یادگیری کلاس بر پایهٔ میانگین نمرات عددی */
export function weakSubjects(grades: TeacherGrade[] | undefined, minCount = 2): WeakTopic[] {
  const bySubject = new Map<string, number[]>();
  (grades || []).forEach((g) => {
    const n = parseNumeric(g.value);
    if (n == null) return;
    const arr = bySubject.get(g.subject) || [];
    arr.push(n);
    bySubject.set(g.subject, arr);
  });
  return [...bySubject.entries()]
    .filter(([, v]) => v.length >= minCount)
    .map(([subject, v]) => ({ subject, average: v.reduce((s, x) => s + x, 0) / v.length, count: v.length }))
    .sort((a, b) => a.average - b.average);
}

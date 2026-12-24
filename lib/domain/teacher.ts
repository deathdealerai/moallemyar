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

/**
 * استخراج سؤال‌های شماره‌دار (رفتار ساده و پایدار برای مصرف‌کننده‌های قدیمی).
 * برای «بانک سؤال» از parseAiQuestions استفاده کن که پاسخ‌نامه را جدا می‌کند.
 */
export function parseNumberedQuestions(body: string): string[] {
  return (body || '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^[\d۰-۹]+[.)、]/.test(l))
    .map((l) => l.replace(/^[\d۰-۹]+[.)、]\s*(?:\[[^\]]*\]\s*)?/, '').trim())
    .filter(Boolean)
    .slice(0, 30);
}

/* ------------------------------------------------------------------ */
/* خواندن سؤال‌های هوش مصنوعی: سؤال از پاسخ جدا می‌شود                 */
/* ------------------------------------------------------------------ */

export type ParsedAiQuestion = {
  text: string;
  answer: string;
  options: string[];
  type: 'چهارگزینه‌ای' | 'تشریحی';
};

/** سرتیترهایی که یعنی از این‌جا به بعد «پاسخ» است، نه سؤال */
const ANSWER_SECTION_RE = /^[\s#*•\-]*(?:پاسخ\s*نامه|پاسخنامه|کلید\s*(?:پاسخ|سؤال|سوال)|پاسخ\s*ها|پاسخ‌ها|پاسخ\s*های|پاسخ‌های|جواب\s*ها|جواب‌ها|جواب\s*های|راه\s*حل\s*ها|answers?|answer\s*key|solutions?)(?![\u0600-\u06FF])/i;
/** سرتیترهایی که سؤال نیستند و باید رد شوند */
const NOISE_LINE_RE = /^[\s#*•\-]*(?:بارم(?:‌|‌)?بندی|بارم|زمان\s*(?:آزمون|امتحان)|مدت\s*آزمون|نام\s*و\s*نام\s*خانوادگی|دستور\s*کار|توجه|راهنما|موفق\s*باشید|پایان|پایان\s*آزمون|✂|—{3,}|-{3,})(?![\u0600-\u06FF])/i;
const QUESTION_LINE_RE = /^\s*(?:[\d۰-۹]{1,3})\s*[.)\-–ـ]\s*(.*)$/;
/** گزینه‌های تستی: «الف)»، «ب )» و «گزینهٔ ۲)» — نه هر خطی که با یک حرف شروع شود */
const OPTION_LINE_RE = /^\s*(?:الف|[بجدپتثچحخدرزسشصضطظعغفقکگلمنوهی]|گزینهٔ?\s*[۱-۹\d])\s*[)\-–.ـ:]\s*(.*)$/;
const INLINE_ANSWER_RE = /(?:^|\s)[(【\[]?\s*(?:پاسخ|جواب|answer)\s*[:：]\s*([^)\]】]+)/i;
/** نرمال‌سازی برای تطبیق سرتیترها: نیم‌فاصله و فاصله‌ها یکسان می‌شوند */
const matchKey = (line: string) => line.replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim();

/** متن را برای مقایسه/یافتن تکراری نرمال می‌کند */
export function normalizeQuestionText(text: string): string {
  return String(text || '')
    .replace(/[\u064A\u0649]/g, 'ی')
    .replace(/\u0643/g, 'ک')
    .replace(/[\u200c\u200f\u200e]/g, '')
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * سؤال‌های خروجی دستیار را به سؤال‌های آمادهٔ بانک سؤال تبدیل می‌کند.
 * قاعده‌های مهم (رفع اشکال واقعی):
 *  • بخش «پاسخ‌نامه/کلید پاسخ/پاسخ‌ها» هرگز به‌عنوان سؤال ثبت نمی‌شود؛
 *    اگر پاسخ شماره‌دار بود، به سؤال هم‌شمارهٔ خودش می‌چسبد؛
 *  • گزینه‌های «الف) ب) ج) د)»/«گزینهٔ ۱» جزو متن سؤال نمی‌مانند و در options می‌آیند؛
 *  • پاسخ درون‌خطی («… پاسخ: ب») جدا می‌شود؛
 *  • خط‌های ادامهٔ یک سؤال (غیر شماره‌دار) به همان سؤال می‌پیوندند.
 */
export function parseAiQuestions(body: string): ParsedAiQuestion[] {
  const lines = String(body || '').split(/\r?\n/);
  type Draft = { text: string[]; answer: string[]; options: string[] };
  const drafts: Draft[] = [];
  const answerByNumber = new Map<number, string>();
  let current: Draft | null = null;
  let currentNo = 0;
  let inAnswerSection = false;

  const pushAnswerLine = (raw: string) => {
    const m = QUESTION_LINE_RE.exec(raw);
    if (m) {
      const no = Number(String(/^\s*([\d۰-۹]{1,3})/.exec(raw)?.[1] || '').replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))));
      const value = m[1].trim();
      if (Number.isFinite(no) && value) answerByNumber.set(no, value);
      return;
    }
    // پاسخ بدون شماره (مثل «پاسخ: …») به آخرین سؤال همان بخش می‌چسبد
    const inline = INLINE_ANSWER_RE.exec(raw);
    const value = (inline?.[1] || raw.replace(/^[\s#*•\-]+/, '')).trim();
    if (!value) return;
    if (current && currentNo && !answerByNumber.has(currentNo)) answerByNumber.set(currentNo, value);
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (ANSWER_SECTION_RE.test(matchKey(line))) { inAnswerSection = true; current = null; continue; }
    if (NOISE_LINE_RE.test(matchKey(line))) continue;

    if (inAnswerSection) { pushAnswerLine(line); continue; }

    const qm = QUESTION_LINE_RE.exec(line);
    if (qm) {
      const noRaw = /^\s*([\d۰-۹]{1,3})/.exec(line)?.[1] || '';
      const no = Number(noRaw.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))));
      const rest = qm[1].trim();
      const inline = INLINE_ANSWER_RE.exec(rest);
      const answer = inline ? inline[1].trim() : '';
      const text = inline ? rest.replace(INLINE_ANSWER_RE, '').replace(/[()\[\]]+\s*$/, '').trim() : rest;
      current = { text: text ? [text] : [], answer: answer ? [answer] : [], options: [] };
      currentNo = Number.isFinite(no) ? no : 0;
      drafts.push(current);
      continue;
    }

    const om = OPTION_LINE_RE.exec(line);
    if (om && current) {
      const opt = om[1].trim();
      if (opt) current.options.push(opt);
      continue;
    }

    // ادامهٔ سؤال/پاسخ درون‌خطی
    if (current) {
      const inline = INLINE_ANSWER_RE.exec(line);
      if (inline && inline[1].trim()) current.answer.push(line.replace(INLINE_ANSWER_RE, '').trim() || inline[1].trim());
      else current.text.push(line);
    }
  }

  const out: ParsedAiQuestion[] = [];
  drafts.forEach((draft, index) => {
    const no = index + 1;
    const useNo = answerByNumber.has(no) ? no : 0;
    const answerParts = [...draft.answer];
    const extra = (useNo ? answerByNumber.get(useNo) : '') || '';
    if (extra) answerParts.push(extra);
    const text = draft.text.join(' ').replace(/\s+/g, ' ').trim();
    if (!text) return;
    let type: ParsedAiQuestion['type'] = draft.options.length >= 2 ? 'چهارگزینه‌ای' : 'تشریحی';
    if (/گزینه|چهار\s*گزینه|\[\s*تستی\s*\]/i.test(text)) type = 'چهارگزینه‌ای';
    out.push({ text, answer: answerParts.join(' ').replace(/\s+/g, ' ').trim(), options: draft.options, type });
  });
  return out.slice(0, 30);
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

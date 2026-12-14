/**
 * معلم‌یار — فرمان‌های اجرایی هوش مصنوعی درون برنامه (با تأیید معلم)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * مدل زبانی می‌تواند در پایان پاسخ، یک بلوک ```moallemyar-action``` با JSON فرمان بدهد؛
 * برنامه آن را می‌خواند، به فارسی توضیح می‌دهد و فقط با زدن دکمهٔ «اجرا» توسط معلم
 * روی داده‌های واقعی برنامه (طرح درس‌ها، دفتر نمرات) اعمال می‌کند.
 * هیچ تغییری بدون تأیید صریح معلم انجام نمی‌شود و هیچ پاسخی ساختگی نیست.
 */
import {
  DESCRIPTIVE_LEVELS,
  type DataShape,
  type GradeKind,
  type LessonPlanKind,
  type SchoolClass,
  type Student,
  type TeacherGrade,
} from '../model/types';
import { nameMatch } from '../nameMatch';
import { defaultGradeKind } from './taxonomy';
import { toEn, toFa } from '../persian';

export const ACTION_LANG = 'moallemyar-action';

export type LessonPlanSaveAction = {
  action: 'lesson_plan.save';
  args: { grade: string; subject: string; topic: string; kind: LessonPlanKind; body: string };
};

export type GradeSetAction = {
  action: 'grade.set';
  args: { student: string; className?: string; subject: string; value: string; kind?: GradeKind; note?: string };
};

export type AiAction = LessonPlanSaveAction | GradeSetAction;

export type ActionParse = { ok: true; action: AiAction } | { ok: false; message: string };
export type ActionResult = { ok: true; message: string; next: DataShape } | { ok: false; message: string };

const LESSON_KINDS: LessonPlanKind[] = ['روزانه', 'هفتگی', 'سالانه', 'سناریوی تدریس'];
const GRADE_KINDS: GradeKind[] = ['descriptive', 'numeric', 'continuous', 'final'];

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim());

/** همهٔ بلوک‌های ```moallemyar-action``` (و JSONهای فرمان در بلوک json) را در می‌آورد */
export function extractActionBlocks(text: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (raw: string) => {
    const t = raw.trim();
    if (t && !seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  };
  const primary = new RegExp('```' + ACTION_LANG + '\\s*([\\s\\S]*?)```', 'g');
  let m: RegExpExecArray | null;
  while ((m = primary.exec(text || ''))) push(m[1]);
  // سازگاری: بلوک json معمولی که داخلش «action» است
  const generic = /```(?:json)?\s*(\{[\s\S]*?"action"[\s\S]*?\})\s*```/g;
  while ((m = generic.exec(text || ''))) {
    const cand = m[1].trim();
    if (!seen.has(cand)) push(cand);
  }
  return out;
}

/** متن نمایشی/گفتاری — بدون بلوک‌های فرمان */
export function stripActionBlocks(text: string): string {
  let t = text || '';
  t = t.replace(new RegExp('```' + ACTION_LANG + '\\s*[\\s\\S]*?```', 'g'), '');
  t = t.replace(/```(?:json)?\s*\{[\s\S]*?"action"[\s\S]*?\}\s*```/g, '');
  return t.replace(/\n{3,}/g, '\n\n').trim();
}

/** JSON فرمان را اعتبارسنجی و نرمال می‌کند */
export function parseAiAction(json: string): ActionParse {
  let j: any;
  try {
    j = JSON.parse(json);
  } catch {
    return { ok: false, message: 'فرمان هوش مصنوعی خوانده نشد (JSON نامعتبر).' };
  }
  const name = str(j?.action);
  const a = j?.args && typeof j.args === 'object' ? j.args : {};

  if (name === 'lesson_plan.save') {
    const topic = str(a.topic);
    const body = str(a.body);
    if (!topic) return { ok: false, message: 'فرمان ذخیرهٔ طرح درس، «موضوع» ندارد.' };
    if (!body) return { ok: false, message: 'فرمان ذخیرهٔ طرح درس، «متن طرح درس» ندارد.' };
    const kind = (LESSON_KINDS as string[]).includes(str(a.kind)) ? (str(a.kind) as LessonPlanKind) : 'روزانه';
    return {
      ok: true,
      action: { action: 'lesson_plan.save', args: { grade: str(a.grade), subject: str(a.subject), topic, kind, body } },
    };
  }

  if (name === 'grade.set') {
    const student = str(a.student);
    const subject = str(a.subject);
    const value = str(a.value);
    if (!student) return { ok: false, message: 'فرمان نمره، «نام دانش‌آموز» ندارد.' };
    if (!subject) return { ok: false, message: 'فرمان نمره، «درس» ندارد.' };
    if (!value) return { ok: false, message: 'فرمان نمره، «مقدار نمره» ندارد.' };
    const kind = (GRADE_KINDS as string[]).includes(str(a.kind)) ? (str(a.kind) as GradeKind) : undefined;
    return {
      ok: true,
      action: { action: 'grade.set', args: { student, className: str(a.className) || str(a.class) || undefined, subject, value, kind, note: str(a.note) || undefined } },
    };
  }

  return { ok: false, message: `فرمان ناشناختهٔ هوش مصنوعی: «${name || 'خالی'}».` };
}

/** همهٔ فرمان‌های معتبر یک پاسخ */
export function parseActionsFromText(text: string): AiAction[] {
  const out: AiAction[] = [];
  for (const raw of extractActionBlocks(text)) {
    const p = parseAiAction(raw);
    if (p.ok) out.push(p.action);
  }
  return out;
}

/** توضیح فارسی فرمان — برای کارت تأیید */
export function describeActionFa(a: AiAction): string {
  if (a.action === 'lesson_plan.save') {
    const meta = [a.args.grade, a.args.subject].filter(Boolean).join(' — ');
    return `ذخیرهٔ طرح درس «${a.args.topic}»${meta ? ` (${meta})` : ''} با نوع ${a.args.kind} در «طرح درس‌ها»`;
  }
  const meta = a.args.className ? ` کلاس ${a.args.className}` : '';
  return `ثبت/تغییر نمرهٔ درس ${a.args.subject}${meta} برای دانش‌آموز «${a.args.student}» به ${toFa(a.args.value)}`;
}

/* ---------------- پیدا کردن دانش‌آموز (با تطبیق نام گفتاری/تایپی) ---------------- */

export type StudentLookup =
  | { ok: true; student: Student; cls: SchoolClass }
  | { ok: false; message: string };

export function resolveStudent(data: DataShape, studentName: string, className?: string): StudentLookup {
  const want = str(studentName);
  if (!want) return { ok: false, message: 'نام دانش‌آموز مشخص نیست.' };
  const clsFilter = str(className);

  type Hit = { student: Student; cls: SchoolClass; score: number };
  const hits: Hit[] = [];
  for (const cls of data.classes || []) {
    if (clsFilter && !str(cls.name).includes(clsFilter)) continue;
    for (const st of cls.students || []) {
      const score = nameMatch(want, st.name).score;
      if (score >= 55) hits.push({ student: st, cls, score });
    }
  }
  if (!hits.length) {
    return {
      ok: false,
      message: clsFilter
        ? `دانش‌آموزی با نام «${want}» در کلاس «${clsFilter}» پیدا نشد؛ نام را کامل‌تر بگو.`
        : `دانش‌آموزی با نام «${want}» پیدا نشد؛ نام و نام خانوادگی را کامل‌تر بگو.`,
    };
  }
  hits.sort((a, b) => b.score - a.score);
  const top = hits[0];
  const tie = hits.find((h) => h !== top && h.score === top.score && (h.student.id !== top.student.id));
  if (tie) {
    return {
      ok: false,
      message: `چند دانش‌آموز با نام «${want}» پیدا شد (${top.cls.name}${tie.cls.id !== top.cls.id ? ` و ${tie.cls.name}` : ''}); نام کلاس را هم مشخص کن.`,
    };
  }
  return { ok: true, student: top.student, cls: top.cls };
}

/* ---------------- اعمال فرمان روی دادهٔ واقعی (خالص — بدون اثر جانبی) ---------------- */

function numericValue(raw: string): { ok: true; value: string } | { ok: false; message: string } {
  const n = Number(toEn(str(raw)).replace(/[^\d.]/g, ''));
  if (!Number.isFinite(n) || n < 0 || n > 20) {
    return { ok: false, message: `نمرهٔ «${raw}» معتبر نیست؛ نمرهٔ عددی باید بین ۰ تا ۲۰ باشد.` };
  }
  return { ok: true, value: String(n) };
}

function descriptiveValue(raw: string): { ok: true; value: string } | { ok: false; message: string } {
  const v = str(raw);
  const found = (DESCRIPTIVE_LEVELS as readonly string[]).find((l) => l === v || l.includes(v) || v.includes(l));
  if (!found) {
    return { ok: false, message: `نمرهٔ توصیفی «${v}» معتبر نیست؛ یکی از این‌ها باشد: ${DESCRIPTIVE_LEVELS.join('، ')}.` };
  }
  return { ok: true, value: found };
}

export type ApplyCtx = { uid: () => string; todayKey: string; year?: string };

export function applyAiAction(data: DataShape, a: AiAction, ctx: ApplyCtx): ActionResult {
  if (a.action === 'lesson_plan.save') {
    const plan = {
      id: ctx.uid(),
      grade: a.args.grade,
      subject: a.args.subject,
      topic: a.args.topic,
      kind: a.args.kind,
      body: a.args.body,
      dateKey: ctx.todayKey,
      year: ctx.year,
    };
    const next: DataShape = { ...data, lessonPlans: [plan, ...(data.lessonPlans || [])] };
    return { ok: true, message: `طرح درس «${a.args.topic}» در «طرح درس‌ها» ذخیره شد ✓`, next };
  }

  // grade.set
  const found = resolveStudent(data, a.args.student, a.args.className);
  if (!found.ok) return found;
  const { student, cls } = found;

  const kindDefault: GradeKind = a.args.kind || defaultGradeKind(cls.grade);
  const kind: GradeKind = kindDefault;
  const val = kind === 'descriptive' ? descriptiveValue(a.args.value) : numericValue(a.args.value);
  if (!val.ok) return val;

  const list = data.grades || [];
  const same = list
    .filter((g) => g.studentId === student.id && g.classId === cls.id && g.subject === a.args.subject)
    .filter((g) => (a.args.kind ? g.kind === a.args.kind : true))
    .sort((x, y) => (x.dateKey < y.dateKey ? 1 : -1));

  let message: string;
  let grades: TeacherGrade[];
  if (same.length) {
    // «تغییر بده»: آخرین نمرهٔ موجود همان درس به‌روزرسانی می‌شود
    const target = same[0];
    grades = list.map((g) => (g.id === target.id ? { ...g, value: val.value, kind, note: a.args.note ?? g.note } : g));
    message = `نمرهٔ ${a.args.subject} «${student.name}» از ${toFa(target.value)} به ${toFa(val.value)} تغییر کرد ✓`;
  } else {
    const rec: TeacherGrade = {
      id: ctx.uid(),
      studentId: student.id,
      classId: cls.id,
      subject: a.args.subject,
      kind,
      value: val.value,
      dateKey: ctx.todayKey,
      note: a.args.note,
      year: ctx.year,
    };
    grades = [...list, rec];
    message = `نمرهٔ ${a.args.subject} «${student.name}» (${cls.name}) به ${toFa(val.value)} ثبت شد ✓`;
  }

  return { ok: true, message, next: { ...data, grades } };
}

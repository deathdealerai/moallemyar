/**
 * «حذف داده‌های نمونه» — فقط همان چیزی پاک می‌شود که خودِ برنامه ساخته است.
 *
 * «دادهٔ نمونه» شناسنامه دارد: `seed()` شناسهٔ تک‌تک رکوردهایی که می‌سازد را
 * در `data.sampleIds` ثبت می‌کند و این تابع فقط همان شناسه‌ها را حذف می‌کند.
 * هر رکوردی که شناسه‌اش در این فهرست نباشد (= ساختهٔ کاربر) دست‌نخورده می‌ماند.
 *
 * برای نصب‌های قدیمی که `sampleIds` ندارند، تشخیص «نمونه بودن» از روی اثر
 * انگشتِ داده‌های نمونه انجام می‌شود (شناسه‌های ثابت c1/c2/c3، ev1…ev6،
 * d1…d3 و شماره‌تلفن‌های نمونهٔ ۰۹۱۲۰۰۰۰۰xx).
 * این مسیر محافظه‌کارانه است: هر رکورد مشکوک نگه داشته می‌شود.
 */
import type { DataShape, Student, SchoolClass } from '../model/types';

/** بخش‌هایی که رکورد نمونه‌شان پاک می‌شود */
export const SAMPLE_SECTIONS = [
  'classes',
  'students',
  'schedule',
  'exams',
  'meetings',
  'events',
  'documents',
  'sms',
  'plans',
] as const;

export type SampleRegistry = Partial<Record<(typeof SAMPLE_SECTIONS)[number], string[]>>;

// ─────────────────────────── اثر انگشت دادهٔ نمونه ───────────────────────────
const SAMPLE_STUDENT_PHONE = /^09120{5}\d{2}$/;
const SAMPLE_CLASS_IDS = ['c1', 'c2', 'c3'];

/** آیا این شماره، شمارهٔ نمونهٔ برنامه است؟ */
export function isSamplePhone(phone?: string): boolean {
  const p = (phone || '').replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[^\d]/g, '');
  return SAMPLE_STUDENT_PHONE.test(p);
}

/**
 * رکوردهای نمونه در نصب‌های قدیمی (بدون `sampleIds`).
 * فقط چیزهایی که با اطمینان «نمونه»اند برمی‌گردند.
 */
export function legacySampleRegistry(data: DataShape): SampleRegistry {
  const byId = (arr: any[] | undefined, re?: RegExp) =>
    (arr || []).filter((x) => !!x?.id && (!re || re.test(String(x.id)))).map((x) => String(x.id));

  const sampleClasses = (data.classes || []).filter(
    (c) => SAMPLE_CLASS_IDS.includes(String(c.id)) || (c.students || []).some((s) => isSamplePhone(s.parentPhone)),
  );
  const sampleClassNames = new Set(sampleClasses.map((c) => c.name));

  return {
    classes: sampleClasses.map((c) => String(c.id)),
    students: (data.classes || []).flatMap((c) => (c.students || []).filter((s) => isSamplePhone(s.parentPhone)).map((s) => s.id)),
    // رکوردهای نمونه‌ای که شناسهٔ ثابت دارند
    events: byId(data.events, /^ev\d+$/),
    documents: byId(data.documents, /^d\d+$/),
    sms: byId(data.sms, /^sm\d+$/),
    plans: byId(data.plans, /^pl\d+$/),
    meetings: byId(data.meetings, /^m\d+$/),
    // برنامهٔ کلاسی/امتحان‌های نمونه: ردیف‌هایی که به کلاس نمونه اشاره می‌کنند
    schedule: (data.schedule || []).filter((r) => sampleClassNames.has(r.className)).map((r) => r.id),
    exams: (data.exams || []).filter((r) => sampleClassNames.has(r.className)).map((r) => r.id),
  };
}

/** فهرست شناسه‌های نمونه — از شناسنامهٔ seed یا (برای نصب قدیمی) اثر انگشت */
export function getSampleRegistry(data: DataShape): SampleRegistry {
  return data.sampleIds && Object.keys(data.sampleIds).length ? data.sampleIds : legacySampleRegistry(data);
}

/** آیا داده‌ای برای پاک کردن وجود دارد؟ (برای متن دکمه/پیام) */
export function hasSampleData(data: DataShape): boolean {
  const reg = getSampleRegistry(data);
  return Object.values(reg).some((ids) => Array.isArray(ids) && ids.length > 0);
}

const keepNotIn = <T extends { id: string }>(list: T[] | undefined, ids: Set<string>): T[] =>
  (list || []).filter((x) => !ids.has(String(x.id)));

/**
 * پاک‌کردن داده‌های نمونه:
 *  - رکوردهای نمونه حذف می‌شوند، رکوردهای ساختهٔ کاربر می‌مانند.
 *  - کلاس نمونه‌ای که کاربر در آن دانش‌آموز واقعی ثبت کرده حذف نمی‌شود.
 *  - تقویم، تنظیمات و پروفایل معلم دست‌نخورده می‌مانند.
 */
export function clearedSampleData(data: DataShape): DataShape {
  const reg = getSampleRegistry(data);
  const set = (k: keyof SampleRegistry) => new Set<string>((reg[k] || []).map(String));

  const sampleClassIds = set('classes');
  const sampleStudentIds = set('students');

  const classes: SchoolClass[] = (data.classes || []).map((c) => ({
    ...c,
    students: keepNotIn(c.students as Student[], sampleStudentIds),
  }));

  // کلاس نمونه فقط وقتی حذف می‌شود که هیچ دانش‌آموزی در آن نمانده باشد
  const removedClassNames = new Set<string>();
  const keptClasses = classes.filter((c) => {
    const isEmpty = (c.students || []).length === 0;
    if (sampleClassIds.has(String(c.id)) && isEmpty) {
      removedClassNames.add(c.name);
      return false;
    }
    return true;
  });

  // حضور و غیاب: ثبت‌های دانش‌آموزان/کلاس‌های حذف‌شده پاک می‌شوند، بقیه می‌مانند
  const attendance: DataShape['attendance'] = {};
  for (const [dateKey, byClass] of Object.entries(data.attendance || {})) {
    const nextByClass: Record<string, Record<string, string>> = {};
    for (const [classId, byStudent] of Object.entries(byClass || {})) {
      if (removedClassNames.size) {
        const cls = (data.classes || []).find((c) => String(c.id) === String(classId));
        if (cls && removedClassNames.has(cls.name)) continue;
      }
      const nextByStudent: Record<string, string> = {};
      for (const [studentId, status] of Object.entries(byStudent || {})) {
        if (sampleStudentIds.has(String(studentId))) continue;
        nextByStudent[studentId] = status as string;
      }
      if (Object.keys(nextByStudent).length) nextByClass[classId] = nextByStudent;
    }
    if (Object.keys(nextByClass).length) attendance[dateKey] = nextByClass as any;
  }

  return {
    ...data,
    classes: keptClasses,
    attendance,
    schedule: keepNotIn(data.schedule, set('schedule')),
    schedulePeriods: data.schedulePeriods || {},
    exams: keepNotIn(data.exams, set('exams')),
    meetings: keepNotIn(data.meetings, set('meetings')),
    events: keepNotIn(data.events, set('events')),
    documents: keepNotIn(data.documents, set('documents')),
    sms: keepNotIn(data.sms, set('sms')),
    plans: keepNotIn(data.plans, set('plans')),
    // شناسنامه پاک می‌شود تا دکمهٔ حذف دیگر کاری نکند (و دادهٔ کاربر هرگز نخورد)
    sampleIds: {},
  };
}

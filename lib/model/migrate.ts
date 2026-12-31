/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/* ------------------------------------------------------------------ *
 * ارتقای دادهٔ ذخیره‌شده به ساختار نسخهٔ جاری — بدون از دست رفتن اطلاعات
 * ------------------------------------------------------------------ */
import { seed } from './seed';
import { normalizeDateKey } from '../domain/dateKey';
import type { DataShape } from './types';

// ---------- Migration ----------
const AVATAR_ID_SET = ['male-serious', 'male-thoughtful', 'male-happy', 'female-serious', 'female-thoughtful', 'female-happy'];

/** بخش‌هایی که «پیکربندی»اند و اگر نبودند، مقدار پیش‌فرض می‌گیرند */
const CONFIG_KEYS = ['calendarSettings', 'academicYears', 'profile', 'schedulePeriods', 'teacherSchedulePeriods', 'hiddenLibraryIds'] as const;
/** بخش‌هایی که «رکورد کاربر»اند؛ برای کاربر قدیمی هرگز با داده‌ی نمونه پر نمی‌شوند */
const RECORD_KEYS = [
  'classes', 'attendance', 'schedule', 'teacherSchedule', 'exams', 'meetings',
  'events', 'sms', 'documents', 'plans', 'moduleOrder', 'grades', 'homework', 'portfolio', 'lessonPlans', 'questions', 'teacherExams',
] as const;

/** کلیدهای مدیریار که در معلم‌یار وجود ندارند و هنگام مهاجرت از دادهٔ بارگذاری‌شده حذف می‌شوند */
const DROP_KEYS = [
  'teachers', 'visits', 'councils', 'links', 'checklists', 'checklistDays',
  'contributions', 'finance', 'incomeCategories', 'expenseCategories',
  'receipts', 'payments', 'classVisits',
] as const;

/**
 * ارتقای داده‌های ذخیره‌شدهٔ کاربر به ساختار نسخهٔ جاری (بدون از دست رفتن اطلاعات)
 *
 * نکتهٔ مهم (رفع باگ): پایهٔ مهاجرت دیگر «داده‌های نمونه» نیست؛
 * اگر بخشی از داده نزد کاربر نبود، خالی می‌ماند تا داده‌ی نمونه با
 * اطلاعات واقعی مدرسه قاطی نشود. داده‌های نمونه فقط در نصب تازه می‌آید.
 */

/* ------------------------------------------------------------------ *
 * ترمیم شکل رکوردها (بدون از دست دادن داده)
 * ------------------------------------------------------------------ */

/** وضعیت‌های مجاز حضور — هر مقدار ناشناخته «حاضر» نمی‌شود، نادیده گرفته می‌شود */
const ATTEND_STATUSES = new Set(['present', 'absent', 'late', 'excused', 'unexcused']);

/**
 * نمره‌های معلم: value همیشه رشته، dateKey همیشه «YYYY-MM-DD».
 * رکورد بدون دانش‌آموز/کلاس دور ریخته می‌شود (قابل نمایش نیست).
 */
export function normalizeGrades(input: unknown): any[] {
  if (!Array.isArray(input)) return [];
  const out: any[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue;
    const g: any = raw;
    const studentId = typeof g.studentId === 'string' ? g.studentId : '';
    const classId = typeof g.classId === 'string' ? g.classId : '';
    if (!studentId || !classId) continue;
    const value = g.value == null ? '' : typeof g.value === 'string' ? g.value : String(g.value);
    const dateKey = normalizeDateKey(g.dateKey ?? g.date ?? undefined);
    out.push({
      ...g,
      id: typeof g.id === 'string' && g.id ? g.id : `g-${classId}-${studentId}-${dateKey}-${out.length}`,
      studentId,
      classId,
      subject: typeof g.subject === 'string' ? g.subject : '',
      kind: typeof g.kind === 'string' ? g.kind : 'numeric',
      value,
      dateKey,
    });
  }
  return out;
}

/** حضور: کلیدها رشته، مقادیر یکی از پنج وضعیت مجاز */
export function normalizeAttendance(input: unknown): Record<string, Record<string, Record<string, string>>> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const out: Record<string, Record<string, Record<string, string>>> = {};
  for (const [day, byClass] of Object.entries(input as Record<string, any>)) {
    if (!byClass || typeof byClass !== 'object') continue;
    const cls: Record<string, Record<string, string>> = {};
    for (const [classId, records] of Object.entries(byClass as Record<string, any>)) {
      if (!records || typeof records !== 'object') continue;
      const map: Record<string, string> = {};
      for (const [studentId, status] of Object.entries(records as Record<string, any>)) {
        if (typeof status === 'string' && ATTEND_STATUSES.has(status)) map[studentId] = status;
      }
      if (Object.keys(map).length) cls[classId] = map;
    }
    if (Object.keys(cls).length) out[day] = cls;
  }
  return out;
}

export function migrate(loaded: Partial<DataShape> & Record<string, any>): DataShape {
  const defaults = seed();
  const base = { ...defaults } as DataShape & Record<string, any>;

  // رکوردهای کاربر: فقط همان چیزی که داشت، وگرنه خالی
  // ⚠ رفع باگ ۱٫۰٫۱۶: «حضور و غیاب» شیء است (روز → کلاس → دانش‌آموز) نه آرایه؛
  // پیش‌تر این کلید هم با شرط آرایه پاک می‌شد و با هر بار باز شدن برنامه
  // همهٔ ثبت‌های حضور از بین می‌رفت.
  RECORD_KEYS.forEach((k) => {
    const v = (loaded as any)[k];
    if (k === 'attendance') {
      (base as any)[k] = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
      return;
    }
    (base as any)[k] = Array.isArray(v) ? v : [];
  });
  // ⚠ رکوردهای خرابِ نجات‌داده‌شده (نسخهٔ قدیمی، پشتیبان دست‌کاری‌شده، ایمپورت AI):
  // اگر یک نمره `value` عددی یا `dateKey` نداشته باشد، صفحهٔ گزارش‌ها خطا می‌داد و
  // کل برنامه سفید می‌شد. اکنون رکوردها یک‌بار هنگام بارگذاری «ترمیم» می‌شوند
  // (داده دور ریخته نمی‌شود؛ فقط شکل آن به قرارداد فعلی برمی‌گردد).
  (base as any).grades = normalizeGrades((base as any).grades);
  (base as any).attendance = normalizeAttendance((base as any).attendance);

  // ⚠ حذف کامل قابلیت «اسناد» (۱۴۰۵): دادهٔ اسناد همیشه پاک می‌شود — پاک‌سازی غیرقابل‌بازگشت.
  base.documents = [];
  // پیکربندی‌ها: اگر نبود، پیش‌فرض
  CONFIG_KEYS.forEach((k) => {
    const v = (loaded as any)[k];
    (base as any)[k] = v != null ? v : (defaults as any)[k];
  });
  const teacherPeriodCount = Number(base.teacherSchedulePeriods);
  base.teacherSchedulePeriods = Number.isFinite(teacherPeriodCount)
    ? Math.min(8, Math.max(1, Math.floor(teacherPeriodCount)))
    : 6;
  // سایر کلیدهای ناشناخته (سازگاری به‌جلو) — به‌جز بخش‌های حذف‌شدهٔ مدیریار
  Object.keys(loaded || {}).forEach((k) => {
    if ((DROP_KEYS as readonly string[]).includes(k)) return;
    if (!(k in (base as any))) (base as any)[k] = (loaded as any)[k];
  });
  DROP_KEYS.forEach((k) => { delete (base as any)[k]; });

  // پروفایل: نام معلم از کلید قدیمی manager به teacherName منتقل می‌شود
  // و فیلدهای مدیریار (کد مدرسه، قبوض و…) حذف می‌شوند.
  {
    const rawProfile: Record<string, any> = { ...((loaded as any).profile || {}) };
    const teacherName = rawProfile.teacherName || rawProfile.manager || (defaults.profile as any).teacherName || '';
    base.profile = {
      school: typeof rawProfile.school === 'string' ? rawProfile.school : '',
      teacherName,
      province: rawProfile.province, city: rawProfile.city,
      schools: Array.isArray(rawProfile.schools) ? rawProfile.schools.filter((school: unknown) => typeof school === 'string') : undefined,
      teachingGrades: rawProfile.teachingGrades, teachingSubjects: rawProfile.teachingSubjects,
      level: rawProfile.level, gender: rawProfile.gender, avatarId: rawProfile.avatarId,
      degreeLevel: rawProfile.degreeLevel, degreeField: rawProfile.degreeField,
      degreeOrientation: rawProfile.degreeOrientation, officialYears: rawProfile.officialYears,
      phone: rawProfile.phone,
    } as DataShape['profile'];
  }

  base.academicYear = typeof loaded.academicYear === 'string' && loaded.academicYear
    ? loaded.academicYear
    : defaults.academicYear;

  // ۲) پلنر: کاربر قدیمی با پلنر خالی شروع می‌کند
  if (!Array.isArray((loaded as any).plans)) base.plans = [];

  // ۳) سال تحصیلی روی رکوردهای تاریخ‌دار (امتحان و جلسه)
  const Y = base.academicYear;
  const stamp = <T extends { year?: string }>(list: T[] | undefined): T[] =>
    (list || []).map((r) => (r && !r.year ? { ...r, year: Y } : r));
  base.exams = stamp(base.exams);
  base.meetings = stamp(base.meetings);

  // ۳٫۵) وضعیت‌های پنج‌گانهٔ PRD (موجه/غیرموجه) معتبرند و دست نمی‌خورند
  if (base.attendance && typeof base.attendance === 'object') {
    const fixed: Record<string, any> = {};
    Object.keys(base.attendance as any).forEach((dateKey) => {
      const day = (base.attendance as any)[dateKey] || {};
      const dayOut: Record<string, any> = {};
      Object.keys(day).forEach((classId) => {
        const rec = day[classId] || {};
        const recOut: Record<string, any> = {};
        Object.keys(rec).forEach((studentId) => {
          recOut[studentId] = rec[studentId];
        });
        dayOut[classId] = recOut;
      });
      fixed[dateKey] = dayOut;
    });
    base.attendance = fixed as any;
  }

  // ۳.۵) شناسنامهٔ داده‌های نمونه: فقط اگر خودِ داده ذخیره کرده باشد؛
  //      نصب قدیمی این کلید را ندارد و «حذف داده‌های نمونه» از اثر انگشت
  //      شناسه‌ها/شماره‌ها استفاده می‌کند (legacySampleRegistry).
  (base as any).sampleIds =
    loaded && typeof (loaded as any).sampleIds === 'object' && !Array.isArray((loaded as any).sampleIds)
      ? (loaded as any).sampleIds
      : undefined;

  // ۴) آواتار معتبر
  const gender: 'male' | 'female' = base.profile?.gender === 'female' ? 'female' : 'male';
  const avatar = base.profile?.avatarId;
  if (!avatar || !AVATAR_ID_SET.includes(avatar)) {
    base.profile = { ...(base.profile as any), gender, avatarId: gender === 'female' ? 'female-happy' : 'male-happy' };
  }

  return base as DataShape;
}

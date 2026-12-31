/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/* ------------------------------------------------------------------ *
 * مدل داده — تایپ‌ها و ثابت‌های دامنه (بدون منطق، بدون UI، بدون ذخیره‌سازی)
 * ------------------------------------------------------------------ */
// ---------- Types ----------
export type StudentRecordType = 'absence' | 'late' | 'visit' | 'counselor_school' | 'counselor_district';
export type StudentRecord = { id: string; type: StudentRecordType; date: string; note?: string };
/** وضعیت‌های خاص هر دانش‌آموز (چندانتخابی) */
export type StudentFlags = {
  illness?: boolean;    // بیماری خاص
  medication?: boolean; // مصرف دارو
  divorce?: boolean;    // متارکهٔ والدین
  orphan?: boolean;     // یتیم
  covered?: boolean;    // تحت پوشش
};

export const STUDENT_FLAGS: { key: keyof StudentFlags; label: string; icon: string; color: string }[] = [
  { key: 'illness', label: 'بیماری خاص', icon: 'medkit-outline', color: '#C2410C' },
  { key: 'medication', label: 'مصرف دارو', icon: 'bandage-outline', color: '#B45309' },
  { key: 'divorce', label: 'متارکهٔ والدین', icon: 'heart-dislike-outline', color: '#8B6CE0' },
  { key: 'orphan', label: 'یتیم', icon: 'flower-outline', color: '#4B7BE5' },
  { key: 'covered', label: 'تحت پوشش', icon: 'shield-checkmark-outline', color: '#0B6B3A' },
];

/** یادداشت تاریخ‌دار دانش‌آموز */
export type DatedNote = { id: string; date: string; text: string };
/** یادداشت صوتی جلسه با اولیا — به نام دانش‌آموز ذخیره می‌شود */
export type AudioNote = { id: string; studentName: string; date: string; uri: string; durationSec?: number; title?: string };

export type Student = {
  id: string;
  name: string;
  fatherName?: string;   // نام پدر
  parentPhone?: string;
  /** کد دانش‌آموزی مدرسه (دفتر آمار/کاربرگ دبیر) — با کد ملی فرق دارد */
  studentCode?: string;
  nationalId?: string;
  isRep?: boolean;
  records?: StudentRecord[];
  birthDate?: string;
  flags?: StudentFlags;
  /** یادداشت‌های تاریخ‌دار */
  notes?: DatedNote[];
};
export type SchoolClass = { id: string; name: string; grade?: string; students: Student[] };
export type AttendStatus = 'present' | 'absent' | 'late' | 'excused' | 'unexcused';
export const ATTEND_STATUS_LABEL: Record<AttendStatus, string> = {
  present: 'حاضر', absent: 'غایب', late: 'تأخیر', excused: 'غیبت موجه', unexcused: 'غیبت غیرموجه',
};
export type AttendanceDay = Record<string, Record<string, AttendStatus>>; // classId -> studentId -> status, per dateKey

export type ScheduleItem = {
  id: string;
  day: number;        // ۰ = شنبه … ۵ = پنجشنبه
  period: number;     // ۱ = زنگ اول …
  subject: string;    // نام درس
  className: string;  // نام کلاس (برای سازگاری با دادهٔ قدیمی)
  classId?: string;   // شناسهٔ کلاس (نسخهٔ ۱٫۰٫۱۳)
  room: string;
  teacher?: string;   // نام دبیر
  year: string;
};
export type Exam = {
  id: string; subject: string; className: string; date: string; time: string; type: string; done: boolean;
  /** سال تحصیلی (برای جداکردن امتحان‌های سال‌های گذشته) */
  year?: string;
};
export type ParentMeeting = {
  id: string; parent: string; student: string; className?: string; year?: string;
  scope: 'student' | 'class'; date: string; time: string; topic: string; done: boolean;
  /** یادداشت‌های صوتی جلسه (به نام دانش‌آموز) */
  audioNotes?: AudioNote[];
  /** متن یادداشت جلسه */
  notes?: string;
};
export type CalEvent = { id: string; dateKey: string; title: string; type: 'event' | 'holiday' | 'alarm'; time?: string };
export type SmsTemplate = { id: string; title: string; body: string };
export type DocSection = { id: string; title: string; body: string };
export type DocItem = { id: string; title: string; category: string; updated: string; summary: string; url: string; sections: DocSection[] };
/** اولویت کار در «برنامه ریزی» */
export type PlannerPriority = 'high' | 'medium' | 'low';
/** وضعیت اجرای کار */
export type PlannerStatus = 'todo' | 'doing' | 'done';
/** ارزیابی کار پس از اجرا (۱ تا ۵) */
export type PlannerEval = 0 | 1 | 2 | 3 | 4 | 5;

/** یک کار در برنامه‌ریز شخصی معلم */
export type PlannerTask = {
  id: string;
  title: string;              // عنوان کار
  note?: string;              // توضیح
  priority: PlannerPriority;  // اولویت
  status: PlannerStatus;      // وضعیت
  startDate?: string;         // شروع بازهٔ زمانی (شمسی YYYY-MM-DD)
  dueDate?: string;           // پایان بازه / تاریخ اجرا
  assigneeId?: string;        // مسئول اجرا (معلم)
  assigneeName?: string;      // نام مسئول (برای نمایش سریع)
  rating?: PlannerEval;       // ارزیابی کار
  evalNote?: string;          // توضیح ارزیابی
  createdAt?: number;
  doneAt?: number;
};

export const PLANNER_PRIORITIES: { key: PlannerPriority; label: string; color: string; icon: string }[] = [
  { key: 'high', label: 'بالا', color: '#DC2626', icon: 'flame-outline' },
  { key: 'medium', label: 'متوسط', color: '#D97706', icon: 'alert-circle-outline' },
  { key: 'low', label: 'پایین', color: '#0E9F6E', icon: 'leaf-outline' },
];

export const PLANNER_STATUSES: { key: PlannerStatus; label: string; color: string; icon: string }[] = [
  { key: 'todo', label: 'در انتظار', color: '#6B7280', icon: 'ellipse-outline' },
  { key: 'doing', label: 'در حال اجرا', color: '#2563EB', icon: 'play-circle-outline' },
  { key: 'done', label: 'انجام‌شده', color: '#0E9F6E', icon: 'checkmark-circle-outline' },
];

/* ------------------------------------------------------------------ */
/* معلم‌یار — دفتر نمرات، تکالیف و پروندهٔ حرفه‌ای معلم               */
/* ------------------------------------------------------------------ */
/** نوع ارزشیابی: توصیفی (ابتدایی) یا عددی (متوسطه) یا مستمر/پایانی */
export type GradeKind = 'descriptive' | 'numeric' | 'continuous' | 'final';
export const DESCRIPTIVE_LEVELS = ['خیلی خوب', 'خوب', 'قابل قبول', 'نیاز به تلاش بیشتر'] as const;
export type DescriptiveLevel = (typeof DESCRIPTIVE_LEVELS)[number];

export type TeacherGrade = {
  id: string;
  studentId: string;
  classId: string;
  subject: string;
  kind: GradeKind;
  /** عددی: ۰ تا ۲۰ (به‌صورت رشته تا توصیفی هم جا شود)؛ توصیفی: یکی از DESCRIPTIVE_LEVELS */
  value: string;
  dateKey: string;
  note?: string;
  year?: string;
};

export type Homework = {
  id: string;
  classId: string;
  subject: string;
  title: string;
  description?: string;
  dueDate: string;
  /** شناسهٔ دانش‌آموزانی که تحویل داده‌اند */
  deliveredIds?: string[];
  year?: string;
};

export type PortfolioCategory =
  | 'رزومه حرفه‌ای' | 'مستندات عملکرد' | 'سوابق تدریس' | 'فعالیت پژوهشی'
  | 'دوره‌های آموزشی' | 'افتخارات' | 'تولید محتوا' | 'برنامه توسعه فردی';
export const PORTFOLIO_CATEGORIES: PortfolioCategory[] = [
  'رزومه حرفه‌ای', 'مستندات عملکرد', 'سوابق تدریس', 'فعالیت پژوهشی',
  'دوره‌های آموزشی', 'افتخارات', 'تولید محتوا', 'برنامه توسعه فردی',
];

export type PortfolioItem = {
  id: string;
  category: PortfolioCategory;
  title: string;
  dateKey?: string;
  note?: string;
  /** نام فایل پیوست (محتوای فایل روی دستگاه/سند جدا می‌ماند) */
  fileName?: string;
  year?: string;
};

/* ماژول‌های ۴ و ۵ PRD — طرح درس، بانک سؤال و آزمون‌ساز */
export type LessonPlanKind = 'روزانه' | 'هفتگی' | 'سالانه' | 'سناریوی تدریس';
export type TeacherLessonPlan = {
  id: string; grade: string; subject: string; topic: string; kind: LessonPlanKind;
  body: string; dateKey: string; year?: string;
};
export type QuestionType = 'چهارگزینه‌ای' | 'صحیح و غلط' | 'جای‌خالی' | 'پاسخ کوتاه' | 'تشریحی' | 'جورکردنی' | 'تصویری';
export type TeacherQuestion = {
  id: string; grade: string; subject: string; chapter: string; type: QuestionType;
  text: string; options?: string[]; answer?: string;
  difficulty: 'آسان' | 'متوسط' | 'دشوار'; score?: number; year?: string;
};
export type TeacherExam = {
  id: string; title: string; grade: string; subject: string; chapter?: string;
  classId?: string; dateKey: string; durationMin?: number; questionIds: string[]; year?: string;
};

/** یک بخش آموزشی در برنامهٔ هفتگی شخصی معلم */
export type TeacherScheduleAssignment = {
  school: string;
  className: string;
  classId?: string;
  subject: string;
  teacher: string;
};

/** خانهٔ مستقل برنامهٔ معلم؛ زنگ می‌تواند یک بخش یا دو بخش ۴۵ دقیقه‌ای داشته باشد. */
export type TeacherScheduleCell = {
  id: string;
  day: number;      // ۰ = شنبه … ۵ = پنجشنبه
  period: number;   // ۱ = زنگ اول …
  year: string;
  split: boolean;
  first: TeacherScheduleAssignment;
  second?: TeacherScheduleAssignment;
};

export type CalendarSettings = {
  mode: 'jalali' | 'gregorian';      // تقویم پیش‌فرض
  weekStart: 'saturday' | 'sunday';  // شروع هفته
  showOccasions: boolean;            // نمایش مناسبت‌ها
  persianDigits: boolean;            // ارقام فارسی
  alarmVibrate: boolean;             // ویبرهٔ آلارم
  alarmSound: boolean;               // صدای آلارم
  dailyReminders?: boolean;          // یادآورهای روزانهٔ سلام و بررسی برنامه
};

export type DataShape = {
  classes: SchoolClass[];
  attendance: Record<string, AttendanceDay>; // dateKey -> {classId -> {studentId -> status}}
  schedule: ScheduleItem[];
  /** تعداد زنگ‌های روز برای هر کلاس (شناسهٔ کلاس → تعداد)؛ مستقل از نمای معلم */
  schedulePeriods?: Record<string, number>;
  /** برنامهٔ شخصی معلم؛ کاملاً مستقل از برنامهٔ کلاسی/مدیریتی */
  teacherSchedule?: TeacherScheduleCell[];
  /** تعداد ستون‌های زنگ در جدول شخصی معلم */
  teacherSchedulePeriods?: number;
  academicYears: string[];
  academicYear: string;
  exams: Exam[];
  meetings: ParentMeeting[];
  events: CalEvent[];
  sms: SmsTemplate[];
  documents: DocItem[];
  calendarSettings: CalendarSettings;
  /** کارهای پلنر «برنامه ریزی» */
  plans?: PlannerTask[];
  /** دفتر نمرات معلم (توصیفی ابتدایی + عددی متوسطه) */
  grades?: TeacherGrade[];
  /** تکالیف کلاس‌ها */
  homework?: Homework[];
  /** پروندهٔ حرفه‌ای و مسیر رشد شغلی معلم */
  portfolio?: PortfolioItem[];
  /** طرح درس‌های ذخیره‌شده (ماژول ۴) */
  lessonPlans?: TeacherLessonPlan[];
  /** بانک سؤال معلم (ماژول ۵) */
  questions?: TeacherQuestion[];
  /** آزمون‌های ساخته‌شده با آزمون‌ساز (ماژول ۵) */
  teacherExams?: TeacherExam[];
  /** ترتیب دلخواه بخش «سایر امکانات» در منوی همبرگری (برچسب‌ها) */
  moduleOrder?: string[];
  /** میان‌برهای «شروع سریع» صفحهٔ اصلی: فقط برچسب‌های دیده‌شده، به ترتیب دلخواه (تعریف‌نشده = پیش‌فرض) */
  homeQuick?: string[];
  /**
   * شناسهٔ منابع کتابخانه که معلم از فهرست خودش پنهان کرده است.
   * (منابع کتابخانهٔ آموزشی درون برنامه‌اند و «حذف»شان یعنی پنهان‌کردن از فهرست معلم،
   * با امکان بازگرداندن — نه پاک‌کردن دادهٔ مرجع.)
   */
  hiddenLibraryIds?: string[];
  /**
   * شناسنامهٔ داده‌های نمونه: شناسهٔ رکوردهایی که `seed()` ساخته است.
   * «حذف داده‌های نمونه» فقط همین شناسه‌ها را پاک می‌کند تا محتوای
   * ساختهٔ کاربر (دانش‌آموزان واردشده، صورت‌جلسه‌ها، کارها…) از بین نرود.
   */
  sampleIds?: Partial<Record<'classes' | 'students' | 'schedule' | 'exams' | 'meetings' | 'events' | 'documents' | 'sms' | 'plans', string[]>>;
  profile: { school: string; teacherName: string; province?: string; city?: string; schools?: string[]; teachingGrades?: string; teachingSubjects?: string; level?: string; gender?: 'male' | 'female'; avatarId?: string; degreeLevel?: string; degreeField?: string; degreeOrientation?: string; officialYears?: string; phone?: string };
};

export const RECORD_META: Record<StudentRecordType, { label: string; icon: string }> = {
  absence: { label: 'غیبت', icon: 'close-circle-outline' },
  late: { label: 'تأخیر', icon: 'time-outline' },
  visit: { label: 'مراجعه اولیا', icon: 'people-outline' },
  counselor_school: { label: 'ارجاع به مشاور مدرسه', icon: 'person-outline' },
  counselor_district: { label: 'ارجاع به مشاور اداره', icon: 'business-outline' },
};

// فهرست سال‌های تحصیلی: دو سال قبل تا ده سال آینده (بدون محدودیت ثابت)
export function academicYearOptions(currentJYear: number): string[] {
  const out: string[] = [];
  for (let y = currentJYear - 2; y <= currentJYear + 10; y++) out.push(`${y}-${y + 1}`);
  return out;
}


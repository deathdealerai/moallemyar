/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/* ------------------------------------------------------------------ *
 * طبقه‌بندی کتابخانهٔ آموزشی: پایه ← درس ← فصل/موضوع ← نوع محتوا
 * این فایل «اسکلت» ملی کتابخانه است؛ فایل‌های کتاب‌های درسی و
 * راهنمای معلم فقط از درگاه‌های رسمی منتشر می‌شوند و در این نسخه
 * پیوندشان به درگاه رسمی محدود است (بدون بازنشر غیرمجاز محتوای کتاب).
 * ------------------------------------------------------------------ */
export type Stage = 'ابتدایی' | 'متوسطه اول' | 'متوسطه دوم';

export const STAGES: Stage[] = ['ابتدایی', 'متوسطه اول', 'متوسطه دوم'];

export const GRADES_BY_STAGE: Record<Stage, string[]> = {
  'ابتدایی': ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم'],
  'متوسطه اول': ['هفتم', 'هشتم', 'نهم'],
  'متوسطه دوم': ['دهم', 'یازدهم', 'دوازدهم'],
};

export const ALL_GRADES: string[] = STAGES.flatMap((s) => GRADES_BY_STAGE[s]);

export function stageOfGrade(grade: string): Stage | undefined {
  return STAGES.find((s) => GRADES_BY_STAGE[s].includes(grade));
}

/** ارزشیابی توصیفی در ابتدایی و عددی در متوسطه (قابل تنظیم برای هر کلاس) */
export function defaultGradeKind(grade?: string): 'descriptive' | 'numeric' {
  return stageOfGrade(grade || '') === 'ابتدایی' ? 'descriptive' : 'numeric';
}

/** فهرست کامل درس‌های رسمی هر دوره — همهٔ درس‌هایی که در مدارس ایران تدریس می‌شوند */
export const SUBJECTS_BY_STAGE: Record<Stage, string[]> = {
  'ابتدایی': [
    'قرآن', 'فارسی', 'انشا', 'ریاضی', 'علوم تجربی', 'هدیه‌های آسمان',
    'مطالعات اجتماعی', 'تفکر و سبک زندگی', 'کار و فناوری', 'هنر', 'تربیت بدنی',
    'زبان انگلیسی', 'کامپیوتر',
  ],
  'متوسطه اول': [
    'قرآن', 'پیام‌های آسمان', 'فارسی', 'انشا', 'ریاضی', 'علوم تجربی',
    'مطالعات اجتماعی', 'تفکر و سبک زندگی', 'عربی', 'زبان انگلیسی',
    'کار و فناوری', 'هنر', 'تربیت بدنی', 'کامپیوتر',
  ],
  'متوسطه دوم': [
    'ادبیات فارسی', 'نگارش', 'عربی', 'زبان انگلیسی', 'دین و زندگی', 'قرآن',
    'ریاضیات', 'جبر و احتمال', 'هندسه و تحلیل', 'حسابان', 'آمار و احتمال',
    'فیزیک', 'شیمی', 'زیست‌شناسی', 'زمین‌شناسی',
    'تاریخ', 'جغرافیا', 'جامعه‌شناسی', 'روان‌شناسی', 'اقتصاد', 'فلسفه و منطق', 'علوم و فنون ادبی',
    'سلامت و بهداشت', 'تربیت بدنی', 'کار و فناوری', 'کامپیوتر',
  ],
};

export function subjectsForGrade(grade?: string): string[] {
  const st = stageOfGrade(grade || '');
  return st ? SUBJECTS_BY_STAGE[st] : [...new Set(STAGES.flatMap((s) => SUBJECTS_BY_STAGE[s]))];
}

export const RESOURCE_TYPES = [
  'کتاب درسی', 'راهنمای معلم', 'نمونه طرح درس', 'نمونه سؤال و آزمون',
  'کاربرگ قابل چاپ', 'فیلم و انیمیشن آموزشی', 'فایل صوتی', 'بازی آموزشی',
  'محتوای مناسبتی و فرهنگی', 'فعالیت پرورشی', 'اقدام‌پژوهی و تجربه موفق',
] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

export type ResourceItem = {
  id: string;
  title: string;
  grade: string;
  subject: string;
  topic: string;
  type: ResourceType;
  /** نام درگاه رسمی منتشرکننده — بدون بازنشر فایل کتاب درسی در برنامه */
  source: string;
  url: string;
};

/** نمونهٔ فرادادهٔ کتابخانه — درگاه رسمی به‌جای فایل کتاب */
export const SAMPLE_RESOURCES: ResourceItem[] = [
  { id: 'r1', title: 'شبکه رشد — بانک محتوای آموزشی درسی', grade: 'پنجم', subject: 'علوم تجربی', topic: 'همه موضوعات', type: 'فیلم و انیمیشن آموزشی', source: 'شبکه رشد', url: 'https://www.roshd.ir' },
  { id: 'r2', title: 'پایگاه کتاب‌های درسی وزارت آموزش و پرورش', grade: 'هفتم', subject: 'ریاضی', topic: 'همه موضوعات', type: 'کتاب درسی', source: 'وزارت آموزش و پرورش', url: 'https://www.irtextbook.ir' },
  { id: 'r3', title: 'درگاه وزارت آموزش و پرورش', grade: 'اول', subject: 'فارسی', topic: 'همه موضوعات', type: 'راهنمای معلم', source: 'وزارت آموزش و پرورش', url: 'https://www.medu.ir' },
  { id: 'r4', title: 'سامانه مای‌مدیو', grade: 'دهم', subject: 'فارسی', topic: 'همه موضوعات', type: 'نمونه طرح درس', source: 'وزارت آموزش و پرورش', url: 'https://my.medu.ir' },
];

export type ResourceFilter = { grade?: string; subject?: string; topic?: string; type?: string; q?: string };

export function filterResources(list: ResourceItem[], f: ResourceFilter): ResourceItem[] {
  const q = (f.q || '').trim();
  return list.filter((r) =>
    (!f.grade || r.grade === f.grade) &&
    (!f.subject || r.subject === f.subject) &&
    (!f.topic || r.topic.includes(f.topic) || f.topic === 'همه موضوعات') &&
    (!f.type || r.type === f.type || f.type === 'همه انواع') &&
    (!q || `${r.title} ${r.subject} ${r.topic} ${r.type} ${r.source}`.includes(q)),
  );
}

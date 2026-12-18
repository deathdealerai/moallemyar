/**
 * فهرست جست‌وجو — «بخش‌ها» و «داده‌ها».
 *
 * ایراد کاربر (درست): جست‌وجوی «امتحان» چیزی پیدا نمی‌کرد، چون فقط نام
 * دانش‌آموز/عنوان جلسه جست‌وجو می‌شد و خودِ «بخش‌ها» ایندکس نداشتند.
 * اکنون فقط بخش‌های معلم (PRD ۱٫۱) با مترادف‌هایشان ایندکس شده‌اند
 * (امتحان = آزمون = ارزشیابی) و نتیجه‌ها رتبه‌بندی می‌شوند.
 *
 * تقویت فارسی (۱۴۰۵): نیم‌فاصله/ی و ک عربی، شکل‌های محاوره‌ای و تولیدی
 * آ/ؤ/ئ/ۀ، تتول، جست‌وجوی بدون فاصله (دفترنمرات)، جمع بدون نیم‌فاصله
 * (کتابها) و غلط‌های تایپی رایج (امتحنات) همگی تحمل می‌شوند.
 */

export type SearchTarget = { screen?: string; tab?: number; params?: any };

export type PageEntry = {
  key: string;
  title: string;
  sub: string;
  icon: string;
  keywords: string[];
  target: SearchTarget;
};

/** یکسان‌سازی متن فارسی/عربی + اعداد، برای تطبیق بی‌دردسر */
export function normalizeFa(input: string): string {
  return String(input || '')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[ؤ]/g, 'و')
    .replace(/[ئ]/g, 'ی')
    .replace(/ة/g, 'ه')
    .replace(/ۀ/g, 'ه')
    .replace(/ـ/g, '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[‌\u200e\u200f\u064B-\u0652\u0670]/g, ' ')
    .replace(/[()،,:؛.\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** متن بدون فاصله — برای تطبیق «دفترنمرات» ← «دفتر نمرات» */
export function compactFa(text: string): string {
  return normalizeFa(text).replace(/ /g, '');
}

/** فقط وقتی دو واژه حداکثر یک ویرایش (درج/حذف/جایگزینی) فاصله دارند true */
function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) { i++; j++; continue; }
    edits++;
    if (edits > 1) return false;
    if (la > lb) i++;
    else if (lb > la) j++;
    else { i++; j++; }
  }
  return edits + (la - i) + (lb - j) <= 1;
}

/** سبک‌ساز سادهٔ پسوندهای متداول فارسی: کتاب‌ها/کتابهای ← کتاب */
function stemFa(word: string): string {
  return word.replace(/(های|ها|ات|ترین|تر|شان|مان|تان)$/, '');
}

/**
 * تطبیق یک توکن کاربر با متن بخش: زیررشته، بدون فاصله، ریشهٔ سبک‌سازی‌شده
 * یا غلط تایپی تک‌ویرایشی (برای واژه‌های ≥۴ حرف).
 */
function tokenMatch(text: string, word: string): boolean {
  if (text.includes(word)) return true;
  const compact = text.replace(/ /g, '');
  if (word.length >= 4 && compact.includes(word)) return true;
  const stem = stemFa(word);
  if (stem.length >= 3 && stem !== word) {
    if (text.split(' ').some((t) => t === stem || stemFa(t) === stem)) return true;
  }
  if (word.length >= 4) {
    const hay = text.split(' ').filter((t) => t.length >= 3);
    if (hay.some((t) => withinOneEdit(t, word) || withinOneEdit(stemFa(t), stem))) return true;
  }
  return false;
}

export const PAGES: PageEntry[] = [
  {
    key: 'home', title: 'خانه', sub: 'میز کار معلم: کارهای امروز، برنامهٔ روزانه و یادآورها', icon: 'home-outline',
    target: { tab: 0 },
    keywords: ['خانه', 'میز کار', 'داشبورد', 'صفحه اصلی', 'امروز', 'کارهای امروز', 'وظایف', 'یادآور'],
  },
  {
    key: 'classes', title: 'کلاس‌های من', sub: 'کلاس‌ها، دانش‌آموزان و پروندهٔ تحصیلی هوشمند', icon: 'school-outline',
    target: { tab: 1 },
    keywords: ['کلاس', 'کلاس‌ها', 'کلاس‌های من', 'دانش‌آموز', 'دانش آموز', 'پرونده دانش‌آموز', 'لیست کلاس'],
  },
  {
    key: 'edtools', title: 'ابزارهای آموزشی', sub: 'طرح درس، آزمون‌ساز، دفتر نمرات، تکالیف و برنامه‌ریزی کلاس', icon: 'construct-outline',
    target: { tab: 2 },
    keywords: ['ابزار آموزشی', 'ابزارهای آموزشی', 'تدریس', 'طرح درس', 'آزمون‌ساز', 'بانک سؤال', 'دفتر نمرات'],
  },
  {
    key: 'ai', title: 'دستیار هوشمند', sub: 'طرح درس، آزمون، تولید محتوا، نگارش و تحلیل کلاس با هوش مصنوعی', icon: 'sparkles-outline',
    target: { tab: 3 },
    keywords: ['هوش مصنوعی', 'دستیار', 'ai', 'طرح درس', 'تولید محتوا', 'آزمون‌ساز', 'پیام به والدین', 'گزارش‌نویسی'],
  },
  {
    key: 'more', title: 'بیشتر', sub: 'کتابخانه، ارتباط با والدین، برنامه‌ریز، پرونده حرفه‌ای، گزارش‌ها و تنظیمات', icon: 'apps-outline',
    target: { tab: 4 },
    keywords: ['بیشتر', 'همه بخش‌ها', 'منوی کامل', 'کتابخانه', 'پرونده حرفه‌ای', 'گزارش‌ها'],
  },
  {
    key: 'attendance', title: 'حضور و غیاب', sub: 'ثبت روزانهٔ حاضر، غایب، تأخیر، غیبت موجه و غیرموجه', icon: 'checkmark-done-outline',
    target: { screen: 'Attendance' },
    keywords: ['حضور', 'غیاب', 'حاضر', 'غایب', 'تأخیر', 'تاخیر', 'غیبت', 'غیبت موجه', 'غیبت غیرموجه', 'ثبت حضور'],
  },
  {
    key: 'gradebook', title: 'دفتر نمرات', sub: 'نمرات مستمر و پایانی، ارزشیابی توصیفی و روند پیشرفت', icon: 'document-text-outline',
    target: { screen: 'GradeBook' },
    keywords: ['نمره', 'نمرات', 'دفتر نمرات', 'ارزشیابی', 'توصیفی', 'مستمر', 'پایانی', 'میانگین', 'کارنامه'],
  },
  {
    key: 'homework', title: 'تکالیف', sub: 'تعیین تکلیف با مهلت و پیگیری تحویل دانش‌آموزان', icon: 'book-outline',
    target: { screen: 'Homework' },
    keywords: ['تکلیف', 'تکالیف', 'تمرین', 'تحویل تکلیف', 'مشق'],
  },
  {
    key: 'lessonplans', title: 'طرح درس', sub: 'طرح درس روزانه، هفتگی، سالانه و سناریوی تدریس', icon: 'school-outline',
    target: { screen: 'LessonPlans' },
    keywords: ['طرح درس', 'سناریوی تدریس', 'تدریس', 'برنامه تدریس', 'اهداف درس'],
  },
  {
    key: 'exambuilder', title: 'آزمون‌ساز و بانک سؤال', sub: 'ساخت آزمون، بانک سؤال، پاسخ‌نامه و تصحیح خودکار عینی', icon: 'help-circle-outline',
    target: { screen: 'ExamBuilder' },
    keywords: ['آزمون‌ساز', 'بانک سؤال', 'بانک سوال', 'سؤال', 'سوال', 'تستی', 'تشریحی', 'پاسخ‌نامه', 'بارم'],
  },
  {
    key: 'exams', title: 'امتحانات', sub: 'برنامه و زمان‌بندی آزمون‌های کلاس', icon: 'calendar-number-outline',
    target: { screen: 'Exams' },
    keywords: ['امتحان', 'امتحانات', 'آزمون', 'ارزشیابی', 'میان‌ترم', 'پایان ترم', 'برنامه امتحانات', 'quiz', 'exam'],
  },
  {
    key: 'teacherschedule', title: 'برنامه هفتگی', sub: 'برنامهٔ شخصی معلم برای مدرسه، کلاس، درس و دبیر', icon: 'calendar-outline',
    target: { screen: 'TeacherSchedule' },
    keywords: ['برنامه هفتگی', 'برنامهٔ هفتگی من', 'برنامه معلم', 'برنامهٔ شخصی معلم', 'زنگ‌های من', 'جدول روزهای هفته', 'مدرسه و کلاس'],
  },
  {
    key: 'calendar', title: 'تقویم آموزشی', sub: 'تقویم شمسی، رویدادها، مناسبت‌ها، تعطیلات و یادآورها', icon: 'calendar-outline',
    target: { screen: 'Calendar' },
    keywords: ['تقویم', 'تقویم شمسی', 'رویداد', 'مناسبت', 'تعطیلی', 'یادآور', 'آلارم', 'تاریخ', 'امتحانات'],
  },
  {
    key: 'planner', title: 'برنامه‌ریز شخصی', sub: 'کارهای روزانه، مهلت‌ها و وظایف تاریخ‌دار معلم', icon: 'flag-outline',
    target: { screen: 'Planner' },
    keywords: ['برنامه‌ریز', 'کارها', 'وظیفه', 'مهلت', 'تسک', 'برنامه شخصی', 'اولویت'],
  },
  {
    key: 'library', title: 'کتابخانه منابع', sub: 'کتاب درسی، راهنمای معلم، کاربرگ، نمونه سؤال و محتوای آموزشی', icon: 'library-outline',
    target: { screen: 'Library' },
    keywords: ['کتابخانه', 'منابع', 'کتاب درسی', 'راهنمای معلم', 'کاربرگ', 'نمونه سؤال', 'فیلم آموزشی', 'محتوای آموزشی'],
  },
  {
    key: 'parentcomm', title: 'ارتباط با والدین', sub: 'پیام هوشمند، اطلاعیه، دعوت جلسه و سوابق ارتباطات', icon: 'chatbubbles-outline',
    target: { screen: 'ParentComm' },
    keywords: ['والدین', 'اولیا', 'ارتباط با والدین', 'پیام به ولی', 'اطلاعیه', 'جلسه اولیا', 'بانک پیام'],
  },
  {
    key: 'sms', title: 'پیامک و قالب‌های آماده', sub: 'متن‌های آمادهٔ پیام به اولیا برای ارسال با ابزار بیرونی', icon: 'chatbox-ellipses-outline',
    target: { screen: 'Sms' },
    keywords: ['پیامک', 'پیام', 'sms', 'قالب پیام', 'متن آماده', 'اطلاع‌رسانی به اولیا'],
  },
  {
    key: 'meetings', title: 'ملاقات با والدین', sub: 'ثبت جلسات اولیا و مربیان، موضوع و یادداشت نتیجه', icon: 'people-outline',
    target: { screen: 'Meetings' },
    keywords: ['ملاقات', 'جلسه با اولیا', 'جلسه', 'والدین', 'صورت‌جلسه', 'یادداشت صوتی'],
  },
  {
    key: 'people', title: 'دانش‌آموزان', sub: 'کلاس‌ها، پروندهٔ دانش‌آموز، ورود فهرست از فایل و نمایندهٔ کلاس', icon: 'people-outline',
    target: { screen: 'People' },
    keywords: ['دانش‌آموز', 'دانش آموز', 'پرونده دانش‌آموز', 'کلاس', 'شماره اولیا', 'ورود از فایل', 'نماینده کلاس'],
  },
  {
    key: 'reports', title: 'گزارش‌ها', sub: 'عملکرد کلاس و دانش‌آموز، حضور، تکالیف و مباحث نیازمند تقویت', icon: 'analytics-outline',
    target: { screen: 'Reports' },
    keywords: ['گزارش', 'گزارش‌ها', 'تحلیل عملکرد', 'روند پیشرفت', 'افت تحصیلی', 'مباحث ضعیف', 'آمار کلاس'],
  },
  {
    key: 'profile', title: 'پروفایل معلم', sub: 'اطلاعات شخصی، مدارس، پایه‌ها و دروس تدریسی', icon: 'person-outline',
    target: { screen: 'Profile' },
    keywords: ['پروفایل', 'حساب', 'اطلاعات شخصی', 'مدارس', 'پایه تدریس', 'درس تدریسی', 'شهرستان'],
  },
  {
    key: 'growth', title: 'پرونده حرفه‌ای', sub: 'رزومه، مستندات، دوره‌های ضمن‌خدمت و آمادگی رتبه‌بندی', icon: 'trending-up-outline',
    target: { screen: 'Growth' },
    keywords: ['پرونده حرفه‌ای', 'رزومه', 'رتبه‌بندی', 'ضمن خدمت', 'گواهی', 'افتخار', 'مستندات', 'رشد شغلی'],
  },
  {
    key: 'settings', title: 'تنظیمات و پشتیبانی', sub: 'پشتیبان‌گیری، بازیابی، تم، اندازهٔ متن و سال تحصیلی', icon: 'settings-outline',
    target: { screen: 'Settings' },
    keywords: ['تنظیمات', 'پشتیبانی', 'پشتیبان', 'بکاپ', 'بازیابی', 'تم', 'اندازه متن', 'سال تحصیلی', 'حریم خصوصی', 'راهنما'],
  },
  {
    key: 'about', title: 'درباره ما', sub: 'پدیدآورندهٔ معلم‌یار، مدارک تحصیلی و راه‌های ارتباطی', icon: 'information-circle-outline',
    target: { screen: 'About' },
    keywords: ['درباره ما', 'پدیدآورنده', 'طراح', 'سازنده', 'مهدی همتی', 'حقوق', 'معرفی', 'ایمیل', 'سیویلیکا', 'اینستاگرام', 'تلگرام', 'تماس'],
  },
];

export type PageScore = { page: PageEntry; score: number; why: string };

/**
 * تطبیق فارسی‌شدهٔ «داده‌ها» برای جست‌وجوی جهانی: زیررشتهٔ نرمال‌شده،
 * بدون فاصله، چندکلمه‌ای (همهٔ کلمات) و تحمل غلط تایپی/جمع/ریشه.
 */
export function matchFields(fields: string[], query: string): boolean {
  const q = normalizeFa(query);
  if (!q) return false;
  const qc = q.replace(/ /g, '');
  const normed = fields.map(normalizeFa);
  const joined = normed.join(' ');
  if (joined.includes(q)) return true;
  if (qc.length >= 2 && joined.replace(/ /g, '').includes(qc)) return true;
  const words = q.split(' ').filter((w) => w.length >= 2);
  if (!words.length) return false;
  return words.every((w) => normed.some((f) => tokenMatch(f, w)));
}

/** رتبه‌بندی بخش‌ها برای یک عبارت */
export function matchPages(query: string, limit = 6): PageScore[] {
  const q = normalizeFa(query);
  if (q.length < 2) return [];
  const qC = q.replace(/ /g, '');
  const words = q.split(' ').filter((w) => w.length >= 2);
  const out: PageScore[] = [];
  PAGES.forEach((page) => {
    const title = normalizeFa(page.title);
    const sub = normalizeFa(page.sub);
    let score = 0;
    let why = '';
    if (title === q) { score += 240; why = 'عنوان بخش'; }
    else if (title.startsWith(q)) { score += 150; why = 'عنوان بخش'; }
    else if (title.includes(q)) { score += 110; why = 'عنوان بخش'; }
    if (sub.includes(q)) { score += 45; why = why || 'توضیح بخش'; }
    page.keywords.forEach((kwRaw) => {
      const kw = normalizeFa(kwRaw);
      if (kw === q) { score = Math.max(score + 90, 200); why = why || 'مترادف'; }
      else if (kw.startsWith(q)) { score += 70; why = why || 'مترادف'; }
      else if (kw.includes(q)) { score += 40; why = why || 'مترادف'; }
    });
    // تطبیق چندکلمه‌ای: همهٔ کلمات در عنوان/کلمات کلیدی باشند
    if (words.length > 1) {
      const hay = [title, sub, ...page.keywords.map(normalizeFa)].join(' ');
      if (words.every((w) => hay.includes(w))) { score += 50; why = why || 'چند کلمه'; }
    }
    // بدون فاصله: «دفترنمرات» ← «دفتر نمرات»
    const hayC = [title, sub, ...page.keywords.map(normalizeFa)].join(' ').replace(/ /g, '');
    if (qC.length >= 3 && hayC.includes(qC)) { score += 55; why = why || 'بدون فاصله'; }
    // تطبیق هوشمند: ریشه/جمع/غلط تایپی برای همهٔ کلمات عبارت
    if (words.length >= 1) {
      const hay = [title, sub, ...page.keywords.map(normalizeFa)].join(' ');
      if (words.every((w) => tokenMatch(hay, w))) { score += 35; why = why || 'تطبیق هوشمند'; }
    }
    if (score > 0) out.push({ page, score, why });
  });
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

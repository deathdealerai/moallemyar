/**
 * فهرست جست‌وجو — «بخش‌ها» و «داده‌ها».
 *
 * ایراد کاربر (درست): جست‌وجوی «امتحان» چیزی پیدا نمی‌کرد، چون فقط نام
 * دانش‌آموز/عنوان جلسه جست‌وجو می‌شد و خودِ «بخش‌ها» ایندکس نداشتند.
 * اکنون فقط بخش‌های معلم (PRD ۱٫۱) با مترادف‌هایشان ایندکس شده‌اند
 * (امتحان = آزمون = ارزشیابی) و نتیجه‌ها رتبه‌بندی می‌شوند.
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
    .replace(/ة/g, 'ه')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[‌\u200e\u200f\u064B-\u0652\u0670]/g, ' ')
    .replace(/[()،,:؛.\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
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
    key: 'edtools', title: 'ابزارهای آموزشی', sub: 'طرح درس، آزمون‌ساز، دفتر نمرات، تکالیف و برنامهٔ کلاسی', icon: 'construct-outline',
    target: { tab: 2 },
    keywords: ['ابزار آموزشی', 'ابزارهای آموزشی', 'تدریس', 'طرح درس', 'آزمون‌ساز', 'بانک سؤال', 'دفتر نمرات'],
  },
  {
    key: 'ai', title: 'دستیار هوشمند', sub: 'طرح درس، آزمون، تولید محتوا، نگارش و تحلیل کلاس با هوش مصنوعی', icon: 'sparkles-outline',
    target: { tab: 3 },
    keywords: ['هوش مصنوعی', 'دستیار', 'ai', 'طرح درس', 'تولید محتوا', 'آزمون‌ساز', 'پیام به والدین', 'گزارش‌نویسی'],
  },
  {
    key: 'more', title: 'بیشتر', sub: 'کتابخانه، ارتباط با والدین، برنامه‌ریز، پرونده حرفه‌ای، بایگانی، گزارش‌ها و تنظیمات', icon: 'apps-outline',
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
    key: 'schedule', title: 'برنامهٔ کلاسی', sub: 'جدول هفتگی کلاس‌ها، درس و زنگ', icon: 'calendar-number-outline',
    target: { screen: 'Schedule' },
    keywords: ['برنامه کلاسی', 'برنامه هفتگی', 'جدول هفتگی', 'زنگ', 'ساعت کلاس', 'تدریس'],
  },
  {
    key: 'teacherschedule', title: 'برنامهٔ هفتگی من (معلم)', sub: 'برنامهٔ شخصی معلم برای مدرسه، کلاس، درس و دبیر؛ مستقل از جدول کلاس‌های نمای مدیر', icon: 'calendar-outline',
    target: { screen: 'TeacherSchedule' },
    keywords: ['برنامهٔ هفتگی من', 'برنامه معلم', 'برنامهٔ شخصی معلم', 'زنگ‌های من', 'جدول روزهای هفته', 'مدرسه و کلاس'],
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
    key: 'documents', title: 'بایگانی اسناد', sub: 'اسناد شخصی و آموزشی و فایل‌های معلم', icon: 'folder-open-outline',
    target: { screen: 'Documents' },
    keywords: ['بایگانی', 'اسناد', 'سند', 'فایل', 'پرونده', 'مدرک', 'پیوست', 'ذخیره'],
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

/** رتبه‌بندی بخش‌ها برای یک عبارت */
export function matchPages(query: string, limit = 6): PageScore[] {
  const q = normalizeFa(query);
  if (q.length < 2) return [];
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
    if (score > 0) out.push({ page, score, why });
  });
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

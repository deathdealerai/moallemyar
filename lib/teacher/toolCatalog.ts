/**
 * معلم‌یار — کاتالوگ ابزارهای دستیار هوشمند (A تا F)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * دادهٔ خالص و بدون وابستگی: صفحهٔ شروع فقط ۴ ابزار اصلی را نشان می‌دهد و
 * «همهٔ ابزارها» کشوی شش‌دسته‌ای است. هر آیتم یک پرامپت قالبی قابل‌ویرایش
 * دارد (ضربه = پرکردن کامپونر، نه ارسال خودکار). ابزارهای E و F تا فازهای
 * ۵ و ۶ با نشان «به‌زودی» نمایش داده می‌شوند تا دکمهٔ بی‌کارکرد ساخته نشود.
 */

export type ToolPhase = 2 | 5 | 6;

export type ToolItem = {
  id: string;
  /** نام آیکون Ionicons */
  icon: string;
  title: string;
  desc: string;
  template: string;
  phase: ToolPhase;
};

export type ToolCategoryId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export type ToolCategory = {
  id: ToolCategoryId;
  title: string;
  icon: string;
  items: ToolItem[];
};

/** ۴ ابزار اصلی صفحهٔ شروع (۲×۲ در موبایل) */
export const MAIN_TOOLS: ToolItem[] = [
  {
    id: 'a-lesson-plan',
    icon: 'document-text-outline',
    title: 'طراحی طرح درس',
    desc: 'اهداف، مراحل تدریس و فعالیت گروهی',
    template:
      'یک طرح درس کامل بنویس با این بخش‌ها: اهداف یادگیری، مفاهیم کلیدی، مراحل تدریس گام‌به‌گام، یک فعالیت گروهی ۱۵ دقیقه‌ای و ارزشیابی پایان درس. درس و پایه را خودت از حرفم حدس بزن و اگر نامعلوم بود چند گزینه پیشنهاد بده.',
    phase: 2,
  },
  {
    id: 'b-exam',
    icon: 'create-outline',
    title: 'ساخت آزمون',
    desc: 'سؤال، سطح، پاسخ‌نامه و بارم',
    template:
      'یک آزمون کوتاه چهارگزینه‌ای با پاسخ‌نامه و بارم هر سؤال طراحی کن؛ سؤال‌ها سه سطحی باشند (یادگیری، تفکر، حل مسئله) و در پایان بازخورد کوتاهی برای دانش‌آموز بنویس.',
    phase: 2,
  },
  {
    id: 'c-worksheet',
    icon: 'grid-outline',
    title: 'تولید کاربرگ',
    desc: 'تمرین، فلش‌کارت و قالب A4',
    template:
      'یک کاربرگ تمرینی با فضای پاسخ دانش‌آموز، جدول‌های مرتب و قالب چاپ A4 طراحی کن؛ شامل دو بخش تمرین و یک بخش فعالیت خلاقانه باشد.',
    phase: 2,
  },
  {
    id: 'd-letter',
    icon: 'mail-outline',
    title: 'نگارش نامه اداری',
    desc: 'نامه، گزارش و اطلاعیه رسمی',
    template:
      'یک نامهٔ اداری رسمی با سربرگ، مقدمهٔ محترمانه، بدنهٔ شماره‌دار و جمع‌بندی/امضا بنویس؛ لحن رسمی و کوتاه باشد.',
    phase: 2,
  },
];

export const TOOL_CATEGORIES: ToolCategory[] = [
  {
    id: 'A',
    title: 'طراحی آموزشی',
    icon: 'school-outline',
    items: [
      MAIN_TOOLS[0],
      {
        id: 'a-scenario',
        icon: 'people-outline',
        title: 'سناریوی درس',
        desc: 'روایت قدم‌به‌قدم ورود به درس',
        template: 'یک سناریوی روایی برای ورود به درس بنویس: یک موقعیت واقعی از زندگی دانش‌آموز که کنجکاوی‌اش را برانگیزد و در انتها به هدف درس گره بخورد.',
        phase: 2,
      },
      {
        id: 'a-objectives',
        icon: 'checkmark-done-outline',
        title: 'اهداف یادگیری',
        desc: 'رفتاری و قابل‌سنجش',
        template: 'اهداف یادگیری رفتاری و قابل‌سنجش برای این درس بنویس (حداقل ۴ هدف با فعل مشاهده‌پذیر و شرط موفقیت).',
        phase: 2,
      },
      {
        id: 'a-group-activity',
        icon: 'people-circle-outline',
        title: 'فعالیت گروهی',
        desc: 'تقسیم نقش، زمان و ارزشیابی',
        template: 'یک فعالیت گروهی ۱۵ دقیقه‌ای با تقسیم نقش اعضا، برگهٔ کار گروهی و روش ارزشیابی محصول گروهی طراحی کن.',
        phase: 2,
      },
      {
        id: 'a-game',
        icon: 'game-controller-outline',
        title: 'بازی آموزشی',
        desc: 'مرور مفاهیم به‌صورت بازی',
        template: 'یک بازی آموزشی کوتاه برای مرور مفاهیم این درس با قوانین ساده، تجهیزات کم و هیجان رقابتی سالم طراحی کن.',
        phase: 2,
      },
      {
        id: 'a-method',
        icon: 'bulb-outline',
        title: 'روش تدریس',
        desc: 'پیشنهاد روش متناسب با مبحث',
        template: 'بهترین روش تدریس برای این مبحث را با یک برنامهٔ جایگزین برای کلاس کم‌تعامل پیشنهاد بده و دلیل هر انتخاب را بنویس.',
        phase: 2,
      },
    ],
  },
  {
    id: 'B',
    title: 'ارزشیابی',
    icon: 'clipboard-outline',
    items: [
      MAIN_TOOLS[1],
      {
        id: 'b-answer-key',
        icon: 'key-outline',
        title: 'پاسخ‌نامهٔ تشریحی',
        desc: 'پاسخ کامل با نکتهٔ آموزشی',
        template: 'برای سؤال‌هایی که می‌فرستم پاسخ‌نامهٔ تشریحی بنویس؛ کنار هر پاسخ یک نکتهٔ آموزشی و خطای رایج دانش‌آموزان را هم اضافه کن.',
        phase: 2,
      },
      {
        id: 'b-levels',
        icon: 'options-outline',
        title: 'سؤال سه‌سطحی',
        desc: 'یادگیری، تفکر، حل مسئله',
        template: 'شش سؤال چهارگزینه‌ای در سه سطح (یادگیری، تفکر، حل مسئله) با بارم و پاسخ‌نامه برای این درس بنویس.',
        phase: 2,
      },
      {
        id: 'b-feedback',
        icon: 'chatbubble-ellipses-outline',
        title: 'بازخورد ارزشیابی',
        desc: 'پیام توصیفی برای دانش‌آموز',
        template: 'یک بازخورد توصیفی و انگیزشی برای دانش‌آموزی که نمرهٔ … را گرفته بنویس: نقاط قوت، یک گام بهبود و یک تکلیف جبرانی کوتاه.',
        phase: 2,
      },
      {
        id: 'b-rubric',
        icon: 'table-outline',
        title: 'جدول ارزشیابی (ملاک)',
        desc: 'ملاک‌های کمی و کیفی',
        template: 'یک جدول ملاک (روبریک) برای ارزشیابی این تکلیف با ۴ سطح کیفیت، شرح معیار هر سطح و بارم نسبی بنویس.',
        phase: 2,
      },
      {
        id: 'b-analysis',
        icon: 'analytics-outline',
        title: 'تحلیل سؤال',
        desc: 'دشواری، اشتباه رایج، اصلاح',
        template: 'این سؤال‌ها را تحلیل کن: سطح دشواری هر کدام، اشتباه رایج دانش‌آموزان، و اگر سؤال مبهم یا نقص دارد نسخهٔ اصلاح‌شده‌اش را بنویس.',
        phase: 2,
      },
    ],
  },
  {
    id: 'C',
    title: 'تولید محتوا',
    icon: 'documents-outline',
    items: [
      MAIN_TOOLS[2],
      {
        id: 'c-flashcards',
        icon: 'copy-outline',
        title: 'فلش‌کارت',
        desc: 'پشت و روی کارت‌ها',
        template: '۱۲ فلش‌کارت برای مرور سریع این مفاهیم بساز؛ روی کارت سؤال و پشت کارت پاسخ کوتاه باشد، در قالب جدول.',
        phase: 2,
      },
      {
        id: 'c-story',
        icon: 'book-outline',
        title: 'داستان آموزشی',
        desc: 'روایت کوتاه برای تدریس',
        template: 'یک داستان کوتاه و سرگرم‌کننده بنویس که مفهوم اصلی این درس را در دل روایت منتقل کند؛ پایان‌بندی‌اش به یک پرسش فکری گره بخورد.',
        phase: 2,
      },
      {
        id: 'c-practice',
        icon: 'pencil-outline',
        title: 'تمرین و کار در کلاس',
        desc: 'تمرین‌های پلکانی',
        template: 'یک بستهٔ تمرین پلکانی (۸ سؤال از آسان به دشوار) با فضای پاسخ و کلید تصحیح برای کار در کلاس طراحی کن.',
        phase: 2,
      },
      {
        id: 'c-a4',
        icon: 'reader-outline',
        title: 'برگهٔ A4 چاپی',
        desc: 'صفحهٔ مرتب برای چاپ',
        template: 'محتوای زیر را در قالب یک برگهٔ A4 مرتب با سربرگ مدرسه، فونت خوانا و جای امضا و نمره بازنویسی کن:',
        phase: 2,
      },
    ],
  },
  {
    id: 'D',
    title: 'امور اداری',
    icon: 'briefcase-outline',
    items: [
      MAIN_TOOLS[3],
      {
        id: 'd-report',
        icon: 'document-outline',
        title: 'گزارش',
        desc: 'گزارش رسمی کوتاه و شفاف',
        template: 'یک گزارش رسمی کوتاه با بخش‌های زمینه، اقدام‌ها، نتایج و پیشنهاد بنویس؛ لحن بی‌طرف و شماره‌گذاری شده باشد.',
        phase: 2,
      },
      {
        id: 'd-minutes',
        icon: 'list-outline',
        title: 'صورت‌جلسه',
        desc: 'حاضرین، دستور، مصوبات',
        template: 'یک صورت‌جلسهٔ نمونه با محورهای حاضران، دستور جلسه، مباحث و مصوبات (با مسئول و مهلت اجرا) بنویس.',
        phase: 2,
      },
      {
        id: 'd-notice',
        icon: 'megaphone-outline',
        title: 'اطلاعیه',
        desc: 'کوتاه، شفاف، رسمی',
        template: 'یک اطلاعیهٔ کوتاه و خوانا برای اولیا بنویس: موضوع، زمان، مکان و اقدام لازم؛ در ۵ خط تمام شود.',
        phase: 2,
      },
      {
        id: 'd-proposal',
        icon: 'chatbox-ellipses-outline',
        title: 'پیشنهاد اداری',
        desc: 'طرح ایده با توجیه',
        template: 'یک پیشنهاد اداری کوتاه با ساختار «موضوع، شرح وضعیت، پیشنهاد، انتظار از مدیریت» بنویس.',
        phase: 2,
      },
    ],
  },
  {
    id: 'E',
    title: 'تحلیل کلاس',
    icon: 'analytics-outline',
    items: [
      {
        id: 'e-attendance',
        icon: 'calendar-outline',
        title: 'تحلیل حضور و غیاب',
        desc: 'الگوی غیبت و پیشنهاد',
        template: 'روی داده‌های حضور و غیابی که می‌فرستم تحلیل کن: الگوی غیبت، دانش‌آموزان در معرض خطر و ۳ پیشنهاد عملی.',
        phase: 5,
      },
      {
        id: 'e-trend',
        icon: 'trending-up-outline',
        title: 'روند نمرات',
        desc: 'رشد، رکود، پراکندگی',
        template: 'روند نمرات این کلاس را تحلیل کن: رشد هر گروه، نمرات پرت، و توصیهٔ گروه‌بندی مجدد برای کلاس بعد.',
        phase: 5,
      },
      {
        id: 'e-needs',
        icon: 'help-circle-outline',
        title: 'نیاز یادگیری',
        desc: 'شناسایی شکاف‌های آموزشی',
        template: 'با این کارنامه/نتایج، شکاف‌های یادگیری دانش‌آموزان را دسته‌بندی کن و برای هر دسته یک فعالیت جبرانی کوتاه پیشنهاد بده.',
        phase: 5,
      },
      {
        id: 'e-class-report',
        icon: 'pie-chart-outline',
        title: 'گزارش کلاس',
        desc: 'جمع‌بندی وضعیت تحصیلی',
        template: 'از این داده‌ها یک گزارش جمع‌بندی کلاس بنویس: تصویر کلی، نقاط قوت جمعی، ۳ اولویت بهبود و برنامهٔ دو هفتهٔ آینده.',
        phase: 5,
      },
    ],
  },
  {
    id: 'F',
    title: 'اسناد و فایل',
    icon: 'folder-open-outline',
    items: [
      {
        id: 'f-summarize',
        icon: 'reader-circle-outline',
        title: 'خلاصهٔ سند',
        desc: 'خلاصهٔ خوانا و ساختاریافته',
        template: 'متن سندی که می‌فرستم را در ۵ بند خلاصه کن؛ بند پایانی «نکات کلیدی برای کلاس» باشد.',
        phase: 6,
      },
      {
        id: 'f-extract',
        icon: 'download-outline',
        title: 'استخراج اطلاعات',
        desc: 'جدول و نکات از دل سند',
        template: 'از متن سند زیر فقط اطلاعات ساختاریافته (تاریخ‌ها، اعداد، اسامی، مصوبات) را در قالب جدول استخراج کن:',
        phase: 6,
      },
      {
        id: 'f-qa',
        icon: 'chatbubbles-outline',
        title: 'پاسخ‌گویی به سند',
        desc: 'سؤال را از متن بپرس',
        template: 'بر اساس متن سند زیر به پرسش‌هایم پاسخ بده و اگر پاسخ در سند نیست صادقانه بگو «در سند نیامده»:',
        phase: 6,
      },
      {
        id: 'f-pdf',
        icon: 'attach-outline',
        title: 'تحلیل PDF',
        desc: 'متن PDF به تحلیل',
        template: 'متن PDF زیر را بخوان؛ خلاصهٔ ساختاریافته، نکات کلیدی و پاسخ پرسش‌هایم را از دل همان متن استخراج کن:',
        phase: 6,
      },
    ],
  },
];

/** آیا ابزار در فاز فعلی (۲) قابل استفاده است؟ */
export function isToolReady(item: ToolItem): boolean {
  return item.phase <= 2;
}

export function toolById(id: string): ToolItem | null {
  for (const c of TOOL_CATEGORIES) {
    const hit = c.items.find((i) => i.id === id);
    if (hit) return hit;
  }
  return null;
}

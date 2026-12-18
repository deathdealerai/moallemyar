/**
 * معلم‌یار — «ادامهٔ پیشنهادی» زیر پاسخ‌های دستیار
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * تابع خالص و آفلاین: بدون فراخوانی مدل، از روی محتوای پاسخ ۲ تا ۳ چیپ
 * «ادامه» می‌سازد. ضربه روی چیپ فقط متن را در کامپونر می‌گذارد (ارسال با
 * تأیید خودِ معلم) تا هزینهٔ ناخواسته یا تغییر ناخواسته پیش نیاید.
 */

const GENERIC = ['خلاصه‌تر کن', 'به زبان ساده‌تر بازنویسی کن', 'ایده‌های بیشتری بده'];

const LESSON = [
  'برای همین طرح، کاربرگ مرتبط بساز',
  'یک فعالیت گروهی ۱۵ دقیقه‌ای اضافه کن',
  'ارزشیابی پایان درس طراحی کن',
];

const QUIZ = [
  'پاسخ‌نامهٔ تشریحی بنویس',
  'این آزمون را برای سطح آسان‌تر تنظیم کن',
  'دو سؤال دشوارتر اضافه کن',
];

const WRITING = [
  'رسمی‌تر و کوتاه‌ترش کن',
  'نسخهٔ دوستانه‌تر بنویس',
  'نکات کلیدی را جداگه‌دار کن',
];

/** تشخیص دستهٔ محتوا از روی پرامپت/پاسخ — فقط برای انتخاب مجموعهٔ چیپ‌ها */
function bucketOf(text: string): 'lesson' | 'quiz' | 'writing' | 'generic' {
  const t = `${text}`;
  if (/طرح درس|برنامهٔ تدریس|سناریو|درس‌نامه|اهداف یادگیری|فعالیت گروهی|ارزشیابی پایان/.test(t)) return 'lesson';
  if (/آزمون|امتحان|سؤال|سوال|تستی|چهارگزینه|پاسخ‌نامه|بارم/.test(t)) return 'quiz';
  if (/نامه|گزارش|صورت‌جلسه|اطلاعیه|پیشنهاد اداری|اولیا/.test(t)) return 'writing';
  return 'generic';
}

/**
 * ۳ پیشنهاد ادامه برای آخرین پاسخ متنی دستیار.
 * برای پاسخ‌های خیلی کوتاه (کمتر از ۲۰ نویسه) چیپی ساخته نمی‌شود.
 */
export function followUpsFor(replyText: string, prompt?: string): string[] {
  const reply = (replyText || '').trim();
  if (reply.length < 20) return [];
  const bucket = bucketOf(`${prompt || ''} ${reply.slice(0, 400)}`);
  const set = bucket === 'lesson' ? LESSON : bucket === 'quiz' ? QUIZ : bucket === 'writing' ? WRITING : GENERIC;
  const out: string[] = [];
  for (const s of set) {
    if (s && !out.includes(s)) out.push(s);
    if (out.length === 3) return out;
  }
  for (const g of GENERIC) {
    if (!out.includes(g)) out.push(g);
    if (out.length === 3) break;
  }
  return out;
}

/**
 * معلم‌یار — دستیار هوشمند معلم
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/* ------------------------------------------------------------------ *
 * دستیار هوشمند آفلاین (قالب‌های هوشمند محلی) — نسخهٔ ۰٫۲٫۰
 * خروجی‌ها «پیش‌نویس آمادهٔ ویرایش» هستند و معلم باید آن‌ها را
 * بازبینی و تأیید کند. اتصال به مدل هوش مصنوعی بیرونی در لایهٔ
 * شبکه، پشت همین قرارداد (generateTeacherAI) اضافه می‌شود تا
 * هیچ صفحه‌ای تغییر نکند. اطلاعات هویتی/تحصیلی دانش‌آموز هرگز
 * برای آموزش مدل عمومی فرستاده نمی‌شود.
 * ------------------------------------------------------------------ */
import { ALL_GRADES, SUBJECTS_BY_STAGE, defaultGradeKind } from './taxonomy';

export type AiMode = 'auto' | 'lesson' | 'content' | 'quiz' | 'writing' | 'parent' | 'analysis';

export const AI_MODES: { key: Exclude<AiMode, 'auto'>; label: string; icon: string; hint: string }[] = [
  { key: 'lesson', label: 'طراحی تدریس', icon: 'school-outline', hint: 'طرح درس روزانه/سالانه و سناریوی تدریس' },
  { key: 'content', label: 'تولید محتوا', icon: 'create-outline', hint: 'جزوه، کاربرگ، پوستر و محتوای کمک‌آموزشی' },
  { key: 'quiz', label: 'ارزشیابی و آزمون', icon: 'help-circle-outline', hint: 'آزمون، بانک سؤال، پاسخ‌نامه و بارم‌بندی' },
  { key: 'writing', label: 'نگارش', icon: 'document-text-outline', hint: 'گزارش عملکرد، صورت‌جلسه، تقدیرنامه و مکاتبات' },
  { key: 'parent', label: 'ارتباط با والدین', icon: 'chatbubbles-outline', hint: 'پیام محترمانه و حرفه‌ای به ولی دانش‌آموز' },
  { key: 'analysis', label: 'تحلیل تربیتی و کلاس', icon: 'analytics-outline', hint: 'پیشنهاد راهکار مدیریت کلاس و تحلیل مباحث دشوار' },
];

export type AiContext = { grade?: string; subject?: string; studentName?: string; className?: string };

export type AiTone = 'positive' | 'absence' | 'homework' | 'decline' | 'neutral';

export type AiWritingKind = 'letter' | 'report' | 'minutes' | 'commend' | 'research';

export type AiContentKind = 'notes' | 'worksheet' | 'poster' | 'slides' | 'script';

export type AiQuizKind = 'mixed' | 'multiple' | 'truefalse' | 'descriptive';

export type AiAnalysisKind = 'behavior' | 'motivation' | 'decline' | 'conflict' | 'exam' | 'general';

/** برداشت‌های دستیار از متن درخواست — برای نمایش «چه چیزی فهمیدم» به معلم */
export type AiMeta = {
  topic: string;
  grade?: string;
  subject?: string;
  count?: number;
  minutes?: number;
  tone: AiTone;
  writingKind: AiWritingKind;
  contentKind: AiContentKind;
  quizKind: AiQuizKind;
  analysisKind: AiAnalysisKind;
  scenario: boolean;
};

export type AiResult = {
  title: string;
  body: string;
  mode: Exclude<AiMode, 'auto'>;
  needsReview: boolean;
  meta: AiMeta;
};

/* ---------------- درک متن: نرمال‌سازی و اعداد ---------------- */

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** ارقام فارسی/عربی → لاتین؛ بدون تغییر در toEn سراسری */
export function normDigits(input: string): string {
  return (input || '')
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}

const WORD_NUM: Record<string, number> = {
  یک: 1, دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6, هفت: 7, هشت: 8, نه: 9, ده: 10,
  یازده: 11, دوازده: 12, سیزده: 13, چهارده: 14, پانزده: 15, شانزده: 16, هفده: 17, هجده: 18, نوزده: 19, بیست: 20, سی: 30,
};
const WORD_NUM_RE = /(یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|یازده|دوازده|سیزده|چهارده|پانزده|شانزده|هفده|هجده|نوزده|بیست|سی|ده)\s*(?:سؤال|سوال|پرسش)/;

/** تعداد سؤال: فقط عددِ چسبیده به «سؤال/سوال/پرسش» — نه عدد پایه یا درس */
export const countFrom = (text: string, fallback: number): number => {
  const t = normDigits(text);
  let n: number | undefined;
  const adj = t.match(/(\d{1,2})\s*(?:سؤال|سوال|پرسش)/) || t.match(/(?:سؤال|سوال|پرسش)\s*(?:شماره)?\s*(\d{1,2})/);
  if (adj) n = parseInt(adj[1], 10);
  if (n == null) {
    const w = t.match(WORD_NUM_RE);
    if (w) n = WORD_NUM[w[1]];
  }
  if (n == null) n = fallback;
  return Math.min(30, Math.max(1, n || fallback));
};

const minutesFrom = (text: string): number | undefined => {
  const m = normDigits(text).match(/(\d{1,3})\s*(?:دقیقه)/);
  return m ? Math.min(240, Math.max(5, parseInt(m[1], 10))) : undefined;
};

/* ---------------- درک متن: پایه، درس، موضوع ---------------- */

const stripZwnj = (s: string) => s.replace(/\u200c/g, ' ');

const isFaLetter = (ch: string) => !!ch && /[آ-ی]/.test(ch);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** آیا «word» به‌صورت یک واژهٔ مستقل در t هست؟ (مرز کلمه برای حروف فارسی) */
function hasWord(t: string, word: string): boolean {
  let i = t.indexOf(word);
  while (i >= 0) {
    const before = t[i - 1] || '';
    const after = t[i + word.length] || '';
    if (!isFaLetter(before) && !isFaLetter(after)) return true;
    i = t.indexOf(word, i + 1);
  }
  return false;
}

/** حذف یک واژه (با مرز کلمه) از متن — برای تخلیهٔ موضوع از پایه/درس */
function removeWord(t: string, word: string): string {
  let out = t;
  let i = out.indexOf(word);
  while (i >= 0) {
    const before = out[i - 1] || '';
    const after = out[i + word.length] || '';
    if (!isFaLetter(before) && !isFaLetter(after)) {
      out = out.slice(0, i) + ' ' + out.slice(i + word.length);
      i = out.indexOf(word, i + 1);
    } else {
      i = out.indexOf(word, i + 1);
    }
  }
  return out;
}

const SUBJECT_ALIASES: Record<string, string> = {
  'علوم': 'علوم تجربی', 'اجتماعی': 'مطالعات اجتماعی', 'انگلیسی': 'زبان انگلیسی',
  'معارف': 'پیام‌های آسمان', 'کار و فن': 'کار و فناوری',
};

const ALL_SUBJECTS: string[] = Array.from(new Set(Object.values(SUBJECTS_BY_STAGE).flat()));

function gradeFrom(text: string): string | undefined {
  const t = stripZwnj(normDigits(text));
  for (const g of ALL_GRADES) {
    if (new RegExp(`(?:پایه|کلاس|مقطع)[\\s\\u0654\\u0655\\u200c]*${esc(g)}(?![آ-ی])`).test(t)) return g;
    if (hasWord(t, g) && new RegExp(`${esc(g)}\\s*(?:ابتدایی|متوسطه)`).test(t)) return g;
  }
  return undefined;
}

function subjectFrom(text: string): string | undefined {
  const t = stripZwnj(normDigits(text));
  let best: string | undefined;
  for (const s of [...ALL_SUBJECTS, ...Object.keys(SUBJECT_ALIASES)].sort((a, b) => b.length - a.length)) {
    if (hasWord(t, s)) {
      if (ALL_SUBJECTS.includes(s)) return s;
      best = best || SUBJECT_ALIASES[s];
    }
  }
  return best;
}

const TOPIC_PATTERNS = [
  /دربارهٔ?\s+([^،.!؟\n]{2,50})/,
  /موضوع\s+([^،.!؟\n]{2,50})/,
  /بخش\s+([^،.!؟\n]{2,50})/,
  /فصل\s+([^،.!؟\n]{2,50})/,
  /درس\s+((?:[آ-ی]{2,12}\s*){1,3})/,
];

const ORDINALS = /^(اول|دوم|سوم|چهارم|پنجم|ششم|هفتم|هشتم|نهم|دهم|یازدهم|دوازدهم)\s+/;

function topicFrom(text: string, grade?: string, subject?: string): string {
  for (const re of TOPIC_PATTERNS) {
    const m = text.match(re);
    if (!m) continue;
    let t = m[1]
      .split(/پایه|کلاس/)[0]
      .replace(/\s*\d{1,3}\s*دقیقه.*/, '')
      .replace(/\s+(طراحی کن|آماده کن|بساز|بنویس|بده|بگو|کن|بگیر|بیاور)$/, '')
      .replace(/\s+(را|در|برای|به|از|با|تا)$/, '')
      .replace(ORDINALS, '')
      .trim();
    if (grade) t = removeWord(t, grade);
    if (subject) t = removeWord(t, subject);
    t = t.replace(/\s+/g, ' ').trim();
    if (t.length >= 2) return t.slice(0, 60);
  }
  return '';
}

/* ---------------- درک متن: نیت‌های ریز ---------------- */

const TONE_RULES: [AiTone, RegExp][] = [
  ['positive', /(تشویق|تقدیر|موفقیت|قبولی|نمرهٔ?\s*خوب|پیشرفت|خوشحال|تبریک|افتخا)/],
  ['absence', /(غیبت|غیب|تأخیر|تاخیر|دیر\s*آمدن|حضور و غیاب|حضور\s*و\s*غیاب)/],
  ['decline', /(افت|نمرهٔ?\s*پایین|ضعیف|مردود|افتادگی|افت\s*تحصیلی)/],
  ['homework', /(تکلیف|کوتاهی|انجام\s*ندادن|پشت\s*دفتر)/],
];

function toneFrom(text: string): AiTone {
  for (const [tone, re] of TONE_RULES) if (re.test(text)) return tone;
  return 'neutral';
}

function writingKindFrom(text: string): AiWritingKind {
  if (/(صورت‌جلسه|صورتجلسه)/.test(text)) return 'minutes';
  if (/(تقدیرنامه|تشویق‌نامه)/.test(text)) return 'commend';
  if (/(اقدام‌پژوهی|پژوهش|تحقیق)/.test(text)) return 'research';
  if (/(گزارش|کارنامه|شرح عملکرد|عملکرد)/.test(text)) return 'report';
  return 'letter';
}

function contentKindFrom(text: string): AiContentKind {
  if (/(کاربرگ|تمرین|فعالیت)/.test(text)) return 'worksheet';
  if (/(پوستر|اینفوگرافیک|بنر)/.test(text)) return 'poster';
  if (/(پاورپوینت|اسلاید|ارائه)/.test(text)) return 'slides';
  if (/(فیلم‌نامه|فیلم نامه|کلیپ|نماهنگ)/.test(text)) return 'script';
  return 'notes';
}

function quizKindFrom(text: string): AiQuizKind {
  if (/(چهارگزینه|تستی|4گزینه|۴گزینه|چهار\s*گزینه)/.test(text)) return 'multiple';
  if (/(درست[‌\s]?و[‌\s]?نادرست|صحیح و غلط|درست و غلط|درستی\s*و\s*نادرستی)/.test(text)) return 'truefalse';
  if (/(تشریحی|توضیحی|بلند)/.test(text)) return 'descriptive';
  return 'mixed';
}

function analysisKindFrom(text: string): AiAnalysisKind {
  if (/(بی‌انضباطی|بی انضباطی|شیطنت|بی‌نظمی|بی نظمی|آشوب|بی‌نظم)/.test(text)) return 'behavior';
  if (/(کم‌انگیزه|کم انگیزه|کم‌انگیزگی|بی‌توجه|بی توجه|تمرکز|حواس|کاهل)/.test(text)) return 'motivation';
  if (/(افت|نمرهٔ?\s*پایین|ضعیف|مردود|یادگیری ضعیف)/.test(text)) return 'decline';
  if (/(تعارض|درگیری|دعوا|رابطهٔ\s*خراب)/.test(text)) return 'conflict';
  if (/(آزمون|میانگین|نمرات|تحلیل کلاس|مباحث دشوار)/.test(text)) return 'exam';
  return 'general';
}

/** برداشت ساختاریافته از درخواست معلم (پایه/درس/موضوع/تعداد/زمان/لحن) */
export function parseRequest(text: string, ctx: AiContext = {}): AiMeta {
  const t = text || '';
  const grade = gradeFrom(t) || ctx.grade;
  const subject = subjectFrom(t) || ctx.subject;
  return {
    topic: topicFrom(t, grade, subject),
    grade,
    subject,
    minutes: minutesFrom(t),
    tone: toneFrom(t),
    writingKind: writingKindFrom(t),
    contentKind: contentKindFrom(t),
    quizKind: quizKindFrom(t),
    analysisKind: analysisKindFrom(t),
    scenario: /(سناریو|گفت‌وگو|دیالوگ|نقش\s*بازی)/.test(t),
  };
}

const TONE_LABEL: Record<AiTone, string> = {
  positive: 'تشویقی', absence: 'حضور و غیاب', homework: 'تکالیف', decline: 'افت تحصیلی', neutral: 'عمومی',
};

/** برچسب‌های «دستیار چه فهمید» برای نمایش چیپ در صفحهٔ دستیار */
export function describeMeta(meta: AiMeta): string[] {
  const chips: string[] = [];
  if (meta.topic) chips.push(`موضوع: ${meta.topic}`);
  if (meta.grade) chips.push(`پایهٔ ${meta.grade}`);
  if (meta.subject) chips.push(meta.subject);
  if (meta.count) chips.push(`${meta.count} سؤال`);
  if (meta.minutes) chips.push(`${meta.minutes} دقیقه`);
  chips.push(`لحن: ${TONE_LABEL[meta.tone]}`);
  return chips;
}

/** تشخیص خودکار نیت از روی متن درخواست معلم (مثل فرمان صوتی) */
export function detectMode(text: string): Exclude<AiMode, 'auto'> {
  const t = text || '';
  if (/(ولی|والدین|پدر|مادر|سرپرست|خانواده)/.test(t) && /(پیام|اطلاع|خبر|تکلیف|کوتاهی|غیبت|غیب|تأخیر|تاخیر|تشویق|تقدیر|موفقیت|پیشرفت|گزارش|بگو|اعلام)/.test(t)) return 'parent';
  if (/(آزمون|سؤال|سوال|امتحان|کوئیز|کوییز|آزمونک|پرسش)/.test(t)) return 'quiz';
  if (/(طرح درس|تدریس|سناریو|روش تدریس|فعالیت گروهی|بازی آموزشی|برنامهٔ درسی|سرفصل)/.test(t)) return 'lesson';
  if (/(گزارش|صورت‌جلسه|صورتجلسه|تقدیرنامه|تشویق‌نامه|مکاتبه|اقدام‌پژوهی|نامه|کارنامه)/.test(t)) return 'writing';
  if (/(بی‌انضباطی|بی انضباطی|بی‌توجهی|بی توجهی|کم‌انگیزه|کم انگیزه|کم‌انگیزگی|تعارض|درگیری|دعوا|مدیریت کلاس|افت تحصیلی|تمرکز|اضطراب|استرس|تحلیل|میانگین)/.test(t)) return 'analysis';
  if (/(جزوه|کاربرگ|پوستر|اینفوگرافیک|پاورپوینت|محتوا|فیلم‌نامه|فیلم نامه|فلش‌کارت|جمع‌بندی|اسلاید|کلیپ)/.test(t)) return 'content';
  return 'lesson';
}

const head = (title: string, ctx: AiContext, meta?: AiMeta) =>
  `${title}${meta?.topic ? ` — ${meta.topic}` : ''}${ctx.grade || meta?.grade ? ` — پایهٔ ${ctx.grade || meta?.grade}` : ''}${ctx.subject || meta?.subject ? ` • ${ctx.subject || meta?.subject}` : ''}${ctx.className ? ` • کلاس ${ctx.className}` : ''}`;

function lessonPlan(prompt: string, ctx: AiContext, meta: AiMeta): string {
  const min = meta.minutes;
  const timeline = min
    ? `\nتوزیع زمان پیشنهادی (مجموع ${min} دقیقه)\n• ارزشیابی آغازین: حدود ${Math.max(3, Math.round(min * 5 / 45))} دقیقه\n• ایجاد انگیزه: حدود ${Math.max(4, Math.round(min * 10 / 45))} دقیقه\n• فعالیت اصلی تدریس: حدود ${Math.max(8, Math.round(min * 20 / 45))} دقیقه\n• جمع‌بندی و ارزشیابی پایانی: حدود ${Math.max(3, Math.round(min * 8 / 45))} دقیقه\n• تکلیف: حدود ${Math.max(2, Math.round(min * 2 / 45))} دقیقه`
    : '';
  const scenario = meta.scenario
    ? `\n۷) سناریوی تدریس (گفت‌وگومحور)\n• صحنهٔ ۱: معلم با یک پرسش یا موقعیت واقعی، گفت‌وگو را آغاز می‌کند.\n• صحنهٔ ۲: دانش‌آموزان دوبه‌دو یا در نقش، پاسخ را کشف می‌کنند.\n• صحنهٔ ۳: جمع‌بندی گفت‌وگو و اتصال آن به مفهوم اصلی درس.`
    : '';
  const source = meta.subject || ctx.subject ? `\nمنابع پیشنهادی: کتاب درسی ${meta.subject || ctx.subject}${meta.grade || ctx.grade ? ` پایهٔ ${meta.grade || ctx.grade}` : ''} و صفحات مرتبط با ${meta.topic || 'مبحث درخواستی'}.` : '';
  return `${head('طرح درس پیشنهادی', ctx, meta)}
درخواست معلم: ${prompt}

۱) اهداف یادگیری
• هدف کلی: دانش‌آموز در پایان درس بتواند ${meta.topic || 'موضوع درس'} را توضیح دهد و یک مثال تازه بیاورد.
• اهداف رفتاری: نام بردن، توضیح دادن، انجام دادن و مقایسه کردن (بر اساس سطح پایه تنظیم شود).

۲) ارزشیابی آغازین
• دو پرسش کوتاه از درس قبل + یک پرسش حدسی برای برانگیختن کنجکاوی.

۳) فعالیت آغازین و ایجاد انگیزه
• نمایش یک موقعیت واقعی/تصویر/پرسش چالش‌برانگیز مرتبط با صفحات کتاب درسی و پرسش: «به نظرتان چرا؟»

۴) فعالیت اصلی تدریس
• ارائهٔ مرحله‌ای مفهوم با مثال، سپس فعالیت دونفره/گروهی کوتاه.
• برای دانش‌آموزان قوی‌تر: مسئلهٔ توسعه‌ای؛ برای نیازمند تمرین بیشتر: مثال راهنما و تمرین هم‌گام.

۵) جمع‌بندی و ارزشیابی پایانی
• بازگویی ۳ نکتهٔ کلیدی توسط دانش‌آموزان + یک سؤال سریع برای اطمینان از یادگیری.

۶) تکلیف خلاقانه و متفاوت
• تکلیف اصلی مشترک + گزینهٔ اختیاری دشوارتر/خلاقانه برای علاقه‌مندان.${timeline}${scenario}${source}

یادداشت معلم: مدت هر بخش را با زمان واقعی کلاس خودتان تنظیم کنید.${meta.grade && defaultGradeKind(meta.grade) === 'descriptive' ? '\n• در پایهٔ ابتدایی ارزشیابی کیفی/توصیفی است؛ از نمرهٔ عددی پرهیز کنید.' : ''}`;
}

function quiz(prompt: string, ctx: AiContext, meta: AiMeta): string {
  const n = meta.count ?? countFrom(prompt, 10);
  const subject = meta.subject || ctx.subject || '';
  const topic = meta.topic || '';
  const where = topic ? `«${topic}»` : subject ? `درس ${subject}` : 'مبحث درخواستی';
  const kinds = (meta.quizKind === 'mixed' ? ['multiple', 'truefalse', 'descriptive'] : [meta.quizKind]) as Exclude<AiQuizKind, 'mixed'>[];
  const kindLabel: Record<Exclude<AiQuizKind, 'mixed'>, string> = {
    multiple: 'تستی (چهارگزینه‌ای)', truefalse: 'درست/نادرست با دلیل', descriptive: 'تشریحی کوتاه',
  };
  const frame: Record<Exclude<AiQuizKind, 'mixed'>, (i: number) => string> = {
    multiple: (i) => `${i}. دربارهٔ ${where} کدام گزینه درست است؟\n   الف) …    ب) …    ج) …    د) …   [کلید: …]`,
    truefalse: (i) => `${i}. یک جملهٔ درست/نادرست دربارهٔ ${where} بنویس و در صورت نادرست بودن، دلیل بیاور.   [کلید: …]`,
    descriptive: (i) => `${i}. ${where} را در چند جمله توضیح بده و یک مثال بیاور.   [نمونهٔ پاسخ: …]`,
  };
  const rows: string[] = [];
  for (let i = 1; i <= n; i++) {
    const k = kinds[(i - 1) % kinds.length];
    const level = i <= n / 3 ? 'آسان' : i <= (2 * n) / 3 ? 'متوسط' : 'دشوار';
    rows.push(`${frame[k](i)}\n   [${kindLabel[k]} • سطح ${level} • بارم پیشنهادی: … نمره]`);
  }
  return `${head(`آزمونک ${n} سؤالی`, ctx, meta)}
درخواست معلم: ${prompt}

مشخصات آزمون
• تعداد سؤال: ${n} • سطح دشواری: ترکیبی (آسان، متوسط، دشوار)
• نوع سؤال‌ها: ${kinds.map((k) => kindLabel[k]).join('، ')}

سؤال‌ها
${rows.join('\n')}

پاسخ‌نامه و بارم‌بندی
• برای هر سؤال، پاسخ کلیدی را روبروی شمارهٔ همان سؤال بنویسید (در همین برگه [کلید: …] مشخص شده است).
• بارم نهایی را با تعداد سؤال‌ها هماهنگ کنید؛ هر سؤال را می‌توانید یک یا چند نمره در نظر بگیرید.

تحلیل پس از اجرا (در «کلاس من ← تحلیل آزمون» ثبت کنید)
• مباحثی که بیشترین خطا را داشتند برای آموزش مجدد علامت بزنید.`;
}

function content(prompt: string, ctx: AiContext, meta: AiMeta): string {
  const kindTitle: Record<AiContentKind, string> = {
    notes: 'جزوه و محتوای آموزشی', worksheet: 'کاربرگ و تمرین', poster: 'پوستر و اینفوگرافیک', slides: 'اسلاید و ارائه', script: 'فیلم‌نامه و کلیپ آموزشی',
  };
  const outlines: Record<AiContentKind, string> = {
    notes: `۱) عنوان و هدف یادگیری (یک جمله)\n۲) نکته‌های کلیدی به ترتیب یادگیری — هر نکته با یک مثال از زندگی روزمره\n۳) جمع‌بندی یک‌صفحه‌ای برای نصب در کلاس یا ارسال به خانواده`,
    worksheet: `۱) سربرگ: نام، پایه، درس، تاریخ\n۲) گرم‌کننده: ۲ تمرین آسان مروری\n۳) تمرین‌های اصلی: ۳ فعالیت از آسان به دشوار\n۴) فعالیت خلاقانه (اختیاری)\n۵) بخش خودارزیابی: «چه چیزی یاد گرفتم؟»`,
    poster: `۱) تیتر بزرگ و جذاب (حداکثر ۵ واژه)\n۲) ۳ پیام کوتاه کلیدی\n۳) یک تصویر یا نمودار سادهٔ مرتبط\n۴) رنگ‌بندی محدود و خوانا + نام معلم/کلاس در پایین`,
    slides: `۱) اسلاید عنوان: یک پرسش آغازین\n۲) هر اسلاید دقیقاً یک پیام + یک تصویر\n۳) اسلاید فعالیت یا کار گروهی\n۴) اسلاید جمع‌بندی و تکلیف`,
    script: `۱) صحنهٔ ۱ (مشکل/پرسش): …\n۲) صحنهٔ ۲ (کشف/آزمایش): …\n۳) صحنهٔ ۳ (نتیجه/جمع‌بندی): …\n• مدت پیشنهادی هر صحنه: کوتاه و متمرکز`,
  };
  return `${head(`پیش‌نویس ${kindTitle[meta.contentKind]}`, ctx, meta)}
درخواست معلم: ${prompt}

ساختار پیشنهادی
${outlines[meta.contentKind]}

محتوای نهایی را با کتاب درسی رسمی و سطح پایه تطبیق دهید.${meta.subject ? `\nمنبع اصلی: کتاب درسی ${meta.subject}${meta.grade ? ` پایهٔ ${meta.grade}` : ''}.` : ''}`;
}

function writing(prompt: string, ctx: AiContext, meta: AiMeta): string {
  const who = ctx.studentName ? `دانش‌آموز: ${ctx.studentName}` : 'دانش‌آموز: …';
  const kindTitle: Record<AiWritingKind, string> = {
    letter: 'نامه و مکاتبهٔ اداری', report: 'گزارش عملکرد', minutes: 'صورت‌جلسه', commend: 'تقدیرنامه', research: 'اقدام‌پژوهی',
  };
  const skeletons: Record<AiWritingKind, string> = {
    report: `۱) مشاهدات: …\n۲) تحلیل و بررسی: …\n۳) اقدامات انجام‌شده: …\n۴) پیشنهادها و برنامهٔ پیگیری: …`,
    minutes: `دستور جلسه: …\nحاضرین: …\nخلاصهٔ گفت‌وگو: …\nمصوبات:\n۱) …\n۲) …\nمسئول پیگیری و مهلت انجام: …\nامضاها: …`,
    commend: `با سلام و احترام؛\nبدین‌وسیله از ${ctx.studentName || 'دانش‌آموز عزیز'} به‌خاطر پشتکار و رفتار شایسته، صمیمانه قدردانی می‌شود. امیدواریم این مسیر روشن با تلاش ایشان ادامه یابد.\nبا آرزوی سربلندی — معلم …`,
    research: `بیان مسئله: …\nعلل احتمالی: …\nراهکارهای اجراشده: …\nنتایج و یافته‌ها: …\nجمع‌بندی: …`,
    letter: `با سلام و احترام؛\nپیرو بررسی عملکرد آموزشی/تربیتی، موارد زیر جهت اطلاع و همکاری تقدیم می‌شود: …\nتوصیهٔ پیشنهادی: … با پیگیری مستمر و هماهنگی خانواده، روند بهبود دنبال خواهد شد.\nبا تشکر از همراهی شما — معلم …`,
  };
  return `${head(`پیش‌نویس ${kindTitle[meta.writingKind]}`, ctx, meta)}
درخواست معلم: ${prompt}
${who}

موضوع: ${meta.topic || prompt}

متن پیشنهادی (قابل ویرایش):
${skeletons[meta.writingKind]}

پیش از ارسال، نام‌ها، تاریخ و جزئیات این پیش‌نویس را بازبینی و تأیید کنید.`;
}

function parentMessage(prompt: string, ctx: AiContext, meta: AiMeta): string {
  const name = ctx.studentName || 'فرزند عزیزتان';
  const subject = meta.subject || ctx.subject || '';
  const TONE_TEXT: Record<AiTone, { reason: string; ask: string; hope: string; open: string }> = {
    homework: {
      reason: 'در انجام تکالیف اخیر، کوتاهی مشاهده شده است',
      ask: 'انجام تکالیف روزانه را با ایشان مرور فرمایید',
      hope: 'این موضوع به‌سرعت برطرف می‌شود',
      open: 'با سلام و احترام',
    },
    absence: {
      reason: 'در روزهای اخیر، غیبت یا تأخیر ایشان ثبت شده است',
      ask: 'برنامهٔ حضور منظم ایشان را با هم مرور کنیم',
      hope: 'حضور منظم دوباره برقرار می‌شود',
      open: 'با سلام و احترام',
    },
    decline: {
      reason: 'روند نمرات اخیر ایشان کاهش نشان می‌دهد',
      ask: 'شرایط مطالعهٔ منزل را با هم بررسی کنیم',
      hope: 'روند بهبود با پیگیری مشترک آغاز می‌شود',
      open: 'با سلام و احترام',
    },
    positive: {
      reason: 'پیشرفت و عملکرد خوب ایشان شایستهٔ تقدیر است',
      ask: 'همین همراهی را ادامه دهید و ایشان را تشویق کنید',
      hope: 'این روند رو به رشد ادامه خواهد یافت',
      open: 'با سلام و احترام و خرسندی',
    },
    neutral: {
      reason: 'نکته‌ای دربارهٔ روند حضور و یادگیری مشاهده شده است',
      ask: 'شرایط یادگیری ایشان را مرور فرمایید',
      hope: 'این موضوع با همراهی خانه و مدرسه به‌سرعت برطرف می‌شود',
      open: 'با سلام و احترام',
    },
  };
  const tone = TONE_TEXT[meta.tone];
  return `${head('پیام پیشنهادی به ولی دانش‌آموز', ctx, meta)}

${tone.open} خدمت خانوادهٔ محترم ${name}؛

از اعتماد شما سپاسگزاریم. ${tone.reason}. باور ما این است که با همراهی خانه و مدرسه، ${tone.hope} و ${name} با تمرکز و آرامش بیشتری ادامه خواهد داد.

خواهشمند است در صورت امکان، ${tone.ask} و اگر مانعی وجود دارد، ما را در جریان بگذارید تا راهکار مناسبی با هم بیابیم. خوشحال می‌شویم در جلسهٔ ملاقات حضوری نیز گفت‌وگو کنیم.

با سپاس — معلم ${subject} ${ctx.className ? `، کلاس ${ctx.className}` : ''}

(این یک پیش‌نویس است؛ لحن و جزئیات آن را پیش از ارسال حتماً بازبینی کنید.)`;
}

function analysis(prompt: string, ctx: AiContext, meta: AiMeta): string {
  const kindTitle: Record<AiAnalysisKind, string> = {
    behavior: 'مدیریت رفتار کلاس', motivation: 'افزایش انگیزه و تمرکز', decline: 'بازیابی افت یادگیری',
    conflict: 'حل تعارض میان دانش‌آموزان', exam: 'تحلیل آزمون و آموزش مجدد', general: 'پیشنهادهای تربیتی و مدیریت کلاس',
  };
  const STEP_TEXT: Record<AiAnalysisKind, string> = {
    behavior: `• چند نوبت رفتار را دقیق و بدون قضاوت ثبت کنید (چه زمانی، پس از چه چیزی).\n• گفت‌وگوی خصوصی و کوتاه با لحن حمایتی؛ علت را از زبان خودش بشنوید.\n• یک «قرار رفتاری» کوچک و دست‌یافتنی بگذارید و رفتار جایگزین را فوراً تشویق کنید.\n• الگوی کلاسی را تغییر دهید: جای‌گذاری، گروه‌بندی تازه یا مسئولیت کوچک کلاسی.`,
    motivation: `• با پرسش‌های باز، مانع اصلی را پیدا کنید (خستگی، ترس از خطا، سطح نامناسب).\n• از کارهای کوچک موفق شروع کنید تا تجربهٔ موفقیت روزانه ساخته شود.\n• درس را به زندگی روزمره و علاقه‌های دانش‌آموزان گره بزنید.\n• مسئولیت کوچک کلاسی به ایشان بسپارید و پیشرفت را جشن بگیرید.`,
    decline: `• پیش‌نیازهای درس را با چند سؤال کوتاه بررسی کنید؛ شکاف یادگیری را پیدا کنید.\n• همان مفهوم را با مثال و روش متفاوت دوباره آموزش دهید.\n• تمرین کوتاه روزانه (کوتاه‌تر از ۱۰ دقیقه) و بازخورد فوری بگذارید.\n• روند را هفتگی ثبت و با خانواده در میان بگذارید.`,
    conflict: `• در لحظهٔ درگیری، طرفین را موقتاً جدا و آرامش کلاس را برقرار کنید.\n• جداگانه با هر دو گفت‌وگو کنید؛ احساس هر یک را بازتاب دهید.\n• یک فعالیت مشترک کوتاه برای بازسازی رابطه طراحی کنید.\n• قاعدهٔ سادهٔ کلاسی برای رفتار محترمانه را با مشارکت بچه‌ها بازنویسی کنید.`,
    exam: `• سؤال‌ها را از نظر مبحث و سطح دشواری دسته‌بندی و درصد خطا را حساب کنید.\n• مباحث پرخطا را با مثال متفاوت دوباره آموزش دهید.\n• یک آزمونک جبرانی کوتاه برای همان مباحث طراحی و اجرا کنید.\n• تحلیل را در «کلاس من ← تحلیل آزمون» ثبت کنید.`,
    general: `• مشاهده و ثبت دقیق رفتار/عملکرد در چند نوبت، پیش از هر تصمیم‌گیری.\n• گفت‌وگوی کوتاه و خصوصی با دانش‌آموز با لحن حمایتی؛ شنیدن علت از زبان خودش.\n• تعیین یک هدف کوچک و دست‌یافتنی و تقویت فوری پس از پیشرفت.\n• هماهنگی محترمانه با والدین و ثبت توافق انجام‌شده.`,
  };
  const steps = STEP_TEXT[meta.analysisKind];
  return `${head(kindTitle[meta.analysisKind], ctx, meta)}
درخواست معلم: ${prompt}

پیشنهادهای عملی (قابل اجرا و پیگیری)
${steps}
• در صورت تداوم یا پیچیدگی موضوع، ارجاع به مشاور مدرسه/روان‌شناس.

توجه مهم: این بخش «پیشنهاددهنده» است و جای تشخیص تخصصی یا نظر مشاور و روان‌شناس را نمی‌گیرد؛ دربارهٔ شخصیت دانش‌آموز حکم صادر نمی‌کند.`;
}

/** قرارداد واحد دستیار هوشمند — در نسخهٔ بعدی مدل بیرونی پشت همین تابع می‌نشیند */
export function generateTeacherAI(prompt: string, mode: AiMode = 'auto', ctx: AiContext = {}): AiResult {
  const text = (prompt || '').trim() || 'یک درخواست آموزشی آماده کن.';
  const meta = parseRequest(text, ctx);
  const m: Exclude<AiMode, 'auto'> = mode === 'auto' ? detectMode(text) : mode;
  if (m === 'quiz') meta.count = countFrom(text, 10);
  const body = m === 'lesson' ? lessonPlan(text, ctx, meta)
    : m === 'quiz' ? quiz(text, ctx, meta)
    : m === 'content' ? content(text, ctx, meta)
    : m === 'writing' ? writing(text, ctx, meta)
    : m === 'parent' ? parentMessage(text, ctx, meta)
    : analysis(text, ctx, meta);
  const baseTitle = AI_MODES.find((x) => x.key === m)?.label || 'دستیار هوشمند';
  const title = m === 'quiz' ? `آزمونک ${meta.count ?? 10} سؤالی` : baseTitle;
  const branded = `${body}\n\n———————————————\nمعلم‌یار — دستیار هوشمند معلمان ایران\nطراحی و توسعه: مهدی همتی علمدارلو\n© تمامی حقوق محفوظ است.`;
  return { title, body: branded, mode: m, needsReview: true, meta };
}

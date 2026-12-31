/**
 * معلم‌یار — تشخیص کلاس از سربرگ سند (کار ۵۸)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * کاربرگ دبیر و دفتر آمار، نام کلاس و شعبه را بالای جدول می‌نویسند
 * («کلاس هفتم ۱ — شعبهٔ الف»). این فایل آن hint را به تصمیم تبدیل می‌کند:
 *  • اگر کلاسی با همین نام ساخته شده → افزودن به همان کلاس
 *  • اگر ساخته نشده → پیشنهاد ساختن کلاس تازه با همان نام
 *  • اگر سند چیزی نگفت → همان کلاس فعلی
 * همهٔ تصمیم‌ها پیشنهادند؛ ساختن و افزودن فقط با تأیید کاربر انجام می‌شود.
 */

export type ClassHint = { className?: string; section?: string };

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** یکسان‌سازی نام کلاس برای مقایسه: رقم فارسی/عربی، ی/ي، ک/ك، نیم‌فاصله و جداکننده‌ها */
export function normalizeClassName(value: string): string {
  let s = String(value || '');
  s = s.replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)));
  s = s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
  s = s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/ۀ/g, 'ه');
  // «پایهٔ» و «شعبهٔ» = ه + همزهٔ بالا (U+0654)
  s = s.replace(/\u0647\u0654/g, 'ه').replace(/[\u0654\u0655]/g, '');
  s = s.replace(/[\u200c\u200d\u200e\u200f]/g, ' ');
  s = s.replace(/[_\-–—/\\|.,،؛:()]/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

/** واژه‌های زائد که در نام کلاس معنایی ندارند */
const STOP_WORDS = new Set(['کلاس', 'پایه', 'شعبه', 'سال', 'تحصیلی', 'درس', 'مدرسه', 'دوره']);

function tokens(value: string): string[] {
  return normalizeClassName(value)
    .split(' ')
    .filter((w) => w && !STOP_WORDS.has(w));
}

/** کلید مقایسه: فقط واژه‌های معنادار («کلاس هفتم ۱» و «هفتم ۱» یک کلید می‌دهند) */
export function classNameKey(value: string): string {
  return tokens(value).join(' ');
}

/** شمارهٔ نوشتاری ← رقم: سندهایی که «کلاس نهم دو» می‌نویسند */
const NUM_WORDS: Record<string, string> = {
  اول: '1', یک: '1', دوم: '2', دو: '2', سوم: '3', سه: '3', چهارم: '4', چهار: '4',
  پنجم: '5', پنج: '5', ششم: '6', شش: '6', هفتم: '7', هفت: '7', هشتم: '8', هشت: '8',
  نهم: '9', نهمین: '9', دهم: '10', ده: '10',
};

/** «دو» → «۲» فقط وقتی کل واژه شمارهٔ نوشتاری باشد */
export function sectionToDigits(value: string): string {
  const words = String(value || '').trim().split(/\s+/);
  if (!words.length) return value;
  const mapped = words.map((w) => NUM_WORDS[w] ?? w);
  if (mapped.join(' ') === words.join(' ')) return value;
  return mapped.join(' ');
}

/** نام پیشنهادی کلاس از سربرگ سند: «هفتم» + «۱» + «الف» (بدون تکرار) */
export function suggestedClassName(hint: ClassHint | null | undefined): string {
  const base = String(hint?.className || '').trim();
  // برچسب‌های «شعبه/کلاس» و همزهٔ پایه حذف، بعد شمارهٔ نوشتاری به رقم تبدیل می‌شود
  const sec = sectionToDigits(tokens(String(hint?.section || '')).join(' '));
  if (!base && !sec) return '';
  if (!sec) return base;
  if (!base) return sec;
  const baseTokens = new Set(tokens(base));
  const secTokens = tokens(sec).filter((t) => !baseTokens.has(t));
  const name = secTokens.length ? `${base} ${secTokens.join(' ')}` : base;
  // نمایش با رقم فارسی، مثل بقیهٔ نام کلاس‌های برنامه
  return name.replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

export type ClassMatch =
  | { kind: 'existing'; id: string; name: string; confidence: 'exact' | 'fuzzy' }
  | { kind: 'none'; suggestedName: string };

/**
 * تطبیق hint سند با کلاس‌های موجود.
 * «هفتم ۱ الف» با «کلاس هفتم-۱» هم‌نام حساب می‌شود: هم تطبیق دقیقِ نرمال‌شده
 * و هم تطبیق بر پایهٔ واژه‌ها (زیرمجموعه) بررسی می‌شود؛ بین چند گزینه،
 * کلاسی که واژه‌های بیشتری مشترک دارد انتخاب می‌شود.
 */
export function matchClassByName(
  classes: Array<{ id: string; name: string }>,
  hint: ClassHint | null | undefined,
): ClassMatch {
  const suggested = suggestedClassName(hint);
  if (!suggested) return { kind: 'none', suggestedName: '' };
  const wanted = classNameKey(suggested);
  const wantedTokens = new Set(tokens(suggested));

  const exact = classes.find((c) => classNameKey(c.name) === wanted);
  if (exact) return { kind: 'existing', id: exact.id, name: exact.name, confidence: 'exact' };

  // تطبیق جزئی: یا همهٔ واژه‌های کلاس در نام سند هست، یا همهٔ واژه‌های سند در
  // نام کلاس — «هفتم ۱» سند با کلاس «هفتم ۱ الف» هم‌خوان است (شعبه در سند نبود).
  const scored: Array<{ id: string; name: string; score: number }> = [];
  for (const c of classes) {
    const t = tokens(c.name);
    if (!t.length) continue;
    const shared = t.filter((w) => wantedTokens.has(w)).length;
    if (!shared) continue;
    const covers = shared === t.length;
    const covered = shared === wantedTokens.size;
    if (!covers && !covered) continue;
    scored.push({ id: c.id, name: c.name, score: shared / Math.max(t.length, wantedTokens.size) });
  }
  scored.sort((a, b) => b.score - a.score);
  if (!scored.length || scored[0].score < 0.6) return { kind: 'none', suggestedName: suggested };
  // اگر دو کلاس با یک اندازه هم‌خوانی داشتند، حدس زدن گمراه‌کننده است
  if (scored.length > 1 && scored[1].score === scored[0].score) {
    return { kind: 'none', suggestedName: suggested };
  }
  const best = scored[0];
  return { kind: 'existing', id: best.id, name: best.name, confidence: 'fuzzy' };
}

/** پیام کوتاه فارسی برای هر حالت هدف، تا پیش از تأیید کاربر روشن باشد */
export function targetLabel(target: ClassTarget, classes: Array<{ id: string; name: string }>): string {
  if (target.kind === 'new') return `کلاس تازهٔ «${target.name}»`;
  if (target.kind === 'current') return 'همین کلاس';
  const found = classes.find((c) => c.id === target.id);
  return found ? `کلاس «${found.name}»` : 'کلاس انتخابی';
}

export type ClassTarget =
  | { kind: 'current' }
  | { kind: 'existing'; id: string }
  | { kind: 'new'; name: string };

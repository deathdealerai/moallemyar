/**
 * معلم‌یار — سنجش «متن سالم» برای سندهای ورودی
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * مسئله‌ای که این فایل حل می‌کند (کار ۵۸):
 *  کاربرگ‌های دبیر و دفتر آمار مدرسه اغلب با فونت‌های قدیمی/زیرمجموعه ذخیره
 *  می‌شوند که در آن هر گلیف به یک کد بی‌ربط نگاشت شده است. استخراج متنِ چنین
 *  PDFای «موفق» به نظر می‌رسد (هزاران کاراکتر برمی‌گردد) اما متن، فارسی واقعی
 *  نیست: «﹞﹑︝︷︀ت﹡﹢︋️» به‌جای «نام». اگر همین متن به مدل داده شود، مدل با
 *  اعتماد کامل نام‌های بی‌معنا می‌سازد و کاربر فهرستی از اسم‌های شماتیک می‌بیند.
 *
 *  راه‌حل: پیش از فرستادن متن به مدل، «سالم بودن» آن سنجیده می‌شود. سندِ ناسالم
 *  به مسیر بینایی (خواندن تصویری صفحه) می‌رود و اگر آن هم ممکن نبود، خطای
 *  صادقانه و قابل‌فهم به کاربر داده می‌شود؛ نه فهرست بی‌معنا.
 */

/** بازه‌هایی که حضورشان نشانهٔ گلیف‌های جانشین/خصوصی است */
const JUNK_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0xfe00, 0xfe0f], // Variation Selectors
  [0xfe10, 0xfe1f], // Vertical Forms
  [0xfe50, 0xfe6f], // Small Form Variants
  [0xfff0, 0xfff8], // Specials
  [0xe000, 0xf8ff], // Private Use Area
];

function isJunkCode(cp: number): boolean {
  for (const [lo, hi] of JUNK_RANGES) if (cp >= lo && cp <= hi) return true;
  return false;
}

/** حروف فارسی/عربی (شامل ی و ک فارسی و همزه‌ها) */
function isPersianLetter(cp: number): boolean {
  if (cp >= 0x0621 && cp <= 0x063a) return true; // ء … غ
  if (cp >= 0x0641 && cp <= 0x064a) return true; // ف … ي
  if (cp === 0x0640) return false; // کشیده
  if (cp >= 0x0671 && cp <= 0x06d3) return true; // پ چ ژ ک گ ی ۀ …
  if (cp === 0x200c || cp === 0x200d) return false; // نیم‌فاصله/اتصال
  return false;
}

function isLatinLetter(cp: number): boolean {
  return (cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a);
}

export type DocTextHealth = {
  /** متن برای فرستادن به مدل قابل اتکا نیست */
  garbled: boolean;
  junkRatio: number;
  persianRatio: number;
  letters: number;
  reason?: 'junk-glyphs' | 'no-persian' | 'too-short';
};

/**
 * سنجش سلامت متن استخراج‌شده.
 *  • نشانهٔ قطعی خرابی: نسبت گلیف‌های جانشین/خصوصی بالاتر از ۲٪
 *  • نشانهٔ احتمالی: در متن بلند، سهم حروف فارسی از حروف کمتر از ۲۵٪
 * متن کوتاه (زیر ۸۰ نویسه) داوری نمی‌شود؛ فهرست کلاس کوتاه هم ممکن است.
 */
export function inspectDocText(text: string): DocTextHealth {
  const s = String(text || '');
  let junk = 0;
  let persian = 0;
  let latin = 0;
  let letters = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (isJunkCode(cp)) {
      junk += 1;
      letters += 1;
      continue;
    }
    if (isPersianLetter(cp)) {
      persian += 1;
      letters += 1;
      continue;
    }
    if (isLatinLetter(cp)) {
      latin += 1;
      letters += 1;
    }
  }
  const len = [...s].length || 1;
  const junkRatio = junk / len;
  const persianRatio = letters ? persian / letters : 0;

  if (len < 80) return { garbled: false, junkRatio, persianRatio, letters };
  if (junkRatio > 0.02) return { garbled: true, junkRatio, persianRatio, letters, reason: 'junk-glyphs' };
  // متن بلندِ بدون حروف فارسی: یا سند انگلیسی است یا گلیف‌ها بی‌ربط‌اند.
  // سند انگلیسی با نام فارسی در محصول ما معنا ندارد ولی «خراب» هم نیست؛
  // فقط وقتی خراب می‌شود که نه فارسی باشد نه لاتین.
  if (persian === 0 && latin < 20 && letters > 40) {
    return { garbled: true, junkRatio, persianRatio, letters, reason: 'no-persian' };
  }
  return { garbled: false, junkRatio, persianRatio, letters };
}

/** میان‌بر خوانا برای جاهایی که فقط «سالم است یا نه» مهم است */
export function looksGarbledDocText(text: string): boolean {
  return inspectDocText(text).garbled;
}

/** آیا این رشته (مثلاً یک نام از CSV مدل) گلیف جانشین/خصوصی دارد؟ */
export function hasJunkGlyphs(value: string): boolean {
  for (const ch of String(value || '')) if (isJunkCode(ch.codePointAt(0)!)) return true;
  return false;
}

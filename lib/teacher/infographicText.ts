/**
 * معلم‌یار — اندازه‌گیری و شکستن متن برای اینفوگرافیک برداری (کار ۵۹)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * SVG متن را خودکار نمی‌شکند و «سرریز از کادر» تنها ایراد بصری‌ای بود که هیچ
 * آزمونی نداشت. این فایل یک سنجهٔ عرض تقریبی ولی محافظه‌کارانه می‌دهد تا هر خط
 * پیش از رسم، در عرض مجاز خودش جا شود؛ سپس آزمون مرورگر bbox واقعی را می‌سنجد
 * تا سنجهٔ تقریبی از واقعیت عقب نماند.
 *
 * فونت‌ها: BTitr برای تیتر و BNazanin برای متن — همان دو فونت برند.
 */

export type TextFace = 'title' | 'body';

/** پشتهٔ فونت در SVG؛ نام‌ها همان است که در useFonts ثبت شده است */
export const FONT_STACK: Record<TextFace, string> = {
  title: 'BTitr, BNazanin, Tahoma, Arial, sans-serif',
  body: 'BNazanin, Tahoma, Arial, sans-serif',
};

/**
 * ضریب عرض هر نویسه نسبت به اندازهٔ فونت.
 * B Nazanin نازک است و B Titr درشت؛ اعداد و علائم هم عرض خودشان را دارند.
 * اعداد عمداً بزرگ‌تر گرفته می‌شوند (محافظه‌کاری در جهت «سرریز نکردن»).
 */
export function charWidth(ch: string, fontSize: number, face: TextFace): number {
  const cp = ch.codePointAt(0) || 0;
  const bold = face === 'title' ? 1.12 : 1;
  // فاصله‌ها و نیم‌فاصله
  if (ch === ' ' || ch === '\u00a0') return fontSize * 0.26 * bold;
  if (ch === '\u200c' || ch === '\u200d') return fontSize * 0.08;
  // ارقام فارسی/عربی/لاتین
  if ((cp >= 0x06f0 && cp <= 0x06f9) || (cp >= 0x0660 && cp <= 0x0669) || (cp >= 0x30 && cp <= 0x39)) {
    return fontSize * 0.52 * bold;
  }
  // علائم کم‌عرض
  if ('.,:;،؛!?()[]{}«»‹›-–—/\\|'.includes(ch)) return fontSize * 0.3 * bold;
  // حروف کشیده/باریک
  if ('اآإأدذرزژوؤ'.includes(ch)) return fontSize * 0.36 * bold;
  if ('یيلتثقف'.includes(ch)) return fontSize * 0.4 * bold;
  if ('مکسگصضعطظ'.includes(ch)) return fontSize * 0.5 * bold;
  // پیش‌فرض حروف فارسی/لاتین
  return fontSize * 0.46 * bold;
}

/** عرض تقریبی یک رشته با اندازه و فونت مشخص */
export function measureText(text: string, fontSize: number, face: TextFace = 'body'): number {
  let width = 0;
  for (const ch of String(text || '')) width += charWidth(ch, fontSize, face);
  return width;
}

/** بریدن اجباری واژهٔ بلندتر از عرض مجاز (با … در انتها) */
function hardTrim(word: string, maxWidth: number, fontSize: number, face: TextFace): string {
  let out = '';
  for (const ch of word) {
    if (measureText(out + ch + '…', fontSize, face) > maxWidth) break;
    out += ch;
  }
  return out ? out + '…' : '';
}

/**
 * شکستن متن به خطوطی که در عرض مجاز جا شوند.
 * @param maxLines سقف خطوط؛ خط آخر در صورت لزوم با … کوتاه می‌شود.
 */
export function wrapToWidth(
  text: string,
  maxWidth: number,
  fontSize: number,
  face: TextFace = 'body',
  maxLines = 3,
): string[] {
  const source = String(text || '').replace(/\s+/g, ' ').trim();
  if (!source) return [];
  const words = source.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measureText(candidate, fontSize, face) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    if (measureText(word, fontSize, face) <= maxWidth) {
      current = word;
    } else {
      const trimmed = hardTrim(word, maxWidth, fontSize, face);
      if (trimmed) lines.push(trimmed);
      current = '';
    }
    if (lines.length >= maxLines) break;
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) lines.length = maxLines;
  // اگر متن ادامه داشت، خط آخر با … بسته می‌شود
  const joined = lines.join(' ');
  if (lines.length && joined.length < source.length && !lines[lines.length - 1].endsWith('…')) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = hardTrim(last, maxWidth - fontSize * 0.4, fontSize, face).replace(/…$/, '') + '…';
  }
  return lines;
}

/** آیا این خط در عرض مجاز جا می‌شود؟ (برای آزمون‌ها و دروازهٔ کیفیت) */
export function fitsWidth(text: string, maxWidth: number, fontSize: number, face: TextFace = 'body'): boolean {
  return measureText(text, fontSize, face) <= maxWidth + 0.5;
}

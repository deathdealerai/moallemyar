/**
 * معلم‌یار — خواندن متن فایل‌های متنی با رمزگذاری درست (پشتیبانی کامل فارسی)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * مسئلهٔ واقعی: CSV/TSV که Excel فارسی ذخیره می‌کند معمولاً UTF-8 نیست
 * (Windows-1256 است) یا UTF-16 با BOM است؛ خواندنشان با UTF-8 متن را
 * «Ø²Ù‡Ø±Ø§» می‌کند و فهرست دانش‌آموزان خراب وارد می‌شود.
 *
 * راه‌حل: تشخیص BOM → UTF-16 → UTF-8 سالم → Windows-1256.
 * جدول ۱۲۸ کاراکتری ویندوز-۱۲۵۶ درون خودِ فایل است تا روی اندروید
 * (موتور هرمس که TextDecoder ندارد) هم بدون وابستگی کار کند.
 */

/** نیمهٔ بالای جدول Windows-1256 (بایت‌های 0x80..0xFF)، دقیقاً مطابق استاندارد */
const CP1256_HIGH =
  '€پ‚ƒ„…†‡ˆ‰ٹ‹Œچژڈگ‘’“”•–—ک™ڑ›œ‌‍ں\u00a0،¢£¤¥¦§¨©ھ«¬\u00ad®¯°±²³´µ¶·¸¹؛»¼½¾؟ہءآأؤإئابةتثجحخدذرزسشصض×طظعغـفقكàلâمنهوçèéêëىيîïًٌٍَôُِ÷ّùْûü\u200e\u200fے';

/** آیا متن نشانهٔ خرابیِ رمزگشایی UTF-8 دارد؟ */
function looksBroken(text: string): boolean {
  if (!text) return true;
  // نویسهٔ جانشین یا دنباله‌های معروف mojibake («ØŒ Ù‡ Ø§»)
  const replacement = (text.match(/\uFFFD/g) || []).length;
  if (replacement > 0) return true;
  const mojibake = (text.match(/[ÃÂØÙÐÑ][\u0080-\u00bf\u0152\u0153\u0160\u0161\u0178\u017d\u017e\u0192\u02c6\u02dc\u2013\u2014\u2018-\u201e\u2020-\u2022\u2026\u2030\u2039\u203a\u20ac\u2122]/g) || []).length;
  return mojibake >= 2;
}

/** رمزگشای Windows-1256 بدون نیاز به TextDecoder (سازگار با هرمس) */
export function decodeCp1256(bytes: Uint8Array): string {
  const TD: any = (globalThis as any).TextDecoder;
  if (typeof TD === 'function') {
    try { return new TD('windows-1256').decode(bytes); } catch { /* جدول دستی */ }
  }
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    out += b < 0x80 ? String.fromCharCode(b) : CP1256_HIGH[b - 0x80] || '';
  }
  return out;
}

function decodeUtf16(bytes: Uint8Array, littleEndian: boolean): string {
  let out = '';
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const code = littleEndian ? bytes[i] | (bytes[i + 1] << 8) : (bytes[i] << 8) | bytes[i + 1];
    if (code === 0) continue;
    out += String.fromCharCode(code);
  }
  return out;
}

/**
 * بایت‌های یک فایل متنی را با «بهترین حدس» به رشتهٔ فارسی تبدیل می‌کند.
 * BOM تعیین‌کننده است؛ در نبودِ BOM چند رمزگشایی امتحان و سالم‌ترینشان
 * (بیشترین حروف فارسی/عربی، بدون نویسهٔ جانشین و کاراکتر کنترلی) انتخاب می‌شود.
 */
export function decodePersianText(bytes: Uint8Array): string {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes as any);
  if (!b.length) return '';
  if (b.length >= 3 && b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return decodeUtf8(b.subarray(3));
  if (b.length >= 2 && b[0] === 0xff && b[1] === 0xfe) return decodeUtf16(b.subarray(2), true);
  if (b.length >= 2 && b[0] === 0xfe && b[1] === 0xff) return decodeUtf16(b.subarray(2), false);

  // اگر بایت‌ها UTF-8 معتبرند و کاراکتر کنترلی هم ندارند، همان UTF-8 است
  // (متن فارسی سالم) — تردید لازم نیست.
  if (isValidUtf8(b)) {
    const utf8 = decodeUtf8(b);
    if (!/[\u0000-\u0008\u000B\u000E-\u001F]/.test(utf8)) return utf8;
  }

  const candidates: string[] = [decodeUtf8(b), decodeCp1256(b)];
  // UTF-16 بدون BOM (متن فارسی: بایت‌های بزرگ 0x06/0x00 هستند، نه لزوماً صفر)
  if (b.length >= 4) {
    candidates.push(decodeUtf16(b, true));
    candidates.push(decodeUtf16(b, false));
  }
  let best = candidates[0];
  let bestScore = textHealth(best);
  for (const cand of candidates.slice(1)) {
    const score = textHealth(cand);
    if (score > bestScore) { best = cand; bestScore = score; }
  }
  return best;
}

/** اعتبارسنجی سخت‌گیرانهٔ UTF-8 (بدون نویسهٔ جانشین و دنبالهٔ ناقص) */
export function isValidUtf8(bytes: Uint8Array): boolean {
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i];
    if (b < 0x80) { i += 1; continue; }
    let need = 0;
    if ((b & 0xe0) === 0xc0) {
      if (b < 0xc2) return false; // دنبالهٔ بیش‌ازحد بلند (overlong)
      need = 1;
    } else if ((b & 0xf0) === 0xe0) need = 2;
    else if ((b & 0xf8) === 0xf0) { if (b > 0xf4) return false; need = 3; }
    else return false;
    if (i + need >= bytes.length) return false;
    for (let k = 1; k <= need; k++) if ((bytes[i + k] & 0xc0) !== 0x80) return false;
    i += need + 1;
  }
  return true;
}

function decodeUtf8(bytes: Uint8Array): string {
  const TD: any = (globalThis as any).TextDecoder;
  if (typeof TD === 'function') {
    try { return new TD('utf-8', { fatal: false }).decode(bytes); } catch { /* ادامه */ }
  }
  try {
    let out = '';
    let i = 0;
    while (i < bytes.length) {
      const c = bytes[i];
      if (c < 0x80) { out += String.fromCharCode(c); i += 1; continue; }
      let need = 0; let cp = 0;
      if ((c & 0xe0) === 0xc0) { need = 1; cp = c & 0x1f; }
      else if ((c & 0xf0) === 0xe0) { need = 2; cp = c & 0x0f; }
      else if ((c & 0xf8) === 0xf0) { need = 3; cp = c & 0x07; }
      else { i += 1; continue; }
      if (i + need >= bytes.length) break;
      let ok = true;
      for (let k = 1; k <= need; k++) {
        const cb = bytes[i + k];
        if ((cb & 0xc0) !== 0x80) { ok = false; break; }
        cp = (cp << 6) | (cb & 0x3f);
      }
      if (!ok) { i += 1; continue; }
      out += String.fromCodePoint(cp);
      i += need + 1;
    }
    return out;
  } catch {
    return '';
  }
}

function countZeros(b: Uint8Array, parity: number): number {
  let n = 0;
  for (let i = parity; i < b.length; i += 2) if (b[i] === 0) n++;
  return n;
}

/**
 * «سلامت متن»: حروف فارسی/عربی مثبت، نویسهٔ جانشین و کاراکترهای کنترلی منفی.
 * برای انتخاب بهترین رمزگشایی در فایل‌های بدون BOM.
 */
function textHealth(text: string): number {
  const total = text.length || 1;
  const fa = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const broken = (text.match(/\uFFFD|[ÃÂØÙÐÑ]/g) || []).length;
  const control = (text.match(/[\u0000-\u0008\u000B\u000E-\u001F\uD800-\uDFFF]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  const ratio = (fa + latin) / total;
  return fa + latin * 0.5 - broken * 4 - control * 6 + ratio * 10;
}

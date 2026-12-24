/**
 * معلم‌یار — خواندن متن فایل Word (.docx) بدون وابستگی خارجی
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * چرا این ماژول: تا پیش از این، Word فقط «خروجی» بود؛ فایل .docx ورودی
 * پشتیبانی نمی‌شد. اینجا ZIP داخلی docx با zlib باز می‌شود و متن
 * word/document.xml با حفظ مرز پاراگراف/سلول/تبدیل به متن فارسی سالم می‌آید.
 *
 * نکته‌های فارسی:
 *  • متن داخل XML به ترتیب منطقی (logical) ذخیره شده است؛ پس نیازی به
 *    معکوس‌کردن نیست و متن فارسی همان‌طور که هست بازگردانده می‌شود.
 *  • نیم‌فاصله (U+200C) و اعداد فارسی دست‌نخورده می‌مانند.
 *  • پاراگراف = خط جدید، سلول جدول = تب، تا ساختار فهرست دانش‌آموزان حفظ شود.
 */
import { inflateRawSync } from 'node:zlib';

const EOCD_SIG = 0x06054b50;
const CD_SIG = 0x02014b50;
const LOCAL_SIG = 0x04034b50;

/** سقف اندازهٔ XML بازشده (محافظت از حافظه در برابر فایل مخرب) */
const MAX_XML_BYTES = 12_000_000;

function readU16(b: Uint8Array, i: number): number {
  return b[i] | (b[i + 1] << 8);
}

function readU32(b: Uint8Array, i: number): number {
  return (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
}

function latin1(b: Uint8Array): string {
  let out = '';
  for (let i = 0; i < b.length; i++) out += String.fromCharCode(b[i]);
  return out;
}

/** آیا این بایت‌ها یک ZIP معتبر (و در نتیجه docx ممکن) هستند؟ */
export function looksLikeZip(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

type ZipEntry = { name: string; method: number; compSize: number; localOffset: number };

/** فهرست مرکزی ZIP خوانده می‌شود (اندازه‌ها اینجا مطمئن‌اند) */
function readCentralDirectory(bytes: Uint8Array): ZipEntry[] {
  let eocd = -1;
  // EOCD در انتهای فایل است؛ کمی عقب‌تر هم می‌گردیم (کامنت اختیاری)
  for (let i = bytes.length - 22; i >= 0 && i >= bytes.length - 22 - 65_535; i--) {
    if (readU32(bytes, i) === EOCD_SIG) { eocd = i; break; }
  }
  if (eocd < 0) return [];
  const count = readU16(bytes, eocd + 10);
  let offset = readU32(bytes, eocd + 16);
  const entries: ZipEntry[] = [];
  for (let n = 0; n < count; n++) {
    if (offset + 46 > bytes.length || readU32(bytes, offset) !== CD_SIG) break;
    const method = readU16(bytes, offset + 10);
    const compSize = readU32(bytes, offset + 20);
    const nameLen = readU16(bytes, offset + 28);
    const extraLen = readU16(bytes, offset + 30);
    const commentLen = readU16(bytes, offset + 32);
    const localOffset = readU32(bytes, offset + 42);
    const name = latin1(bytes.subarray(offset + 46, offset + 46 + nameLen));
    entries.push({ name, method, compSize, localOffset });
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function readEntry(bytes: Uint8Array, entry: ZipEntry): Uint8Array | null {
  const at = entry.localOffset;
  if (at + 30 > bytes.length || readU32(bytes, at) !== LOCAL_SIG) return null;
  const nameLen = readU16(bytes, at + 26);
  const extraLen = readU16(bytes, at + 28);
  const start = at + 30 + nameLen + extraLen;
  const end = Math.min(bytes.length, start + entry.compSize);
  const raw = bytes.subarray(start, end);
  try {
    if (entry.method === 0) return raw;
    if (entry.method === 8) return new Uint8Array(inflateRawSync(raw, { maxOutputLength: MAX_XML_BYTES }));
  } catch {
    return null;
  }
  return null;
}

const ENTITIES: Record<string, string> = {
  '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&nbsp;': ' ',
};

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => safeChar(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => safeChar(parseInt(dec, 10)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (m) => ENTITIES[m] ?? m);
}

function safeChar(code: number): string {
  try { return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''; }
  catch { return ''; }
}

/**
 * WordprocessingML → متن ساده.
 * پاراگراف‌ها و شکست خط‌ها به خط جدید، سلول‌های جدول به تب تبدیل می‌شوند تا
 * متن به CSV/فهرست دانش‌آموز قابل تبدیل باشد. متن حذف‌شده (w:delText) و
 * متن راهنما (w:instrText) کنار گذاشته می‌شود.
 */
export function docxXmlToText(xml: string): string {
  let s = String(xml || '');
  s = s.replace(/<w:instrText[\s\S]*?<\/w:instrText>/g, '');
  s = s.replace(/<w:delText[\s\S]*?<\/w:delText>/g, '');
  s = s.replace(/<w:tab\b[^>]*\/>/g, '\t');
  s = s.replace(/<w:br\b[^>]*\/>/g, '\n');
  s = s.replace(/<\/w:p>/g, '\n');
  s = s.replace(/<\/w:tc>/g, '\t');
  s = s.replace(/<\/w:tr>/g, '\n');
  s = s.replace(/<[^>]+>/g, '');
  s = decodeXmlEntities(s);
  s = s.replace(/\r/g, '');
  s = s.replace(/[ \t]+\n/g, '\n');
  s = s.replace(/\t{2,}/g, '\t');
  s = s.replace(/\n{3,}/g, '\n\n');
  return s.trim();
}

export type DocxExtractResult = { ok: true; text: string } | { ok: false; code: 'unsupported' | 'no-text' };

/** متن فایل .docx را برمی‌گرداند (بدون وابستگی خارجی، فقط zlib) */
export function docxToText(bytes: Uint8Array): DocxExtractResult {
  if (!looksLikeZip(bytes)) return { ok: false, code: 'unsupported' };
  const entries = readCentralDirectory(bytes);
  if (!entries.length) return { ok: false, code: 'unsupported' };
  const main =
    entries.find((e) => e.name === 'word/document.xml') ||
    entries.find((e) => /^word\/document\d*\.xml$/i.test(e.name));
  if (!main) return { ok: false, code: 'unsupported' };
  const xmlBytes = readEntry(bytes, main);
  if (!xmlBytes) return { ok: false, code: 'unsupported' };
  const text = docxXmlToText(new TextDecoder('utf-8', { fatal: false }).decode(xmlBytes));
  if (!text) return { ok: false, code: 'no-text' };
  return { ok: true, text };
}

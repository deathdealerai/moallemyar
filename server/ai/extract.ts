/**
 * معلم‌یار — استخراج متن از پیوست (فاز ۶: ابزارهای F)
 * طراحی و توسع: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * بدون وابستگی خارجی:
 *  • فایل متنی (txt/md/csv/json یا هر چیز غیر PDF): utf-8 با جایگزینی بایت خراب
 *  • PDF: content stream (FlateDecode با zlib یا خام) + رشتههای literal (…) و هگز <…>
 *    با ردیابی فونت جاری (/F… Tf) و نگاشت ToUnicode CMap (bfchar/bfrange) —
 *    پشتیبانی از فونتهای Type0/Identity-H که متن فارسی/عربی با آنها ذخیره میشود
 *  • فایلهای باینری فونت (جدولهای TrueType مثل head/hhea/hmtx) با فیلتر
 *    «شبیه content stream» کنار میروند تا هرگز به خروجی نشت نکنند
 *  • PDF اسکن‌شده/تصویری: صادقانه «no-text» — ادعا نمی‌کنیم متنی هست که نیست
 */
import { inflateSync } from 'node:zlib';
import { docxToText } from './docx';

export type ExtractResult =
  | { ok: true; text: string; truncated: boolean }
  | { ok: false; code: 'too-large' | 'unsupported' | 'no-text' };

/** سقف ورودی (بایت decodeشده از base64) */
export const MAX_ATTACH_BYTES = 700_000;
/** سقف متن استخراج‌شده که به مدل می‌رود */
export const MAX_EXTRACT_CHARS = 20_000;

export function extractText(
  bytes: Uint8Array,
  fileName: string,
  mime?: string,
  maxBytes = MAX_ATTACH_BYTES,
): ExtractResult {
  if (bytes.length > maxBytes) return { ok: false, code: 'too-large' };
  const lower = (fileName || '').toLowerCase();
  const isPdf = lower.endsWith('.pdf') || /(^|\/)pdf/i.test(mime || '');
  if (isPdf) return extractPdf(bytes);
  // Word (.docx): ZIP داخلی → word/document.xml → متن فارسی سالم
  const isDocx = lower.endsWith('.docx') || /wordprocessingml/i.test(mime || '');
  if (isDocx) {
    const doc = docxToText(bytes);
    if (!doc.ok) return { ok: false, code: doc.code };
    return { ok: true, text: doc.text.slice(0, MAX_EXTRACT_CHARS), truncated: doc.text.length > MAX_EXTRACT_CHARS };
  }
  const text = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes)
    .replace(/\u0000/g, '')
    .trim();
  if (!text) return { ok: false, code: 'no-text' };
  return { ok: true, text: text.slice(0, MAX_EXTRACT_CHARS), truncated: text.length > MAX_EXTRACT_CHARS };
}

/** بایت → رشتهٔ latin1 (هر بایت یک کاراکتر) — برای جست‌وجوی ساختار PDF */
function latin1(bytes: Uint8Array | number[]): string {
  let s = '';
  const CHUNK = 0x8000;
  const arr = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes);
  for (let i = 0; i < arr.length; i += CHUNK) {
    s += String.fromCharCode.apply(null, Array.from(arr.subarray(i, i + CHUNK)) as unknown as number[]);
  }
  return s;
}

/* ---------------- ساختار اشیاء PDF ---------------- */

type PdfObject = { num: number; dict: string; stream: string | null };

function parseObjects(all: string): PdfObject[] {
  const out: PdfObject[] = [];
  const re = /(\d+)\s+\d+\s+obj\b/g;
  const marks: Array<{ num: number; bodyStart: number; objStart: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(all))) {
    marks.push({ num: Number(m[1]), bodyStart: m.index + m[0].length, objStart: m.index });
  }
  for (let k = 0; k < marks.length; k++) {
    // بلوک هر شیء: از بعد از «obj» خودش تا شروع «obj» بعدی
    const block = all.slice(marks[k].bodyStart, k + 1 < marks.length ? marks[k + 1].objStart : all.length);
    const sIdx = block.indexOf('stream');
    let dict = sIdx >= 0 ? block.slice(0, sIdx) : block;
    const dictEnd = dict.indexOf('endobj');
    if (dictEnd >= 0) dict = dict.slice(0, dictEnd);
    let stream: string | null = null;
    if (sIdx >= 0) {
      let dStart = sIdx + 6;
      if (block[dStart] === '\r') dStart++;
      if (block[dStart] === '\n') dStart++;
      const dEnd = block.indexOf('endstream', dStart);
      stream = block.slice(dStart, dEnd >= 0 ? dEnd : block.length);
    }
    out.push({ num: marks[k].num, dict, stream });
  }
  return out;
}

/* ---------------- ToUnicode CMap ---------------- */

function hexToBytes(hex: string): number[] {
  const h = hex.replace(/\s+/g, '');
  const out: number[] = [];
  for (let i = 0; i + 1 < h.length; i += 2) out.push(parseInt(h.slice(i, i + 2), 16));
  return out;
}

function utf16beToString(bytes: number[]): string {
  const units: number[] = [];
  let i = 0;
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) i = 2;
  for (; i + 1 < bytes.length; i += 2) units.push((bytes[i] << 8) | bytes[i + 1]);
  return String.fromCharCode.apply(null, units);
}

function parseCMap(obj: PdfObject | undefined): Map<number, string> | null {
  if (!obj || !obj.stream) return null;
  let s: string;
  try {
    s = latin1(inflateSync(Uint8Array.from(latin1Bytes(obj.stream))));
  } catch {
    s = obj.stream;
  }
  if (!s.includes('beginbfchar') && !s.includes('beginbfrange')) return null;
  const map = new Map<number, string>();
  const addRange = (blockRe: RegExp, fn: (m: RegExpExecArray) => void) => {
    let b: RegExpExecArray | null;
    while ((b = blockRe.exec(s))) fn(b);
  };
  addRange(/beginbfchar([\s\S]*?)endbfchar/g, (b) => {
    const ent = /<([0-9A-Fa-f\s]+)>\s*<([0-9A-Fa-f\s]+)>/g;
    let e: RegExpExecArray | null;
    while ((e = ent.exec(b[1]))) {
      const code = parseInt(e[1].replace(/\s+/g, ''), 16);
      if (Number.isFinite(code)) map.set(code, utf16beToString(hexToBytes(e[2])));
    }
  });
  addRange(/beginbfrange([\s\S]*?)endbfrange/g, (b) => {
    const ent = /<([0-9A-Fa-f\s]+)>\s*<([0-9A-Fa-f\s]+)>\s*(<([0-9A-Fa-f\s]+)>|\[([\s\S]*?)\])/g;
    let e: RegExpExecArray | null;
    while ((e = ent.exec(b[1]))) {
      const lo = parseInt(e[1].replace(/\s+/g, ''), 16);
      const hi = parseInt(e[2].replace(/\s+/g, ''), 16);
      if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi < lo || hi - lo > 65535) continue;
      if (e[4] !== undefined) {
        const dstHex = e[4].replace(/\s+/g, '');
        const base = parseInt(dstHex, 16);
        if (!Number.isFinite(base)) continue;
        for (let c = lo; c <= hi; c++) {
          const hex = (base + (c - lo)).toString(16).padStart(dstHex.length, '0');
          map.set(c, utf16beToString(hexToBytes(hex)));
        }
      } else if (e[5] !== undefined) {
        const list = e[5].match(/<([0-9A-Fa-f\s]+)>/g) || [];
        for (let c = lo; c <= hi && c - lo < list.length; c++) {
          map.set(c, utf16beToString(hexToBytes(list[c - lo].slice(1, -1))));
        }
      }
    }
  });
  return map.size ? map : null;
}

function latin1Bytes(s: string): Uint8Array {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
}

/* ---------------- استخراج اصلی PDF ---------------- */

type FontInfo = { type0: boolean; cmap: Map<number, string> | null };

function printableRatio(s: string): number {
  if (!s.length) return 0;
  let ok = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 32 || c === 9 || c === 10 || c === 13) ok++;
  }
  return ok / s.length;
}

function looksLikeContent(s: string): boolean {
  if (!s.includes('BT')) return false;
  if (!(s.includes('Tj') || s.includes('TJ') || s.includes('Tf'))) return false;
  return printableRatio(s) > 0.7;
}

function extractPdf(bytes: Uint8Array): ExtractResult {
  const head = latin1(bytes.subarray(0, 1024));
  if (!head.startsWith('%PDF')) return { ok: false, code: 'unsupported' };

  const all = latin1(bytes);
  const objects = parseObjects(all);

  // فونتها: obj → اطلاعات (Type0؟ ToUnicode؟)
  const fonts = new Map<number, FontInfo>();
  // نام منبع (/F1 …) → شیء فونت
  const resources = new Map<string, number>();
  for (const o of objects) {
    const d = o.dict;
    if (/\/Subtype\s*\/Type0/.test(d) || /\/Type\s*\/Font/.test(d) || /\/BaseFont\s*\//.test(d)) {
      const tu = d.match(/\/ToUnicode\s+(\d+)\s+\d+\s+R/);
      fonts.set(o.num, {
        type0: /\/Subtype\s*\/Type0/.test(d),
        cmap: tu ? parseCMap(objects.find((x) => x.num === Number(tu[1]))) : null,
      });
    }
    for (const r of d.matchAll(/\/(F\d+)\s+(\d+)\s+\d+\s+R/g)) resources.set(r[1], Number(r[2]));
  }

  const pieces: string[] = [];
  for (const o of objects) {
    if (o.stream == null) continue;
    let content: string;
    try {
      content = latin1(inflateSync(Uint8Array.from(latin1Bytes(o.stream))));
    } catch {
      content = o.stream; // stream خام (بدون FlateDecode)
    }
    if (!looksLikeContent(content)) continue; // تصویر/فونت/باینری → کنار
    const text = walkContent(content, (name) => {
      const objNum = resources.get(name);
      return objNum != null ? fonts.get(objNum) || null : null;
    });
    if (text.replace(/\s/g, '')) pieces.push(text);
  }

  const joined = pieces
    .join('\n')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (joined.replace(/\s/g, '').length < 10) return { ok: false, code: 'no-text' };
  return { ok: true, text: joined.slice(0, MAX_EXTRACT_CHARS), truncated: joined.length > MAX_EXTRACT_CHARS };
}

/** رمزگشایی یک رشتهٔ متنی با توجه به فونت جاری */
function decodeStr(bytes: number[], font: FontInfo | null): string {
  if (font?.cmap) {
    const twoByte = font.type0 || Math.max(...font.cmap.keys(), 0) > 255;
    let out = '';
    if (twoByte) {
      for (let i = 0; i + 1 < bytes.length; i += 2) {
        const code = (bytes[i] << 8) | bytes[i + 1];
        out += font.cmap.get(code) ?? '';
      }
    } else {
      for (let i = 0; i < bytes.length; i++) out += font.cmap.get(bytes[i]) ?? (bytes[i] >= 32 ? String.fromCharCode(bytes[i]) : '');
    }
    return out;
  }
  // بدون CMap: UTF-16BE با BOM، یا utf-8، یا latin1
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return utf16beToString(bytes);
  const asUtf8 = new TextDecoder('utf-8', { fatal: false }).decode(Uint8Array.from(bytes));
  if (!asUtf8.includes('\uFFFD')) return asUtf8;
  return latin1(Uint8Array.from(bytes)).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
}

type Token =
  | { t: 'str'; bytes: number[] }
  | { t: 'num'; v: number };

/** بصری → منطقی: خطوط عربی/فارسی در PDF به ترتیب بصری ذخیره میشوند؛
 * کل خط برعکس میشود و اجراهای لاتین/عددی (که خودشان برعکس شدند) دوباره درست میشوند */
function visualToLogical(line: string): string {
  if (!/[\u0600-\u06FF]/.test(line)) return line;
  const rev = Array.from(line).reverse().join('');
  return rev.replace(
    /[0-9A-Za-z\u06F0-\u06F9]+(?:[ .,:%/-][0-9A-Za-z\u06F0-\u06F9]+)*/g,
    (run) => Array.from(run).reverse().join(''),
  );
}

/** پیمایش content stream: فونت جاری، عملگرهای نمایش متن، مرز خط با y */
function walkContent(content: string, fontOf: (name: string) => FontInfo | null): string {
  const n = content.length;
  let i = 0;
  let curFont: FontInfo | null = null;
  let lastName = '';
  let pending: Token[] = [];
  const lines: string[] = [];
  let line = '';
  let curY: number | null = null;

  const flush = () => {
    const t = line.trim();
    if (t) lines.push(visualToLogical(t));
    line = '';
  };

  const readLiteral = (start: number): { bytes: number[]; end: number } => {
    let depth = 1;
    let j = start + 1;
    const bytes: number[] = [];
    while (j < n && depth > 0) {
      const c = content[j];
      if (c === '\\') {
        const nx = content[j + 1];
        if (nx === 'n') bytes.push(10);
        else if (nx === 'r') bytes.push(13);
        else if (nx === 't') bytes.push(9);
        else if (nx >= '0' && nx <= '7') {
          let oct = '';
          let k = j + 1;
          while (k < n && oct.length < 3 && content[k] >= '0' && content[k] <= '7') {
            oct += content[k];
            k++;
          }
          bytes.push(parseInt(oct, 8) & 0xff);
          j = k - 1;
        } else if (nx !== undefined) bytes.push(nx.charCodeAt(0) & 0xff);
        j += 2;
        continue;
      }
      if (c === '(') {
        depth++;
        bytes.push(40);
        j++;
        continue;
      }
      if (c === ')') {
        depth--;
        if (depth === 0) {
          j++;
          break;
        }
        bytes.push(41);
        j++;
        continue;
      }
      bytes.push(c.charCodeAt(0) & 0xff);
      j++;
    }
    return { bytes, end: j };
  };

  const readHex = (start: number): { bytes: number[]; end: number } => {
    let j = start + 1;
    let hex = '';
    while (j < n && content[j] !== '>') {
      hex += content[j];
      j++;
    }
    if (hex.length % 2) hex += '0';
    return { bytes: hexToBytes(hex), end: j + 1 };
  };

  while (i < n) {
    const c = content[i];
    if (c === '(') {
      const r = readLiteral(i);
      pending.push({ t: 'str', bytes: r.bytes });
      i = r.end;
      continue;
    }
    if (c === '<') {
      if (content[i + 1] === '<') {
        i += 2;
        continue;
      }
      const r = readHex(i);
      pending.push({ t: 'str', bytes: r.bytes });
      i = r.end;
      continue;
    }
    if (c === '/') {
      let j = i + 1;
      while (j < n && !/[\s()<>\[\]{}/%]/.test(content[j])) j++;
      lastName = content.slice(i + 1, j);
      i = j;
      continue;
    }
    if (c === '%') {
      // کامنت PDF تا پایان خط پرشود تا محتوایش بهعنوان متن خوانده نشود
      while (i < n && content[i] !== '\n' && content[i] !== '\r') i++;
      continue;
    }
    if (c === '[' || c === ']' || c === '{' || c === '}' || c === '<' || c === '>') {
      i++;
      continue;
    }
    if (/[-\d.]/.test(c) && (/\d/.test(c) || /\d/.test(content[i + 1] || ''))) {
      let j = i;
      if (content[j] === '-' || content[j] === '+') j++;
      while (j < n && /[\d.]/.test(content[j])) j++;
      const v = parseFloat(content.slice(i, j));
      if (Number.isFinite(v)) pending.push({ t: 'num', v });
      i = j;
      continue;
    }
    if (/[A-Za-z'"]/.test(c)) {
      let j = i;
      while (j < n && /[A-Za-z0-9'"]/.test(content[j])) j++;
      const op = content.slice(i, j);
      i = j;
      if (op === 'Tf') {
        if (/^F\d+$/.test(lastName)) curFont = fontOf(lastName);
      } else if (op === 'Tj' || op === "'" || op === '"') {
        for (const tk of pending) if (tk.t === 'str') line += decodeStr(tk.bytes, curFont);
        if (op === "'") flush();
      } else if (op === 'TJ') {
        for (const tk of pending) {
          if (tk.t === 'str') line += decodeStr(tk.bytes, curFont);
          else if (tk.v <= -180) line += ' '; // فاصلهٔ چیدمانی بلند → فاصله
        }
      } else if (op === 'Tm') {
        // همان y = همان خط (تکههای یک جمله با Tm جدا میآیند؛ اختلاف خطوط معمولاً ≥۸)
        const nums = pending.filter((t) => t.t === 'num');
        const y = nums.length ? (nums[nums.length - 1] as { t: 'num'; v: number }).v : null;
        if (line && curY != null && y != null && Math.abs(y - curY) > 5) flush();
        if (y != null) curY = y;
      } else if (op === 'Td' || op === 'TD') {
        const nums = pending.filter((t) => t.t === 'num');
        const ty = nums.length ? (nums[nums.length - 1] as { t: 'num'; v: number }).v : null;
        // فقط جابهجایی عمودی بزرگ (= خط جدید)؛ جابهجاییهای ریز بین کلمهها
        // (در فونتهایی مثل نستعلیق) خط را نمیشکنند و به curY اضافه نمیشوند تا انباشت ندهد
        if (ty != null && Math.abs(ty) > 10) {
          flush();
          curY = (curY ?? 0) + ty;
        }
      } else if (op === 'T*') {
        flush();
      } else if (op === 'ET') {
        // ET مرز خط نیست — کلمات هر خط در BT/ETهای جدا میآیند؛ مرز با y تعیین میشود
      } else if (op === 'ID') {
        const ei = content.indexOf('EI', i);
        i = ei >= 0 ? ei + 2 : n; // دادهٔ تصویر درخطی را رد شو
      }
      pending = [];
      continue;
    }
    i++;
  }
  flush();
  return lines.join('\n');
}

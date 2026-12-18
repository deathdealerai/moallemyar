/**
 * معلم‌یار — استخراج متن از پیوست (فاز ۶: ابزارهای F)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * بدون وابستگی خارجی:
 *  • فایل متنی (txt/md/csv/json یا هر چیز غیر PDF): utf-8 با جایگزینی بایت خراب
 *  • PDF: استخراج رشته‌های متنی از content stream (FlateDecode با zlib یا خام)
 *  • PDF اسکن‌شده/تصویری: صادقانه «no-text» — ادعا نمی‌کنیم متنی هست که نیست
 */
import { inflateSync } from 'node:zlib';

export type ExtractResult =
  | { ok: true; text: string; truncated: boolean }
  | { ok: false; code: 'too-large' | 'unsupported' | 'no-text' };

/** سقف ورودی (بایت decodeشده از base64) */
export const MAX_ATTACH_BYTES = 700_000;
/** سقف متن استخراج‌شده که به مدل می‌رود */
export const MAX_EXTRACT_CHARS = 20_000;

export function extractText(bytes: Uint8Array, fileName: string, mime?: string): ExtractResult {
  if (bytes.length > MAX_ATTACH_BYTES) return { ok: false, code: 'too-large' };
  const lower = (fileName || '').toLowerCase();
  const isPdf = lower.endsWith('.pdf') || /(^|\/)pdf/i.test(mime || '');
  if (isPdf) return extractPdf(bytes);
  const text = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes)
    .replace(/\u0000/g, '')
    .trim();
  if (!text) return { ok: false, code: 'no-text' };
  return { ok: true, text: text.slice(0, MAX_EXTRACT_CHARS), truncated: text.length > MAX_EXTRACT_CHARS };
}

/** بایت → رشتهٔ latin1 (هر بایت یک کاراکتر) — برای جست‌وجوی ساختار PDF */
function latin1(bytes: Uint8Array): string {
  let s = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    s += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CHUNK)) as unknown as number[]);
  }
  return s;
}

function extractPdf(bytes: Uint8Array): ExtractResult {
  const head = latin1(bytes.subarray(0, 1024));
  if (!head.startsWith('%PDF')) return { ok: false, code: 'unsupported' };

  const all = latin1(bytes);
  const pieces: string[] = [];
  let idx = 0;
  for (;;) {
    const s = all.indexOf('stream', idx);
    if (s < 0) break;
    let start = s + 6;
    if (all[start] === '\r') start++;
    if (all[start] === '\n') start++;
    const e = all.indexOf('endstream', start);
    if (e < 0) break;
    idx = e + 9;
    const chunk = bytes.subarray(start, e);
    let content = '';
    try {
      content = latin1(inflateSync(chunk));
    } catch {
      content = latin1(chunk); // stream خام (بدون FlateDecode)
    }
    if (!/\bBT\b/.test(content)) continue; // شیء متنی ندارد (تصویر/فونت)
    const texts = pdfLiterals(content);
    if (texts.length) pieces.push(texts.join(' '));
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

/**
 * رشته‌های literal داخل content stream: (…) با اسکیپ‌های PDF
 * (\\n، \\r، \\t، \\( \\) \\\\ و اکتال \ddd)
 */
function pdfLiterals(content: string): string[] {
  const out: string[] = [];
  const n = content.length;
  let i = 0;
  while (i < n) {
    const ch = content[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch !== '(') {
      i++;
      continue;
    }
    // رشتهٔ literal با paren متوازن
    let depth = 1;
    let j = i + 1;
    let s = '';
    while (j < n && depth > 0) {
      const c = content[j];
      if (c === '\\') {
        const nx = content[j + 1];
        if (nx === 'n') s += '\n';
        else if (nx === 'r') s += '\r';
        else if (nx === 't') s += '\t';
        else if (nx >= '0' && nx <= '7') {
          let oct = '';
          let k = j + 1;
          while (k < n && oct.length < 3 && content[k] >= '0' && content[k] <= '7') {
            oct += content[k];
            k++;
          }
          s += String.fromCharCode(parseInt(oct, 8));
          j = k - 1;
        } else if (nx !== undefined) {
          s += nx;
        }
        j += 2;
        continue;
      }
      if (c === '(') {
        depth++;
        s += c;
        j++;
        continue;
      }
      if (c === ')') {
        depth--;
        if (depth === 0) {
          j++;
          break;
        }
        s += c;
        j++;
        continue;
      }
      s += c;
      j++;
    }
    i = j;
    const t = s.replace(/\s+/g, ' ').trim();
    if (t) out.push(t);
  }
  return out;
}

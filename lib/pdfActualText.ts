/**
 * استخراج متن از PDFهایی که «لایهٔ متنی» آن‌ها خراب است ولی برچسب /ActualText دارند.
 *
 * چرا لازم است؟ خیلی از نرم‌افزارهای مدرسه/سیدا فونت را subset می‌کنند و
 * ToUnicode را با کدهای بی‌معنی (FE00…) پر می‌کنند؛ نتیجه این‌که pdf.js متن را
 * به شکل «︿﹬دریز» می‌خواند. ولی همان فایل معمولاً تگ‌گذاری‌شده (Tagged PDF) است و
 * متن واقعی هر گلیف در `/ActualText` نوشته شده — همان چیزی که Acrobat می‌خواند.
 *
 * pdf.js 3.x مقدار ActualText را دور می‌ریزد، پس این‌جا خودمان:
 *   ۱) آبجکت‌های PDF را با اسکن خطی پیدا می‌کنیم (بدون xref),
 *   ۲) استریم صفحه‌ها را با pako باز می‌کنیم,
 *   ۳) عملگرهای متنی (Tj/TJ/Td/Tm/Tf/BDC…) را تفسیر می‌کنیم,
 *   ۴) متن هر گلیف را از /ActualText برمی‌داریم و با موقعیت مکانی‌اش
 *      به «آیتم متنی» تبدیل می‌کنیم تا همان buildRows جدول بسازد.
 *
 * کاملاً خالص و بدون وابستگی به DOM/Hermes → در وب، اندروید و iOS یکسان کار می‌کند.
 */
import * as pakoNs from 'pako';

// بین باندلرهای مختلف (Metro/Webpack) ممکن است pako به‌صورت default یا namespace بیاید
const pako: any = (pakoNs as any)?.inflate ? pakoNs : (pakoNs as any)?.default ?? pakoNs;

const WB = (s: string) => {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
};
const latin = (bytes: Uint8Array) => {
  let out = '';
  const CH = 8192;
  for (let i = 0; i < bytes.length; i += CH) {
    out += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CH)) as any);
  }
  return out;
};

/* ---------------------------------------------------------------- PDF objects */

type PdfObjs = Map<number, string>;

function scanObjects(raw: string): PdfObjs {
  const objs: PdfObjs = new Map();
  const re = /(\d+)\s+(\d+)\s+obj\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    const id = Number(m[1]);
    const bodyStart = m.index + m[0].length;
    const end = raw.indexOf('endobj', bodyStart);
    objs.set(id, raw.slice(bodyStart, end < 0 ? Math.min(raw.length, bodyStart + 4_000_000) : end));
  }
  return objs;
}

/** استریم داخل یک آبجکت را (در صورت Flate) باز می‌کند */
function inflateBody(body: string, bytes: Uint8Array, objOffset: number): string | null {
  const sIdx = body.indexOf('stream');
  if (sIdx < 0) return null;
  const dict = body.slice(0, sIdx);
  let start = sIdx + 6;
  if (body[start] === '\r') start++;
  if (body[start] === '\n') start++;
  let end = body.indexOf('endstream', start);
  if (end < 0) end = body.length;
  const data = bytes.subarray(objOffset + start, objOffset + end);
  if (/FlateDecode/.test(dict)) {
    try {
      return latin(pako.inflate(data));
    } catch {
      try {
        return latin(pako.inflateRaw(data));
      } catch {
        try {
          return latin(pako.ungzip(data));
        } catch {
          return null;
        }
      }
    }
  }
  if (/\/Filter/.test(dict)) return null; // فیلترهای دیگر (DCT/LZW) متن نیستند
  return latin(data);
}

/* ------------------------------------------------------------------ structural */

type PageRef = { id: number; contents: number[] };

function findPages(objs: PdfObjs): PageRef[] {
  const pages: PageRef[] = [];
  for (const [id, body] of objs) {
    if (!/\/Type\s*\/Page\b(?!s)/.test(body)) continue;
    const contents: number[] = [];
    const arr = body.match(/\/Contents\s*\[([^\]]*)\]/);
    if (arr) {
      for (const mm of arr[1].matchAll(/(\d+)\s+\d+\s+R/g)) contents.push(Number(mm[1]));
    } else {
      const one = body.match(/\/Contents\s+(\d+)\s+\d+\s+R/);
      if (one) contents.push(Number(one[1]));
    }
    pages.push({ id, contents });
  }
  // ترتیب: اگر /Kids در دسترس بود از آن استفاده کن، وگرنه ترتیب شناسه
  let order: number[] = [];
  for (const [, body] of objs) {
    const kids = body.match(/\/Type\s*\/Pages\b[^]*?\/Kids\s*\[([^\]]*)\]/);
    if (kids) {
      for (const mm of kids[1].matchAll(/(\d+)\s+\d+\s+R/g)) order.push(Number(mm[1]));
      break;
    }
  }
  if (order.length) {
    const byId = new Map(pages.map((p) => [p.id, p]));
    const sorted = order.map((id) => byId.get(id)).filter(Boolean) as PageRef[];
    // Kids ممکن است گره میانی (/Pages) باشد؛ در آن حالت ترتیب شناسه
    if (sorted.length === pages.length) return sorted;
  }
  return pages.sort((a, b) => a.id - b.id);
}

/* ---------------------------------------------------------------- token scanner */

type Tok = { t: 'num'; v: number } | { t: 'str'; v: string } | { t: 'arr'; v: any[] } | { t: 'name'; v: string } | { t: 'op'; v: string } | { t: 'dict'; v: string };

/** توکن‌ساز سبک برای استریم محتوا (رشته‌ها، هگز، آرایه، نام، عدد، عملگر) */
function tokenize(cs: string): Tok[] {
  const out: Tok[] = [];
  const n = cs.length;
  let i = 0;
  const isDelim = (c: string) => '()<>[]{}/%'.includes(c);
  const isWs = (c: string) => c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === '\f' || c === '\0';
  while (i < n) {
    const c = cs[i];
    if (isWs(c)) { i++; continue; }
    if (c === '%') { while (i < n && cs[i] !== '\n') i++; continue; }
    if (c === '(') {
      // رشتهٔ تحت‌اللفظی با پرانتز تودرتو و escape
      let depth = 1; i++; let s = '';
      while (i < n && depth > 0) {
        const ch = cs[i];
        if (ch === '\\') {
          const nx = cs[i + 1];
          const esc: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
          if (nx in esc) { s += esc[nx]; i += 2; }
          else if (/[0-7]/.test(nx)) { const oct = cs.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)![0]; s += String.fromCharCode(parseInt(oct, 8)); i += 1 + oct.length; }
          else { i += 2; }
          continue;
        }
        if (ch === '(') depth++;
        else if (ch === ')') { depth--; if (!depth) { i++; break; } }
        s += ch; i++;
      }
      out.push({ t: 'str', v: s });
      continue;
    }
    if (c === '<' && cs[i + 1] === '<') {
      // دیکشنری درون‌خطی: تا <<…>> متوازن
      let depth = 0; const start = i;
      while (i < n) {
        if (cs[i] === '<' && cs[i + 1] === '<') { depth++; i += 2; continue; }
        if (cs[i] === '>' && cs[i + 1] === '>') { depth--; i += 2; if (!depth) break; continue; }
        i++;
      }
      out.push({ t: 'dict', v: cs.slice(start, i) });
      continue;
    }
    if (c === '<') {
      const end = cs.indexOf('>', i);
      let hex = end < 0 ? '' : cs.slice(i + 1, end).replace(/[^0-9A-Fa-f]/g, '');
      if (hex.length % 2) hex += '0';
      out.push({ t: 'str', v: hexToBytes(hex) });
      i = end < 0 ? n : end + 1;
      continue;
    }
    if (c === '/') {
      let j = i + 1;
      while (j < n && !isWs(cs[j]) && !isDelim(cs[j])) j++;
      out.push({ t: 'name', v: cs.slice(i + 1, j) });
      i = j;
      continue;
    }
    if (c === '[') { out.push({ t: 'arr', v: [] }); i++; continue; }
    if (c === ']') { i++; continue; }
    if (c === ']' || c === '}' || c === '{') { i++; continue; }
    // عدد یا عملگر
    let j = i;
    while (j < n && !isWs(cs[j]) && !isDelim(cs[j])) j++;
    if (j === i) { i++; continue; }
    const word = cs.slice(i, j);
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) out.push({ t: 'num', v: parseFloat(word) });
    else out.push({ t: 'op', v: word });
    i = j;
  }
  return out;
}

/** بایت‌های خام یک رشته (لحظه‌ای) را به char-code رشته تبدیل می‌کند */
function hexToBytes(hex: string): string {
  let s = '';
  for (let k = 0; k + 2 <= hex.length; k += 2) s += String.fromCharCode(parseInt(hex.slice(k, k + 2), 16));
  return s;
}

/** متن ActualText: هگز به UTF-16BE */
function hexToUtf16(hex: string): string {
  let h = hex.startsWith('FEFF') || hex.startsWith('feff') ? hex.slice(4) : hex;
  if (h.length % 4) h = h.slice(0, h.length - (h.length % 4));
  let s = '';
  for (let k = 0; k + 4 <= h.length; k += 4) s += String.fromCharCode(parseInt(h.slice(k, k + 4), 16));
  return s;
}

function actualTextFromDict(dict: string): string | null {
  const m = dict.match(/\/ActualText\s*(?:<([0-9A-Fa-f\s]*)>|\(([^)]*)\))/);
  if (!m) return null;
  if (m[1] != null) return hexToUtf16(m[1].replace(/\s+/g, ''));
  return m[2] || null;
}

/* -------------------------------------------------------------- text extraction */

export type GlyphRec = { s: string; x: number; y: number; size: number; font: string; adv: number };

const mul = (a: number[], b: number[]) => [
  a[0] * b[0] + a[1] * b[2],
  a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2],
  a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4],
  a[4] * b[1] + a[5] * b[3] + b[5],
];

/**
 * گلیف‌های یک استریم محتوا را با متن و موقعیت برمی‌گرداند.
 * اگر هیچ ActualText ای نبود، آرایهٔ خالی برمی‌گردد (یعنی فایل به این روش نیاز ندارد).
 */
export function glyphsFromContent(cs: string, fonts: FontSet = {}): GlyphRec[] {
  const toks = tokenize(cs);
  const out: GlyphRec[] = [];
  let ctm = [1, 0, 0, 1, 0, 0];
  let tm = [1, 0, 0, 1, 0, 0];
  let tlm = [1, 0, 0, 1, 0, 0];
  let size = 10;
  let font = '';
  let leading = 0;
  const stack: number[][] = [];
  const actualStack: (string | null)[] = [];
  let sawActual = false;
  const arrs: any[][] = [];

  const show = (raw: string) => {
    if (!raw) return;
    const act = actualStack.length ? actualStack[actualStack.length - 1] : null;
    const str = act != null && act !== '' ? act : decodeCodes(raw, fonts[font]);
    const trm = mul(tm, ctm);
    const fi0 = fonts[font];
    const codes0 = toCodes(raw, fi0);
    let w0 = 0;
    for (const c of codes0) w0 += fi0?.widths.get(c) ?? fi0?.dw ?? 500;
    const advF = Math.max(0.5, (w0 / 1000) * size * Math.abs(ctm[0] || 1));
    out.push({ s: str, x: trm[4], y: trm[5], size, font, adv: advF });
    // پیشروی واقعی گلیف بر اساس جدول عرض فونت
    const fi = fonts[font];
    const codes = toCodes(raw, fi);
    let wSum = 0;
    for (const c of codes) wSum += fi?.widths.get(c) ?? fi?.dw ?? 500;
    const advText = (wSum / 1000) * size * (act ? Math.max(1, (act as string).length) / Math.max(1, codes.length) : 1);
    tm = mul([1, 0, 0, 1, Math.max(0.5, advText), 0], tm);
  };

  for (let i = 0; i < toks.length; i++) {
    const tk = toks[i];
    if (tk.t === 'dict') continue;
    if (tk.t === 'arr') { arrs.push(tk.v); continue; }
    if (tk.t !== 'op') continue;
    const op = tk.v;
    const numAt = (k: number) => {
      const v = toks[k - k + (k - 0)];
      return v;
    };
    void numAt;
    const back = (k: number) => {
      // k عدد قبل از عملگر
      const vals: number[] = [];
      for (let p = i - 1; p >= 0 && vals.length < k; p--) {
        const t = toks[p];
        if (t.t === 'num') vals.unshift(t.v);
        else if (t.t === 'op' || t.t === 'dict') break;
      }
      return vals;
    };
    switch (op) {
      case 'q':
        stack.push(ctm.slice());
        break;
      case 'Q':
        if (stack.length) ctm = stack.pop()!;
        break;
      case 'cm': {
        const a = back(6);
        if (a.length === 6) ctm = mul(a, ctm);
        break;
      }
      case 'BT':
        tm = [1, 0, 0, 1, 0, 0];
        tlm = tm.slice();
        break;
      case 'Tf': {
        // /F1 12 Tf
        for (let p = i - 1; p >= 0; p--) {
          const t = toks[p];
          if (t.t === 'name') { font = t.v; break; }
          if (t.t === 'op') break;
        }
        const s = back(1);
        if (s.length) size = Math.abs(s[0]) || size;
        break;
      }
      case 'TL': {
        const a = back(1);
        if (a.length) leading = a[0];
        break;
      }
      case 'Tm': {
        const a = back(6);
        if (a.length === 6) { tm = a.slice(); tlm = a.slice(); }
        break;
      }
      case 'Td': {
        const a = back(2);
        if (a.length === 2) { tlm = mul([1, 0, 0, 1, a[0], a[1]], tlm); tm = tlm.slice(); }
        break;
      }
      case 'TD': {
        const a = back(2);
        if (a.length === 2) { leading = -a[1]; tlm = mul([1, 0, 0, 1, a[0], a[1]], tlm); tm = tlm.slice(); }
        break;
      }
      case 'T*':
        tlm = mul([1, 0, 0, 1, 0, -leading], tlm);
        tm = tlm.slice();
        break;
      case 'BDC': {
        // نام + دیکشنری
        let dict: string | null = null;
        for (let p = i - 1, seen = 0; p >= 0 && seen < 2; p--) {
          const t = toks[p];
          if (t.t === 'dict') { dict = t.v; seen++; }
          else if (t.t === 'name') { seen++; }
          else if (t.t === 'op') break;
        }
        let act: string | null = null;
        if (dict) act = actualTextFromDict(dict);
        if (act != null) sawActual = true;
        actualStack.push(act);
        break;
      }
      case 'BMC':
        actualStack.push(null);
        break;
      case 'EMC':
        actualStack.pop();
        break;
      case 'Tj': {
        for (let p = i - 1; p >= 0; p--) {
          const t = toks[p];
          if (t.t === 'str') { show(t.v); break; }
          if (t.t === 'op') break;
        }
        break;
      }
      case 'TJ': {
        // آرایهٔ آخرین […]
        let start = i - 1;
        while (start >= 0 && toks[start].t !== 'arr') start--;
        if (start >= 0) {
          let s = '';
          for (let p = start + 1; p < i; p++) if (toks[p].t === 'str') s += decodeCodes((toks[p] as any).v, fonts[font]);
          show(s);
        }
        break;
      }
      case "'":
      case '"': {
        tlm = mul([1, 0, 0, 1, 0, -leading], tlm);
        tm = tlm.slice();
        for (let p = i - 1; p >= 0; p--) {
          const t = toks[p];
          if (t.t === 'str') { show(t.v); break; }
          if (t.t === 'op') break;
        }
        break;
      }
      default:
        break;
    }
  }
  return sawActual ? out : [];
}

type FontInfo = { map: Map<number, string>; twoByte: boolean; widths: Map<number, number>; dw: number };
type FontSet = Record<string, FontInfo>;

function toCodes(raw: string, fi?: FontInfo): number[] {
  const twoByte = fi ? fi.twoByte : raw.length % 2 === 0 && / /.test(raw);
  const codes: number[] = [];
  if (twoByte) {
    for (let i = 0; i + 2 <= raw.length; i += 2) codes.push((raw.charCodeAt(i) << 8) | raw.charCodeAt(i + 1));
  } else {
    for (let i = 0; i < raw.length; i++) codes.push(raw.charCodeAt(i));
  }
  return codes;
}

/** کدهای یک رشته را با نقشهٔ ToUnicode همان فونت به متن تبدیل می‌کند */
function decodeCodes(raw: string, fi?: FontInfo): string {
  let out = '';
  for (const c of toCodes(raw, fi)) {
    const u = fi?.map.get(c);
    if (u != null) out += u;
    else out += String.fromCharCode(c);
  }
  return out;
}

/* --------------------------------------------------------------- run building */

type Run = { str: string; x: number; y: number; w: number; h: number };

/** گلیف‌ها را به «اجراهای» متنی (شبیه آیتم‌های pdf.js) تبدیل می‌کند */
export function glyphsToRuns(g: GlyphRec[]): Run[] {
  const runs: Run[] = [];
  let cur:
    | { parts: string[]; x0: number; x1: number; y: number; size: number; font: string; lastX: number }
    | null = null;
  const wrap = (s0: string) => (s0.length > 1 ? '\u0001' + s0 + '\u0002' : s0);
  for (const it of g) {
    const sameLine = cur ? Math.abs(it.y - cur.y) <= Math.max(1.2, it.size * 0.55) : false;
    const sameFont = cur ? cur.font === it.font : false;
    // پیوستگی مکانی: فاصلهٔ مطلق بین گلیف‌ها (متن فارسی از راست به چپ پیش می‌رود)
    const d = cur ? Math.abs(it.x - cur.lastX) : Infinity;
    const limit = cur ? Math.max(2.5, it.size * 1.05) : 0;
    const near = cur ? d <= limit : false;
    if (cur && sameLine && sameFont && near) {
      cur.parts.push(wrap(it.s));
      cur.x0 = Math.min(cur.x0, it.x);
      cur.x1 = Math.max(cur.x1, it.x + it.adv);
      cur.lastX = it.x;
    } else {
      if (cur) {
        runs.push({ str: cur.parts.join(''), x: cur.x0, y: cur.y, w: Math.max(1, cur.x1 - cur.x0), h: cur.size });
      }
      cur = { parts: [wrap(it.s)], x0: it.x, x1: it.x + it.adv, y: it.y, size: it.size, font: it.font, lastX: it.x };
    }
  }
  if (cur) runs.push({ str: cur.parts.join(''), x: cur.x0, y: cur.y, w: Math.max(1, cur.x1 - cur.x0), h: cur.size });
  return runs.filter((r) => r.str.replace(/[\u0001\u0002\s]/g, '') !== '');
}

/* ------------------------------------------------------------------ ToUnicode */

function parseToUnicode(cm: string): Map<number, string> {
  const map = new Map<number, string>();
  const u16 = (hex: string) => {
    let s = '';
    for (let k = 0; k + 4 <= hex.length; k += 4) s += String.fromCharCode(parseInt(hex.slice(k, k + 4), 16));
    return s;
  };
  const bf = cm.match(/beginbfchar([\s\S]*?)endbfchar/g) || [];
  for (const block of bf) {
    for (const m of block.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      const src = parseInt(m[1], 16);
      map.set(src, u16(m[2]));
    }
  }
  const br = cm.match(/beginbfrange([\s\S]*?)endbfrange/g) || [];
  for (const block of br) {
    // <lo> <hi> <dst>   یا   <lo> <hi> [<d1> <d2> ...]
    const re = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([^\]]*)\])/g;
    for (const m of block.matchAll(re)) {
      const lo = parseInt(m[1], 16);
      const hi = parseInt(m[2], 16);
      if (m[3] != null) {
        const base = u16(m[3]);
        const head = base.slice(0, -1);
        const lastCode = base.charCodeAt(base.length - 1);
        for (let c = lo; c <= hi && c - lo < 65535; c++) {
          map.set(c, head + String.fromCharCode(lastCode + (c - lo)));
        }
      } else if (m[4] != null) {
        const items = Array.from(m[4].matchAll(/<([0-9A-Fa-f]+)>/g)).map((x) => u16(x[1]));
        items.forEach((v, k) => map.set(lo + k, v));
      }
    }
  }
  return map;
}

/** جدول عرض گلیف‌ها: /W (فونت CID) یا /Widths (فونت ساده) — به هزارم em */
function parseWidths(fo: string, objs: PdfObjs): Map<number, number> {
  const widths = new Map<number, number>();
  const desc = fo.match(/\/DescendantFonts\s*\[\s*(\d+)\s+\d+\s+R/);
  const body = desc && objs.has(Number(desc[1])) ? objs.get(Number(desc[1]))! : fo;
  const w = body.match(/\/W\s*\[([\s\S]*?)\]/);
  if (w) {
    const toks = w[1].match(/\[[^\]]*\]|-?\d+\.?\d*/g) || [];
    let i = 0;
    while (i < toks.length) {
      const first = Number(toks[i]);
      if (Number.isNaN(first)) { i++; continue; }
      const next = toks[i + 1];
      if (next && next.startsWith('[')) {
        const arr = (next.match(/-?\d+\.?\d*/g) || []).map(Number);
        arr.forEach((v, k) => widths.set(first + k, v));
        i += 2;
      } else {
        const last = Number(next);
        const val = Number(toks[i + 2]);
        if (Number.isFinite(last) && Number.isFinite(val)) {
          for (let c = first; c <= last && c - first < 65535; c++) widths.set(c, val);
        }
        i += 3;
      }
    }
  }
  const w2 = fo.match(/\/Widths\s*\[([^\]]*)\]/);
  if (w2) {
    const fc = Number((fo.match(/\/FirstChar\s+(\d+)/) || [])[1] || 0);
    (w2[1].match(/-?\d+\.?\d*/g) || []).map(Number).forEach((v, k) => widths.set(fc + k, v));
  }
  return widths;
}

function defaultWidth(fo: string, objs: PdfObjs): number {
  const desc = fo.match(/\/DescendantFonts\s*\[\s*(\d+)\s+\d+\s+R/);
  const body = desc && objs.has(Number(desc[1])) ? objs.get(Number(desc[1]))! : fo;
  const dw = body.match(/\/DW\s+(-?\d+\.?\d*)/);
  return dw ? Number(dw[1]) : 500;
}

function resolve(dict: string, key: string): string | null {
  const m = dict.match(new RegExp('/' + key + '\\s*(\\d+)\\s+\\d+\\s+R'));
  return m ? m[1] : null;
}

/** نقشهٔ منابع فونت یک صفحه: نام منبع → {map, twoByte} */
function fontSet(objs: PdfObjs, raw: string, data: Uint8Array, pageBody: string): FontSet {
  let res = pageBody;
  const resRef = resolve(pageBody, 'Resources');
  if (resRef && objs.has(Number(resRef))) res = objs.get(Number(resRef))!;
  const fontDictMatch = res.match(/\/Font\s*(<<[\s\S]*?>>|(\d+)\s+\d+\s+R)/);
  let fontDict = '';
  if (fontDictMatch) {
    if (fontDictMatch[1].startsWith('<<')) fontDict = fontDictMatch[1];
    else if (fontDictMatch[2] && objs.has(Number(fontDictMatch[2]))) fontDict = objs.get(Number(fontDictMatch[2]))!;
  }
  const out: FontSet = {};
  for (const m of fontDict.matchAll(/\/([A-Za-z0-9#]+)\s+(\d+)\s+\d+\s+R/g)) {
    const name = m[1];
    const fo = objs.get(Number(m[2]));
    if (!fo) continue;
    const twoByte = /\/Type0/.test(fo) || /Identity-H/.test(fo);
    const tuRef = resolve(fo, 'ToUnicode');
    let map = new Map<number, string>();
    if (tuRef) {
      const tbody = objs.get(Number(tuRef));
      if (tbody) {
        const key = `${tuRef} 0 obj`;
        const at = raw.indexOf(key);
        const cm = inflateBody(tbody, data, at >= 0 ? at + key.length : 0);
        if (cm) map = parseToUnicode(cm);
      }
    }
    out[name] = { map, twoByte: !!twoByte, widths: parseWidths(fo, objs), dw: defaultWidth(fo, objs) };
  }
  return out;
}

/* ---------------------------------------------------------------------- public */

export type ActualPage = { items: { str: string; x: number; y: number; w: number; h: number }[] };

/** آیا این فایل با روش ActualText قابل خواندن است؟ (و اگر بله، آیتم‌های هر صفحه) */
export function extractActualTextPages(data: Uint8Array): ActualPage[] {
  const raw = latin(data);
  const objs = scanObjects(raw);
  const pages = findPages(objs);
  const result: ActualPage[] = [];
  for (const pg of pages) {
    const glyphs: GlyphRec[] = [];
    const pageBody = objs.get(pg.id) || '';
    const fonts = fontSet(objs, raw, data, pageBody);
    for (const cid of pg.contents) {
      const body = objs.get(cid);
      if (!body || body.indexOf('stream') < 0) continue;
      // موقعیت بایت استریم را برای باز کردن نیاز داریم: مجدداً در raw پیدا می‌کنیم
      const key = `${cid} 0 obj`;
      const at = raw.indexOf(key);
      const cs = inflateBody(body, data, at >= 0 ? at + key.length : 0);
      if (!cs) continue;
      if (cs.indexOf('ActualText') < 0) continue;
      glyphs.push(...glyphsFromContent(cs, fonts));
    }
    if (glyphs.length) result.push({ items: glyphsToRuns(glyphs) });
  }
  return result;
}

/** برای اطمینان: آیا فایل ActualText دارد؟ (سریع، بدون تفسیر کامل) */
export function hasActualText(data: Uint8Array): boolean {
  // فقط دنبال نشانه در بایت‌های خام می‌گردیم؛ کافی است برای تصمیم‌گیری
  const raw = latin(data.subarray(0, Math.min(data.length, 6_000_000)));
  return raw.indexOf('/ActualText') >= 0;
}

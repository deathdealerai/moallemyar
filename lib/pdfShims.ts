/**
 * پیش‌نیازهای موتور PDF در محیط بومی (Hermes)
 * چیزهایی که در Node/مرورگر هست و در React Native نیست:
 * TextDecoder/TextEncoder، structuredClone، Promise.withResolvers و چند کلاس گرافیکی.
 * این فایل فقط در مسیر بومی import می‌شود.
 */

/* eslint-disable no-var */
declare const global: any;
const g: any = typeof globalThis !== 'undefined' ? globalThis : global;

// ---------- TextDecoder ----------
const CP1252: Record<number, number> = {
  0x80: 0x20ac, 0x82: 0x201a, 0x83: 0x0192, 0x84: 0x201e, 0x85: 0x2026, 0x86: 0x2020, 0x87: 0x2021,
  0x88: 0x02c6, 0x89: 0x2030, 0x8a: 0x0160, 0x8b: 0x2039, 0x8c: 0x0152, 0x8e: 0x017d, 0x91: 0x2018,
  0x92: 0x2019, 0x93: 0x201c, 0x94: 0x201d, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014, 0x98: 0x02dc,
  0x99: 0x2122, 0x9a: 0x0161, 0x9b: 0x203a, 0x9c: 0x0153, 0x9e: 0x017e, 0x9f: 0x0178,
};

function decodeUtf8(u8: Uint8Array): string {
  let out = '';
  let i = 0;
  while (i < u8.length) {
    const b0 = u8[i++];
    if (b0 < 0x80) { out += String.fromCharCode(b0); continue; }
    if (b0 >= 0xc2 && b0 <= 0xdf && i < u8.length) {
      const b1 = u8[i++];
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
    } else if (b0 >= 0xe0 && b0 <= 0xef && i + 1 < u8.length) {
      const b1 = u8[i++], b2 = u8[i++];
      out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
    } else if (b0 >= 0xf0 && b0 <= 0xf4 && i + 2 < u8.length) {
      const b1 = u8[i++], b2 = u8[i++], b3 = u8[i++];
      let cp = ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
      cp -= 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    } else {
      out += '\ufffd';
    }
  }
  return out;
}

function decodeBytes(u8: Uint8Array, label: string): string {
  const enc = (label || 'utf-8').toLowerCase();
  if (enc === 'utf-16be' || enc === 'utf-16' || enc === 'utf-16be_le') {
    let out = '';
    for (let i = 0; i + 1 < u8.length; i += 2) out += String.fromCharCode((u8[i] << 8) | u8[i + 1]);
    return out;
  }
  if (enc === 'utf-16le') {
    let out = '';
    for (let i = 0; i + 1 < u8.length; i += 2) out += String.fromCharCode(u8[i] | (u8[i + 1] << 8));
    return out;
  }
  if (enc === 'utf-8' || enc === 'utf8' || enc === 'unicode-1-1-utf-8') return decodeUtf8(u8);
  // latin1 / windows-1252 / ascii
  let out = '';
  for (let i = 0; i < u8.length; i++) out += String.fromCharCode(CP1252[u8[i]] || u8[i]);
  return out;
}

class TextDecoderShim {
  encoding: string;
  fatal = false;
  ignoreBOM = false;
  constructor(label = 'utf-8') { this.encoding = label; }
  decode(input?: ArrayBufferView | ArrayBuffer | null): string {
    if (!input) return '';
    const u8 = input instanceof Uint8Array
      ? input
      : new Uint8Array((input as ArrayBuffer).byteLength !== undefined ? (input as any) : (input as any).buffer);
    return decodeBytes(u8, this.encoding);
  }
}

class TextEncoderShim {
  encoding = 'utf-8';
  encode(str = ''): Uint8Array {
    const s = String(str);
    const bytes: number[] = [];
    for (let i = 0; i < s.length; i++) {
      let cp = s.charCodeAt(i);
      if (cp >= 0xd800 && cp <= 0xdbff && i + 1 < s.length) {
        const lo = s.charCodeAt(i + 1);
        if (lo >= 0xdc00 && lo <= 0xdfff) { cp = ((cp - 0xd800) << 10) + (lo - 0xdc00) + 0x10000; i++; }
      }
      if (cp < 0x80) bytes.push(cp);
      else if (cp < 0x800) bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
      else if (cp < 0x10000) bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      else bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    }
    return new Uint8Array(bytes);
  }
  encodeInto(str: string, dest: Uint8Array): { read: number; written: number } {
    const out = this.encode(str);
    const n = Math.min(out.length, dest.length);
    dest.set(out.subarray(0, n));
    return { read: str.length, written: n };
  }
}

// ---------- نصب روی global ----------
if (typeof g.TextDecoder === 'undefined') g.TextDecoder = TextDecoderShim;
if (typeof g.TextEncoder === 'undefined') g.TextEncoder = TextEncoderShim;

if (typeof g.structuredClone === 'undefined') {
  g.structuredClone = (v: any) => {
    try { return JSON.parse(JSON.stringify(v)); } catch { return v; }
  };
}

if (typeof g.Promise !== 'undefined' && typeof (g.Promise as any).withResolvers === 'undefined') {
  (g.Promise as any).withResolvers = function withResolvers<T>() {
    let resolve!: (v: T | PromiseLike<T>) => void;
    let reject!: (e?: any) => void;
    const P: any = g.Promise;
    const promise: Promise<T> = new P((res: any, rej: any) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
  };
}

// کلاس‌های گرافیکی — فقط برای جلوگیری از ReferenceError در مسیر استخراج متن
if (typeof g.DOMMatrix === 'undefined') {
  g.DOMMatrix = class DOMMatrix {
    a = 1; b = 0; c = 0; d = 1; e = 0; f = 0;
    constructor(init?: any) {
      if (Array.isArray(init) && init.length >= 6) {
        [this.a, this.b, this.c, this.d, this.e, this.f] = init;
      }
    }
    multiplySelf() { return this; }
    translate() { return this; }
    scale() { return this; }
    invertSelf() { return this; }
  };
}
if (typeof g.Path2D === 'undefined') g.Path2D = class Path2D {};
if (typeof g.ImageData === 'undefined') {
  g.ImageData = class ImageData {
    width: number; height: number; data: Uint8ClampedArray;
    constructor(w = 0, h = 0) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); }
  };
}

if (typeof g.navigator === 'undefined') g.navigator = { userAgent: 'ReactNative', platform: 'ReactNative', product: 'ReactNative' };
else if (!g.navigator.userAgent) {
  try { (g.navigator as any).userAgent = 'ReactNative'; } catch {}
}

export {};

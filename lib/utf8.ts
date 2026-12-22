/**
 * رمزگشای UTF-8 بدون وابستگی به TextDecoder.
 *
 * چرا؟ در هرمس (موتور جاوااسکریپت اندروید) `TextDecoder` سراسری وجود ندارد،
 * ولی در مرورگر هست. کدهای جریانی پاسخ هوش مصنوعی از `new TextDecoder()`
 * استفاده می‌کردند؛ نتیجه روی گوشی: «undefined is not a function» و از کار
 * افتادن دستیار هوشمند، در حالی که نسخهٔ وب سالم بود.
 *
 * این ماژول همان رابط را می‌دهد: اگر TextDecoder موجود باشد از آن استفاده
 * می‌کند، وگرنه با یک رمزگشای کوچک UTF-8 (با نگه‌داشتن بایت‌های ناقصِ چندبایتی
 * بین تکه‌ها) کار را انجام می‌دهد.
 */
export type Utf8Decoder = {
  decode: (chunk?: Uint8Array, opts?: { stream?: boolean }) => string;
};

export function decodeUtf8Fallback(bytes: Uint8Array, carry: number[] = [], stream = true): { text: string; carry: number[] } {
  const all = carry.length ? Uint8Array.from([...carry, ...bytes]) : bytes;
  let out = '';
  let i = 0;
  while (i < all.length) {
    const b = all[i];
    let need = 0;
    let cp = 0;
    if (b < 0x80) {
      out += String.fromCharCode(b);
      i += 1;
      continue;
    } else if ((b & 0xe0) === 0xc0) {
      need = 1;
      cp = b & 0x1f;
    } else if ((b & 0xf0) === 0xe0) {
      need = 2;
      cp = b & 0x0f;
    } else if ((b & 0xf8) === 0xf0) {
      need = 3;
      cp = b & 0x07;
    } else {
      // بایت آغازین نامعتبر — نادیده بگیر (به‌جای شکستن کل جریان)
      i += 1;
      continue;
    }
    if (i + need >= all.length) {
      // تکهٔ ناقص: برای فراخوانی بعدی نگه دار
      if (stream) return { text: out, carry: Array.from(all.slice(i)) };
      // در حالت پایانی، بایت‌های ناقص را رها کن
      return { text: out, carry: [] };
    }
    let ok = true;
    for (let k = 1; k <= need; k += 1) {
      const cb = all[i + k];
      if ((cb & 0xc0) !== 0x80) {
        ok = false;
        break;
      }
      cp = (cp << 6) | (cb & 0x3f);
    }
    if (!ok) {
      i += 1;
      continue;
    }
    out += String.fromCodePoint(cp);
    i += need + 1;
  }
  return { text: out, carry: [] };
}

export function createUtf8Decoder(): Utf8Decoder {
  const TD: any = (globalThis as any).TextDecoder;
  if (typeof TD === 'function') {
    const d = new TD('utf-8');
    return { decode: (chunk?: Uint8Array, opts?: { stream?: boolean }) => d.decode(chunk, opts) };
  }
  let carry: number[] = [];
  return {
    decode(chunk?: Uint8Array, opts?: { stream?: boolean }) {
      const stream = opts?.stream !== false;
      if (!chunk) {
        // پایان جریان: باقی‌مانده را رها کن
        carry = [];
        return '';
      }
      const { text, carry: next } = decodeUtf8Fallback(chunk, carry, stream);
      carry = next;
      return text;
    },
  };
}

/**
 * معلم‌یار — کلیدهای مشترک همهٔ کاربران («شارژ خودکار»)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * دو راه برای اینکه کلیدهای هوش مصنوعی به‌جای یک دستگاه، به دست همهٔ کاربران برنامه برسد:
 *  ۱) تعبیه در build: `EXPO_PUBLIC_GEMINI_KEYS` و `EXPO_PUBLIC_GROQ_KEYS` (جداشده با ویرگول)
 *     هنگام ساخت نسخه در کد برنامه جاسازی می‌شوند و روی همهٔ دستگاه‌ها کار می‌کنند.
 *  ۲) فهرست زنده: `EXPO_PUBLIC_KEYS_URL` نشانی یک JSON با ساختار {"gemini":[...],"groq":[...]}
 *     تا بدون انتشار نسخهٔ جدید، کلیدها را برای همهٔ کاربران عوض/شارژ کرد.
 * کلیدهای شخصی معلم (localStorage) بر همهٔ این‌ها اولویت دارند و جدای از این‌ها نگه داشته می‌شوند.
 */

export type KeyBankName = 'gemini' | 'groq';

function envStr(name: string): string {
  // دسترسی ایستا به process.env تا Expo هنگام build مقادیر را جایگزین کند
  // (دسترسی پویا (process.env[name]) در build جاسازی نمی‌شود)
  let v: unknown = '';
  try {
    if (name === 'EXPO_PUBLIC_GEMINI_KEY') v = process.env.EXPO_PUBLIC_GEMINI_KEY;
    else if (name === 'EXPO_PUBLIC_GEMINI_KEYS') v = process.env.EXPO_PUBLIC_GEMINI_KEYS;
    else if (name === 'EXPO_PUBLIC_GROQ_KEYS') v = process.env.EXPO_PUBLIC_GROQ_KEYS;
    else if (name === 'EXPO_PUBLIC_KEYS_URL') v = process.env.EXPO_PUBLIC_KEYS_URL;
  } catch {
    /* process در برخی محیط‌ها تعریف نشده */
  }
  return typeof v === 'string' ? v : '';
}

/** کلیدهای تعبیه‌شده در build — با ویرگول یا خط جدید از هم جدا می‌شوند */
export function envKeyList(name: string): string[] {
  return envStr(name)
    .split(/[,\n]/)
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 50);
}

/** همهٔ کلیدهای عمومی تعبیه‌شده در نسخهٔ برنامه */
export function envSharedKeys(bank: KeyBankName): string[] {
  if (bank === 'gemini') {
    return [...new Set([...envKeyList('EXPO_PUBLIC_GEMINI_KEYS'), ...envKeyList('EXPO_PUBLIC_GEMINI_KEY')])];
  }
  return [...new Set(envKeyList('EXPO_PUBLIC_GROQ_KEYS'))];
}

export function keysUrl(): string {
  return envStr('EXPO_PUBLIC_KEYS_URL').trim();
}

/* ---------------- فهرست زندهٔ دور (اختیاری) ---------------- */

type Feed = { banks: Partial<Record<KeyBankName, string[]>>; at: number };
let feed: Feed | null = null;

function sanitize(list: unknown): string[] {
  return Array.isArray(list) ? list.map((x) => String((x as any) ?? '').trim()).filter(Boolean).slice(0, 50) : [];
}

/** تحلیل تحمل‌پذیر متن فهرست: JSON سخت‌گیرانه، سپس نادیده‌گرفتن خطوط // (JSONC)،
 *  و بازکردن بدنهٔ نقل‌قول‌شده. هر چیز دیگری → null */
export function parseManifestText(raw: string): { gemini: string[]; groq: string[] } | null {
  const attempt = (text: string): { gemini: string[]; groq: string[] } | null => {
    let j: unknown;
    try {
      j = JSON.parse(text);
    } catch {
      return null;
    }
    if (typeof j === 'string') {
      try {
        j = JSON.parse(j);
      } catch {
        return null;
      }
    }
    if (!j || typeof j !== 'object') return null;
    const m = j as { gemini?: unknown; groq?: unknown };
    return { gemini: sanitize(m.gemini), groq: sanitize(m.groq) };
  };
  const t = raw.trim();
  return attempt(t) ?? attempt(t.replace(/^\s*\/\/.*$/gm, ''));
}

/** دریافت فهرست کلیدهای مشترک از نشانی مخزن زنده؛ بی‌صدا و بدون وقفه در کار معلم */
export async function refreshSharedKeys(opts?: { force?: boolean }): Promise<void> {
  const url = keysUrl();
  if (!url) return;
  if (!opts?.force && feed && Date.now() - feed.at < 10 * 60 * 1000) return;
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return;
    const m = parseManifestText(await res.text());
    if (!m) return;
    feed = { banks: { gemini: m.gemini, groq: m.groq }, at: Date.now() };
  } catch {
    /* شبکه در دسترس نیست — از همان کلیدهای تعبیه‌شده استفاده می‌شود */
  }
}

/** کلیدهای فهرست زنده (در صورت دریافت موفق) */
export function remoteSharedKeys(bank: KeyBankName): string[] {
  return feed?.banks[bank] || [];
}

/** همهٔ کلیدهای مشترک برنامه: تعبیه‌شده در build + فهرست زنده */
export function sharedKeys(bank: KeyBankName): string[] {
  return [...new Set([...envSharedKeys(bank), ...remoteSharedKeys(bank)])];
}

/** فقط برای تست‌ها */
export function resetSharedKeyFeed() {
  feed = null;
}

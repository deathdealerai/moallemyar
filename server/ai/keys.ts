/**
 * معلم‌یار — منبع کلیدهای AI سمت سرور (استراتژی ترکیبی)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * ترتیب: ۱) Environment Variables سمت سرور (GEMINI_API_KEYS / GROQ_API_KEYS)
 *        ۲) فهرست زندهٔ moallemyar-keys (fetch سمت سرور — هرگز به کلاینت نمی‌رسد)
 * هیچ‌کدام از این‌ها وارد باندل مرورگر نمی‌شوند.
 */
import { parseManifestText } from '../../lib/teacher/keyFeed';

/**
 * چرخهٔ کلیدهای مشترک («شارژ خودکار») — بدون نیاز به کلید شخصی معلم.
 *
 * ترتیب تأمین کلید برای سرور:
 *  ۱) متغیرهای محیطی `GEMINI_API_KEYS` / `GROQ_API_KEYS` (پایدارترین و امن‌ترین راه)
 *  ۲) فهرست زندهٔ کلیدها؛ نشانی از `KEYS_FEED_URL` و اگر نبود از نشانی پیش‌فرض
 *     سرویس کلید. این فهرست فقط **سمت سرور** خوانده می‌شود و هیچ کلیدی به مرورگر
 *     یا دستگاه معلم نمی‌رسد؛ خروجی درگاه‌های AI هم نام سرویس/مدل را برنمی‌گرداند
 *     (نگاه کنید به `publicView.ts`).
 *
 * امنیت (کار ۶۲): اگر `KEYS_FEED_TOKEN` تنظیم شود، فید با `Authorization: Bearer`
 * خوانده می‌شود؛ میزبان فید باید همان توکن را بخواهد. فقط https پذیرفته می‌شود
 * (به‌جز localhost برای توسعه). برای جابه‌جایی/شارژ کلیدها کافی است محتوای فید
 * عوض شود — بدون انتشار نسخهٔ جدید برنامه.
 */
const DEFAULT_FEED = 'https://moallemyar-keys.vercel.app/keys.json';
const FEED_TTL_MS = 10 * 60 * 1000;

type FeedCache = { at: number; gemini: string[]; groq: string[] };
let feedCache: FeedCache | null = null;

function envKeyList(name: 'GEMINI_API_KEYS' | 'GROQ_API_KEYS'): string[] {
  let raw = '';
  try {
    const v = process.env[name];
    raw = typeof v === 'string' ? v : '';
  } catch {
    raw = '';
  }
  return raw
    .split(/[,;\n]/)
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 50);
}

function feedUrl(): string {
  try {
    const v = process.env.KEYS_FEED_URL;
    if (typeof v === 'string' && v.trim()) {
      const url = v.trim();
      // env تنظیم‌شده ولی ناامن (http/غیرمجاز) → عمداً هیچ فیدی خوانده نمی‌شود
      // (خطای پیکربندی نباید پنهان شود و نباید به نشانی پیش‌فرض برگردد)
      return isSafeFeedUrl(url) ? url : '';
    }
  } catch {
    /* محیط بدون process */
  }
  return DEFAULT_FEED;
}

/** فقط https (یا localhost برای توسعه) */
function isSafeFeedUrl(url: string): boolean {
  return /^https:\/\//i.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(url);
}

function feedToken(): string {
  try {
    const v = process.env.KEYS_FEED_TOKEN;
    return typeof v === 'string' ? v.trim() : '';
  } catch {
    return '';
  }
}

/** فهرست زندهٔ کلیدها با کش ۱۰ دقیقه‌ای (بی‌صدا؛ در خرابی فید، آرایهٔ خالی) */
async function feedKeys(): Promise<FeedCache> {
  if (feedCache && Date.now() - feedCache.at < FEED_TTL_MS) return feedCache;
  const url = feedUrl();
  const token = feedToken();
  if (!url || !isSafeFeedUrl(url)) {
    // پیکربندی ناامن (مثلاً http) → هیچ کلیدی؛ کش منبع قبلی هم استفاده نمی‌شود
    feedCache = null;
    return { at: 0, gemini: [], groq: [] };
  }
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      const parsed = parseManifestText(await res.text());
      if (parsed) {
        feedCache = { at: Date.now(), gemini: parsed.gemini, groq: parsed.groq };
        return feedCache;
      }
    }
  } catch {
    /* شبکه در دسترس نیست — از کش قبلی یا آرایهٔ خالی استفاده می‌شود */
  }
  return feedCache || { at: 0, gemini: [], groq: [] };
}

/** کلیدهای پلتفرم برای یک بانک: env اول، فید زنده پشتیبان (حداکثر ۸ کلید) */
export async function platformKeys(bank: 'gemini' | 'groq'): Promise<string[]> {
  const fromEnv = envKeyList(bank === 'gemini' ? 'GEMINI_API_KEYS' : 'GROQ_API_KEYS');
  if (fromEnv.length) return fromEnv;
  const feed = await feedKeys();
  return (bank === 'gemini' ? feed.gemini : feed.groq).slice(0, 8);
}

/** فقط برای تست‌ها */
export function resetKeysFeedCache() {
  feedCache = null;
}

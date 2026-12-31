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
 * ⚠ امنیت (کار ۶۲): پیش‌تر اینجا یک نشانی پیش‌فرضِ **عمومی** بود و همان فایل
 * روی اینترنت کلیدهای واقعی Gemini/Groq را (با CORS باز) برمی‌گرداند؛ یعنی هر
 * کسی با دانستن یک URL می‌توانست کلیدها را بردارد و سهمیه/حساب را بسوزاند.
 *
 * قاعدهٔ اکنون:
 *  ۱) نشانی فید فقط از متغیر محیطی `KEYS_FEED_URL` می‌آید (هیچ نشانی در کد نیست).
 *  ۲) فید باید با توکن مشترک `KEYS_FEED_TOKEN` خوانده شود؛ بدون توکن، فید
 *     خوانده نمی‌شود. میزبان فید هم باید همان توکن را بخواهد.
 *  ۳) فقط https پذیرفته می‌شود (به‌جز localhost برای توسعه).
 * راه پیشنهادی و ایمن‌تر: کلیدها را در env سرور (`GEMINI_API_KEYS`/`GROQ_API_KEYS`)
 * بگذارید و فید را کاملاً کنار بگذارید.
 */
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
      if (/^https:\/\//i.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(url)) return url;
    }
  } catch {
    /* محیط بدون process */
  }
  return '';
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
  // بدون نشانی یا بدون توکن، فید خوانده نمی‌شود (فید عمومی = افشای کلید)
  if (!url || !token) return feedCache || { at: 0, gemini: [], groq: [] };
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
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

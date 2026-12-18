/**
 * معلم‌یار — منبع کلیدهای AI سمت سرور (استراتژی ترکیبی)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * ترتیب: ۱) Environment Variables سمت سرور (GEMINI_API_KEYS / GROQ_API_KEYS)
 *        ۲) فهرست زندهٔ moallemyar-keys (fetch سمت سرور — هرگز به کلاینت نمی‌رسد)
 * هیچ‌کدام از این‌ها وارد باندل مرورگر نمی‌شوند.
 */
import { parseManifestText } from '../../lib/teacher/keyFeed';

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
    if (typeof v === 'string' && v.trim()) return v.trim();
  } catch {
    /* محیط بدون process */
  }
  return DEFAULT_FEED;
}

/** فهرست زندهٔ کلیدها با کش ۱۰ دقیقه‌ای (بی‌صدا؛ در خرابی فید، آرایهٔ خالی) */
async function feedKeys(): Promise<FeedCache> {
  if (feedCache && Date.now() - feedCache.at < FEED_TTL_MS) return feedCache;
  try {
    const res = await fetch(feedUrl(), { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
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

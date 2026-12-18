/**
 * معلم‌یار — محدودیت نرخ درخواست‌های AI سمت سرور (per-IP)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * پنجرهٔ لغزان: حداکثر ۱۲ درخواست در دقیقه و ۲۰۰ درخواست در روز به‌ازای هر IP.
 * حافظهٔ داخلی هر instance (مناسب سرورلس بدون وابستگی جدید)؛
 * پاسخ 429 همیشه Retry-After دارد تا کلاینت صادقانه صبر کند.
 */

const MIN_LIMIT = 12;
const MIN_WINDOW_MS = 60_000;
const DAY_LIMIT = 200;
const DAY_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_TRACKED_IPS = 5_000;

type Bucket = { min: number[]; day: number[] };
const store = new Map<string, Bucket>();

export type RateResult = { ok: true } | { ok: false; retryAfterSec: number };

function prune(times: number[], now: number, window: number): number[] {
  return times.filter((t) => now - t < window);
}

export function rateLimit(ip: string, now: number = Date.now()): RateResult {
  const key = ip || 'unknown';
  let b = store.get(key);
  if (!b) {
    if (store.size >= MAX_TRACKED_IPS) store.clear(); // سقف ایمنی در برابر تخریب حافظه
    b = { min: [], day: [] };
    store.set(key, b);
  }
  b.min = prune(b.min, now, MIN_WINDOW_MS);
  b.day = prune(b.day, now, DAY_WINDOW_MS);

  if (b.min.length >= MIN_LIMIT) {
    const oldest = Math.min(...b.min);
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((oldest + MIN_WINDOW_MS - now) / 1000)) };
  }
  if (b.day.length >= DAY_LIMIT) {
    const oldest = Math.min(...b.day);
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((oldest + DAY_WINDOW_MS - now) / 1000)) };
  }
  b.min.push(now);
  b.day.push(now);
  return { ok: true };
}

/** فقط برای تست‌ها */
export function resetRateLimit() {
  store.clear();
}

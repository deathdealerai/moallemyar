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
/**
 * سقف «همگانی»: محدودیت per-IP را می‌توان با جعل هدر پراکسی دور زد (اگر پراکسی
 * بد تنظیم شده باشد) یا با پخش درخواست از IPهای زیاد. این سقف، کل مصرف هر
 * نمونهٔ سرور را هم می‌بندد تا سهمیهٔ کلیدهای پلتفرم در یک دقیقه سوزانده نشود.
 */
const GLOBAL_MIN_LIMIT = 600;
let globalMin: number[] = [];

type Bucket = { min: number[]; day: number[] };
const store = new Map<string, Bucket>();

/**
 * نگه‌داشتن سقف حافظه بدون بازنشانی سهمیهٔ همه.
 *
 * پیش‌تر وقتی تعداد IPها به سقف می‌رسید `store.clear()` اجرا می‌شد؛ هر مهاجمی
 * با پخش درخواست از IPهای جعلی می‌توانست سهمیهٔ همهٔ کاربران را صفر کند و
 * محدودیت نرخ بی‌اثر شود. اکنون فقط قدیمی‌ترین سطل‌ها (کم‌فعال‌ترین‌ها) حذف
 * می‌شوند، پس کاربران فعال سهمیهٔ خود را نگه می‌دارند.
 */
function evictOldest(now: number) {
  const target = Math.max(1, Math.floor(MAX_TRACKED_IPS * 0.1));
  const aged: Array<{ key: string; last: number }> = [];
  store.forEach((b, key) => {
    const last = Math.max(b.min[b.min.length - 1] ?? 0, b.day[b.day.length - 1] ?? 0);
    // سطل‌های کاملاً کهنه اولویت حذف دارند
    if (now - last > DAY_WINDOW_MS) store.delete(key);
    else aged.push({ key, last });
  });
  if (store.size < MAX_TRACKED_IPS) return;
  aged.sort((a, b) => a.last - b.last).slice(0, target).forEach((e) => store.delete(e.key));
}

export type RateResult = { ok: true } | { ok: false; retryAfterSec: number };

function prune(times: number[], now: number, window: number): number[] {
  return times.filter((t) => now - t < window);
}

export function rateLimit(ip: string, now: number = Date.now()): RateResult {
  // ۰) سقف همگانی پیش از هر چیز
  globalMin = prune(globalMin, now, MIN_WINDOW_MS);
  if (globalMin.length >= GLOBAL_MIN_LIMIT) {
    const oldest = Math.min(...globalMin);
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((oldest + MIN_WINDOW_MS - now) / 1000)) };
  }
  globalMin.push(now);

  const key = ip || 'unknown';
  let b = store.get(key);
  if (!b) {
    if (store.size >= MAX_TRACKED_IPS) evictOldest(now); // حذف کم‌فعال‌ترین‌ها، نه بازنشانی همه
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
  globalMin = [];
}

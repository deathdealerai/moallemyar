/**
 * لایهٔ ذخیره‌سازی معلم‌یار
 *
 * تغییرات نسخهٔ ۱٫۰٫۱۰ (رفع باگ‌های جزئی):
 *  • نوشتن دیگر بی‌صدا شکست نمی‌خورد؛ خطا به لایهٔ بالاتر گزارش می‌شود
 *    تا کاربر پیام «ذخیره نشد» ببیند (قبلاً داده بی‌خبر از بین می‌رفت).
 *  • نوشتن با تأخیر (debounce) و ادغام درخواست‌ها — دیگر هر تغییر کوچک
 *    کل داده را همگام نمی‌نویسد و رابط کاربری کند نمی‌شود.
 *  • ذخیره‌سازی بخش‌بخشی: هر بخش داده (دانش‌آموزان، جلسات، مالی …) کلید
 *    جدا دارد تا یک بخش بزرگ، ذخیرهٔ بقیه را گروگان نگیرد.
 *  • سنجش حجم و آستانهٔ هشدار سهمیه (وب: localStorage حدود ۵ مگابایت).
 */
import AsyncStorage from './storageBackend';

export type StorageError = {
  key: string;
  reason: 'quota' | 'write' | 'read' | 'parse';
  message: string;
  at: number;
};

type ErrorListener = (e: StorageError) => void;
const listeners = new Set<ErrorListener>();

/** هر مصرف‌کننده (مثلاً نوار هشدار بالای برنامه) می‌تواند خطاها را بشنود */
export function onStorageError(fn: ErrorListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(e: StorageError) {
  listeners.forEach((fn) => {
    try {
      fn(e);
    } catch {
      // شنوندهٔ خراب نباید بقیه را متوقف کند
    }
  });
}

export function describeStorageError(e: StorageError): string {
  switch (e.reason) {
    case 'quota':
      return 'حافظهٔ دستگاه پر شده است؛ آخرین تغییرات ذخیره نشد. از «تنظیمات ← پشتیبان‌گیری» یک نسخه بگیرید و یادداشت‌های صوتی قدیمی را حذف کنید.';
    case 'parse':
      return 'بخشی از اطلاعات ذخیره‌شده خوانا نبود و نادیده گرفته شد.';
    case 'read':
      return 'خواندن اطلاعات از حافظهٔ دستگاه ناموفق بود.';
    default:
      return 'ذخیرهٔ اطلاعات روی دستگاه ناموفق بود.';
  }
}

function isQuotaError(err: unknown): boolean {
  const msg = String((err as any)?.message ?? err ?? '').toLowerCase();
  const name = String((err as any)?.name ?? '').toLowerCase();
  return (
    msg.includes('quota') ||
    msg.includes('exceeded') ||
    msg.includes('full') ||
    name.includes('quota')
  );
}

/* ------------------------------------------------------------------ */
/* خواندن                                                              */
/* ------------------------------------------------------------------ */
export async function loadJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw == null || raw === 'undefined' || raw === '') return fallback;
    return JSON.parse(raw) as T;
  } catch (err) {
    emit({
      key,
      reason: 'parse',
      message: String((err as any)?.message ?? err),
      at: Date.now(),
    });
    return fallback;
  }
}

/** خواندن با پیام خطای دقیق‌تر (برای داده‌های حجیم مثل صوت) */
export async function loadRaw(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key);
  } catch (err) {
    emit({ key, reason: 'read', message: String((err as any)?.message ?? err), at: Date.now() });
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* نوشتن                                                               */
/* ------------------------------------------------------------------ */
/** نوشتن فوری؛ در صورت شکست خطا را گزارش می‌دهد و false برمی‌گرداند */
export async function saveJSONStrict<T>(key: string, value: T): Promise<boolean> {
  try {
    // مقدار undefined هرگز نوشته نمی‌شود (قبلاً رشتهٔ "undefined" ذخیره می‌شد و
    // هنگام خواندن، خطای تجزیه و هشدار بی‌مورد تولید می‌کرد)
    if (value === undefined) {
      await AsyncStorage.removeItem(key);
      return true;
    }
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    const reason: StorageError['reason'] = isQuotaError(err) ? 'quota' : 'write';
    emit({ key, reason, message: String((err as any)?.message ?? err), at: Date.now() });
    return false;
  }
}

/** نوشتن فوری رشته (برای صوت که از قبل رشته است) */
export async function saveRaw(key: string, raw: string): Promise<boolean> {
  try {
    await AsyncStorage.setItem(key, raw);
    return true;
  } catch (err) {
    emit({
      key,
      reason: isQuotaError(err) ? 'quota' : 'write',
      message: String((err as any)?.message ?? err),
      at: Date.now(),
    });
    return false;
  }
}

export async function removeKey(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch (err) {
    emit({ key, reason: 'write', message: String((err as any)?.message ?? err), at: Date.now() });
  }
}

/**
 * نوشتن با تأخیر — نسخهٔ سازگار با کدهای قبلی.
 * درخواست‌های پیاپی روی یک کلید ادغام می‌شوند و فقط آخرین مقدار نوشته می‌شود.
 */
type PendingWrite = { value: unknown; timer: ReturnType<typeof setTimeout>; resolve: (ok: boolean) => void };
const pending = new Map<string, PendingWrite>();

export function saveJSON<T>(key: string, value: T, delayMs = 350): Promise<boolean> {
  const prev = pending.get(key);
  if (prev) {
    // درخواست قبلی با درخواست تازه جایگزین شد؛ Promise قبلی باید بسته شود
    // (پیش‌تر هرگز حل نمی‌شد و منتظر ماندن روی آن برنامه را معلق می‌کرد)
    clearTimeout(prev.timer);
    prev.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(key);
      void saveJSONStrict(key, value).then(resolve);
    }, delayMs);
    pending.set(key, { value, timer, resolve });
  });
}

/** نوشتن فوری همهٔ درخواست‌های معلق (هنگام رفتن برنامه به پس‌زمینه) */
export async function flushWrites(): Promise<void> {
  const entries = [...pending.entries()];
  pending.clear();
  await Promise.all(
    entries.map(([key, item]) => {
      clearTimeout(item.timer);
      return saveJSONStrict(key, item.value).then(item.resolve);
    })
  );
}

/* ------------------------------------------------------------------ */
/* پایش حجم                                                            */
/* ------------------------------------------------------------------ */
/** حجم تقریبی همهٔ کلیدهای معلم‌یار (بایت) — برای نمایش در تنظیمات */
export async function storageUsage(kb = true): Promise<number> {
  try {
    const AS: any = AsyncStorage as any;
    const keys: string[] = await AsyncStorage.getAllKeys();
    const our = keys.filter((k: string) => k.startsWith('moallemyar.'));
    if (!our.length) return 0;
    const pairs: [string, string | null][] = AS.multiGet ? await AS.multiGet(our) : await Promise.all(our.map(async (k: string) => [k, await AsyncStorage.getItem(k)] as [string, string | null]));
    const bytes = pairs.reduce((sum, p) => sum + (p[1] ? p[1].length * 2 : 0), 0);
    return kb ? Math.round(bytes / 1024) : bytes;
  } catch {
    return 0;
  }
}

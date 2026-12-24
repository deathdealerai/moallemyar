/**
 * معلم‌یار — ذخیره‌سازی پایدار کلیدهای شخصی هوش مصنوعی
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * چرا این فایل؟
 *  • پیش‌تر کلیدها فقط در localStorage مرورگر ذخیره می‌شدند؛ روی نسخهٔ نیتیو
 *    (اندروید/iOS) localStorage وجود ندارد و کلیدهای معلم با بستن برنامه
 *    از بین می‌رفتند. حالا روی دستگاه با AsyncStorage ذخیره می‌شوند.
 *  • API همگام است (get/set) تا همهٔ کدهای فعلی بدون تغییر کار کنند؛ روی نیتیو
 *    خواندن اولیه یک‌بار با hydrateKeyStore انجام می‌شود و نوشتن‌ها پشت سر هم
 *    به AsyncStorage می‌روند.
 *  • در وب همان localStorage قبلی است؛ در محیط تست (بدون هیچ‌کدام) فقط حافظهٔ
 *    موقت است تا رفتار تست‌ها عوض نشود.
 */

const mem = new Map<string, string>();
/** کلیدهایی که کاربر در همین اجرا نوشته — بارگذاری اولیه نباید آن‌ها را بازنویسی کند */
const touched = new Set<string>();
let hydratePromise: Promise<void> | null = null;

/** همهٔ کلیدهایی که باید روی دستگاه باقی بمانند */
export const KEYSTORE_KEYS = [
  'moallemyar.gemini.keys',
  'moallemyar.gemini.keyState',
  'moallemyar.gemini.key',
  'moallemyar.gemini.model',
  'moallemyar.groq.keys',
  'moallemyar.groq.keyState',
  'moallemyar.aikeys.extra.v1',
  'moallemyar.aikeys.extra.state.v1',
];

type WebStore = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };
type NativeStore = { getItem(k: string): Promise<string | null>; setItem(k: string, v: string): Promise<void>; removeItem(k: string): Promise<void> };

function webStorage(): WebStore | null {
  try {
    const ls = (globalThis as any)?.localStorage;
    if (ls && typeof ls.getItem === 'function' && typeof ls.setItem === 'function' && typeof ls.removeItem === 'function') return ls as WebStore;
  } catch {
    /* دسترسی به حافظهٔ مرورگر بسته است */
  }
  return null;
}

/** تشخیص محیط نیتیو (اندروید/iOS) بدون وابستگی به react-native */
function isNativeRuntime(): boolean {
  try {
    return typeof navigator !== 'undefined' && (navigator as any).product === 'ReactNative';
  } catch {
    return false;
  }
}

async function nativeStorage(): Promise<NativeStore | null> {
  try {
    const mod = await import('@react-native-async-storage/async-storage');
    return mod.default as unknown as NativeStore;
  } catch {
    return null;
  }
}

/** نوشتن‌های نیتیو به ترتیب انجام می‌شوند تا مقدار قدیمی روی جدید ننشیند */
let writeChain: Promise<void> = Promise.resolve();

function persistNative(key: string, value: string | null) {
  if (!isNativeRuntime()) return;
  writeChain = writeChain
    .then(async () => {
      const store = await nativeStorage();
      if (!store) return;
      try {
        if (value == null) await store.removeItem(key);
        else await store.setItem(key, value);
      } catch {
        /* خطای ذخیره نباید کار دستیار را متوقف کند */
      }
    })
    .catch(() => undefined);
}

/** خواندن همگام یک کلید */
export function kvGet(key: string): string | null {
  const web = webStorage();
  if (web) {
    try {
      const v = web.getItem(key);
      if (typeof v === 'string') return v;
    } catch {
      /* از حافظهٔ موقت استفاده می‌شود */
    }
    return mem.get(key) ?? null;
  }
  return mem.get(key) ?? null;
}

/** نوشتن همگام یک کلید (در وب: localStorage، در نیتیو: AsyncStorage) */
export function kvSet(key: string, value: string | null): void {
  touched.add(key);
  if (value == null || value === '') mem.delete(key);
  else mem.set(key, value);

  const web = webStorage();
  if (web) {
    try {
      if (value == null || value === '') web.removeItem(key);
      else web.setItem(key, value);
    } catch {
      /* فقط در حافظهٔ موقت می‌ماند */
    }
    return;
  }
  persistNative(key, value == null || value === '' ? null : value);
}

/**
 * بارگذاری یک‌بارهٔ کلیدهای ذخیره‌شده از حافظهٔ دستگاه (فقط نیتیو).
 * در وب و محیط تست کاری نمی‌کند. چند بار صدا زدنش بی‌خطر است.
 */
export function hydrateKeyStore(): Promise<void> {
  if (hydratePromise) return hydratePromise;
  hydratePromise = (async () => {
    if (webStorage() || !isNativeRuntime()) return;
    const store = await nativeStorage();
    if (!store) return;
    await Promise.all(
      KEYSTORE_KEYS.map(async (key) => {
        try {
          const v = await store.getItem(key);
          if (typeof v === 'string' && !touched.has(key)) mem.set(key, v);
        } catch {
          /* یک کلید خراب بقیه را متوقف نکند */
        }
      }),
    );
  })();
  return hydratePromise;
}

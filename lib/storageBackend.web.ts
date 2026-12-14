/**
 * ذخیره‌سازی وب روی IndexedDB — پاسخ به ایراد حجم/معماری داده.
 *
 * چرا localStorage کافی نبود:
 *  • سقف سخت ~۵ مگابایت (سهمیهٔ کل دامنه) و خطای QuotaExceededError در نیمهٔ کار؛
 *  • ذخیره‌سازی همگام (synchronous) روی رشتهٔ اصلی ⇒ با دادهٔ بزرگ، رابط می‌لرزد؛
 *  • فقط رشته؛ هر بار کل مقدار خوانده/نوشته می‌شود.
 * IndexedDB:
 *  • سهمیه بر پایهٔ فضای آزاد دیسک (در کروم معمولاً چند صد مگابایت)؛
 *  • ناهمگام ⇒ بدون قفل شدن رابط؛
 *  • داده به‌صورت رکوردهای جدا نگه داشته می‌شود (همان کلیدهای بخش‌بخشی فعلی).
 * اگر IndexedDB در دسترس نبود (حالت خصوصی برخی مرورگرها)، بی‌صدا به
 * localStorage برمی‌گردیم تا برنامه هرگز «بی‌حافظه» نشود.
 */
import type { KVBackend } from './storageBackend.types';

const DB_NAME = 'moallemyar';
const STORE = 'kv';
const DB_VERSION = 1;

/** حافظهٔ محلی برای وقتی که IndexedDB باز نمی‌شود (سریع‌تر از localStorage نیست، اما جواب می‌دهد) */
const memory = new Map<string, string>();
let usingMemory = false;
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  }).then((db) => {
    if (!db) usingMemory = true;
    return db;
  });
  return dbPromise as Promise<IDBDatabase | null>;
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        if (!db) {
          reject(new Error('no-idb'));
          return;
        }
        try {
          const tx = db.transaction(STORE, mode);
          const req = fn(tx.objectStore(STORE));
          req.onsuccess = () => resolve(req.result as T);
          req.onerror = () => reject(req.error || new Error('idb-error'));
        } catch (e) {
          reject(e as Error);
        }
      }),
  );
}

function lsGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

const backend: KVBackend = {
  async getItem(key) {
    if (usingMemory) return memory.get(key) ?? lsGet(key);
    try {
      const v = await run<string | undefined>('readonly', (s) => s.get(key));
      return v === undefined ? lsGet(key) : v;
    } catch {
      return memory.get(key) ?? lsGet(key);
    }
  },
  async setItem(key, value) {
    memory.set(key, value);
    try {
      await run('readwrite', (s) => s.put(value, key));
      // پاک‌سازی نسخهٔ قدیمیِ localStorage تا داده دوبار شمرده نشود
      try {
        if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
      } catch {
        // ignore
      }
    } catch {
      // آخرین راه: localStorage — ممکن است به سقف بخورد، خطا به لایهٔ بالاتر می‌رود
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
    }
  },
  async removeItem(key) {
    memory.delete(key);
    try {
      await run('readwrite', (s) => s.delete(key));
    } catch {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    }
  },
  async getAllKeys() {
    const keys = new Set<string>(Array.from(memory.keys()));
    try {
      const all = await run<IDBValidKey[]>('readonly', (s) => s.getAllKeys());
      all.forEach((k) => keys.add(String(k)));
    } catch {
      // ignore
    }
    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k && k.startsWith('moallemyar.')) keys.add(k);
      }
    }
    return Array.from(keys);
  },
};

export default backend;

/**
 * پشتیبان خودکار روزانه — پاسخ به ایراد «پشتیبان دستی، بدون هشدار».
 *
 * قاعده: هر بار که کاربر از برنامه خارج می‌شود (پس‌زمینه‌شدن در گوشی،
 * پنهان‌شدن/بستن زبانه در وب) و در آن روز هنوز نسخهٔ خودکار گرفته نشده،
 * یک نسخهٔ کامل در همان دستگاه نگه داشته می‌شود. روزی یک نسخه، پس
 * حجم بی‌رویه رشد نمی‌کند؛ نسخهٔ قبلی جایگزین می‌شود (نه انبار بی‌پایان).
 *
 * چرا همین‌جا و نه فایل؟ نوشتن فایل بدون اجازهٔ کاربر ممکن نیست؛ نسخهٔ
 * داخلی پشتوانهٔ فوری است و کاربر می‌تواند هر لحظه آن را «بازیابی» یا
 * «ذخیره در فایل» کند.
 *
 * هر پشتیبان (خودکار و دستی) مُهر می‌خورد: schema + زمان + checksum
 * تا در بازیابی معلوم شود فایل دستکاری‌نشده و مربوط به همین نسخهٔ داده است.
 */
import { loadJSON, loadRaw, saveJSONStrict, saveRaw } from './storage';

export const AUTO_KEY = 'moallemyar.autobackup.v1';
const META_KEY = 'moallemyar.autobackup.meta.v1';

/** نسخهٔ ساختار داده — با هر تغییر ناسازگار بالا می‌رود */
export const SCHEMA_VERSION = 4;

export type AutoMeta = { lastDay: string; lastAt: number; count: number };

export function dayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** چک‌سام سبک (djb2) — برای تشخیص دستکاری/بریدگی فایل، نه امنیت رمزنگاری */
export function checksum(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i += 1) h = ((h << 5) + h + input.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

/** افزودن مُهر نسخه/زمان/چک‌سام به هر پشتیبان */
export function stampBackup(data: any): Record<string, any> {
  const body = JSON.stringify(data ?? {});
  return {
    ...(data || {}),
    _app: 'moallemyar',
    _schema: SCHEMA_VERSION,
    _savedAt: new Date().toISOString(),
    _checksum: checksum(body),
  };
}

/** بازرسی پشتیبان: checksum (اگر باشد) و نسخه */
export function inspectBackup(obj: any): { schema: number | null; tampered: boolean } {
  if (!obj || typeof obj !== 'object') return { schema: null, tampered: false };
  const schema = typeof obj._schema === 'number' ? obj._schema : null;
  if (typeof obj._checksum !== 'string') return { schema, tampered: false };
  const copy: any = { ...obj };
  delete copy._checksum;
  delete copy._savedAt;
  delete copy._schema;
  delete copy._app;
  return { schema, tampered: checksum(JSON.stringify(copy)) !== obj._checksum };
}

export async function getAutoMeta(): Promise<AutoMeta> {
  const m = await loadJSON<AutoMeta>(META_KEY, { lastDay: '', lastAt: 0, count: 0 });
  return { lastDay: m?.lastDay || '', lastAt: m?.lastAt || 0, count: m?.count || 0 };
}

export async function runAutoBackup(data: any, force = false): Promise<{ ok: boolean; skipped: boolean; at: number }> {
  const meta = await getAutoMeta();
  const today = dayKey();
  if (!force && meta.lastDay === today) return { ok: true, skipped: true, at: meta.lastAt };
  const payload = JSON.stringify(stampBackup(data));
  const ok = await saveRaw(AUTO_KEY, payload);
  if (ok) {
    await saveJSONStrict(META_KEY, { lastDay: today, lastAt: Date.now(), count: meta.count + 1 });
    return { ok: true, skipped: false, at: Date.now() };
  }
  return { ok: false, skipped: false, at: meta.lastAt };
}

export async function readAutoBackup(): Promise<{ data: any; at: number } | null> {
  const raw = await loadRaw(AUTO_KEY);
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw);
    return { data: obj, at: Date.parse(obj?._savedAt || '') || 0 };
  } catch {
    return null;
  }
}

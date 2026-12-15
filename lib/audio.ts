import { Platform } from 'react-native';
import { loadRaw, saveRaw, removeKey } from './storage';

/**
 * ذخیره‌سازی یادداشت‌های صوتی — نسخهٔ ۱٫۰٫۱۰
 *
 * قبلاً فایل صوتی به‌صورت data-URI داخل همان «blob» اصلی داده ذخیره می‌شد؛
 * نتیجه: با چند یادداشت، حجم داده به سقف حافظه می‌رسید، هر ذخیره کند می‌شد
 * و در صورت پر شدن حافظه، بقیهٔ اطلاعات هم بی‌خبر ذخیره نمی‌شد.
 *
 * اکنون:
 *   • اندروید/iOS → فایل واقعی در پوشهٔ اسناد برنامه، و فقط «شناسهٔ ارجاع» در داده
 *   • وب        → کلید مستقل در حافظه (جدا از دادهٔ اصلی)
 *   • داده‌های قدیمی (data:) هنوز خوانده و پخش می‌شوند
 */
const AUDIO_PREFIX = 'moallemyar.audio.v1.';
const DIR_NATIVE = 'audio';

export const AUDIO_REF_PREFIX = 'audio:';

export function isAudioRef(v?: string | null): boolean {
  return !!v && (v.startsWith(AUDIO_REF_PREFIX) || v.startsWith('data:') || v.startsWith('file:') || v.startsWith('blob:'));
}

function newAudioId(): string {
  try {
    const c: any = (globalThis as any).crypto;
    if (c?.randomUUID) return c.randomUUID().replace(/-/g, '').slice(0, 16);
  } catch {}
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** تبدیل فایل ضبط‌شده به data-URI (لازم برای ذخیره‌سازی؛ خروجی به کاربر نمی‌رود) */
export async function audioToDataUri(uri: string): Promise<string> {
  if (!uri) throw new Error('empty');
  if (uri.startsWith('data:')) return uri;

  if (Platform.OS === 'web') {
    const res = await fetch(uri);
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ''));
      fr.onerror = () => reject(new Error('read-failed'));
      fr.readAsDataURL(blob);
    });
  }

  const FS: any = await import('expo-file-system/legacy');
  const b64: string = await FS.readAsStringAsync(uri, { encoding: 'base64' });
  const ext = uri.split('.').pop() || 'm4a';
  const mime = ext === '3gp' ? 'audio/3gpp' : ext === 'wav' ? 'audio/wav' : 'audio/mp4';
  return `data:${mime};base64,${b64}`;
}

/**
 * ذخیرهٔ یادداشت صوتی و برگرداندن «ارجاع کوتاه» برای نگه‌داشتن در داده.
 * در صورت شکست، خطا پرتاب می‌شود (تا کاربر پیام ببیند، نه اینکه بی‌صدا گم شود).
 */
export async function saveAudioNote(recordedUri: string): Promise<string> {
  const dataUri = await audioToDataUri(recordedUri);
  const id = newAudioId();

  if (Platform.OS === 'web') {
    const ok = await saveRaw(AUDIO_PREFIX + id, dataUri);
    if (!ok) throw new Error('storage-full');
    return AUDIO_REF_PREFIX + id;
  }

  const FS: any = await import('expo-file-system/legacy');
  const dir = `${FS.documentDirectory}${DIR_NATIVE}/`;
  try {
    const info = await FS.getInfoAsync(dir);
    if (!info.exists) await FS.makeDirectoryAsync(dir, { intermediates: true });
    const base64 = dataUri.split(',')[1] || '';
    const ext = (dataUri.match(/^data:audio\/(\w+)/)?.[1] || 'm4a').replace('mp4', 'm4a');
    const path = `${dir}${id}.${ext}`;
    await FS.writeAsStringAsync(path, base64, { encoding: 'base64' });
    return path; // مسیر فایل، خودش ارجاع است
  } catch (err) {
    // اگر نوشتن فایل ممکن نبود، به حافظهٔ کلیدی برگرد
    const ok = await saveRaw(AUDIO_PREFIX + id, dataUri);
    if (!ok) throw err;
    return AUDIO_REF_PREFIX + id;
  }
}

/** ارجاع ذخیره‌شده را به منبع قابل‌پخش تبدیل می‌کند (null = فایل در دسترس نیست) */
export async function resolveAudioRef(ref?: string | null): Promise<string | null> {
  if (!ref) return null;
  if (ref.startsWith('data:') || ref.startsWith('blob:')) return ref;

  if (ref.startsWith('file:')) {
    if (Platform.OS === 'web') return null;
    try {
      const FS: any = await import('expo-file-system/legacy');
      const info = await FS.getInfoAsync(ref);
      return info.exists ? ref : null;
    } catch {
      return null;
    }
  }

  if (ref.startsWith(AUDIO_REF_PREFIX)) {
    const id = ref.slice(AUDIO_REF_PREFIX.length);
    if (Platform.OS !== 'web') {
      try {
        const FS: any = await import('expo-file-system/legacy');
        const dir = `${FS.documentDirectory}${DIR_NATIVE}/`;
        for (const ext of ['m4a', 'mp4', 'aac', '3gp', 'wav', 'webm', 'ogg']) {
          const p = `${dir}${id}.${ext}`;
          const info = await FS.getInfoAsync(p);
          if (info.exists) return p;
        }
      } catch {}
    }
    return await loadRaw(AUDIO_PREFIX + id);
  }

  return null;
}

/** حذف فایل صوتی (هنگام پاک‌کردن یادداشت) */
export async function deleteAudioRef(ref?: string | null): Promise<void> {
  if (!ref) return;
  if (ref.startsWith('file:')) {
    if (Platform.OS === 'web') return;
    try {
      const FS: any = await import('expo-file-system/legacy');
      await FS.deleteAsync(ref, { idempotent: true });
    } catch {}
    return;
  }
  if (ref.startsWith(AUDIO_REF_PREFIX)) {
    await removeKey(AUDIO_PREFIX + ref.slice(AUDIO_REF_PREFIX.length));
  }
}

/** «۱:۰۵» از ثانیه */
export function clockLabel(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

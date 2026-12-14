/**
 * معلم‌یار — تصویرسازی آموزشی
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * زنجیرهٔ موتورهای تصویر (هرکدام شد، بعدی؛ کار معلم هرگز متوقف نمی‌شود):
 *  ۱) پراکسی مشترک `moallemyar-keys` → Cloudflare FLUX ← SiliconFlow
 *     (کلیدهای تصویر سمت سرور است و CORS باز است؛ هم وب و هم APK از همین مسیر می‌روند)
 *  ۲) Pollinations (بدون کلید) — پشتیبان همیشگی حتی بدون شبکهٔ پراکسی
 */

import { askTeacherAI } from './aiRemote';

export type ImageEngineName = 'cloudflare' | 'siliconflow' | 'pollinations';

/** نشانی پراکسی تصویر مشترک (فایل api/img.js در پروژهٔ moallemyar-keys) */
export const IMAGE_PROXY_URL = 'https://moallemyar-keys.vercel.app/api/img';

export function imageEngineLabelFa(engine: ImageEngineName): string {
  switch (engine) {
    case 'cloudflare':
      return 'Cloudflare FLUX';
    case 'siliconflow':
      return 'SiliconFlow';
    default:
      return 'موتور بدون کلید (Pollinations)';
  }
}

export function looksLikeImageEngine(v: unknown): v is ImageEngineName {
  return v === 'cloudflare' || v === 'siliconflow' || v === 'pollinations';
}

/** پیوند مستقیم Pollinations — بدون کلید، مناسب برای نمایش مستقیم تصویر */
export function buildPollinationsUrl(prompt: string, opts?: { width?: number; height?: number; seed?: number }): string {
  const w = Math.max(64, Math.min(2048, Math.round(opts?.width ?? 1024)));
  const h = Math.max(64, Math.min(2048, Math.round(opts?.height ?? 1024)));
  const seed = Math.floor(opts?.seed ?? Math.random() * 1e9);
  const p = encodeURIComponent((prompt || '').trim().slice(0, 1500));
  return `https://image.pollinations.ai/prompt/${p}?width=${w}&height=${h}&nologo=true&seed=${seed}`;
}

export function imageDataUri(mime: string, b64: string): string {
  return `data:${mime || 'image/jpeg'};base64,${b64}`;
}

export type GeneratedImage = { engine: ImageEngineName; uri: string; mime: string };

/** ساخت تصویر: اول پراکسی مشترک (FLUX)، در صورت هر مشکلی Pollinations */
export async function generateTeachingImage(
  promptEn: string,
  opts?: { timeoutMs?: number; signal?: AbortSignal },
): Promise<GeneratedImage> {
  const prompt = (promptEn || '').trim();
  if (!prompt) throw new Error('empty-prompt');

  // ۱) پراکسی مشترک — Cloudflare FLUX ← SiliconFlow
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts?.timeoutMs ?? 90000);
    const onAbort = () => ctrl.abort();
    opts?.signal?.addEventListener('abort', onAbort);
    try {
      const res = await fetch(IMAGE_PROXY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
        signal: ctrl.signal,
      });
      if (res.ok) {
        const j = (await res.json()) as { ok?: boolean; engine?: string; mime?: string; b64?: string };
        const b64 = typeof j?.b64 === 'string' ? j.b64 : '';
        if (j?.ok !== false && b64) {
          const mime = typeof j?.mime === 'string' && j.mime ? j.mime : 'image/jpeg';
          const engine: ImageEngineName = looksLikeImageEngine(j?.engine) ? j.engine : 'cloudflare';
          return { engine, uri: imageDataUri(mime, b64), mime };
        }
      }
    } finally {
      clearTimeout(timer);
      opts?.signal?.removeEventListener('abort', onAbort);
    }
  } catch {
    /* می‌افتیم به پشتیبان بدون کلید */
  }

  // ۲) Pollinations — بدون کلید
  return { engine: 'pollinations', uri: buildPollinationsUrl(prompt), mime: 'image/jpeg' };
}

/** پرامپت انگلیسی تصویر از روی درخواست فارسی معلم؛ اگر هوش مصنوعی در دسترس نبود، قالب ساده */
export async function expandImagePrompt(requestFa: string, opts?: { signal?: AbortSignal }): Promise<string> {
  const req = (requestFa || '').trim();
  if (!req) return '';
  try {
    const r = await askTeacherAI(
      [
        {
          role: 'user',
          content:
            'Write a short English text-to-image prompt (maximum 55 words) for a clean educational flat illustration for a school textbook. Reply ONLY with the English prompt text itself — no quotes, no markdown, no explanation. Topic: ' +
            req.slice(0, 500),
        },
      ],
      { signal: opts?.signal, timeoutMs: 30000 },
    );
    if (r.ok) {
      const p = r.text
        .replace(/[`*#]/g, '')
        .replace(/^["'\s]+|["'\s]+$/g, '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .join(' ')
        .slice(0, 400);
      if (p) return p;
    }
  } catch {
    /* fallback */
  }
  return `educational flat vector illustration for a school textbook, clean colors, about: ${req.slice(0, 120)}`;
}

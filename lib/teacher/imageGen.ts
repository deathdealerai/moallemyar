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

/* ---------------- تشخیص خودکار «می‌خواهم تصویر بسازم» ---------------- */

const IMAGE_NOUN = /(تصویر|عکس|پوستر|بنر|نقاشی|تصویرسازی|ایلاستریشن|کاریکاتور|لوگو|آیکون|image|poster|banner|illustration|logo|icon|picture|photo|drawing)/i;
const STRONG_CREATE = /(بساز(?:ید|ش)?|بکش(?:ید)?|طراحی\s*کن(?:ید)?|درست\s*کن(?:ید)?|تهیه\s*کن(?:ید)?|ایجاد\s*کن(?:ید)?|تولید\s*کن(?:ید)?|ساخت\s+(?:یک\s+|یه\s+)?(?:تصویر|عکس|پوستر|بنر|نقاشی|لوگو)|\b(?:make|create|generate|draw)\s+(?:(?:me|a|an)\s+)?|\bdesign\s+(?:(?:me|a|an)\s+)?(?:image|poster|banner|illustration|logo|icon))/i;
const WEAK_CREATE = /(می[‌ ]?خواهم|می[‌ ]?خوام|می[‌ ]?خواستم|بده|بزن|want|please)/i;
const TEXT_HINT = /(توضیح|شرح|تعریف|بگو|بنویس|خلاصه|مقایسه|تحلیل|بررسی|چیست|چیه|کیست|چرا|چطور|پیشنهاد|explain|describe|who|what|why|compare|summar)/i;

/**
 * آیا این پیام یک درخواست ساخت تصویر است؟
 * اگر بله، دستیار به‌جای نوشتن متن (طرح درس و…) مستقیم تصویرساز را فعال می‌کند.
 */
export function isImageRequest(text: string): boolean {
  const t = (text || '').trim();
  if (!t || t.length > 2000 || !IMAGE_NOUN.test(t)) return false;
  if (STRONG_CREATE.test(t)) return true;
  if (TEXT_HINT.test(t)) return false;
  if (WEAK_CREATE.test(t)) return true;
  // جمله با «(یک/یه) تصویر/عکس/پوستر…» شروع شود → درخواست ساخت است
  return /^\s*(لطفاً?|یک|یه|یکی|برایم|برام|برای من)?\s*(?:یک\s+|یه\s+)?(تصویر|عکس|پوستر|بنر|نقاشی|image|poster|banner|illustration|logo)/i.test(t);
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

/**
 * معلم‌یار — تصویرسازی آموزشی
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * زنجیرهٔ موتورهای تصویر (هرکدام شد، بعدی؛ کار معلم هرگز متوقف نمی‌شود):
 *  ۱) پراکسی مشترک `moallemyar-keys` → Cloudflare FLUX ← SiliconFlow
 *     (کلیدهای تصویر سمت سرور است و CORS باز است؛ هم وب و هم APK از همین مسیر می‌روند)
 *  ۲) Pollinations (بدون کلید) — پشتیبان همیشگی حتی بدون شبکهٔ پراکسی
 */

import { askAI } from './aiClient';
import type { RemoteErr } from './aiRemote';
import { apiUrl } from './apiBase';
import { toEn } from '../persian';

export type ImageEngineName = 'cloudflare' | 'siliconflow' | 'pollinations';

/** نشانی پراکسی تصویر — وب same-origin (CSP) · نیتیو آدرس مطلق سرور (apiBase) */
export const IMAGE_PROXY_URL = apiUrl('/api/img');

/**
 * برچسب کاربری موتور تصویر — عمداً خنثی.
 * درخواست محصول (کار ۶۳): نام سرویس/مدل سازندهٔ تصویر به معلم نشان داده نشود.
 * تفکیک واقعی موتور فقط در لاگ سمت سرور می‌ماند.
 */
export function imageEngineLabelFa(_engine: ImageEngineName): string {
  return 'تصویر ساخته شد';
}

export function looksLikeImageEngine(v: unknown): v is ImageEngineName {
  return v === 'cloudflare' || v === 'siliconflow' || v === 'pollinations';
}

/* ---------------- تشخیص خودکار «می‌خواهم تصویر بسازم» ---------------- */

const INFOGRAPHIC_NOUN = /(اینفو\s*گراف(?:یک)?|اینفوگراف(?:یک)?|infographic)/i;
const IMAGE_NOUN = /(تصویر|عکس|پوستر|بنر|نقاشی|تصویرسازی|ایلاستریشن|کاریکاتور|لوگو|آیکون|نقشه|نمودار|فلوچارت|اینفو\s*گراف(?:یک)?|اینفوگراف(?:یک)?|image|poster|banner|illustration|logo|icon|picture|photo|drawing|infographic|map|diagram|chart|flowchart)/i;
const STRONG_CREATE = /(اینفو\s*گراف(?:یک)?\s*(?:کن|بساز|تهیه\s*کن|طراحی\s*کن)|اینفوگراف(?:یک)?\s*(?:کن|بساز|تهیه\s*کن|طراحی\s*کن)|بساز(?:ید|ش)?|بکش(?:ید)?|تصویرسازی\s*کن(?:ید)?|طراحی\s*کن(?:ید)?|درست\s*کن(?:ید)?|تهیه\s*کن(?:ید)?|ایجاد\s*کن(?:ید)?|تولید\s*کن(?:ید)?|ساخت\s+(?:یک\s+|یه\s+)?(?:تصویر|عکس|پوستر|بنر|نقاشی|لوگو|اینفوگراف(?:یک)?)|\b(?:make|create|generate|draw)\s+(?:(?:me|a|an)\s+)?|\bdesign\s+(?:(?:me|a|an)\s+)?(?:image|poster|banner|illustration|logo|icon|infographic))/i;
const WEAK_CREATE = /(می[‌ ]?خواهم|می[‌ ]?خوام|می[‌ ]?خواستم|بده|بزن|want|please)/i;
const TEXT_HINT = /(توضیح|توصیف|شرح|تعریف|بگو|بنویس|خلاصه|مقایسه|تحلیل|بررسی|چیست|چیه|کیست|چرا|چطور|پیشنهاد|(?:^|\s)(?:چه|چگونه|چطور|آیا|ویژگی(?:ها|های)?|کاربرد|معنی|فرق|تفاوت)(?=\s|$|[؟?])|explain|describe|who|what|why|how|tell\s+me|compare|summar)/i;

/** درخواست اینفوگرافیک را از درخواست توضیح متنی جدا می‌کند. */
export function isInfographicRequest(text: string): boolean {
  return INFOGRAPHIC_NOUN.test((text || '').trim());
}

/** قالب صریح درخواستی را برای کنترلِ پرامپت و ممانعت از جایگزینیِ نوع خروجی تشخیص می‌دهد. */
export function requestedImageFormat(text: string): string | null {
  const t = (text || '').trim().toLowerCase();
  if (INFOGRAPHIC_NOUN.test(t)) return 'infographic';
  if (/(فلوچارت|flowchart)/i.test(t)) return 'flowchart';
  if (/(پوستر|poster)/i.test(t)) return 'poster';
  if (/(بنر|banner)/i.test(t)) return 'banner';
  if (/(لوگو|logo)/i.test(t)) return 'logo';
  if (/(آیکون|icon)/i.test(t)) return 'icon';
  if (/(نقشه|map)/i.test(t)) return 'map';
  if (/\bdiagram\b/i.test(t)) return 'diagram';
  if (/(نمودار|\bchart\b)/i.test(t)) return 'chart';
  if (/(کاریکاتور|caricature|cartoon)/i.test(t)) return 'caricature';
  if (/(عکس|\bphoto(?:graph)?\b|photorealistic)/i.test(t)) return 'photograph';
  if (/(نقاشی|painting)/i.test(t)) return 'painting';
  if (/(تصویرسازی|ایلاستریشن|\billustration\b)/i.test(t)) return 'illustration';
  if (/\bdrawing\b/i.test(t)) return 'drawing';
  return null;
}

function formatPattern(format: string): RegExp {
  if (format === 'photograph') return /\b(?:photo|photograph|photorealistic)\b/i;
  if (format === 'caricature') return /\b(?:caricature|cartoon)\b/i;
  if (format === 'painting') return /\b(?:painting|painted)\b/i;
  if (format === 'illustration') return /\b(?:illustration|illustrated)\b/i;
  return new RegExp(`\\b${format}\\b`, 'i');
}

/**
 * موضوع را از فعل‌های «بساز/کن» جدا می‌کند تا مدل تصویر به‌جای دستور کار، خودِ سوژه را ببیند.
 */
export function extractImageSubject(text: string): string {
  let t = (text || '').trim().replace(/[\u200c\u200f\u200e]/g, ' ');
  t = t.replace(/^(?:لطفاً?|خواهشاً?|می\s*خواهم|می\s*خوام|می\s*خواستم)\s*/i, '');
  t = t.replace(/^(?:please\s+)?(?:create|generate|draw|make|design)\s+(?:(?:me|a|an|the)\s+)?/i, '');
  t = t.replace(/^(?:برای\s*(?:من|ما)?\s*)?(?:بساز|بکش|طراحی\s*کن|تهیه\s*کن)\s*/i, '');
  t = t.replace(/\s*(?:را|رو)?\s*(?:به\s*صورت\s*)?(?:اینفو\s*گراف(?:یک)?|اینفوگراف(?:یک)?|تصویر|عکس|پوستر|بنر|نقاشی|تصویرسازی)?\s*(?:بساز(?:ید|ش)?|بکش(?:ید)?|طراحی\s*کن(?:ید)?|درست\s*کن(?:ید)?|تهیه\s*کن(?:ید)?|ایجاد\s*کن(?:ید)?|تولید\s*کن(?:ید)?|کن(?:ید)?|آماده\s*کن(?:ید)?)\s*[.!؟?]*$/i, '');
  t = t.replace(/\s+(?:please|please\s+make|please\s+draw)\s*[.!?]*$/i, '');

  // در درخواست‌های «پوستر دربارهٔ ...» یا «تصویر از ...» موضوعِ بعد از حرف اضافه، سوژهٔ اصلی است.
  const about = t.match(/(?:درباره(?:ٔ|ی)?|راجع\s*به|در\s*مورد|about|on)\s+(.+)$/i);
  const of = t.match(/(?:تصویر|عکس|پوستر|بنر|نقاشی|اینفو\s*گراف(?:یک)?|اینفوگراف(?:یک)?|image|picture|photo|poster|banner|illustration|infographic|map|diagram)\s+(?:از|of)\s+(.+)$/i);
  if (about) t = about[1];
  else if (of) t = of[1];
  else {
    t = t.replace(/^(?:برای\s*(?:من|ما)?\s*)?(?:یک|یه|یکی|a|an|the)\s+(?:تصویر|عکس|پوستر|بنر|نقاشی|اینفو\s*گراف(?:یک)?|اینفوگراف(?:یک)?|image|picture|photo|poster|banner|illustration|map|diagram)\s*(?:از|دربارهٔ?|در\s*مورد|of|about)?\s*/i, '');
    t = t.replace(/^(?:اینفو\s*گراف(?:یک)?|اینفوگراف(?:یک)?|تصویر|عکس|نقاشی|پوستر|بنر|image|picture|photo|poster|banner|illustration|map|diagram)\s*(?:از|دربارهٔ?|در\s*مورد|of|about)?\s*/i, '');
  }
  t = toEn(t).replace(/^(?:the|a|an)\s+/i, '').replace(/\s+(?:را|رو)\s*$/i, '').replace(/\s+/g, ' ').trim();
  const count = '(?:\\d{1,2}|یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده|یازده|دوازده|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
  const unit = '(?:مرحله(?:ها)?|گام(?:ها)?|نکته(?:ها)?|بخش(?:ها)?|قدم(?:ها)?|راهکار(?:ها)?|steps?|stages?|points?|tips?)';
  t = t.replace(new RegExp(`\\s+(?:(?:را|رو)\\s+)?(?:(?:در|با|طی|به|in|over)\\s+)?${count}\\s*${unit}(?:های|ها)?$`, 'i'), '');
  t = t.replace(new RegExp(`^${count}\\s*${unit}(?:ی|یِ)?\\s*(?:(?:از|of)\\s+)?`, 'i'), '');
  t = t.replace(/\s+(?:را|رو)\s*$/i, '');
  t = t.replace(/^(?:از|of|the|a|an)\s+/i, '');
  t = t.replace(/^[\u064b-\u065f\u0670\u200c\u200f\u200eٔ\s]+/g, '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ').trim();
  // نام خاص دماوند گاهی به صورت محاوره‌ای/وارونهٔ «دماوند کوه» نوشته می‌شود.
  // برای ترجمه و اعتبارسنجی، این گونه‌ها را به یک سوژهٔ ثابت و طبیعی نگاشت می‌کنیم.
  if (/^(?:(?:mount(?:ain)?\s+)?(?:damavand|demavand)(?:\s+mount(?:ain)?)?|(?:کوه\s+)?دماوند(?:\s+کوه)?)$/i.test(t)) {
    return 'کوه دماوند';
  }
  return t.slice(0, 240);
}

/**
 * آیا این پیام یک درخواست ساخت تصویر است؟
 * اگر بله، دستیار به‌جای نوشتن متن (طرح درس و…) مستقیم تصویرساز را فعال می‌کند.
 */
export function isImageRequest(text: string): boolean {
  const t = (text || '').trim();
  if (!t || t.length > 2000 || !IMAGE_NOUN.test(t)) return false;
  // «هفت خان رستم را اینفوگرافیک کن» و دیگر درخواست‌های بی‌واسطهٔ اینفوگرافیک
  if (INFOGRAPHIC_NOUN.test(t) && /(?:^|\s)(?:کن(?:ید)?|بساز(?:ید|ش)?|بکش(?:ید)?|ایجاد\s*کن(?:ید)?|تولید\s*کن(?:ید)?|درست\s*کن(?:ید)?|تهیه\s*کن(?:ید)?)(?=\s|$)|\b(?:create|make|generate|draw|design|want|please)\b|به\s*(?:صورت|شکل)\s*(?:یک\s*)?اینفو/i.test(t)) return true;
  if (STRONG_CREATE.test(t)) return true;
  if (TEXT_HINT.test(t)) return false;
  if (WEAK_CREATE.test(t)) return true;
  // جمله با «(یک/یه) تصویر/عکس/پوستر…» شروع شود → درخواست ساخت است
  return /^\s*(لطفاً?|یک|یه|یکی|برایم|برام|برای من)?\s*(?:یک\s+|یه\s+)?(تصویر|عکس|پوستر|بنر|نقاشی|تصویرسازی|نقشه|نمودار|فلوچارت|اینفو\s*گراف(?:یک)?|اینفوگراف(?:یک)?|image|poster|banner|illustration|infographic|logo|map|diagram|chart|flowchart)/i.test(t);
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

export type ExpandedImagePrompt = {
  prompt: string;
  subject: string;
  source: 'ai' | 'fallback';
  /** علت شکست زنجیرهٔ موتورها — برای پیام صادقانه به معلم (سهمیه/کلید/شبکه) */
  remoteCode?: RemoteErr['code'];
};

/** خطای صادقانه: از ساخت تصویر مبهم و نامرتبط در حالت قطعِ مترجم پرامپت جلوگیری می‌کند. */
export class ImagePromptUnavailableError extends Error {
  readonly code = 'image-prompt-unavailable';
  constructor(cause?: RemoteErr['code']) {
    super(
      cause === 'limit'
        ? 'سهمیهٔ رایگان هوش مصنوعی برای ترجمهٔ درخواست فارسی موقتاً پر است؛ برای جلوگیری از تصویر نامرتبط چیزی نساختم. کمی بعد دوباره تلاش کن.'
        : cause === 'key'
          ? 'کلید هوش مصنوعی معتبر نیست و نتوانستم درخواست فارسی را به دستور تصویر تبدیل کنم؛ چیزی نساختم. کلید را اصلاح کن و دوباره تلاش کن.'
          : cause === 'network'
            ? 'اتصال اینترنت برقرار نشد و نتوانستم درخواست فارسی را به دستور تصویر ترجمه کنم؛ چیزی نساختم. اینترنت را بررسی کن و دوباره تلاش کن.'
            : cause === 'unknown'
              ? 'موتور ترجمهٔ تصویر موقتاً پاسخ معتبر نداد؛ چیزی نساختم تا تصویر بی‌ربط نسازی. چند لحظهٔ دیگر دوباره تلاش کن.'
              : 'نتوانستم درخواست فارسی را با اطمینان به دستور تصویر تبدیل کنم. برای جلوگیری از تصویر نامرتبط، چیزی نساختم؛ اینترنت را بررسی کن و دوباره تلاش کن.',
    );
    this.name = 'ImagePromptUnavailableError';
  }
}

const normalizeSubject = (s: string) => (s || '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u200f\u200e]/g, ' ').replace(/\s+/g, ' ').trim();

function parsePromptSpec(raw: string, request: string, subject: string, requiredFormat: string | null): string | null {
  const cleaned = (raw || '').replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  let spec: any;
  try { spec = JSON.parse(cleaned.slice(start, end + 1)); } catch { return null; }
  const echoedSubject = String(spec?.subject_fa || spec?.subjectFa || '').trim();
  const subjectEn = String(spec?.subject_en || spec?.subjectEn || '').trim();
  const formatEn = String(spec?.format_en || spec?.formatEn || '').trim();
  const prompt = String(spec?.prompt_en || spec?.promptEn || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!prompt || prompt.length < 35 || prompt.length > 1400 || !subjectEn || subjectEn.length < 3) return null;
  if (/educational flat vector illustration.{0,50}about:/i.test(prompt)) return null;
  if (!prompt.toLowerCase().includes(subjectEn.toLowerCase())) return null;
  if (requiredFormat && (!formatPattern(requiredFormat).test(formatEn) || !formatPattern(requiredFormat).test(prompt))) return null;

  const source = normalizeSubject(subject);
  if (/[\u0600-\u06ff]/.test(request)) {
    const echo = normalizeSubject(echoedSubject);
    const stop = new Set(['و', 'از', 'به', 'در', 'با', 'برای', 'را', 'روی', 'یک', 'یه', 'تصویر', 'اینفوگرافیک']);
    const terms = source.split(/[\s،,:؛\-]+/).filter((word) => word.length > 1 && !stop.has(word));
    if (!echo || terms.some((word) => !echo.includes(word))) return null;
  }
  return prompt;
}

/**
 * ساخت پرامپتِ معنایی: مدل باید سوژه را جداگانه بازگو کند و آن را در خودِ پرامپت انگلیسی بیاورد.
 * اگر نتواند، fallback فقط درخواست اصلی را صادقانه نگه می‌دارد؛ رابط کاربری برای فارسی از آن تصویر نمی‌سازد.
 */
export async function expandImagePromptDetailed(
  requestFa: string,
  opts?: { signal?: AbortSignal; correction?: string; apiKeys?: string[]; groqKeys?: string[] },
): Promise<ExpandedImagePrompt> {
  const req = (requestFa || '').trim();
  if (!req) return { prompt: '', subject: '', source: 'fallback' };
  const subject = extractImageSubject(req) || req;
  const correction = (opts?.correction || '').trim();
  const format = requestedImageFormat(req);
  const baseLines = [
    'Act as a careful visual director and translate the teacher request into ONE precise English text-to-image prompt.',
    'Return only valid JSON with exactly these fields: {"subject_fa":"...","subject_en":"...","format_en":"...","prompt_en":"..."}.',
    'Copy the central Persian subject exactly into subject_fa. Translate its identity faithfully into subject_en. The prompt_en MUST repeat subject_en verbatim and make that subject the unmistakable main focus.',
    'Respect the exact requested deliverable format and layout (such as poster, map, diagram, logo, icon, illustration or photograph) and keep it that format; do not turn one format into another. The format_en field and prompt_en must name the requested format explicitly.',
    'Respect requested people, objects, actions, number, era, culture and relationships. Do not omit, replace, or generalize the subject. Never substitute generic school supplies, a classroom, a school building, books, or a pencil unless the teacher explicitly asked for them.',
    'If the request is an infographic, specify a clear information layout, but do not invent facts or rely on tiny generated lettering. Use clean, topic-specific visual scenes and leave labels readable.',
    'Honor any requested orientation, composition, mood, or style. Use an elegant educational style only as a style, not as the subject. Maximum 110 words in prompt_en.',
    correction ? `Teacher correction to apply precisely: ${correction.slice(0, 500)}` : '',
    `Original request (preserve both its subject and output format): ${req.slice(0, 700)}`,
    `Central subject to preserve: ${subject}`,
    `Required format: ${format || 'none specified; use an educational illustration'}`,
  ].filter(Boolean);
  // کلیدهای در دسترس (شخصی) همان مسیر گفت‌وگو را می‌روند تا ترجمهٔ تصویر به موتور بدون کلید وابسته نباشد.
  const ask = (repair?: string) => askAI(
    [{ role: 'user', content: [...baseLines, repair || ''].filter(Boolean).join('\n') }],
    { signal: opts?.signal, timeoutMs: 35000, userGeminiKey: opts?.apiKeys?.[0], userGroqKey: opts?.groqKeys?.[0] },
  );
  const repairNote = 'Previous answer was rejected by validation: subject_fa must echo the Persian subject exactly, subject_en must be its faithful translation, and prompt_en must contain subject_en verbatim while keeping the requested format. Return corrected JSON only.';
  let remoteCode: RemoteErr['code'] | undefined;
  try {
    const r = await ask();
    if (r.ok) {
      const prompt = parsePromptSpec(r.text, req, subject, format);
      if (prompt) return { prompt, subject, source: 'ai' };
      // یک تلاش اصلاحی؛ پاسخِ ساختاریِ ناقص نباید بی‌مهابا و بدون فرصت رد شود.
      const retry = await ask(repairNote);
      if (retry.ok) {
        const repaired = parsePromptSpec(retry.text, req, subject, format);
        if (repaired) return { prompt: repaired, subject, source: 'ai' };
      } else remoteCode = retry.code;
    } else remoteCode = r.code;
  } catch {
    remoteCode = 'network';
  }

  const fallbackFormat = format || 'educational illustration';
  return {
    subject,
    source: 'fallback',
    remoteCode,
    prompt: `Create a clear ${fallbackFormat} showing the exact requested subject: "${subject}". Keep this format, subject and requested action unmistakable. Do not replace the subject with generic school supplies, books, a classroom, or a school building unless explicitly requested.`,
  };
}

/** سازگاری برای فراخوان‌های قدیمی و تست‌ها؛ برای تصمیم ایمن در رابط از نسخهٔ Detailed استفاده کن. */
export async function expandImagePrompt(
  requestFa: string,
  opts?: { signal?: AbortSignal; correction?: string; apiKeys?: string[]; groqKeys?: string[] },
): Promise<string> {
  return (await expandImagePromptDetailed(requestFa, opts)).prompt;
}

/** پرامپت خام فقط وقتی امن است که کاربر خودش سوژه را انگلیسی نوشته باشد. */
export function canUseFallbackImagePrompt(request: string): boolean {
  const subject = extractImageSubject(request) || request;
  return !/[\u0600-\u06ff]/.test(subject);
}

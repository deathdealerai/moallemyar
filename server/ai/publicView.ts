/**
 * معلم‌یار — پاک‌سازی خروجی درگاه‌های AI برای کلاینت (کار ۶۳)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * قاعدهٔ محصول (درخواست کاربر): معلم نباید ببیند پاسخ از کدام سرویس/مدل آمده و
 * نباید هیچ بخشی از کلید را ببیند یا کپی کند. کلاینت فقط «متن پاسخ»، «زمان» و
 * «آیا باز هم تلاش کنم؟» را می‌گیرد.
 *
 * آنچه حذف می‌شود: engine، model، keyTail، debug و دنبالهٔ کلیدها در keyHealth.
 * آنچه می‌ماند: متن، ms، note (بدون نام مدل)، کد خطا و شمارش سلامت کلیدهای شخصی.
 * لاگ‌های سمت سرور دست‌نخورده‌اند (برای عیب‌یابی خودمان).
 */

export type PublicHealth = { limit: number; bad: number };

type AnyEvent = Record<string, any>;

/** حذف هر رشتهٔ شبیه کلید یا نام مدل از یک متن آزاد */
export function scrubSecrets(text: string): string {
  return String(text ?? '')
    // کلیدهای Google/Groq/OpenAI و مانند آن
    .replace(/\b(AIza|AQ\.|gsk_|sk-|xai-|hf_)[\w.-]{6,}/g, '•••')
    // نام مدل‌های شناخته‌شده
    .replace(/\b(gemini|groq|llama|mixtral|qwen|gpt-?\d|claude|deepseek|mistral|sambanova|openrouter|cloudflare|pollinations|siliconflow|flux)[\w.:-]*/gi, 'هوش مصنوعی')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function healthCounts(list: unknown): PublicHealth | undefined {
  if (!Array.isArray(list) || !list.length) return undefined;
  let limit = 0;
  let bad = 0;
  for (const item of list) {
    const st = (item as AnyEvent)?.status;
    if (st === 'limit') limit += 1;
    else if (st === 'bad') bad += 1;
  }
  return { limit, bad };
}

/** رویداد «پایان» بدون هیچ نشانه‌ای از مدل/کلید */
export function publicDone(ev: AnyEvent): AnyEvent {
  const health = healthCounts(ev?.keyHealth);
  return {
    t: 'done',
    ms: typeof ev?.ms === 'number' ? ev.ms : 0,
    ...(ev?.note ? { note: scrubSecrets(String(ev.note)) } : {}),
    ...(health ? { health } : {}),
  };
}

/** رویداد «خطا» بدون debug/engine/دنبالهٔ کلید */
export function publicError(ev: AnyEvent): AnyEvent {
  const health = healthCounts(ev?.keyHealth);
  return {
    t: 'error',
    code: ev?.code ?? 'unknown',
    message: scrubSecrets(String(ev?.message ?? 'خطای نامشخص')),
    ...(typeof ev?.retryAfterSec === 'number' ? { retryAfterSec: ev.retryAfterSec } : {}),
    ...(health ? { health } : {}),
  };
}

/** هر رویداد SSE را برای کلاینت بی‌خطر می‌کند (delta دست‌نخورده) */
export function publicSseEvent(ev: AnyEvent): AnyEvent {
  if (!ev || typeof ev !== 'object') return ev;
  if (ev.t === 'done') return publicDone(ev);
  if (ev.t === 'error') return publicError(ev);
  if (ev.t === 'delta') return { t: 'delta', text: String(ev.text ?? '') };
  return ev;
}

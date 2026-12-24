/**
 * معلم‌یار — AI Orchestrator سمت سرور
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * زنجیرهٔ موتورها عیناً همان منطق سالم قبلی است (Gemini ← Groq ← موتور بدون کلید)
 * با این تفاوت که کلیدها از منبع سرور می‌آیند، ورودی اعتبارسنجی می‌شود،
 * نرخ هر IP کنترل می‌شود و خروجی به‌صورت رویدادهای SSE به کلاینت جریان می‌دهد.
 */
import { askTeacherAI } from '../../lib/teacher/aiRemote';
import type { EngineName } from '../../lib/teacher/aiErrors';
import { sanitizeAiText } from '../../lib/teacher/textSanitize';
import { platformKeys } from './keys';
import { envExtraKeys, EXTRA_PROVIDERS } from './providers';
import { rateLimit } from './rateLimit';
import { validateChatRequest, type ChatRequest } from './validate';
import { keyTail, type KeyHealthUpdate } from '../../lib/teacher/aiKey';

export class HttpError extends Error {
  constructor(
    public status: number,
    public payload: Record<string, unknown>,
  ) {
    super(String(payload.message ?? status));
  }
}

export type SseEvent =
  | { t: 'delta'; text: string }
  | { t: 'done'; engine: EngineName; model?: string; keyTail?: string; note?: string; ms: number; keyHealth?: KeyHealthUpdate[] }
  | { t: 'error'; code: 'limit' | 'network' | 'unknown' | 'key'; message: string; retryAfterSec?: number; debug?: string; keyHealth?: KeyHealthUpdate[] };

export type Precheck = { ok: true; input: ChatRequest } | { ok: false; status: number; payload: Record<string, unknown> };

/** اعتبارسنجی + محدودیت نرخ، پیش از باز کردن جریان SSE */
export function precheckChat(body: unknown, ip: string): Precheck {
  const input = validateChatRequest(body);
  if (!input.ok) {
    return {
      ok: false,
      status: 400,
      payload: { ok: false, code: 'unknown', message: 'درخواست نامعتبر است؛ لطفاً دوباره بنویس.', errors: input.errors.slice(0, 6) },
    };
  }
  const rl = rateLimit(ip);
  if (!rl.ok) {
    return {
      ok: false,
      status: 429,
      payload: { ok: false, code: 'limit', message: 'درخواست‌ها زیاد شده است؛ کمی بعد دوباره تلاش کن.', retryAfterSec: rl.retryAfterSec },
    };
  }
  return { ok: true, input: input.value };
}

function logMetric(m: Record<string, unknown>) {
  // لاگ ساخت‌یافته برای پایش زمان/موتور/خطا در Vercel
  try {
    console.log(JSON.stringify({ ai: true, ...m }));
  } catch {
    /* لاگ شکست نباید پاسخ را خراب کند */
  }
}

/**
 * اجرای یک چت: کلیدها را می‌چیند، زنجیرهٔ موتورها را می‌راند و
 * هر رویداد را از طریق emit به لایهٔ انتقال (SSE) می‌فرستد.
 * خطاها هرگز استثنا پرتاب نمی‌کنند؛ همیشه رویداد error/completed است.
 */
export async function runChat(input: ChatRequest, emit: (ev: SseEvent) => void): Promise<void> {
  const started = Date.now();
  try {
    const dedupe = (a: string[], b: string[]) => [...new Set([...a, ...b])].slice(0, 8);
    const geminiKeys = input.keyless ? [] : dedupe(input.userGeminiKey ? [input.userGeminiKey] : [], await platformKeys('gemini'));
    const groqKeys = input.keyless ? [] : dedupe(input.userGroqKey ? [input.userGroqKey] : [], await platformKeys('groq'));

    // هوش‌های افزوده: کلیدهای شخصی معلم اول (پنل کلیدها)، بعد کلیدهای پلتفرم env سرور
    // (OPENAI_API_KEYS/…) — هرگز وارد باندل نمی‌شوند؛ در حالت keyless مانند Gemini/Groq کنار می‌روند.
    const platformExtras = input.keyless
      ? []
      : EXTRA_PROVIDERS.flatMap((p) => envExtraKeys(p.id).map((k) => ({ p: p.id, k })));
    const seenExtra = new Set<string>();
    const extraKeys = [...(input.extraKeys || []), ...platformExtras]
      .filter((e) => {
        const id = `${e.p}|${e.k}`;
        if (seenExtra.has(id)) return false;
        seenExtra.add(id);
        return true;
      })
      .slice(0, 12);

    // گزارش سلامت فقط برای کلیدهای شخصی فرستادهشده برمیگردد؛
    // کلیدهای پلتفرم (env/فید) و دنبالهٔ آن‌ها هرگز به کلاینت نمی‌روند.
    const ownKeyTails = new Set<string>();
    if (input.userGeminiKey) ownKeyTails.add(`gemini:${keyTail(input.userGeminiKey)}`);
    if (input.userGroqKey) ownKeyTails.add(`groq:${keyTail(input.userGroqKey)}`);
    for (const e of input.extraKeys || []) ownKeyTails.add(`extra:${e.p}:${keyTail(e.k)}`);

    const res = await askTeacherAI(input.turns, {
      apiKeys: geminiKeys,
      groqKeys,
      ...(extraKeys.length ? { extraKeys } : {}),
      ...(input.system ? { systemPrompt: input.system } : {}),
      // هر delta با متن خام می‌آید؛ قبل از معلم علامت‌های $ و LaTeX پاک می‌شود
      onDelta: (full) => emit({ t: 'delta', text: sanitizeAiText(full) }),
    });
    const ms = Date.now() - started;
    const ownHealth = (res.keyHealth || []).filter((h) => {
      const id = h.provider === 'extra' ? `extra:${h.id}:${h.tail}` : `${h.provider}:${h.tail}`;
      return ownKeyTails.has(id);
    });
    const keyHealth = ownHealth.length ? ownHealth : undefined;

    if (res.ok) {
      emit({
        t: 'done', engine: res.engine, model: res.modelUsed, keyTail: res.keyTail, note: res.note, ms,
        ...(keyHealth ? { keyHealth } : {}),
      });
      logMetric({ ok: true, engine: res.engine, model: res.modelUsed ?? null, ms, chars: res.text.length, keyless: !!input.keyless, keyHealth: ownHealth.length });
    } else {
      emit({
        t: 'error',
        code: res.code,
        message: res.message,
        ...(res.retryAfterSec ? { retryAfterSec: res.retryAfterSec } : {}),
        // جزئیات فنی فقط برای ردیابی (کد وضعیت هر تلاش)؛ کاربر همان پیام فارسی را می‌بیند
        ...(res.detail ? { debug: res.detail } : {}),
        ...(keyHealth ? { keyHealth } : {}),
      });
      logMetric({ ok: false, code: res.code, ms, keyless: !!input.keyless, detail: res.detail ?? null, keyHealth: ownHealth.length });
    }
  } catch {
    emit({ t: 'error', code: 'unknown', message: 'خطای غیرمنتظرهٔ سرور؛ دوباره تلاش کن.' });
    logMetric({ ok: false, code: 'exception', ms: Date.now() - started });
  }
}

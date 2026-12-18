/**
 * معلم‌یار — کلاینت AI هم‌مبدأ (فراخوانی /api/ai/chat)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * پس از فاز ۱، مرورگر هرگز مستقیم به Gemini/Groq/pollinations نمی‌زند:
 * فقط POST به همین میزبان می‌رود (سازگار با CSP connect-src 'self') و
 * کلیدهای پلتفرم فقط سمت سروراند. کلید شخصی معلم اختیاراً با همان
 * درخواست ارسال و هیچ‌جا ذخیره نمی‌شود. خروجی: همان قرارداد RemoteResult
 * با رویدادهای جریانی (delta/done/error) از SSE.
 */
import { remoteErrorFa, type ChatTurn, type EngineName, type RemoteErr, type RemoteOk } from './aiErrors';

export type AskAiResult =
  | (RemoteOk & { engine?: EngineName; keyTail?: string; note?: string; model?: string; ms?: number })
  | (RemoteErr & { engine?: EngineName });

export type AskAiOpts = {
  systemPrompt?: string;
  /** کلید شخصی معلم — فقط برای همین درخواست، بدون ذخیره در سرور */
  userGeminiKey?: string;
  userGroqKey?: string;
  /** حالت «بدون کلید»: موتور بدون کلید سرور (همان رفتار قبلی «ادامه بدون کلید») */
  keyless?: boolean;
  onDelta?: (full: string) => void;
  signal?: AbortSignal;
  timeoutMs?: number;
};

const API_PATH = '/api/ai/chat';

type WireEvent =
  | { t: 'delta'; text?: unknown }
  | { t: 'done'; engine?: unknown; model?: unknown; keyTail?: unknown; note?: unknown; ms?: unknown }
  | { t: 'error'; code?: unknown; message?: unknown; retryAfterSec?: unknown };

function errFromPayload(status: number, payload: any): RemoteErr {
  const code: RemoteErr['code'] =
    payload?.code === 'limit' || payload?.code === 'key' || payload?.code === 'network' ? payload.code : 'unknown';
  const message = typeof payload?.message === 'string' && payload.message ? payload.message : remoteErrorFa(code);
  const retryAfterSec = typeof payload?.retryAfterSec === 'number' ? payload.retryAfterSec : undefined;
  return { ok: false, code, message, ...(retryAfterSec ? { retryAfterSec } : {}) };
}

/** گفت‌وگو با دستیار از طریق سرور همین اپ — جریانی، قابل توقف با signal */
export async function askAI(turns: ChatTurn[], opts: AskAiOpts = {}): Promise<AskAiResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 120_000);
  const onAbort = () => controller.abort();
  opts.signal?.addEventListener('abort', onAbort);

  try {
    const res = await fetch(API_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        turns,
        ...(opts.systemPrompt ? { system: opts.systemPrompt } : {}),
        ...(opts.userGeminiKey ? { userGeminiKey: opts.userGeminiKey } : {}),
        ...(opts.userGroqKey ? { userGroqKey: opts.userGroqKey } : {}),
        ...(opts.keyless ? { keyless: true } : {}),
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      let payload: unknown = null;
      try {
        payload = await res.json();
      } catch {
        /* پاسخ غیر JSON */
      }
      return errFromPayload(res.status, payload);
    }
    if (!res.body) return { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };

    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    let full = '';
    let done: AskAiResult | null = null;

    const handleLine = (line: string) => {
      const l = line.trim();
      if (!l.startsWith('data:')) return;
      const payload = l.slice(5).trim();
      if (!payload || payload === '[DONE]') return;
      let ev: WireEvent | null = null;
      try {
        ev = JSON.parse(payload) as WireEvent;
      } catch {
        return;
      }
      if (ev.t === 'delta') {
        full = typeof ev.text === 'string' ? ev.text : full;
        opts.onDelta?.(full);
      } else if (ev.t === 'done') {
        if (!full.trim()) {
          done = { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
          return;
        }
        done = {
          ok: true,
          text: full,
          engine: typeof ev.engine === 'string' ? (ev.engine as EngineName) : undefined,
          model: typeof ev.model === 'string' ? ev.model : undefined,
          keyTail: typeof ev.keyTail === 'string' ? ev.keyTail : undefined,
          note: typeof ev.note === 'string' ? ev.note : undefined,
          ms: typeof ev.ms === 'number' ? ev.ms : undefined,
        };
      } else if (ev.t === 'error') {
        const code: RemoteErr['code'] = ev.code === 'limit' || ev.code === 'key' || ev.code === 'network' ? ev.code : 'unknown';
        done = {
          ok: false,
          code,
          message: typeof ev.message === 'string' && ev.message ? ev.message : remoteErrorFa(code),
          ...(typeof ev.retryAfterSec === 'number' ? { retryAfterSec: ev.retryAfterSec } : {}),
        };
      }
    };

    for (;;) {
      const { value, done: streamDone } = await reader.read();
      if (streamDone) break;
      buf += dec.decode(value, { stream: true });
      let nl = buf.indexOf('\n');
      while (nl >= 0) {
        handleLine(buf.slice(0, nl));
        buf = buf.slice(nl + 1);
        nl = buf.indexOf('\n');
      }
    }
    buf += dec.decode();
    handleLine(buf);

    if (done) return done;
    // جریان بدون رویداد پایان قطع شد — صادقانه خطا برمی‌گردانیم
    return { ok: false, code: 'network', message: 'پاسخ کامل نشد؛ اتصال را بررسی کن و دوباره تلاش کن.' };
  } catch {
    return { ok: false, code: 'network', message: remoteErrorFa('network') };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onAbort);
  }
}

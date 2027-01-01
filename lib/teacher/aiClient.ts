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
import { apiUrl } from './apiBase';
import { getGeminiKey, type KeyHealthUpdate } from './aiKey';
import { createUtf8Decoder } from '../utf8';

export type AskAiResult =
  | (RemoteOk & { engine?: EngineName; keyTail?: string; note?: string; model?: string; ms?: number; keyHealth?: KeyHealthUpdate[] })
  | (RemoteErr & { engine?: EngineName; keyHealth?: KeyHealthUpdate[] });

export type AskAiOpts = {
  systemPrompt?: string;
  /** کلید شخصی معلم — فقط برای همین درخواست، بدون ذخیره در سرور */
  userGeminiKey?: string;
  userGroqKey?: string;
  /** حالت «بدون کلید»: موتور بدون کلید سرور (همان رفتار قبلی «ادامه بدون کلید») */
  keyless?: boolean;
  /** کلیدهای «هوش‌های دیگر» کاربر: { openai: 'sk-…', deepseek: 'sk-…', mistral: '…' } */
  extraKeys?: Record<string, string>;
  /** همان کلیدها به‌صورت فهرست — چند کلید از یک ارائه‌دهنده هم در یک درخواست چرخش می‌کنند */
  extraKeyEntries?: Array<{ p: string; k: string }>;
  onDelta?: (full: string) => void;
  signal?: AbortSignal;
  timeoutMs?: number;
};

// نشانی با پایهٔ پلتفرم: وب same-origin · نیتیو آدرس مطلق سرور (apiBase)
const API_PATH = apiUrl('/api/ai/chat');
const ANALYZE_PATH = apiUrl('/api/ai/analyze');

type WireEvent =
  | { t: 'delta'; text?: unknown }
  | { t: 'done'; engine?: unknown; model?: unknown; keyTail?: unknown; note?: unknown; ms?: unknown; keyHealth?: unknown }
  | { t: 'error'; code?: unknown; message?: unknown; retryAfterSec?: unknown; keyHealth?: unknown };

/** خواندن گزارش سلامت کلیدها از رویداد سرور — فقط Provider/tail/وضعیت، هرگز خود کلید */
function parseKeyHealth(v: unknown): KeyHealthUpdate[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out: KeyHealthUpdate[] = [];
  for (const raw of v) {
    const x = raw as Record<string, unknown> | null;
    if (!x || typeof x.tail !== 'string' || !x.tail) continue;
    if (x.provider !== 'gemini' && x.provider !== 'groq' && x.provider !== 'extra') continue;
    if (x.status !== 'limit' && x.status !== 'bad') continue;
    out.push({
      provider: x.provider,
      ...(typeof x.id === 'string' && x.id ? { id: x.id } : {}),
      tail: x.tail,
      status: x.status,
      ...(typeof x.retryAfterSec === 'number' && x.retryAfterSec > 0 ? { retryAfterSec: x.retryAfterSec } : {}),
    });
  }
  return out.length ? out : undefined;
}

function errFromPayload(status: number, payload: any): RemoteErr {
  const code: RemoteErr['code'] =
    payload?.code === 'limit' || payload?.code === 'key' || payload?.code === 'network' ? payload.code : 'unknown';
  const message = typeof payload?.message === 'string' && payload.message ? payload.message : remoteErrorFa(code);
  const retryAfterSec = typeof payload?.retryAfterSec === 'number' ? payload.retryAfterSec : undefined;
  return { ok: false, code, message, ...(retryAfterSec ? { retryAfterSec } : {}) };
}

/** خواندن رویدادهای SSE یک پاسخ — برای /api/ai/chat و /api/ai/analyze مشترک است */
async function consumeSse(res: Response, onDelta?: (full: string) => void): Promise<AskAiResult> {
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
  const dec = createUtf8Decoder();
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
      onDelta?.(full);
    } else if (ev.t === 'done') {
      const keyHealth = parseKeyHealth(ev.keyHealth);
      if (!full.trim()) {
        done = { ok: false, code: 'unknown', message: remoteErrorFa('unknown'), ...(keyHealth ? { keyHealth } : {}) };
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
        ...(keyHealth ? { keyHealth } : {}),
      };
    } else if (ev.t === 'error') {
      const code: RemoteErr['code'] = ev.code === 'limit' || ev.code === 'key' || ev.code === 'network' ? ev.code : 'unknown';
      const keyHealth = parseKeyHealth(ev.keyHealth);
      done = {
        ok: false,
        code,
        message: typeof ev.message === 'string' && ev.message ? ev.message : remoteErrorFa(code),
        ...(typeof ev.retryAfterSec === 'number' ? { retryAfterSec: ev.retryAfterSec } : {}),
        ...(keyHealth ? { keyHealth } : {}),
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

  // جریان بدون رویداد پایان: صادقانه خطا (یا همان نتیجهٔ دریافتی)
  return done ?? { ok: false, code: 'network', message: 'پاسخ کامل نشد؛ اتصال را بررسی کن و دوباره تلاش کن.' };
}

/** گفت‌وگو با دستیار از طریق سرور همین اپ — جریانی، قابل توقف با signal */
export async function askAI(turns: ChatTurn[], opts: AskAiOpts = {}): Promise<AskAiResult> {
  const controller = new AbortController();
  // تایم‌اوت خودمان را از لغو کاربر جدا نگه می‌داریم تا پیام خطا صادق باشد
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, opts.timeoutMs ?? 120_000);
  const onAbort = () => controller.abort();
  opts.signal?.addEventListener('abort', onAbort);

  try {
    const extraEntries: Array<{ p: string; k: string }> = opts.extraKeyEntries?.length
      ? opts.extraKeyEntries
      : opts.extraKeys
        ? Object.entries(opts.extraKeys)
            .filter(([p, k]) => p && typeof k === 'string' && k)
            .map(([p, k]) => ({ p, k }))
        : [];
    const res = await fetch(API_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        turns,
        ...(opts.systemPrompt ? { system: opts.systemPrompt } : {}),
        ...(opts.userGeminiKey ? { userGeminiKey: opts.userGeminiKey } : {}),
        ...(opts.userGroqKey ? { userGroqKey: opts.userGroqKey } : {}),
        ...(extraEntries.length ? { extraKeys: extraEntries } : {}),
        ...(opts.keyless ? { keyless: true } : {}),
      }),
      signal: controller.signal,
    });

    return await consumeSse(res, opts.onDelta);
  } catch {
    if (timedOut) return { ok: false, code: 'timeout', message: remoteErrorFa('timeout') };
    return { ok: false, code: 'network', message: remoteErrorFa('network') };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onAbort);
  }
}

export type AnalyzeOpts = {
  fileName: string;
  mime: string;
  /** base64 محتوای فایل (PDF یا متنی) — سقف ۷۰۰KB */
  data: string;
  question: string;
  userGeminiKey?: string;
  userGroqKey?: string;
  keyless?: boolean;
  onDelta?: (full: string) => void;
  signal?: AbortSignal;
  timeoutMs?: number;
};

/** تحلیل سند پیوسته از طریق /api/ai/analyze — استخراج متن سمت سرور، جریان SSE همانند چت */
export async function analyzeAI(opts: AnalyzeOpts): Promise<AskAiResult> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, opts.timeoutMs ?? 150_000);
  const onAbort = () => controller.abort();
  opts.signal?.addEventListener('abort', onAbort);

  try {
    const res = await fetch(ANALYZE_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: opts.fileName,
        mime: opts.mime,
        data: opts.data,
        question: opts.question,
        ...(opts.userGeminiKey ? { userGeminiKey: opts.userGeminiKey } : {}),
        ...(opts.userGroqKey ? { userGroqKey: opts.userGroqKey } : {}),
        ...(opts.keyless ? { keyless: true } : {}),
      }),
      signal: controller.signal,
    });
    return await consumeSse(res, opts.onDelta);
  } catch {
    if (timedOut) return { ok: false, code: 'timeout', message: remoteErrorFa('timeout') };
    return { ok: false, code: 'network', message: remoteErrorFa('network') };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onAbort);
  }
}

export type ImportStudentsOpts = {
  fileName: string;
  mime: string;
  /** base64 محتوای PDF یا عکس — سقف ۷۰۰KB */
  data: string;
  userGeminiKey?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
};

export type ImportStudentsResult =
  | {
      ok: true;
      csv: string;
      source: 'pdf' | 'image';
      /** نام کلاس/پایه که از سربرگ سند خوانده شد (اختیاری) */
      className?: string;
      /** شعبه/الف‌ب که از سربرگ سند خوانده شد (اختیاری) */
      section?: string;
      engine?: string;
      model?: string;
    }
  | RemoteErr;

const IMPORT_PATH = apiUrl('/api/ai/import');

/** ورود فهرست دانش‌آموزان از PDF/عکس از طریق /api/ai/import — پاسخ JSON با csv آماده */
export async function importStudentsAI(opts: ImportStudentsOpts): Promise<ImportStudentsResult> {
  const userGeminiKey = opts.userGeminiKey || getGeminiKey() || undefined;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 150_000);
  const onAbort = () => controller.abort();
  opts.signal?.addEventListener('abort', onAbort);

  try {
    const res = await fetch(IMPORT_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: opts.fileName,
        mime: opts.mime,
        data: opts.data,
        ...(userGeminiKey ? { userGeminiKey } : {}),
      }),
      signal: controller.signal,
    });
    let payload: any = null;
    try {
      payload = await res.json();
    } catch {
      /* پاسخ غیر JSON */
    }
    if (payload && payload.ok === true && typeof payload.csv === 'string' && payload.csv.trim()) {
      return {
        ok: true,
        csv: payload.csv,
        source: payload.source === 'image' ? 'image' : 'pdf',
        ...(typeof payload.className === 'string' && payload.className.trim() ? { className: payload.className.trim() } : {}),
        ...(typeof payload.section === 'string' && payload.section.trim() ? { section: payload.section.trim() } : {}),
        ...(typeof payload.engine === 'string' ? { engine: payload.engine } : {}),
        ...(typeof payload.model === 'string' ? { model: payload.model } : {}),
      };
    }
    return errFromPayload(res.status, payload);
  } catch {
    return { ok: false, code: 'network', message: remoteErrorFa('network') };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onAbort);
  }
}

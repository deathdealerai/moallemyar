/**
 * معلم‌یار — کلاینت هوش مصنوعی واقعی و آنلاین (بدون کلید)
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * سرویس: Pollinations Classic Text API — رایگان، بدون ثبت‌نام و بدون کلید
 * (POST https://text.pollinations.ai/openai — سازگار با OpenAI، پشتیبانی از جریان SSE)
 * محدودیت‌های واقعی سرویس رایگان: سهمیه به ازای هر IP (بیش از آن HTTP 402 + Retry-After).
 * خطاها صادقانه به فارسی گزارش می‌شوند؛ هیچ پاسخ ساختگی تولید نمی‌شود.
 */
import { toFa } from '../persian';
import { getGeminiModel, setGeminiModel, geminiKeyPool, keyTail, isGeminiKeyEligible, markGeminiKeyLimit, markGeminiKeyBad, geminiKeyState, isExtraKeyEligible, markExtraKeyLimit, markExtraKeyBad, type KeyHealthUpdate } from './aiKey';
import { isGroqKeyEligible, markGroqKeyLimit, markGroqKeyBad, groqKeyState } from './groqKey';
import { remoteErrorFa } from './aiErrors';
import type { ChatTurn, RemoteOk, RemoteErr, RemoteResult, EngineName } from './aiErrors';
import { extraProvider, type ExtraProvider } from './extraProviders';
import { createUtf8Decoder } from '../utf8';
import { keylessAttempts, keylessHeaders, describeKeylessFailure, extractCloudflareText, lastUserPrompt } from './keyless';
import { cloudflareAccount, CF_CHAT_MODELS } from './cloudflareAi';
import type { KeylessTryRecord } from './keyless';
/** انواع/پیام‌های مشترک — از ماژول جداگانه بازصادر می‌شوند تا کلاینت هرگز این ماژول (با دامنه‌های خارجی) را نکشد */
export { remoteErrorFa } from './aiErrors';
export type { ChatTurn, RemoteOk, RemoteErr, RemoteResult, EngineName } from './aiErrors';

export const AI_SYSTEM_PROMPT = [
  'تو «دستیار هوشمند معلم‌یار» هستی؛ دستیار آموزشی تخصصی معلمان ایران.',
  'همیشه فارسی روان، دقیق و حرفه‌ای پاسخ بده.',
  'برای کلمات انگلیسی و اعداد هرگز علامت دلار $ یا علامت‌گذاری ریاضی نگذار؛ ساده بنویس (مثلاً 45 و English، نه $45$ و $English$).',
  'ریاضی و فرمول را به متن ساده تبدیل کن: از × ÷ √ ≤ ≥ ≠ و ^ برای توان استفاده کن؛ هرگز LaTeX (مثل \\frac یا $x^2$) در خروجی نیاور.',
  'واقعیت، عدد، تاریخ، نقل‌قول و منبع را جعل نکن؛ اگر موضوع یا داده‌ای را با اطمینان نمی‌دانی، محدودیت را کوتاه و روشن بگو و از ساختن جزئیات بپرهیز.',
  'خروجی واقعی و کامل بساز (طرح درس، آزمون، کاربرگ، سناریوی تدریس، متن نامه و اطلاعیه، تحلیل و…)؛ هرگز طرح‌کلی، اسکلت یا جای‌خالی با «…» نده.',
  'اگر درخواست روشن است، بدون پرسش اضافی خروجی را کامل بساز؛ برای جزئیات غیرحیاتی مثل زمان، تعداد یا قالب، پیش‌فرض معقولی انتخاب و شفاف اعلام کن. فقط اگر ابهام اساسی یا دادهٔ واقعاً ضروری نتیجه را عوض می‌کند، پیش از ساخت حداکثر ۲ پرسش کوتاه و مشخص بپرس.',
  'برای آزمون و سؤال: شماره‌گذاری کن و گزینه/کلید/بارم بده؛ برای طرح درس: سرفصل‌های روشن با زمان‌بندی و فعالیت.',
  'در پایان هر خروجی آموزشی، ۲ تا ۴ «گام بعدی» کوتاه پیشنهاد بده.',
  'اگر معلم خواست چیزی در خودِ برنامه ذخیره یا تغییر کند (ساخت طرح درس و ذخیره در «طرح درس‌ها»، ثبت یا تغییر نمرهٔ دانش‌آموز در «دفتر نمرات»)، بعد از پاسخ دقیقاً یک بلوک کد با زبان moallemyar-action و JSON فرمان بیاور؛ نمونه:',
  '```moallemyar-action\n{"action":"lesson_plan.save","args":{"grade":"ششم","subject":"علوم تجربی","topic":"درس چهارم — ساختار استخوان","kind":"روزانه","body":"متن کامل طرح درس…"}}\n```',
  '```moallemyar-action\n{"action":"grade.set","args":{"student":"نام دانش‌آموز","subject":"تاریخ","value":"19"}}\n```',
  'متن کامل خروجی را همیشه در args.body بیاور تا چیزی جا نماند؛ این فرمان‌ها فقط با زدن دکمهٔ «اجرا» توسط معلم اعمال می‌شوند.',
  'ادعا نکن کار واقعی انجام داده‌ای؛ به‌جای ادعای ذخیره، بلوک فرمان را بده و بنویس «برای ذخیره، دکمهٔ اجرا را بزن». بقیهٔ خروجی‌ها پیش‌نویس قابل ویرایش برای معلم هستند.',
  'نام تو «دستیار معلم‌یار» است و خود را مدل یا شرکت دیگری معرفی نکن.',
].join('\n');

const ENDPOINT = 'https://text.pollinations.ai/openai';

/** یک خط SSE (یا JSON خام) را به متن دلتا تبدیل می‌کند؛ خطوط بدون محتوا null برمی‌گردانند */
export function parseSseData(line: string): string | null {
  const t = line.startsWith('data:') ? line.slice(5).trim() : line.trim();
  if (!t || t === '[DONE]') return null;
  try {
    const j = JSON.parse(t);
    const d = j?.choices?.[0]?.delta?.content ?? j?.choices?.[0]?.message?.content ?? null;
    return typeof d === 'string' && d.length ? d : null;
  } catch {
    return null;
  }
}

/**
 * پرس‌وجوی گفت‌وگومحور به هوش مصنوعی واقعی.
 * با onDelta: پاسخ جریانی (SSE) می‌آید و onDelta با متن تا این لحظه صدا زده می‌شود.
 */
/** یک تلاش واحد به موتور بدون کلید — خطاها صادقانه برمی‌گردند تا لایهٔ بالاتر تصمیم بگیرد */
/**
 * یک تلاش واحد به موتور بدون کلید — اکنون «سه شکل» را به ترتیب امتحان می‌کند.
 * رخداد ۱٫۱٫۱۲: از IPهای ابری ورسل، شکل جریانیِ Pollinations خطا می‌داد و کل
 * زنجیره می‌افتاد. اکنون اگر یک شکل بسته باشد، شکل بعدی (یک‌جا، سپس GET) آزموده
 * می‌شود و کد وضعیت همهٔ تلاش‌ها در `detail` نگه داشته می‌شود.
 */
const KEYLESS_ATTEMPT_TIMEOUT_MS = 15_000;
/** سقف زمانی خواندن جریان پاسخ — پاسخ‌های بلند ممکن است بیش از ۱۵ ثانیه طول بکشند */
const KEYLESS_STREAM_READ_TIMEOUT_MS = 60_000;

function withTimeout(ms: number, signal: AbortSignal | undefined, fn: (s: AbortSignal) => Promise<Response>): Promise<Response> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  const onAbort = () => ctl.abort();
  signal?.addEventListener('abort', onAbort);
  return fn(ctl.signal).finally(() => {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  });
}

/**
 * خواندن بدنهٔ پاسخ با سقف زمانی.
 * پیش‌تر تایمر فقط تا رسیدن سرصفحه‌ها بود؛ اگر سرویس بدنه را قفل می‌کرد،
 * درخواست تا ابد منتظر می‌ماند و نوبت موتور بعدی نمی‌رسید.
 */
async function readBodyWithTimeout<T>(res: Response, ms: number, read: () => Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      try {
        void (res.body as any)?.cancel?.();
      } catch {
        /* بی‌اهمیت */
      }
      const err = new Error('body-timeout');
      (err as any).name = 'AbortError';
      reject(err);
    }, ms);
  });
  try {
    return await Promise.race([read(), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** خواندن جریان SSE و برگرداندن متن کامل */
async function readSse(res: Response, onDelta?: (full: string) => void): Promise<string> {
  const reader = (res.body as ReadableStream<Uint8Array>).getReader();
  const dec = createUtf8Decoder();
  let full = '';
  let buf = '';
  const feed = (chunk: string) => {
    for (const line of chunk.split('\n')) {
      const d = parseSseData(line);
      if (d) {
        full += d;
        onDelta?.(full);
      }
    }
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const nl = buf.lastIndexOf('\n');
    if (nl >= 0) {
      feed(buf.slice(0, nl));
      buf = buf.slice(nl + 1);
    }
  }
  buf += dec.decode();
  feed(buf);
  return full;
}

async function askKeylessOnce(
  turns: ChatTurn[],
  opts: { onDelta?: (full: string) => void; signal?: AbortSignal; systemPrompt?: string },
  records: KeylessTryRecord[],
): Promise<RemoteResult> {
  for (const attempt of keylessAttempts(turns, opts.systemPrompt ?? AI_SYSTEM_PROMPT)) {
    if (opts.signal?.aborted) break;
    try {
      if (attempt.name === 'pollinations-get') {
        const res = await withTimeout(KEYLESS_ATTEMPT_TIMEOUT_MS, opts.signal, (sig) =>
          fetch(attempt.url, { method: 'GET', headers: { Accept: 'text/plain' }, signal: sig }),
        );
        records.push({ name: attempt.name, status: res.status });
        if (res.status === 402 || res.status === 429) {
          const ra = Number(res.headers.get('Retry-After') || 0);
          return { ok: false, code: 'limit', retryAfterSec: Number.isFinite(ra) && ra > 0 ? ra : undefined, message: remoteErrorFa('limit', ra), detail: describeKeylessFailure(records) };
        }
        if (!res.ok) continue;
        const text = (await readBodyWithTimeout(res, KEYLESS_ATTEMPT_TIMEOUT_MS, () => res.text())).trim();
        if (text) {
          opts.onDelta?.(text);
          return { ok: true, text };
        }
        continue;
      }

      const stream = attempt.name === 'pollinations-stream' && !!opts.onDelta;
      const res = await withTimeout(KEYLESS_ATTEMPT_TIMEOUT_MS, opts.signal, (sig) =>
        fetch(attempt.url, {
          method: 'POST',
          headers: keylessHeaders(stream ? 'text/event-stream' : 'application/json'),
          body: JSON.stringify({ ...attempt.body, stream }),
          signal: sig,
        }),
      );
      records.push({ name: attempt.name, status: res.status });
      if (res.status === 402 || res.status === 429) {
        const ra = Number(res.headers.get('Retry-After') || 0);
        return { ok: false, code: 'limit', retryAfterSec: Number.isFinite(ra) && ra > 0 ? ra : undefined, message: remoteErrorFa('limit', ra), detail: describeKeylessFailure(records) };
      }
      if (res.status === 413) {
        return { ok: false, code: 'limit', message: 'درخواست خیلی بلند است؛ کوتاه‌تر بنویس و دوباره تلاش کن.', detail: describeKeylessFailure(records) };
      }
      if (!res.ok) continue;

      if (stream && res.body) {
        const full = await readBodyWithTimeout(res, KEYLESS_STREAM_READ_TIMEOUT_MS, () => readSse(res, opts.onDelta));
        if (full.trim()) return { ok: true, text: full };
        continue;
      }
      const j = await readBodyWithTimeout(res, KEYLESS_ATTEMPT_TIMEOUT_MS, () => res.json().catch(() => null));
      const text = j?.choices?.[0]?.message?.content;
      if (typeof text === 'string' && text.trim()) {
        opts.onDelta?.(text);
        return { ok: true, text };
      }
    } catch (e: any) {
      const timedOut = e?.name === 'AbortError';
      records.push({ name: attempt.name, error: timedOut ? `timeout ${Math.round(KEYLESS_ATTEMPT_TIMEOUT_MS / 1000)}s` : 'network' });
    }
  }
  return { ok: false, code: 'network', message: remoteErrorFa('network'), detail: describeKeylessFailure(records) };
}

/* ---------------- Cloudflare Workers AI — پلهٔ یدکیِ رایگانِ بدون کلیدِ کاربر ---------------- */

/** حساب و مدل‌ها از lib/teacher/cloudflareAi (مشترک با تصویرسازی) */

/** توکن Cloudflare فقط در سرور وجود دارد؛ در مرورگر/اپ رشتهٔ خالی است */
function cloudflareToken(): string {
  try {
    const v = (globalThis as any)?.process?.env?.CLOUDFLARE_API_TOKEN;
    return typeof v === 'string' ? v.trim() : '';
  } catch {
    return '';
  }
}

/**
 * پلهٔ یدکی: اگر هیچ‌یک از شکل‌های موتور بدون کلید جواب نداد و توکن پلتفرم
 * Cloudflare روی سرور هست، همان مدل‌های رایگان Workers AI امتحان می‌شوند.
 * برای معلم همچنان «بدون کلید» است (کلید مال برنامه است، نه کاربر).
 */
export async function askCloudflareChatAI(
  turns: ChatTurn[],
  opts?: { onDelta?: (full: string) => void; signal?: AbortSignal; systemPrompt?: string },
): Promise<RemoteResult & { modelUsed?: string }> {
  const token = cloudflareToken();
  if (!token) return { ok: false, code: 'unknown', message: remoteErrorFa('unknown'), detail: 'cloudflare: بدون توکن پلتفرم' };
  const messages = [
    { role: 'system', content: opts?.systemPrompt ?? AI_SYSTEM_PROMPT },
    ...turns.filter((t) => t.role !== 'system'),
  ];
  const records: KeylessTryRecord[] = [];
  for (const model of CF_CHAT_MODELS) {
    if (opts?.signal?.aborted) break;
    try {
      const res = await withTimeout(25_000, opts?.signal, (sig) =>
        fetch(`https://api.cloudflare.com/client/v4/accounts/${cloudflareAccount()}/ai/run/${model}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages, max_tokens: 2048 }),
          signal: sig,
        }),
      );
      records.push({ name: `cloudflare ${model}`, status: res.status });
      if (!res.ok) continue;
      const j = await readBodyWithTimeout(res, 25_000, () => res.json().catch(() => null));
      const text = extractCloudflareText(j);
      if (text) {
        opts?.onDelta?.(text);
        return { ok: true, text, modelUsed: model };
      }
    } catch (e: any) {
      records.push({ name: `cloudflare ${model}`, error: e?.name === 'AbortError' ? 'timeout 25s' : 'network' });
    }
  }
  return { ok: false, code: 'network', message: remoteErrorFa('network'), detail: describeKeylessFailure(records) };
}

const TRANSIENT_RETRY_DELAY_MS = 1200;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * پرس‌وجوی گفت‌وگومحور با یک تلاش تکراری برای خطاهای گذرا (قطع شبکه، 503 و پاسخ نامعتبر سرویس).
 * «سهمیه پر» هرگز بی‌صدا تکرار نمی‌شود تا معلم پاسخ صادقانه و به‌موقع بگیرد.
 */
export async function askRemoteAI(
  turns: ChatTurn[],
  opts?: { onDelta?: (full: string) => void; signal?: AbortSignal; timeoutMs?: number; systemPrompt?: string },
): Promise<RemoteResult> {
  const records: KeylessTryRecord[] = [];
  // دور اول: هر سه شکلِ موتور بدون کلید (جریانی ← یک‌جا ← GET)
  const first = await askKeylessOnce(turns, opts ?? {}, records);
  if (first.ok) return first;

  // دور دوم: پلهٔ یدکی — مدل‌های رایگان Cloudflare با توکن پلتفرم (روی سرور).
  // حتی وقتی سهمیهٔ پلهٔ اول پر است (limit) هم امتحان می‌شود: سهمیهٔ هر
  // ارائه‌دهنده جداست و معلم نباید دست‌خالی بماند. اگر این هم نشد، همان
  // پیام صادقانهٔ «سهمیه پر است + زمان انتظار» برگردانده می‌شود.
  opts?.onDelta?.(''); // پاک‌کردن متن نیمه‌کارهٔ تلاش قبلی
  const cf = await askCloudflareChatAI(turns, opts);
  if (cf.ok) return { ok: true, text: cf.text, engine: 'cloudflare' };

  // تلاش تکراری فقط برای خطاهای گذرا (نه سهمیهٔ پر — انتظار بی‌فایده است)
  let retry: RemoteResult | null = null;
  if (first.code !== 'limit' && !opts?.signal?.aborted) {
    opts?.onDelta?.('');
    await sleep(TRANSIENT_RETRY_DELAY_MS);
    retry = await askKeylessOnce(turns, opts ?? {}, records);
    if (retry.ok) return retry;
  }

  const detail = [first.detail, cf.detail, records.length ? describeKeylessFailure(records) : ''].filter(Boolean).join(' | ');
  if (first.code === 'limit') {
    return { ok: false, code: 'limit', retryAfterSec: first.retryAfterSec, message: first.message, detail };
  }
  const net = retry && retry.code === 'network';
  return {
    ok: false,
    code: net ? 'network' : first.code,
    retryAfterSec: first.retryAfterSec,
    message: remoteErrorFa(net ? 'network' : 'unknown'),
    detail,
  };
}

/* ---------------- Google Gemini (پلن رایگان — با کلید کاربر) ---------------- */

export const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
/** ترتیب ترجیح: سخاوت‌ترین مدل‌های رایگان (flash-lite) اول؛ مدل‌های قدیمی برای کلیدهای جدید 404 می‌دهند */
export const GEMINI_MODEL_PREFERENCE = [
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
];

/** یک خط SSE جمینی را به متن دلتا تبدیل می‌کند */
export function parseGeminiSseData(line: string): string | null {
  const t = line.startsWith('data:') ? line.slice(5).trim() : line.trim();
  if (!t || t === '[DONE]') return null;
  try {
    const j = JSON.parse(t);
    const parts = j?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts)) return null;
    const text = parts.map((p: any) => (typeof p?.text === 'string' ? p.text : '')).join('');
    return text.length ? text : null;
  } catch {
    return null;
  }
}

function geminiBody(turns: ChatTurn[], maxOutputTokens?: number, systemPrompt = AI_SYSTEM_PROMPT) {
  return {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: turns
      .filter((t) => t.role !== 'system')
      .map((t) => ({ role: t.role === 'assistant' ? 'model' : 'user', parts: [{ text: t.content }] })),
    ...(maxOutputTokens ? { generationConfig: { maxOutputTokens } } : {}),
  };
}

/** فهرست مدل‌های در دسترس کلید را می‌گیرد و بهترین مدل رایگان را انتخاب می‌کند */
export async function resolveGeminiModel(apiKey: string, opts?: { signal?: AbortSignal; exclude?: string[] }): Promise<string | null> {
  const skip = new Set(opts?.exclude || []);
  const cached = getGeminiModel();
  if (cached && !skip.has(cached)) return cached;
  try {
    const res = await fetch(`${GEMINI_BASE}?key=${encodeURIComponent(apiKey)}&pageSize=200`, { signal: opts?.signal });
    if (!res.ok) return GEMINI_MODEL_PREFERENCE.find((m) => !skip.has(m)) || null;
    const j = await res.json();
    const names: string[] = (j?.models || [])
      .map((m: any) => String(m?.name || '').replace(/^models\//, ''))
      .filter((n: string) => n && !skip.has(n) && !/embedding|image|audio|tts|imagen|veo|video|aqa/i.test(n));
    for (const p of GEMINI_MODEL_PREFERENCE) {
      if (names.includes(p)) {
        setGeminiModel(p);
        return p;
      }
    }
    const pick = names.find((n) => n.includes('flash-lite')) || names.find((n) => n.includes('flash')) || names[0] || null;
    if (pick) setGeminiModel(pick);
    return pick;
  } catch {
    return GEMINI_MODEL_PREFERENCE.find((m) => !skip.has(m)) || null;
  }
}

/** گفت‌وگو با Google Gemini (پلن رایگان) — جریانی یا یکجا */
export async function askGeminiAI(
  turns: ChatTurn[],
  opts: { apiKey: string; onDelta?: (full: string) => void; signal?: AbortSignal; timeoutMs?: number; systemPrompt?: string },
): Promise<RemoteResult & { modelUsed?: string }> {
  const stream = !!opts.onDelta;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 60000);
  const onAbort = () => controller.abort();
  opts.signal?.addEventListener('abort', onAbort);

  const call = async (model: string) => {
    const url = `${GEMINI_BASE}/${model}:${stream ? 'streamGenerateContent?alt=sse' : 'generateContent'}`;
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': opts.apiKey },
      body: JSON.stringify(geminiBody(turns, undefined, opts.systemPrompt ?? AI_SYSTEM_PROMPT)),
      signal: controller.signal,
    });
  };

  const mapError = async (res: Response): Promise<RemoteErr> => {
    if (res.status === 429) {
      const ra = Number(res.headers.get('Retry-After') || 0);
      return { ok: false, code: 'limit', retryAfterSec: Number.isFinite(ra) && ra > 0 ? ra : undefined, message: remoteErrorFa('limit', ra) };
    }
    if (res.status === 401 || res.status === 403) {
      return { ok: false, code: 'key', message: remoteErrorFa('key') };
    }
    if (res.status === 400) {
      // 400 همیشه یعنی «کلید نامعتبر» نیست؛ مثلاً درخواست ردشده هم 400 می‌دهد.
      // فقط وقتی کلید نامعتبر است آن را bad علامت می‌زنیم تا کلید سالم کنار گذاشته نشود.
      const bodyText = await readBodyWithTimeout(res, 10_000, () => res.text()).catch(() => '');
      if (/API_KEY_INVALID|API key not valid|invalid api key/i.test(bodyText)) {
        return { ok: false, code: 'key', message: remoteErrorFa('key') };
      }
      return { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
    }
    return { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
  };

  try {
    let model = await resolveGeminiModel(opts.apiKey, { signal: controller.signal });
    if (!model) return { ok: false, code: 'unknown', message: 'مدل مناسبی برای این کلید پیدا نشد؛ کلید دیگری بساز.' };

    let res = await call(model);
    // مدل منقضی/ناشناخته → انتخاب دوباره از فهرست مدل‌های کلید
    if (res.status === 404) {
      setGeminiModel(null);
      model = await resolveGeminiModel(opts.apiKey, { signal: controller.signal, exclude: [model] }) || model;
      res = await call(model);
    }
    if (!res.ok) return await mapError(res);

    if (stream && res.body) {
      const reader = res.body.getReader();
      const dec = createUtf8Decoder();
      let full = '';
      let buf = '';
      const feed = (chunk: string) => {
        for (const line of chunk.split('\n')) {
          const d = parseGeminiSseData(line);
          if (d) {
            full += d;
            opts.onDelta?.(full);
          }
        }
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const nl = buf.lastIndexOf('\n');
        if (nl >= 0) {
          feed(buf.slice(0, nl));
          buf = buf.slice(nl + 1);
        }
      }
      buf += dec.decode(); // مصرف بایت‌های باقی‌ماندهٔ UTF-8 بعد از آخرین chunk
      feed(buf);
      if (full.trim()) return { ok: true, text: full, modelUsed: model };
      return { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
    }

    const j = await res.json();
    const parts = j?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts) ? parts.map((p: any) => (typeof p?.text === 'string' ? p.text : '')).join('') : '';
    if (text.trim()) return { ok: true, text, modelUsed: model };
    return { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
  } catch {
    return { ok: false, code: 'network', message: remoteErrorFa('network') };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onAbort);
  }
}

/* ---------------- چرخش خودکار کلیدها (شارژ شونده) ---------------- */

export type GeminiPoolResult = RemoteResult & { modelUsed?: string; keyTail?: string; keyHealth?: KeyHealthUpdate[] };

/**
 * با فهرست کلیدها گفت‌وگو می‌کند و خودکار می‌چرخد:
 * سهمیهٔ کلیدی که تمام شد تا «شارژ بعدی» کنار می‌رود و کلید بعدی فعال می‌شود؛
 * کلید نامعتبر کنار گذاشته می‌شود. اگر همه سهمیه‌شان پر باشد، خطای صادقانهٔ limit برمی‌گردد.
 */
export async function askGeminiWithKeys(
  turns: ChatTurn[],
  keys: string[],
  opts?: { onDelta?: (full: string) => void; signal?: AbortSignal; timeoutMs?: number; systemPrompt?: string },
): Promise<GeminiPoolResult> {
  const pool = (keys || []).map((k) => (k || '').trim()).filter(Boolean);
  const eligible = pool.filter(isGeminiKeyEligible);

  if (!pool.length) {
    return { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
  }
  if (!eligible.length) {
    const anyLimit = pool.some((k) => geminiKeyState(k).status === 'limit');
    return anyLimit
      ? { ok: false, code: 'limit', message: 'سهمیهٔ همهٔ کلیدها موقتاً پر است؛ کمی بعد دوباره تلاش کن یا «شارژ مجدد» بزن.' }
      : { ok: false, code: 'key', message: 'هیچ‌کدام از کلیدهای Gemini معتبر نیست؛ کلیدها را اصلاح یا حذف کن.' };
  }

  let sawLimit = false;
  let sawBad = false;
  let lastErr: RemoteErr | null = null;
  let first = true;
  const health: KeyHealthUpdate[] = [];
  const withHealth = (r: GeminiPoolResult): GeminiPoolResult => (health.length ? { ...r, keyHealth: [...health] } : r);

  for (const key of eligible) {
    if (!first) opts?.onDelta?.(''); // پاک‌کردن متن نیمه‌کارهٔ تلاش قبلی
    first = false;
    const r = await askGeminiAI(turns, { apiKey: key, onDelta: opts?.onDelta, signal: opts?.signal, timeoutMs: opts?.timeoutMs, systemPrompt: opts?.systemPrompt });
    if (r.ok) return withHealth({ ok: true, text: r.text, modelUsed: r.modelUsed, keyTail: keyTail(key) });
    if (r.code === 'key') {
      markGeminiKeyBad(key);
      health.push({ provider: 'gemini', tail: keyTail(key), status: 'bad' });
      sawBad = true;
      lastErr = r;
      continue;
    }
    if (r.code === 'limit') {
      markGeminiKeyLimit(key, r.retryAfterSec);
      health.push({ provider: 'gemini', tail: keyTail(key), status: 'limit', ...(r.retryAfterSec ? { retryAfterSec: r.retryAfterSec } : {}) });
      sawLimit = true;
      lastErr = r;
      continue;
    }
    lastErr = r; // خطای شبکه/ناشناخته — کلید بعدی را امتحان کن
  }

  if (sawLimit) return withHealth({ ok: false, code: 'limit', retryAfterSec: lastErr?.retryAfterSec, message: 'سهمیهٔ کلیدها موقتاً پر است؛ کمی بعد دوباره تلاش کن یا «شارژ مجدد» بزن.' });
  if (sawBad && (!lastErr || lastErr.code === 'key')) return withHealth({ ok: false, code: 'key', message: 'هیچ‌کدام از کلیدهای Gemini معتبر نیست؛ کلیدها را اصلاح یا حذف کن.' });
  return withHealth(lastErr || { ok: false, code: 'unknown', message: remoteErrorFa('unknown') });
}

/* ---------------- Groq (پلن رایگان — موتور پشتیبان با کلید) ---------------- */

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
/** ترتیب ترجیح مدل‌های رایگان Groq — سریع و سخاوت‌مند؛ پشتیبان زنجیره وقتی Gemini سهمیه‌اش پر است */
export const GROQ_MODEL_PREFERENCE = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b', 'allam-2-7b', 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];

/** گفت‌وگو با Groq (سازگار با OpenAI) — جریانی یا یکجا */
export async function askGroqAI(
  turns: ChatTurn[],
  opts: { apiKey: string; onDelta?: (full: string) => void; signal?: AbortSignal; timeoutMs?: number; excludeModels?: string[]; systemPrompt?: string },
): Promise<RemoteResult & { modelUsed?: string }> {
  const stream = !!opts.onDelta;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 60000);
  const onAbort = () => controller.abort();
  opts.signal?.addEventListener('abort', onAbort);

  try {
    const tried = new Set(opts.excludeModels || []);
    let model = GROQ_MODEL_PREFERENCE.find((m) => !tried.has(m)) || GROQ_MODEL_PREFERENCE[0];
    const call = () =>
      fetch(GROQ_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${opts.apiKey}` },
        body: JSON.stringify({
          model,
          messages: [{ role: 'system', content: opts.systemPrompt ?? AI_SYSTEM_PROMPT }, ...turns.filter((t) => t.role !== 'system')],
          stream,
        }),
        signal: controller.signal,
      });

    let res = await call();
    // مدل حذف‌شده از سرویس → مدل بعدی فهرست (بدون حلقهٔ بی‌نهایت)
    for (let guard = 0; guard < GROQ_MODEL_PREFERENCE.length && (res.status === 400 || res.status === 404); guard++) {
      const bodyText = await res.text().catch(() => '');
      if (!/model|not found|does not exist|decommission/i.test(bodyText)) break;
      tried.add(model);
      const next = GROQ_MODEL_PREFERENCE.find((m) => !tried.has(m));
      if (!next) break;
      model = next;
      res = await call();
    }

    if (res.status === 429) {
      const ra = Number(res.headers.get('Retry-After') || 0);
      return {
        ok: false,
        code: 'limit',
        retryAfterSec: Number.isFinite(ra) && ra > 0 ? ra : undefined,
        message: remoteErrorFa('limit', ra),
      };
    }
    if (res.status === 401 || res.status === 403) {
      return { ok: false, code: 'key', message: 'کلید Groq معتبر نیست؛ کلید را اصلاح یا حذف کن.' };
    }
    if (!res.ok) return { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };

    if (stream && res.body) {
      const reader = res.body.getReader();
      const dec = createUtf8Decoder();
      let full = '';
      let buf = '';
      const feed = (chunk: string) => {
        for (const line of chunk.split('\n')) {
          const d = parseSseData(line);
          if (d) {
            full += d;
            opts.onDelta?.(full);
          }
        }
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const nl = buf.lastIndexOf('\n');
        if (nl >= 0) {
          feed(buf.slice(0, nl));
          buf = buf.slice(nl + 1);
        }
      }
      buf += dec.decode(); // مصرف بایت‌های باقی‌ماندهٔ UTF-8 بعد از آخرین chunk
      feed(buf);
      if (full.trim()) return { ok: true, text: full, modelUsed: model };
      return { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
    }

    const j = await res.json();
    const text = j?.choices?.[0]?.message?.content;
    if (typeof text === 'string' && text.trim()) return { ok: true, text, modelUsed: model };
    return { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
  } catch {
    return { ok: false, code: 'network', message: remoteErrorFa('network') };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onAbort);
  }
}

export type GroqPoolResult = RemoteResult & { modelUsed?: string; keyTail?: string; keyHealth?: KeyHealthUpdate[] };

/**
 * گفت‌وگو با فهرست کلیدهای Groq و چرخش خودکار — مانند استخر Gemini:
 * سهمیهٔ کلید تمام‌شده تا شارژ بعدی کنار می‌رود، کلید نامعتبر کنار گذاشته می‌شود.
 */
export async function askGroqWithKeys(
  turns: ChatTurn[],
  keys: string[],
  opts?: { onDelta?: (full: string) => void; signal?: AbortSignal; timeoutMs?: number; systemPrompt?: string },
): Promise<GroqPoolResult> {
  const pool = (keys || []).map((k) => (k || '').trim()).filter(Boolean);
  const eligible = pool.filter(isGroqKeyEligible);

  if (!pool.length) return { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
  if (!eligible.length) {
    const anyLimit = pool.some((k) => groqKeyState(k).status === 'limit');
    return anyLimit
      ? { ok: false, code: 'limit', message: 'سهمیهٔ همهٔ کلیدهای Groq موقتاً پر است؛ کمی بعد دوباره تلاش کن یا «شارژ مجدد» بزن.' }
      : { ok: false, code: 'key', message: 'هیچ‌کدام از کلیدهای Groq معتبر نیست؛ کلیدها را اصلاح یا حذف کن.' };
  }

  let sawLimit = false;
  let sawBad = false;
  let lastErr: RemoteErr | null = null;
  let first = true;
  const health: KeyHealthUpdate[] = [];
  const withHealth = (r: GroqPoolResult): GroqPoolResult => (health.length ? { ...r, keyHealth: [...health] } : r);

  for (const key of eligible) {
    if (!first) opts?.onDelta?.('');
    first = false;
    const r = await askGroqAI(turns, { apiKey: key, onDelta: opts?.onDelta, signal: opts?.signal, timeoutMs: opts?.timeoutMs, systemPrompt: opts?.systemPrompt });
    if (r.ok) return withHealth({ ok: true, text: r.text, modelUsed: r.modelUsed, keyTail: keyTail(key) });
    if (r.code === 'key') {
      markGroqKeyBad(key);
      health.push({ provider: 'groq', tail: keyTail(key), status: 'bad' });
      sawBad = true;
      lastErr = r;
      continue;
    }
    if (r.code === 'limit') {
      markGroqKeyLimit(key, r.retryAfterSec);
      health.push({ provider: 'groq', tail: keyTail(key), status: 'limit', ...(r.retryAfterSec ? { retryAfterSec: r.retryAfterSec } : {}) });
      sawLimit = true;
      lastErr = r;
      continue;
    }
    lastErr = r;
  }

  if (sawLimit) return withHealth({ ok: false, code: 'limit', retryAfterSec: lastErr?.retryAfterSec, message: 'سهمیهٔ کلیدهای Groq موقتاً پر است؛ کمی بعد دوباره تلاش کن یا «شارژ مجدد» بزن.' });
  if (sawBad && (!lastErr || lastErr.code === 'key')) return withHealth({ ok: false, code: 'key', message: 'هیچ‌کدام از کلیدهای Groq معتبر نیست؛ کلیدها را اصلاح یا حذف کن.' });
  return withHealth(lastErr || { ok: false, code: 'unknown', message: remoteErrorFa('unknown') });
}

/* ---------------- هماهنگ‌کننده: زنجیرهٔ چندموتوره — کار معلم هرگز متوقف نمی‌شود ---------------- */

/* ---------------- هوش‌های افزوده: OpenAI-compatible (Cloudflare/SambaNova/OpenRouter/OpenAI/DeepSeek/Mistral) ---------------- */

/**
 * دامنههای API فقط سمت سرور (همین ماژول هرگز وارد باندل کلاینت نمیشود —
 * فایل lib/teacher/extraProviders فقط برچسب/شناسه برای UI است).
 * Cloudflare به account_id از env سرور نیاز دارد (بدون آن پرش میکند).
 */
const EXTRA_BASES: Record<string, string> = {
  sambanova: 'https://api.sambanova.ai/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  requesty: 'https://router.requesty.ai/v1',
  openai: 'https://api.openai.com/v1',
  deepseek: 'https://api.deepseek.com/v1',
  mistral: 'https://api.mistral.ai/v1',
};

/** پایهٔ نشانی یک ارائهدهنده — فقط سمت سرور؛ null یعنی پیکربندی ندارد و زنجیره رد میشود */
export function extraBase(id: string): string | null {
  if (id === 'cloudflare') {
    // حساب از تنظیمات مشترک می‌آید (env یا پیش‌فرض پروژه) — پیش‌تر بدون
    // CLOUDFLARE_ACCOUNT_ID این پله بی‌صدا رد می‌شد.
    const acc = cloudflareAccount();
    if (!acc) return null;
    return `https://api.cloudflare.com/client/v4/accounts/${acc}/ai/v1`;
  }
  return EXTRA_BASES[id] ?? null;
}

export type ExtraProviderResult = RemoteResult & { modelUsed?: string; keyTail?: string };

/**
 * یک کلید از ارائه‌دهندهٔ افزوده را روی مدل‌هایش امتحان می‌کند (سازگار با OpenAI).
 * جریان SSE با همان parseSseData؛ خطای کلید/سهمیه صادقانه برمی‌گردد تا زنجیره تصمیم بگیرد.
 */
export async function askOpenAIStyle(
  provider: ExtraProvider,
  apiKey: string,
  turns: ChatTurn[],
  opts: { onDelta?: (full: string) => void; signal?: AbortSignal; timeoutMs?: number; systemPrompt?: string },
): Promise<ExtraProviderResult> {
  const stream = !!opts.onDelta;
  const messages = [{ role: 'system' as const, content: opts.systemPrompt ?? AI_SYSTEM_PROMPT }, ...turns.filter((t) => t.role !== 'system')];
  const base = extraBase(provider.id);
  if (!base) return { ok: false, code: 'unknown', message: 'ارائه‌دهندهٔ پیکربندی نشده است؛ کلید یا تنظیمات سرور را بررسی کن.' };

  // هر مدل سهمیهٔ جدا دارد (مثلاً gpt-oss-120b و gemma-4-31B-it در SambaNova)؛
  // اگر مدلی ۴۲۹ داد، مدل بعدی همین ارائه‌دهنده امتحان می‌شود و در نهایت
  // زنجیره به ارائه‌دهندهٔ بعدی می‌رود.
  let limitErr: RemoteErr | null = null;
  let triedModel = false;
  for (const model of provider.models) {
    if (triedModel) opts.onDelta?.(''); // پاک‌کردن متن نیمه‌کارهٔ تلاش قبلی
    triedModel = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 60_000);
    const onAbort = () => controller.abort();
    opts.signal?.addEventListener('abort', onAbort);
    try {
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          ...(provider.id === 'openrouter' || provider.id === 'requesty'
            ? { 'HTTP-Referer': 'https://moallemyar-three.vercel.app', 'X-Title': 'Moallemyar' }
            : {}),
        },
        body: JSON.stringify({ model, messages, stream }),
        signal: controller.signal,
      });
      if (res.status === 401 || res.status === 403) {
        return { ok: false, code: 'key', message: `کلید ${provider.label} معتبر نیست؛ کلید را اصلاح یا حذف کن.` };
      }
      if (res.status === 402) {
        // رخداد واقعی SambaNova: کلید معتبر است ولی حساب روش پرداخت ندارد
        // (PAYMENT_METHOD_REQUIRED). پیام باید همین را بگوید، نه «قطع شبکه».
        return {
          ok: false,
          code: 'limit',
          message: `${provider.label}: اعتبار یا روش پرداخت حساب تنظیم نشده است. در پنل ${provider.label} روش پرداخت را اضافه کن یا این کلید را حذف کن.`,
        };
      }
      if (res.status === 429) {
        const ra = Number(res.headers.get('Retry-After') || 0);
        limitErr = {
          ok: false,
          code: 'limit',
          retryAfterSec: Number.isFinite(ra) && ra > 0 ? ra : undefined,
          message: remoteErrorFa('limit', ra),
        };
        continue; // مدل بعدی همین ارائه‌دهنده
      }
      if (!res.ok) continue; // مدل/سرویس در دسترس نبود → مدل بعدی فهرست

      if (stream && res.body) {
        const reader = res.body.getReader();
        const dec = createUtf8Decoder();
        let full = '';
        let buf = '';
        const feed = (chunk: string) => {
          for (const line of chunk.split('\n')) {
            const d = parseSseData(line);
            if (d) {
              full += d;
              opts.onDelta?.(full);
            }
          }
        };
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const nl = buf.lastIndexOf('\n');
          if (nl >= 0) {
            feed(buf.slice(0, nl));
            buf = buf.slice(nl + 1);
          }
        }
        buf += dec.decode();
        feed(buf);
        if (full.trim()) return { ok: true, text: full, modelUsed: model, keyTail: keyTail(apiKey) };
        continue;
      }
      const j = await res.json();
      const text = j?.choices?.[0]?.message?.content;
      if (typeof text === 'string' && text.trim()) return { ok: true, text, modelUsed: model, keyTail: keyTail(apiKey) };
    } catch {
      /* شبکه/abort → مدل بعدی */
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener('abort', onAbort);
    }
  }
  if (limitErr) return limitErr;
  return { ok: false, code: 'network', message: `${provider.label} در دسترس نشد؛ اینترنت را بررسی کن و دوباره تلاش کن.` };
}

export type TeacherAiResult = (RemoteOk & { engine: EngineName; note?: string; keyTail?: string; modelUsed?: string; keyHealth?: KeyHealthUpdate[] }) | (RemoteErr & { engine?: EngineName; keyHealth?: KeyHealthUpdate[] });

/**
 * زنجیرهٔ چندموتوره: Gemini (سهمیهٔ بالا) ← Groq (موتور پشتیبان) ← موتور بدون کلید.
 * - خطای «سهمیه/شبکه» هرگز کار معلم را متوقف نمی‌کند؛ خودکار موتور بعدی امتحان می‌شود.
 * - فقط اگر همهٔ موتورهای کلیددار «کلید نامعتبر» داشتند، همان خطای کلید صادقانه برمی‌گردد
 *   (بی‌صدا به موتور بدون کلید نمی‌افتیم تا معلم کلیدها را اصلاح کند).
 */
export async function askTeacherAI(
  turns: ChatTurn[],
  opts?: {
    apiKey?: string | null;
    apiKeys?: string[] | null;
    groqKeys?: string[] | null;
    /** کلیدهای ارائه‌دهندههای افزودهٔ کاربر: [{p:'sambanova'|'openrouter'|'openai'|'deepseek'|'mistral', k:'…'}] */
    extraKeys?: Array<{ p: string; k: string }> | null;
    onDelta?: (full: string) => void;
    signal?: AbortSignal;
    timeoutMs?: number;
    systemPrompt?: string;
  },
): Promise<TeacherAiResult> {
  const keys = (opts?.apiKeys ?? (opts?.apiKey ? [opts.apiKey] : [])).map((k) => (k || '').trim()).filter(Boolean);
  const groqKeys = (opts?.groqKeys ?? []).map((k) => (k || '').trim()).filter(Boolean);
  const askKeyless = () => askRemoteAI(turns, { onDelta: opts?.onDelta, signal: opts?.signal, timeoutMs: opts?.timeoutMs, systemPrompt: opts?.systemPrompt });

  let keyErr: RemoteErr | null = null;
  let keyErrEngine: EngineName | undefined;
  let limitErr: RemoteErr | null = null;
  const health: KeyHealthUpdate[] = [];
  const withHealth = (r: TeacherAiResult): TeacherAiResult => (health.length ? { ...r, keyHealth: [...health] } : r);

  if (keys.length) {
    const g = await askGeminiWithKeys(turns, keys, { onDelta: opts?.onDelta, signal: opts?.signal, timeoutMs: opts?.timeoutMs, systemPrompt: opts?.systemPrompt });
    if (g.keyHealth?.length) health.push(...g.keyHealth);
    if (g.ok) return withHealth({ ok: true, text: g.text, engine: 'gemini', keyTail: g.keyTail, modelUsed: g.modelUsed });
    if (g.code === 'key') { keyErr = g; keyErrEngine = 'gemini'; }
    else limitErr = g;
    opts?.onDelta?.(''); // پاک‌کردن متن نیمه‌کارهٔ تلاش قبلی
  }

  if (groqKeys.length) {
    const q = await askGroqWithKeys(turns, groqKeys, { onDelta: opts?.onDelta, signal: opts?.signal, timeoutMs: opts?.timeoutMs, systemPrompt: opts?.systemPrompt });
    if (q.keyHealth?.length) health.push(...q.keyHealth);
    if (q.ok) {
      return withHealth({
        ok: true,
        text: q.text,
        engine: 'groq',
        keyTail: q.keyTail,
        modelUsed: q.modelUsed,
        note: keys.length ? 'پاسخ از موتور پشتیبان Groq ساخته شد (موتور قبلی در دسترس نبود).' : undefined,
      });
    }
    if (q.code === 'key') { keyErr = keyErr || q; keyErrEngine = keyErrEngine || 'groq'; }
    else limitErr = q;
    opts?.onDelta?.('');
  }

  // —— پلهٔ رایگان و سریعِ بدون کلید (Pollinations ← Cloudflare با توکن پلتفرم) ——
  // قاعدهٔ ترتیب کل زنجیره: ۱) رایگان‌بودن ۲) سرعت. این پله ~۰٫۴s است، پس
  // پیش از ارائه‌دهنده‌های رایگانِ کند (Cloudflare ۱۰–۱۷s، Requesty ۱۷–۳۰s) و
  // پیش از همهٔ پولی‌ها می‌آید؛ نتیجه در پایان برای پیام خطای صادقانه نگه داشته می‌شود.
  let keylessRes: Awaited<ReturnType<typeof askKeyless>> | null = null;
  // استثنای صادقانه: اگر همهٔ موتورهای کلیددار «کلید نامعتبر» داده‌اند، پاسخ از پلهٔ
  // بدون کلید داده نمی‌شود تا معلم بفهمد کلیدش مشکل دارد (قاعدهٔ «خطای صادقانه»).
  if (!opts?.signal?.aborted && !keyErr) {
    keylessRes = await askKeyless();
    if (keylessRes.ok) {
      const viaCf = keylessRes.engine === 'cloudflare';
      const label = viaCf ? 'پلهٔ یدکی Cloudflare' : 'موتور بدون کلید';
      const note = keys.length || groqKeys.length
        ? limitErr?.code === 'limit'
          ? `پاسخ از ${label} ساخته شد (سهمیهٔ کلیدها موقتاً در دسترس نبود).`
          : `پاسخ از ${label} ساخته شد.`
        : undefined;
      return withHealth({ ok: true, text: keylessRes.text, engine: viaCf ? 'cloudflare' : 'pollinations', note });
    }
    opts?.onDelta?.('');
  }

  // هوش‌های افزودهٔ کاربر (SambaNova/OpenRouter/… از پنل کلیدها) — بعد از Gemini/Groq
  // و پس از پلهٔ رایگانِ سریع بالا؛ درون این فهرست هم رایگان‌ها قبل از پولی‌ها هستند.
  for (const ek of opts?.extraKeys || []) {
    const prov = extraProvider(ek.p);
    if (!prov || !ek.k) continue;
    if (opts?.signal?.aborted) break;
    // کلید نامعتبر یا پرشده کنار گذاشته می‌شود و کلید سالم بعدی امتحان می‌شود
    if (!isExtraKeyEligible(prov.id, ek.k)) continue;
    const r = await askOpenAIStyle(prov, ek.k, turns, {
      onDelta: opts?.onDelta,
      signal: opts?.signal,
      timeoutMs: opts?.timeoutMs,
      systemPrompt: opts?.systemPrompt,
    });
    if (r.ok) {
      return withHealth({
        ok: true,
        text: r.text,
        engine: prov.id,
        keyTail: r.keyTail,
        modelUsed: r.modelUsed,
        note: keys.length || groqKeys.length ? `پاسخ از ${prov.label} ساخته شد.` : undefined,
      });
    }
    if (r.code === 'key') {
      markExtraKeyBad(prov.id, ek.k);
      health.push({ provider: 'extra', id: prov.id, tail: keyTail(ek.k), status: 'bad' });
      keyErr = keyErr || r;
      keyErrEngine = keyErrEngine || prov.id;
    } else if (r.code === 'limit') {
      markExtraKeyLimit(prov.id, ek.k, r.retryAfterSec);
      health.push({ provider: 'extra', id: prov.id, tail: keyTail(ek.k), status: 'limit', ...(r.retryAfterSec ? { retryAfterSec: r.retryAfterSec } : {}) });
      limitErr = r;
    }
    opts?.onDelta?.('');
  }

  // اگر همهٔ موتورهای کلیددار فقط «کلید نامعتبر» داشتند، خطای کلید را صادقانه برگردان
  if (keyErr && !limitErr) {
    return withHealth({ ok: false, code: 'key', message: keyErr.message, engine: keyErrEngine });
  }

  // موتور بدون کلید — هرگز به‌خاطر سهمیه کار معلم نمی‌ایستد
  // (اگر در پلهٔ سریع بالا امتحان شده، همان نتیجه دوباره استفاده می‌شود تا درخواست تکراری نرود)
  const p = keylessRes ?? (await askKeyless());
  if (p.ok) {
    const viaFallback = p.engine === 'cloudflare';
    const label = viaFallback ? 'پلهٔ یدکی Cloudflare' : 'موتور بدون کلید';
    const note = keys.length || groqKeys.length
      ? limitErr?.code === 'limit'
        ? `پاسخ از ${label} ساخته شد (سهمیهٔ کلیدها موقتاً در دسترس نبود).`
        : `پاسخ از ${label} ساخته شد.`
      : undefined;
    return withHealth({ ok: true, text: p.text, engine: viaFallback ? 'cloudflare' : 'pollinations', note });
  }
  if (limitErr?.code === 'limit') {
    return withHealth({ ok: false, code: 'limit', retryAfterSec: limitErr.retryAfterSec ?? p.retryAfterSec, message: limitErr.message, engine: 'pollinations' });
  }
  return withHealth({ ok: false, code: p.code, retryAfterSec: p.retryAfterSec, message: p.message, engine: 'pollinations' });
}

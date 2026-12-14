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

export type ChatTurn = { role: 'system' | 'user' | 'assistant'; content: string };

export const AI_SYSTEM_PROMPT = [
  'تو «دستیار هوشمند معلم‌یار» هستی؛ دستیار آموزشی تخصصی معلمان ایران.',
  'همیشه فارسی روان، دقیق و حرفه‌ای پاسخ بده.',
  'خروجی واقعی و کامل بساز (طرح درس، آزمون، کاربرگ، سناریوی تدریس، متن نامه و اطلاعیه، تحلیل و…)؛ هرگز طرح‌کلی، اسکلت یا جای‌خالی با «…» نده.',
  'اگر درخواست ابهام دارد یا دادهٔ لازم (پایه، درس، زمان، تعداد سؤال و…) کم است، اول حداکثر ۳ پرسش کوتاه و مشخص مطرح کن؛ بعد از پاسخ معلم، دقیقاً همان چیزی را بساز که خواسته شده.',
  'برای آزمون و سؤال: شماره‌گذاری کن و گزینه/کلید/بارم بده؛ برای طرح درس: سرفصل‌های روشن با زمان‌بندی و فعالیت.',
  'در پایان هر خروجی آموزشی، ۲ تا ۴ «گام بعدی» کوتاه پیشنهاد بده.',
  'ادعا نکن کار واقعی انجام داده‌ای (مثلاً نمره داده‌ای یا پرونده ذخیره کرده‌ای)؛ هر خروجی پیش‌نویس قابل ویرایش برای معلم است.',
  'نام تو «دستیار معلم‌یار» است و خود را مدل یا شرکت دیگری معرفی نکن.',
].join('\n');

export type RemoteOk = { ok: true; text: string };
export type RemoteErr = {
  ok: false;
  code: 'limit' | 'network' | 'unknown';
  retryAfterSec?: number;
  message: string;
};
export type RemoteResult = RemoteOk | RemoteErr;

const ENDPOINT = 'https://text.pollinations.ai/openai';

export function remoteErrorFa(code: RemoteErr['code'], retryAfterSec?: number): string {
  if (code === 'limit') {
    const s = retryAfterSec && retryAfterSec > 0 ? ` تا ${toFa(Math.ceil(retryAfterSec))} ثانیهٔ دیگر دوباره تلاش کن.` : ' چند لحظهٔ دیگر دوباره تلاش کن.';
    return `سهمیهٔ رایگان هوش مصنوعی موقتاً پر شده است.${s}`;
  }
  if (code === 'network') return 'اتصال اینترنت برقرار نشد؛ اینترنت را بررسی کن و دوباره تلاش کن.';
  return 'پاسخ دریافت نشد؛ دوباره تلاش کن.';
}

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
export async function askRemoteAI(
  turns: ChatTurn[],
  opts?: { onDelta?: (full: string) => void; signal?: AbortSignal; timeoutMs?: number },
): Promise<RemoteResult> {
  const stream = !!opts?.onDelta;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts?.timeoutMs ?? 60000);
  const onAbort = () => controller.abort();
  opts?.signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai',
        messages: [{ role: 'system', content: AI_SYSTEM_PROMPT }, ...turns.filter((t) => t.role !== 'system')],
        referrer: 'moallemyar',
        stream,
      }),
      signal: controller.signal,
    });

    if (res.status === 402 || res.status === 429) {
      const ra = Number(res.headers.get('Retry-After') || 0);
      return {
        ok: false,
        code: 'limit',
        retryAfterSec: Number.isFinite(ra) && ra > 0 ? ra : undefined,
        message: remoteErrorFa('limit', ra),
      };
    }
    if (res.status === 413) {
      return { ok: false, code: 'limit', message: 'درخواست خیلی بلند است؛ کوتاه‌تر بنویس و دوباره تلاش کن.' };
    }
    if (!res.ok) {
      return { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
    }

    if (stream && res.body) {
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let full = '';
      let buf = '';
      const feed = (chunk: string) => {
        for (const line of chunk.split('\n')) {
          const d = parseSseData(line);
          if (d) {
            full += d;
            opts?.onDelta?.(full);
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
      feed(buf);
      if (full.trim()) return { ok: true, text: full };
      return { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
    }

    const j = await res.json();
    const text = j?.choices?.[0]?.message?.content;
    if (typeof text === 'string' && text.trim()) return { ok: true, text };
    return { ok: false, code: 'unknown', message: remoteErrorFa('unknown') };
  } catch {
    return { ok: false, code: 'network', message: remoteErrorFa('network') };
  } finally {
    clearTimeout(timer);
    opts?.signal?.removeEventListener('abort', onAbort);
  }
}

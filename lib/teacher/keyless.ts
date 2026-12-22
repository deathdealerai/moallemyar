/**
 * معلم‌یار — «موتور بدون کلید»: ساخت درخواست‌ها و گزارش دقیق خطا
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * چرا این ماژول جدا شد؟
 *  • رخداد ۱٫۱٫۱۲: آخرین پلهٔ زنجیره (Pollinations) از IPهای ابری ورسل خطا
 *    می‌داد و کلاینت فقط «پاسخ دریافت نشد» می‌گفت؛ هیچ‌کس نمی‌دانست چه کدی
 *    برگشته است. اینجا سه «شکل» درخواست ساخته می‌شود (جریانی، یک‌جا، GET)
 *    تا اگر یک مسیر بسته بود، مسیر دیگر جواب بدهد، و کد وضعیت هر تلاش
 *    برای گزارش دقیق نگه داشته می‌شود.
 *  • توابع این فایل خالص‌اند (بدون شبکه) تا در تست‌های Node قابل سنجش باشند.
 */
import type { ChatTurn } from './aiErrors';

export type KeylessAttempt =
  | { name: 'pollinations-stream' | 'pollinations-json'; url: string; body: Record<string, unknown> }
  | { name: 'pollinations-get'; url: string };

/** مدل پیش‌فرض سرویس رایگان (alias رسمی؛ مدل قدیمی «openai» گاهی 400 می‌دهد) */
export const KEYLESS_MODEL = 'openai-fast';
const ENDPOINT = 'https://text.pollinations.ai/openai';

/** سرصفحه‌ها: بعضی دروازه‌ها درخواست بی‌مرورگر را رد می‌کنند؛ UA و Accept صریح داده می‌شود. */
export function keylessHeaders(accept: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Accept: accept,
    'User-Agent': 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36',
    Referer: 'https://moallemyar-three.vercel.app/',
    Origin: 'https://moallemyar-three.vercel.app',
  };
}

/** پیام‌های گفتگو با پرامپت سیستمی در ابتدا (بدون تکرار پرامپت سیستمیِ ورودی) */
export function keylessMessages(turns: ChatTurn[], systemPrompt: string): ChatTurn[] {
  return [
    { role: 'system', content: systemPrompt },
    ...turns.filter((t) => t.role !== 'system'),
  ];
}

/** آخرین پیام کاربر برای مسیر GET (که کل درخواست را در نشانی می‌گیرد) */
export function lastUserPrompt(turns: ChatTurn[]): string {
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    if (turns[i].role === 'user' && turns[i].content.trim()) return turns[i].content.trim();
  }
  return '';
}

/** سه شکل درخواست، به ترتیب شانس: جریانی ← یک‌جا ← GET ساده */
export function keylessAttempts(turns: ChatTurn[], systemPrompt: string): KeylessAttempt[] {
  const messages = keylessMessages(turns, systemPrompt);
  const prompt = lastUserPrompt(turns);
  return [
    {
      name: 'pollinations-stream',
      url: ENDPOINT,
      body: { model: KEYLESS_MODEL, messages, referrer: 'moallemyar', stream: true },
    },
    {
      name: 'pollinations-json',
      url: ENDPOINT,
      body: { model: KEYLESS_MODEL, messages, referrer: 'moallemyar', stream: false },
    },
    {
      name: 'pollinations-get',
      url: `https://text.pollinations.ai/${encodeURIComponent(prompt.slice(0, 1500))}?model=${KEYLESS_MODEL}&referrer=moallemyar`,
    },
  ];
}

export type KeylessTryRecord = { name: string; status?: number; error?: string };

/**
 * خلاصهٔ خوانا از تلاش‌ها برای لاگ سرور و گزارش خطای قابل‌ردیابی.
 * مثال: «pollinations-stream: HTTP 403 · pollinations-get: timeout 12s»
 */
export function describeKeylessFailure(records: KeylessTryRecord[]): string {
  if (!records.length) return 'بدون تلاش';
  return records
    .map((r) => {
      if (typeof r.status === 'number') return `${r.name}: HTTP ${r.status}`;
      if (r.error) return `${r.name}: ${r.error}`;
      return `${r.name}: ناموفق`;
    })
    .join(' · ');
}

/** متن پاسخ Cloudflare Workers AI — دو شکل رایج: {result:{response}} و {result:{choices:[…]}} */
export function extractCloudflareText(json: any): string | null {
  const r = json?.result;
  if (typeof r === 'string' && r.trim()) return r;
  const direct = r?.response;
  if (typeof direct === 'string' && direct.trim()) return direct;
  const choice = r?.choices?.[0]?.message?.content;
  if (typeof choice === 'string' && choice.trim()) return choice;
  return null;
}

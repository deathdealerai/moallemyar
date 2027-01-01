/**
 * معلم‌یار — انواع و پیام‌های خطای لایهٔ هوش مصنوعی (مشترک کلاینت/سرور)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * عمداً در ماژولی جداگانه است: کلاینت (aiClient) فقط همین‌جا را import می‌کند
 * تا ماژول موتورها (aiRemote با دامنه‌های خارجی) هرگز وارد باندل مرورگر نشود.
 */
import { toFa } from '../persian';

export type RemoteOk = { ok: true; text: string; /** موتور واقعیِ پاسخ‌دهنده (اگر با پلهٔ یدکی آمده باشد) */ engine?: EngineName };
export type RemoteErr = {
  ok: false;
  code: 'limit' | 'network' | 'timeout' | 'unknown' | 'key';
  retryAfterSec?: number;
  message: string;
  /** جزئیات فنی برای لاگ/ردیابی (کد وضعیت تلاش‌ها) — هرگز به کاربر نشان داده نمی‌شود */
  detail?: string;
};
export type RemoteResult = RemoteOk | RemoteErr;
/** موتورهای اصلی + ارائه‌دهندههای افزوده (رایگان: Cloudflare/OpenRouter — پولی: OpenAI/DeepSeek/Mistral) */
export type EngineName = 'gemini' | 'groq' | 'pollinations' | 'cloudflare' | 'sambanova' | 'openrouter' | 'requesty' | 'openai' | 'deepseek' | 'mistral';
export type ChatTurn = { role: 'system' | 'user' | 'assistant'; content: string };

export function remoteErrorFa(code: RemoteErr['code'], retryAfterSec?: number): string {
  if (code === 'limit') {
    const s = retryAfterSec && retryAfterSec > 0 ? ` تا ${toFa(Math.ceil(retryAfterSec))} ثانیهٔ دیگر دوباره تلاش کن.` : ' چند لحظهٔ دیگر دوباره تلاش کن.';
    return `سهمیهٔ رایگان هوش مصنوعی موقتاً پر شده است.${s}`;
  }
  if (code === 'network') return 'اتصال اینترنت برقرار نشد؛ اینترنت را بررسی کن و دوباره تلاش کن.';
  // کار ۶۶ — تایم‌اوت با پیام جدا: کاربر باید بداند مشکل «کندی سرویس» بود، نه اینترنت او
  if (code === 'timeout') return 'پاسخ سرویس دیر شد و در زمان مجاز کامل نشد؛ کمی بعد دوباره تلاش کن. کارهای دیگرت آفلاین در دسترس است.';
  if (code === 'key') return 'کلید Google Gemini معتبر نیست؛ کلید را اصلاح یا حذف کن.';
  return 'پاسخ دریافت نشد؛ دوباره تلاش کن.';
}

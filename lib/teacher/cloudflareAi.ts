/**
 * معلم‌یار — تنظیمات مشترک Cloudflare Workers AI (چت و تصویر)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * چرا این فایل؟
 *  • `CLOUDFLARE_ACCOUNT_ID` روی ورسل ست نشده بود و همین باعث می‌شد پلهٔ
 *    Cloudflare در زنجیرهٔ کلیددار **بی‌صدا** رد شود، در حالی که تصویرسازی
 *    با همان حساب کار می‌کرد. حالا حساب در یک جا تعریف شده و env می‌تواند
 *    جایگزینش کند.
 *  • نام مدل‌ها هم یک‌جا نگه داشته می‌شود تا چت و تصویر از هم جدا نیفتند.
 */

/** حساب Workers AI پروژه؛ با env قابل جایگزینی است */
export const CF_ACCOUNT_FALLBACK = '7bf6fe391739a56574b0b0832ab31ff0';

export function cloudflareAccount(): string {
  try {
    const v = (globalThis as any)?.process?.env?.CLOUDFLARE_ACCOUNT_ID;
    if (typeof v === 'string' && v.trim()) return v.trim();
  } catch {
    /* محیط بدون process */
  }
  return CF_ACCOUNT_FALLBACK;
}

/** ترتیب مدل‌های چت: سریع/کم‌هزینه اول؛ همه روی پلن رایگان Workers AI */
export const CF_CHAT_MODELS = [
  '@cf/openai/gpt-oss-20b',
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  '@cf/qwen/qwen3.8-27b',
];

export const CF_IMAGE_MODEL = '@cf/black-forest-labs/flux-1-schnell';

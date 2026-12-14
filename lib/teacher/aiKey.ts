/**
 * معلم‌یار — ذخیرهٔ محلی کلید Google Gemini و مدل انتخاب‌شده
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 * نکتهٔ امنیتی: کلید فقط روی دستگاه خود معلم (localStorage) می‌ماند؛
 * هرگز در مخزن عمومی GitHub یا نسخهٔ پشتیبان داده‌ها ذخیره نمی‌شود.
 */

const LS_KEY = 'moallemyar.gemini.key';
const LS_MODEL = 'moallemyar.gemini.model';

let memKey: string | null = null;
let memModel: string | null = null;

function lsGet(k: string): string | null {
  try {
    const v = (globalThis as any)?.localStorage?.getItem?.(k);
    return typeof v === 'string' ? v : null;
  } catch {
    return null;
  }
}
function lsSet(k: string, v: string | null) {
  try {
    if (v == null || v === '') (globalThis as any)?.localStorage?.removeItem?.(k);
    else (globalThis as any)?.localStorage?.setItem?.(k, v);
  } catch {
    /* حافظهٔ محلی در دسترس نیست — فقط mem */
  }
}

export function getGeminiKey(): string | null {
  const v = lsGet(LS_KEY) ?? memKey;
  return v && v.trim() ? v.trim() : null;
}

export function setGeminiKey(key: string) {
  const k = (key || '').trim();
  memKey = k || null;
  lsSet(LS_KEY, k || null);
}

export function clearGeminiKey() {
  setGeminiKey('');
}

/** شکل ظاهری کلید Google AI: قدیمی AIza… یا جدید AQ.… */
export function looksLikeGeminiKey(key: string): boolean {
  return /^(AIza[\w-]{12,}|AQ\.[\w-]{16,})$/.test((key || '').trim());
}

/** کلید پیش‌فرض تعبیه‌شده هنگام build (فایل محلی .env — هرگز در GitHub) */
export function envGeminiKey(): string {
  try {
    const v = process.env.EXPO_PUBLIC_GEMINI_KEY;
    return typeof v === 'string' ? v.trim() : '';
  } catch {
    return '';
  }
}

export function getGeminiModel(): string | null {
  return lsGet(LS_MODEL) ?? memModel;
}

export function setGeminiModel(model: string | null) {
  memModel = model || null;
  lsSet(LS_MODEL, model || null);
}

export function clearGeminiModel() {
  setGeminiModel(null);
}

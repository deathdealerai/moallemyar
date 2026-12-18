/**
 * معلم‌یار — ماندگاری گفت‌وگوی دستیار هوشمند
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 *
 * گفت‌وگوی دستیار پیش‌تر فقط در حافظهٔ صفحه بود؛ با عوض‌شدن تب یا بستن
 * برنامه پاک می‌شد. این لایه گفت‌وگو را روی دستگاه نگه می‌دارد:
 *  • سقف تعداد پیام (جدیدترین‌ها می‌مانند)
 *  • سقف حجم ذخیره تا localStorage پر نشود؛ در صورت لزوم قدیمی‌ترین
 *    تصویر base64 حذف می‌شود (پیوندهای وب دست‌نخورده می‌مانند)
 *  • پیام‌های «در حال ساخت» پس از بارگذاری دوباره صادقانه «ناتمام» می‌شوند
 */
import { loadJSON, saveJSON } from './storage';

export const AI_CHAT_KEY = 'moallemyar.aichat.v1';
/** حداکثر پیام‌های نگه‌داشته‌شده ( از قدیمی‌ترین‌ها حذف می‌شود) */
export const AI_CHAT_MAX_MESSAGES = 120;
/** سقف تقریبی حجم ذخیره‌شده به کاراکتر JSON */
export const AI_CHAT_MAX_CHARS = 900_000;

export type PersistedAiChatImage = { uri: string; engine: string };
export type PersistedAiChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  prompt?: string;
  status?: 'pending' | 'done' | 'error' | 'offline';
  errorCode?: string;
  retryAfterSec?: number;
  approved?: boolean;
  rejected?: boolean;
  feedback?: string;
  correction?: string;
  engine?: string;
  note?: string;
  keyTail?: string;
  /** زمان پاسخ (میلی‌ثانیه) از رویداد done — برای نمایش زمان در کارت پیام */
  ms?: number;
  kind?: 'image';
  starred?: boolean;
  infographic?: unknown;
  image?: PersistedAiChatImage;
};

const hasDataUri = (m: PersistedAiChatMessage): boolean =>
  typeof m.image?.uri === 'string' && m.image.uri.startsWith('data:');

/** پیامی که هنگام بستن برنامه نیمه‌کاره مانده، پس از بارگذاری صادقانه «ناتمام» می‌شود */
function settlePending(m: PersistedAiChatMessage): PersistedAiChatMessage {
  if (m.status !== 'pending') return m;
  return {
    ...m,
    status: 'error',
    text: m.text.trim() ? m.text : (m.kind === 'image' ? 'ساخت تصویر ناتمام ماند؛ دوباره تلاش کن.' : 'این پیام ناتمام ماند؛ دوباره تلاش کن.'),
    errorCode: m.errorCode || 'network',
  };
}

/**
 * پاک‌سازی پیام‌ها پیش از ذخیره/بارگذاری: سقف تعداد، سقف حجم و وضعیت پیام‌های نیمه‌کاره.
 * تابع خالص و قابل‌آزمون است.
 */
export function sanitizeAiChatForSave(messages: PersistedAiChatMessage[]): PersistedAiChatMessage[] {
  let list = messages.slice(-AI_CHAT_MAX_MESSAGES).map(settlePending);
  for (let guard = 0; guard < 64; guard++) {
    if (JSON.stringify(list).length <= AI_CHAT_MAX_CHARS) return list;
    const idx = list.findIndex(hasDataUri);
    if (idx < 0) return list; // حتی بدون تصویر هم بزرگ است؛ همین را نگه می‌داریم
    const victim = list[idx];
    list = [
      ...list.slice(0, idx),
      { ...victim, image: { ...(victim.image as PersistedAiChatImage), uri: '' } },
      ...list.slice(idx + 1),
    ];
  }
  return list;
}

/** بارگذاری گفت‌وگوی ذخیره‌شدهٔ قبلی (در صورت خرابی، خالی برمی‌گردد) */
export async function loadAiChat<T = PersistedAiChatMessage>(): Promise<T[]> {
  try {
    const raw = await loadJSON<PersistedAiChatMessage[]>(AI_CHAT_KEY, []);
    if (!Array.isArray(raw)) return [];
    return sanitizeAiChatForSave(raw) as unknown as T[];
  } catch {
    return [];
  }
}

/** ذخیرهٔ گفت‌وگو با سقف‌های ایمن */
export async function saveAiChat(messages: PersistedAiChatMessage[]): Promise<void> {
  try {
    await saveJSON(AI_CHAT_KEY, sanitizeAiChatForSave(messages), 400);
  } catch {
    /* خطای ذخیره از قبل توسط لایهٔ storage گزارش می‌شود */
  }
}

/**
 * بازسازی تاریخچهٔ ارسال‌شده به مدل از روی پیام‌های ذخیره‌شده —
 * فقط پاسخ‌های واقعیِ موفق (done) و متن‌های کاربر؛ خطاها به مدل داده نمی‌شوند.
 */
export function aiChatHistory(
  messages: Pick<PersistedAiChatMessage, 'role' | 'text' | 'status'>[],
): { role: 'user' | 'assistant'; content: string }[] {
  return messages
    .filter((m) => m.text.trim() && (m.role === 'user' ? m.status !== 'pending' : m.status === 'done'))
    .map((m) => ({ role: m.role === 'user' ? ('user' as const) : ('assistant' as const), content: m.text }));
}

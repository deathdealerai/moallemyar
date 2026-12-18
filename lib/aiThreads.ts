/**
 * معلم‌یار — چند گفتگویی دستیار هوشمند
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * پیش‌تر فقط یک گفتگو روی `moallemyar.aichat.v1` می‌نشست؛ با عوض‌شدن تب
 * همه چیز یکجا بود. این لایه چند گفتگو را روی دستگاه نگه می‌دارد:
 *  • مهاجرت خودکار از کلید قدیمی (بدون از‌دست‌رفتن گفتگوی موجود)
 *  • سقف تعداد گفتگو + سقف حجم کل؛ قدیمی‌ترین‌ها حذف می‌شوند
 *  • جست‌وجوی فوری روی عنوان و متن پیام‌ها
 *  • پیام‌های «نشان‌دار» برای دسترسی سریع از کشوی تاریخچه
 * هیچ‌چیز به سرور نمی‌رود؛ فقط localStorage دستگاه.
 */
import { loadJSON, saveJSON } from './storage';
import { loadAiChat, sanitizeAiChatForSave, type PersistedAiChatMessage } from './aiChat';

export const AI_THREADS_KEY = 'moallemyar.aithreads.v1';
/** سقف تعداد گفتگوهای نگه‌داشته‌شده (از قدیمی‌ترین حذف می‌شود) */
export const AI_MAX_THREADS = 30;
/** سقف تقریبی حجم کل ذخیره‌شده به کاراکتر JSON */
export const AI_THREADS_MAX_CHARS = 2_400_000;

export type AiThread = {
  id: string;
  title: string;
  messages: PersistedAiChatMessage[];
  createdAt: number;
  updatedAt: number;
};

/** عنوان گفتگو از نخستین پیام کاربر (در نبودش، «گفتگوی تازه») */
export function threadTitle(messages: Pick<PersistedAiChatMessage, 'role' | 'text'>[]): string {
  const first = messages.find((m) => m.role === 'user' && m.text.trim());
  if (!first) return 'گفتگوی تازه';
  const t = first.text.trim().replace(/\s+/g, ' ');
  return t.length > 46 ? `${t.slice(0, 46)}…` : t;
}

/** پیش‌نمایش کوتاه برای فهرست تاریخچه */
export function threadPreview(thread: AiThread): string {
  const last = [...thread.messages].reverse().find((m) => m.text.trim());
  if (!last) return 'بدون پیام';
  const t = last.text.trim().replace(/\s+/g, ' ');
  return t.length > 64 ? `${t.slice(0, 64)}…` : t;
}

/**
 * جست‌وجوی فوری در گفتگوها: عنوان یا متن هر پیام.
 * خالی‌بودن عبارت → همهٔ گفتگوها (برای فهرست عادی).
 */
export function searchThreads(threads: AiThread[], query: string): AiThread[] {
  const q = (query || '').trim().toLowerCase();
  if (!q) return threads;
  return threads.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.messages.some((m) => (m.text || '').toLowerCase().includes(q)),
  );
}

/** پیام‌های نشان‌دارشدهٔ همهٔ گفتگوها، جدیدترین اول */
export function starredMessages(
  threads: AiThread[],
): { threadId: string; threadTitle: string; messageId: string; text: string }[] {
  const out: { threadId: string; threadTitle: string; messageId: string; text: string }[] = [];
  for (const t of threads) {
    for (const m of t.messages) {
      if (m.starred && m.text.trim()) {
        out.push({ threadId: t.id, threadTitle: t.title, messageId: m.id, text: m.text.trim() });
      }
    }
  }
  return out.reverse();
}

/** پاک‌سازی و سقف‌گذاری پیش از ذخیره — تابع خالص و قابل‌آزمون */
export function sanitizeThreads(threads: AiThread[], now = Date.now()): AiThread[] {
  const cleaned = threads
    .map((t) => ({
      ...t,
      title: (t.title || '').trim() || threadTitle(t.messages),
      messages: sanitizeAiChatForSave(t.messages),
      updatedAt: typeof t.updatedAt === 'number' ? t.updatedAt : now,
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, AI_MAX_THREADS);
  // سقف حجم کل: قدیمی‌ترین گفتگو حذف می‌شود (حداقل یکی می‌ماند)
  let list = cleaned;
  for (let guard = 0; guard < 64 && list.length > 1; guard++) {
    if (JSON.stringify(list).length <= AI_THREADS_MAX_CHARS) break;
    list = list.slice(0, -1);
  }
  return list;
}

/** ساخت گفتگوی خالی تازه */
export function createThread(now = Date.now()): AiThread {
  return { id: `th-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`, title: 'گفتگوی تازه', messages: [], createdAt: now, updatedAt: now };
}

/**
 * بارگذاری گفتگوها؛ اگر کلید تازه خالی بود، گفتگوی ذخیره‌شدهٔ قدیمی
 * (تک‌گفتگوی قبلی) به‌عنوان نخستین گفتگو مهاجرت داده می‌شود.
 */
export async function loadAiThreads(): Promise<AiThread[]> {
  try {
    const raw = await loadJSON<AiThread[]>(AI_THREADS_KEY, []);
    if (Array.isArray(raw) && raw.length) return sanitizeThreads(raw.filter((t) => t && typeof t.id === 'string'));
    // مهاجرت از کلید قدیمی
    const legacy = await loadAiChat<PersistedAiChatMessage>();
    if (legacy.length) {
      const now = Date.now();
      const migrated = sanitizeThreads([
        { id: 'legacy', title: threadTitle(legacy), messages: legacy, createdAt: now, updatedAt: now },
      ]);
      await saveJSON(AI_THREADS_KEY, migrated, 400);
      return migrated;
    }
    return [];
  } catch {
    return [];
  }
}

/** ذخیرهٔ همهٔ گفتگوها با سقف‌های ایمن */
export async function saveAiThreads(threads: AiThread[]): Promise<void> {
  try {
    await saveJSON(AI_THREADS_KEY, sanitizeThreads(threads), 400);
  } catch {
    /* خطای ذخیره از قبل توسط لایهٔ storage گزارش می‌شود */
  }
}

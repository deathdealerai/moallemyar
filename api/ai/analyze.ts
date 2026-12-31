/**
 * معلم‌یار — POST /api/ai/analyze (تحلیل سند پیوسته، فاز ۶)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * ورودی: { fileName, mime, data(base64), question, userGeminiKey?, userGroqKey?, keyless? }
 * متن سند سمت سرور استخراج می‌شود (متنی/PDF) و با همان زنجیرهٔ موتورهای
 * /api/ai/chat به‌صورت SSE جریان می‌دهد — بدون هیچ کلیدی در مرورگر.
 */
import { checkKey } from '../../server/ai/validate';
import { rateLimit } from '../../server/ai/rateLimit';
import { extractText, MAX_ATTACH_BYTES } from '../../server/ai/extract';
import { runChat, type SseEvent } from '../../server/ai/orchestrator';
import { clientIpFrom } from '../../server/ai/clientIp';
import { checkOrigin } from '../../server/ai/originGuard';
import { publicSseEvent } from '../../server/ai/publicView';

type Req = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
};
type Res = {
  status(code: number): Res;
  json(payload: unknown): void;
  setHeader(name: string, value: string): void;
  flushHeaders?(): void;
  write(chunk: string): boolean;
  end(): void;
};

export const config = { supportsResponseStreaming: true };
/** مهلت کافی برای تحلیل سند و پاسخ جریانی */
export const maxDuration = 60;

const ANALYZE_SYSTEM =
  'تو دستیار تحلیل اسناد معلمی هستی. فقط بر اساس متن سند داده‌شده پاسخ بده، ' +
  'با اشاره به بخش‌های مرتبط. اگر سند جواب پرسش را ندارد صادقانه بگو و حدس نزن. ' +
  'پاسخ را فارسی، روان و با ساختار «خلاصه، نکات کلیدی، پیشنهاد» بده.';

const QUESTION_MAX = 2000;
/** سقف رشتهٔ base64 ورودی (≈ ۷۰۰KB بایت + سرریز) */
const DATA_MAX_CHARS = Math.ceil((MAX_ATTACH_BYTES * 4) / 3) + 64;

function clientIp(req: Req): string {
  return clientIpFrom(req.headers);
}

const EXTRACT_MSG: Record<string, string> = {
  'too-large': 'فایل بزرگ‌تر از حد مجاز است (حداکثر ۷۰۰ کیلوبایت).',
  unsupported: 'این نوع فایل پشتیبانی نمی‌شود؛ PDF یا فایل متنی (txt/csv/json) بفرست.',
  'no-text': 'متنی در فایل پیدا نشد (احتمالاً PDF اسکن‌شده/تصویری است).',
};

export default async function handler(req: Req, res: Res): Promise<void> {
  const method = req.method || 'GET';
  if (method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (method !== 'POST') {
    res.status(405).json({ ok: false, code: 'unknown', message: 'فقط درخواست POST پذیرفته می‌شود.' });
    return;
  }

  const origin = checkOrigin(req.headers);
  if (!origin.ok) {
    res.status(403).json({ ok: false, code: 'unknown', message: 'این مبدأ مجاز نیست.' });
    return;
  }

  const rl = rateLimit(clientIp(req));
  if (!rl.ok) {
    res.status(429).json({ ok: false, code: 'limit', message: 'درخواست‌ها زیاد شده است؛ کمی بعد دوباره تلاش کن.', retryAfterSec: rl.retryAfterSec });
    return;
  }

  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const fileName = typeof b.fileName === 'string' ? b.fileName.trim().slice(0, 200) : '';
  const mime = typeof b.mime === 'string' ? b.mime.trim().slice(0, 100) : '';
  const data = typeof b.data === 'string' ? b.data : '';
  const question = typeof b.question === 'string' ? b.question.trim() : '';
  const keyErrors: string[] = [];
  const userGeminiKey = checkKey(b.userGeminiKey, 'userGeminiKey', keyErrors);
  const userGroqKey = checkKey(b.userGroqKey, 'userGroqKey', keyErrors);
  const keyless = b.keyless === true;

  if (!fileName || !data || !question || question.length > QUESTION_MAX || data.length > DATA_MAX_CHARS || keyErrors.length) {
    res.status(400).json({
      ok: false,
      code: 'unknown',
      message: !question
        ? 'برای تحلیل سند، پرسش را بنویس.'
        : !fileName || !data
        ? 'فایل پیوسته به درستی نرسید؛ دوباره پیوست کن.'
        : 'درخواست نامعتبر است؛ لطفاً دوباره بنویس.',
    });
    return;
  }

  // base64 → بایت (base64 نامعتبر = داده خالی/خراب)
  const bytes = Buffer.from(data, 'base64');
  if (!bytes.length) {
    res.status(400).json({ ok: false, code: 'unknown', message: 'محتوای فایل قابل خواندن نیست؛ دوباره پیوست کن.' });
    return;
  }

  const extracted = extractText(new Uint8Array(bytes), fileName, mime);
  if (!extracted.ok) {
    res.status(400).json({ ok: false, code: 'unknown', message: EXTRACT_MSG[extracted.code] || EXTRACT_MSG['no-text'] });
    return;
  }

  const content =
    `سند «${fileName}»:\n${extracted.text}${extracted.truncated ? '\n(ادامهٔ سند حذف شد)' : ''}\n\nپرسش: ${question}`;

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const emit = (ev: SseEvent) => {
    try {
      // نام سرویس/مدل/دنبالهٔ کلید هرگز به کلاینت نمی‌رود (server/ai/publicView.ts)
      res.write(`data: ${JSON.stringify(publicSseEvent(ev as any))}\n\n`);
    } catch {
      /* کلاینت اتصال را قطع کرده — بی‌صدا ادامه می‌دهیم */
    }
  };

  await runChat(
    {
      turns: [{ role: 'user', content }],
      system: ANALYZE_SYSTEM,
      ...(userGeminiKey ? { userGeminiKey } : {}),
      ...(userGroqKey ? { userGroqKey } : {}),
      keyless,
    },
    emit,
  );
  try {
    res.write('data: [DONE]\n\n');
    res.end();
  } catch {
    /* بستن جریان شکست خورد — کلاینت رفته است */
  }
}

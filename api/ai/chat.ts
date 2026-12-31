/**
 * معلم‌یار — POST /api/ai/chat (جریان SSE سمت سرور)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * تنها درگاه متنی AI برای کلاینت: مرورگر فقط same-origin صدا می‌زند
 * (سازگار با CSP فعلی connect-src 'self') و هیچ کلیدی در کلاینت نیست.
 */
import { HttpError, precheckChat, runChat, type SseEvent } from '../../server/ai/orchestrator';
import { engineStatus } from '../../server/ai/health';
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
/** مهلت کافی برای پاسخ‌های بلند جریانی (پیش‌تر بدون سقف بود و ممکن بود وسط پاسخ قطع شود) */
export const maxDuration = 60;

function clientIp(req: Req): string {
  return clientIpFrom(req.headers);
}

export default async function handler(req: Req, res: Res): Promise<void> {
  const method = req.method || 'GET';
  if (method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (method === 'GET') {
    // فقط «آماده/غیرآماده» — نام موتور یا مدل به کلاینت داده نمی‌شود.
    const status = engineStatus() as unknown as Record<string, unknown>;
    const ready = Object.values(status).some((v) => v === true);
    res.status(200).json({ ok: true, service: 'moallemyar-chat', ready });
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

  const pre = precheckChat(req.body, clientIp(req));
  if (!pre.ok) {
    res.status(pre.status).json(pre.payload);
    return;
  }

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

  await runChat(pre.input, emit);
  try {
    res.write('data: [DONE]\n\n');
    res.end();
  } catch {
    /* بستن جریان شکست خورد — کلاینت رفته است */
  }
}

export { HttpError };

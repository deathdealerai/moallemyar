/**
 * معلم‌یار — POST /api/img (پراکسی تصویرسازی same-origin)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * زنجیرهٔ موتورها: Cloudflare FLUX ← SiliconFlow FLUX ← Pollinations (بدون کلید).
 * آینهٔ همان منطق moallemyar-keys/api/img با اضافه‌شدن پشتیبان سوم؛
 * کلاینت فقط همین مبدأ را می‌زند تا CSP (img-src/connect-src 'self') نشکند.
 * کلیدهای موتورهای تصویر فقط از env سرور خوانده می‌شوند (CLOUDFLARE_API_TOKEN /
 * SILICONFLOW_API_KEY) — بدون کلید، همان موتور رایگان Pollinations پشتیبان است.
 */
import type { IncomingMessage, ServerResponse } from 'http';

/** خواندن env به‌صورت تنبل (هنگام فراخوانی، نه load ماژول) — کلیدها فقط سمت سرور */
function env(name: string): string {
  try {
    const v = process.env[name];
    return typeof v === 'string' ? v.trim() : '';
  } catch {
    return '';
  }
}

import { cloudflareAccount, CF_IMAGE_MODEL } from '../lib/teacher/cloudflareAi';
import { rateLimit } from '../server/ai/rateLimit';
const CF_MODEL = CF_IMAGE_MODEL;
const SF_MODEL = 'black-forest-labs/FLUX.1-schnell';

/** مهلت کافی برای ساخت و دانلود تصویر (هر موتور تا ۶۰ ثانیه) */
export const maxDuration = 60;

type ImgResult = { engine: string; mime: string; b64: string };

/** مبدأهای مجاز مرورگر — همان دامنه‌های خود برنامه؛ درخواست بدون مبدأ (نسخهٔ نیتیو) مجاز است */
const ALLOWED_ORIGINS = new Set([
  'https://moallemyar-three.vercel.app',
  'https://moallemyar.ir',
  'https://www.moallemyar.ir',
]);

/**
 * CORS محدود: پیش‌تر «*» بود و هر سایتی می‌توانست پراکسی تصویر را با سهمیهٔ
 * کلیدهای سرور صدا بزند. اکنون فقط مبدأ خود برنامه (و پیش‌نمایش‌های همان میزبان)
 * هدر CORS می‌گیرد؛ بقیه فقط محدودیت نرخ دارند.
 * خروجی: false یعنی مبدأ مرورگر ناشناس است و باید 403 بگیرد.
 */
function cors(req: IncomingMessage, res: ServerResponse): boolean {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  if (!origin) return true; // اپ نیتیو یا درخواست بدون مبدأ مرورگر
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  const sameOrigin = !!host && (origin === `https://${host}` || origin === `http://${host}`);
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  if (!sameOrigin && !ALLOWED_ORIGINS.has(origin) && !local) return false;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  return true;
}

function clientIp(req: IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for'];
  const first = Array.isArray(fwd) ? fwd[0] : fwd;
  const ip = String(first || '').split(',')[0].trim() || String(req.headers['x-real-ip'] || '');
  return ip || 'unknown';
}

async function viaCloudflare(prompt: string): Promise<ImgResult> {
  const token = env('CLOUDFLARE_API_TOKEN');
  if (!token) throw new Error('cloudflare: no-key');
  const r = await fetch('https://api.cloudflare.com/client/v4/accounts/' + cloudflareAccount() + '/ai/run/' + CF_MODEL, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
    signal: AbortSignal.timeout(60000),
  });
  const j = (await r.json().catch(() => null)) as any;
  const b64 = j && j.result && j.result.image;
  if (!r.ok || !b64) throw new Error('cloudflare: ' + ((j && j.errors && j.errors[0] && j.errors[0].message) || 'HTTP ' + r.status));
  return { engine: 'cloudflare', mime: 'image/jpeg', b64 };
}

async function viaSiliconflow(prompt: string): Promise<ImgResult> {
  const key = env('SILICONFLOW_API_KEY');
  if (!key) throw new Error('siliconflow: no-key');
  const r = await fetch('https://api.siliconflow.com/v1/images/generations', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: SF_MODEL, prompt, image_size: '1024x1024', batch_size: 1 }),
    signal: AbortSignal.timeout(60000),
  });
  const j = (await r.json().catch(() => null)) as any;
  const url = j && j.images && j.images[0] && j.images[0].url;
  if (!r.ok || !url) throw new Error('siliconflow: ' + ((j && j.message) || 'HTTP ' + r.status));
  // دانلود سمت سرور — پیوند S3 یک‌ساعته است و CORS ندارد
  const img = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!img.ok) throw new Error('siliconflow-download: HTTP ' + img.status);
  const buf = Buffer.from(await img.arrayBuffer());
  const mime = (img.headers.get('content-type') || 'image/jpeg').split(';')[0];
  return { engine: 'siliconflow', mime, b64: buf.toString('base64') };
}

/** پشتیبان بدون کلید: Pollinations — URL سمت سرور ساخته و دانلود می‌شود */
async function viaPollinations(prompt: string): Promise<ImgResult> {
  const seed = Math.floor(Math.random() * 1e9);
  const p = encodeURIComponent(prompt.slice(0, 1500));
  const url = `https://image.pollinations.ai/prompt/${p}?width=1024&height=1024&nologo=true&seed=${seed}`;
  const img = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!img.ok) throw new Error('pollinations: HTTP ' + img.status);
  const buf = Buffer.from(await img.arrayBuffer());
  const mime = (img.headers.get('content-type') || 'image/jpeg').split(';')[0];
  return { engine: 'pollinations', mime, b64: buf.toString('base64') };
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!cors(req, res)) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: false, error: 'origin-not-allowed' }));
    return;
  }
  const method = req.method || 'GET';
  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (method === 'GET') {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: true, service: 'moallemyar-image-proxy', engines: ['cloudflare', 'siliconflow', 'pollinations'] }));
    return;
  }
  if (method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, error: 'method-not-allowed' }));
    return;
  }

  // خواندن بدنه با سقف ایمنی (فایل‌های بزرگ رد می‌شوند)
  const chunks: Buffer[] = [];
  let size = 0;
  let body = '';
  try {
    for await (const chunk of req) {
      size += (chunk as Buffer).length;
      if (size > 64 * 1024) throw new Error('too-large');
      chunks.push(chunk as Buffer);
    }
    body = Buffer.concat(chunks).toString('utf8');
  } catch {
    res.statusCode = 413;
    res.end(JSON.stringify({ ok: false, error: 'payload-too-large' }));
    return;
  }

  let parsed: any;
  try {
    parsed = body ? JSON.parse(body) : {};
  } catch {
    parsed = {};
  }
  const prompt = String(parsed.prompt || '').trim().slice(0, 2048);
  if (!prompt) {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, error: 'prompt-required' }));
    return;
  }

  // سقف درخواست هر IP برای تصویر (سطل جدا از چت) تا سهمیهٔ موتورها تمام نشود
  const rl = rateLimit(`img:${clientIp(req)}`);
  if (!rl.ok) {
    res.statusCode = 429;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.end(JSON.stringify({ ok: false, error: 'rate-limited', retryAfterSec: rl.retryAfterSec }));
    return;
  }

  const errors: string[] = [];
  for (const engine of [viaCloudflare, viaSiliconflow, viaPollinations]) {
    try {
      const out = await engine(prompt);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: true, engine: out.engine, mime: out.mime, b64: out.b64 }));
      return;
    } catch (e) {
      errors.push(String((e && (e as Error).message) || e));
    }
  }
  res.statusCode = 502;
  res.end(JSON.stringify({ ok: false, error: 'all-engines-failed', details: errors }));
}

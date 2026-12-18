/**
 * معلم‌یار — پیش‌نمایش محلی کامل: فایلهای build‌شدهٔ dist + همان API های Vercel
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * چرا؟ پیش‌نمایش sandbox فقط static است؛ /api/ai/chat بدون سرور 404 میدهد و
 * چت با «پاسخ دریافت نشد» میشکند. این سرور هر دو handler را با همان قرارداد
 * Vercel (بدنهٔ parseشده، هدرها، SSE روی همان response) اجرا میکند.
 *
 * اجرا: npx tsx dev/serve.ts   (پورت: PORT یا 4173)
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import chatHandler from '../api/ai/chat';
import analyzeHandler from '../api/ai/analyze';
import importHandler from '../api/ai/import';
import imgHandler from '../api/img';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 4173);

/** بارگذاری .env محلی (بدون وابستگی) — کلیدهای GEMINI_API_KEYS/GROQ_API_KEYS همینجا میآیند */
async function loadEnv() {
  try {
    const raw = await readFile(path.resolve(__dirname, '..', '.env'), 'utf8');
    for (const line of raw.split('\n')) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      const [, k, v] = m;
      if (process.env[k] === undefined) process.env[k] = v.replace(/^["']|["']$/g, '');
    }
  } catch {
    /* .env نیست — از env سیستم استفاده میشود */
  }
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

/** شیء res سازگار با handler های chat/analyze (همان قرارداد تستها) */
function adaptRes(res: ServerResponse) {
  const shim: any = {
    statusCode: 200,
    status(c: number) {
      shim.statusCode = c;
      return shim;
    },
    json(payload: unknown) {
      res.statusCode = shim.statusCode;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(payload));
    },
    setHeader(k: string, v: string) {
      try {
        res.setHeader(k, v);
      } catch {
        /* هدر قبلاً رفته */
      }
    },
    flushHeaders() {
      /* نود خودش هنگام اولین write هدرها را میفرستد */
    },
    write(chunk: string) {
      return res.write(chunk);
    },
    end() {
      res.end();
    },
  };
  return shim;
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > 2_000_000) throw new Error('too-large');
    chunks.push(chunk as Buffer);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function serveStatic(res: ServerResponse, urlPath: string): Promise<void> {
  let rel = decodeURIComponent(urlPath.split('?')[0]);
  if (rel.includes('..')) {
    res.statusCode = 403;
    res.end('forbidden');
    return;
  }
  if (rel === '/') rel = '/index.html';
  let file = path.join(DIST, rel);
  try {
    const s = await stat(file);
    if (s.isDirectory()) file = path.join(file, 'index.html');
  } catch {
    // SPA fallback برای مسیرهای بدون پسوند (همان رفتار vercel.json)
    if (!path.extname(rel)) file = path.join(DIST, 'index.html');
    else {
      res.statusCode = 404;
      res.end('not found');
      return;
    }
  }
  try {
    const buf = await readFile(file);
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
    if (file.endsWith('sw.js')) res.setHeader('Cache-Control', 'no-cache');
    res.end(buf);
  } catch {
    res.statusCode = 404;
    res.end('not found');
  }
}

createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0];
  try {
    if (url.startsWith('/api/')) {
      if (url === '/api/img') {
        await imgHandler(req, res); // خودش بدنه را میخواند (قرارداد node خام)
        return;
      }
      if (url === '/api/ai/chat' || url === '/api/ai/analyze' || url === '/api/ai/import') {
        const body = await readBody(req);
        const shim = adaptRes(res);
        const fakeReq = { method: req.method, headers: req.headers, body };
        if (url === '/api/ai/chat') await chatHandler(fakeReq as any, shim);
        else if (url === '/api/ai/analyze') await analyzeHandler(fakeReq as any, shim);
        else await importHandler(fakeReq as any, shim);
        return;
      }
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, code: 'unknown', message: 'ناشناخته' }));
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.statusCode = 405;
      res.end();
      return;
    }
    await serveStatic(res, url);
  } catch (err) {
    console.error('[preview]', url, err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, message: 'خطای سرور پیش‌نمایش' }));
    } else {
      res.end();
    }
  }
}).listen(PORT, '0.0.0.0', async () => {
  await loadEnv();
  console.log(`پیش‌نمایش کامل روی http://0.0.0.0:${PORT} (dist + /api)`);
});

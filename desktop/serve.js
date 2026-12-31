/**
 * معلم‌یار — کارساز محلی نسخهٔ ویندوز (کار ۵۹/بند ۶)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * چرا وب‌سرور محلی؟ باندل وب اکسپو مسیرهای مطلق (/_expo/...) دارد و با file://
 * بالا نمی‌آید. یک سرور کوچک روی 127.0.0.1 همهٔ فایل‌ها را می‌دهد و درخواست‌های
 * /api/* را به سرور اصلی پروکسی می‌کند تا هوش مصنوعی هم در نسخهٔ نصبی کار کند.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
};

function sendFile(res, file, status = 200) {
  const buf = fs.readFileSync(file);
  res.writeHead(status, {
    'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Content-Length': buf.length,
    'Cache-Control': path.basename(file) === 'index.html' ? 'no-store' : 'public, max-age=3600',
  });
  res.end(buf);
}

/**
 * @param {string} rootDir پوشهٔ باندل وب (index.html داخلش)
 * @param {{host?: string, port?: number, apiOrigin?: string}} opts
 */
function startServer(rootDir, opts = {}) {
  const host = opts.host || '127.0.0.1';
  const apiOrigin = opts.apiOrigin || 'https://moallemyar-three.vercel.app';
  const indexFile = path.join(rootDir, 'index.html');

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${host}`);
    // پروکسی API: بدون آن، تصویرسازی و چت در نسخهٔ نصبی می‌افتد
    if (url.pathname.startsWith('/api/')) {
      try {
        const target = apiOrigin + url.pathname + url.search;
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const body = chunks.length ? Buffer.concat(chunks) : undefined;
        const r = await fetch(target, {
          method: req.method,
          headers: { 'Content-Type': req.headers['content-type'] || 'application/json' },
          body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
        });
        const out = Buffer.from(await r.arrayBuffer());
        res.writeHead(r.status, {
          'Content-Type': r.headers.get('content-type') || 'application/json; charset=utf-8',
          'Content-Length': out.length,
        });
        res.end(out);
      } catch (e) {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'proxy-failed', detail: String((e && e.message) || e) }));
      }
      return;
    }

    const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const file = path.join(rootDir, rel);
    // محافظت از عبور از ریشهٔ پوشه
    if (!file.startsWith(path.resolve(rootDir))) {
      res.writeHead(403).end('forbidden');
      return;
    }
    if (fs.existsSync(file) && fs.statSync(file).isFile()) {
      try {
        sendFile(res, file);
      } catch {
        res.writeHead(500).end('read-error');
      }
      return;
    }
    // مسیرهای SPA (مثل /#/tab/2/Reports) در نبود فایل، index را می‌گیرند
    if (fs.existsSync(indexFile)) {
      try {
        sendFile(res, indexFile);
      } catch {
        res.writeHead(500).end('read-error');
      }
      return;
    }
    res.writeHead(404).end('not-found');
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(opts.port ?? 0, host, () => {
      const { port } = server.address();
      resolve({
        port,
        url: `http://${host}:${port}/`,
        close: () => new Promise((r) => server.close(() => r())),
      });
    });
  });
}

module.exports = { startServer };

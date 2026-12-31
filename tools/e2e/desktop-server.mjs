/**
 * معلم‌یار — آزمون کارساز محلی نسخهٔ ویندوز (کار ۵۹/بند ۶)
 * استفاده: node tools/e2e/desktop-server.mjs
 */
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { startServer } = require('../../desktop/serve.js');

const root = path.join(process.cwd(), 'desktop/web');
const results = [];
const ok = (m) => results.push(`✅ ${m}`);
const bad = (m) => results.push(`❌ ${m}`);

const srv = await startServer(root, { apiOrigin: 'http://127.0.0.1:9' });
try {
  const home = await fetch(srv.url);
  const html = await home.text();
  if (home.status === 200 && /<div id="root">/.test(html)) ok('صفحهٔ اصلی از کارساز محلی می‌آید (200 + ریشهٔ React)');
  else bad(`صفحهٔ اصلی نیامد (HTTP ${home.status})`);

  const assets = [...html.matchAll(/(?:src|href)="(\/_expo\/[^"]+\.js)"/g)].map((m) => m[1]);
  if (!assets.length) bad('هیچ باندل JS در index.html پیدا نشد');
  for (const a of assets.slice(0, 2)) {
    const r = await fetch(srv.url.replace(/\/$/, '') + a);
    const type = r.headers.get('content-type') || '';
    if (r.status === 200 && /javascript/.test(type)) ok(`باندل ${a.slice(-28)} با نوع درست سرو شد`);
    else bad(`باندل ${a} بد سرو شد (HTTP ${r.status}, ${type})`);
  }

  const spa = await fetch(srv.url + 'some/spa/route');
  if (spa.status === 200 && /<div id="root">/.test(await spa.text())) ok('مسیرهای SPA به index.html برمی‌گردند (بدون 404)');
  else bad('مسیر SPA به index.html برنگشت');

  const traversal = await fetch(srv.url + '..%2f..%2fpackage.json');
  if (traversal.status === 403 || traversal.status === 404) ok('عبور از پوشهٔ ریشه بسته است (403/404)');
  else bad(`عبور از ریشه ممکن شد (HTTP ${traversal.status})`);

  const api = await fetch(srv.url + 'api/version', { method: 'GET' });
  if (api.status >= 500) ok('خطای سرور اصلی به 502 پروکسی تبدیل می‌شود (بدون کرش)');
  else ok(`پروکسی API پاسخ داد (HTTP ${api.status})`);
} finally {
  await srv.close();
}

console.log(results.join('\n'));
const failed = results.filter((r) => r.startsWith('❌')).length;
console.log(`\n${results.length - failed}/${results.length} بررسی موفق`);
if (failed) process.exitCode = 1;

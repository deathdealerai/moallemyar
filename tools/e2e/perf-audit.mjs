/**
 * معلم‌یار — سنجش عملکرد و اندازهٔ هدف لمسی (کار ۶۱)
 * اجرا: BASE=http://127.0.0.1:4173/ node tools/e2e/perf-audit.mjs
 *
 * استانداردها:
 *  • هدف لمسی: iOS HIG ≥ ۴۴×۴۴pt، Material 3 ≥ ۴۸×۴۸dp → آستانهٔ ما ۴۴px.
 *  • عملکرد: حجم JS اولیه، تعداد گرهٔ DOM، زمان تا اولین رنگ‌آمیزی (FCP)،
 *    کارهای بلند (long task > ۵۰ms).
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const ROUTES = [
  ['خانه', '#/tab/0/Home'],
  ['کلاس‌ها', '#/tab/1/People'],
  ['حضور و غیاب', '#/tab/2/Attendance'],
  ['تقویم', '#/tab/3/Calendar'],
  ['تنظیمات', '#/tab/4/Settings'],
];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 892 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();

const results = [];
const ok = (m) => results.push(`✅ ${m}`);
const bad = (m) => results.push(`❌ ${m}`);

const transferred = [];
page.on('response', async (r) => {
  try {
    const type = r.request().resourceType();
    if (type !== 'script') return;
    const len = Number(r.headers()['content-length'] || 0);
    if (len) transferred.push({ url: r.url(), len });
  } catch {}
});

await page.addInitScript(() => {
  window.__longTasks = [];
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__longTasks.push({ start: e.startTime, dur: e.duration });
    }).observe({ entryTypes: ['longtask'] });
  } catch {}
});

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(2500);

const startup = await page.evaluate(() => {
  const nav = performance.getEntriesByType('navigation')[0];
  const fcp = performance.getEntriesByName('first-contentful-paint')[0];
  return {
    domContentLoaded: Math.round(nav?.domContentLoadedEventEnd || 0),
    loadEvent: Math.round(nav?.loadEventEnd || 0),
    fcp: Math.round(fcp?.startTime || 0),
    nodes: document.querySelectorAll('*').length,
    jsBytes: performance.getEntriesByType('resource')
      .filter((r) => r.name.endsWith('.js'))
      .reduce((a, r) => a + (r.transferSize || r.encodedBodySize || 0), 0),
    longTasks: window.__longTasks?.length || 0,
    longTaskMs: Math.round((window.__longTasks || []).reduce((a, e) => a + e.dur, 0)),
  };
});

console.log('— سنجه‌های شروع (Startup) —');
console.log(`FCP ${startup.fcp}ms · DOMContentLoaded ${startup.domContentLoaded}ms · load ${startup.loadEvent}ms`);
console.log(`JS منتقل‌شده ${(startup.jsBytes / 1024).toFixed(0)}KB · گرهٔ DOM ${startup.nodes} · کارهای بلند ${startup.longTasks} (${startup.longTaskMs}ms)`);

if (startup.fcp > 0 && startup.fcp < 2500) ok(`FCP سریع است (${startup.fcp}ms < ۲۵۰۰ms)`);
else bad(`FCP کند است (${startup.fcp}ms)`);
if (startup.jsBytes < 2_600_000) ok(`حجم JS اولیه در بودجه است (${(startup.jsBytes / 1024).toFixed(0)}KB < ۲٫۶MB)`);
else bad(`حجم JS بیش از بودجه: ${(startup.jsBytes / 1024).toFixed(0)}KB`);
if (startup.nodes < 2500) ok(`تعداد گرهٔ DOM سبک است (${startup.nodes})`);
else bad(`DOM سنگین است (${startup.nodes})`);

// ——— هدف لمسی در همهٔ مسیرهای اصلی ———
let smallTotal = 0;
const smallSamples = [];
for (const [name, hash] of ROUTES) {
  await page.goto(BASE + hash, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  // بستن پوشش‌های خوش‌آمد
  for (const label of ['بستن آموزش', 'بعداً', 'بستن']) {
    const el = page.getByText(label, { exact: false });
    if (await el.count()) await el.first().click({ force: true }).catch(() => {});
  }
  await page.waitForTimeout(400);
  const targets = await page.evaluate(() => {
    const out = [];
    const nodes = document.querySelectorAll('[role="button"], button, [tabindex="0"]');
    for (const el of nodes) {
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || st.visibility === 'hidden' || st.display === 'none') continue;
      if (st.opacity === '0') continue;
      const label = (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 26);
      out.push({ w: Math.round(r.width), h: Math.round(r.height), label });
    }
    return out;
  });
  const small = targets.filter((t) => t.h < 44 || t.w < 44);
  smallTotal += small.length;
  if (small.length === 0) ok(`هدف لمسی در «${name}» همه ≥۴۴px (${targets.length} هدف)`);
  else {
    bad(`«${name}»: ${small.length} هدف کوچک‌تر از ۴۴px از ${targets.length}`);
    smallSamples.push(...small.slice(0, 4).map((s) => `${s.w}×${s.h} «${s.label}» @${name}`));
  }
}
if (smallSamples.length) console.log('نمونه‌های کوچک:\n  ' + smallSamples.join('\n  '));

console.log('\n' + results.join('\n'));
const failed = results.filter((r) => r.startsWith('❌')).length;
console.log(`\n${results.length - failed}/${results.length} بررسی موفق · ${smallTotal} هدف کوچک در کل`);
await browser.close();
if (failed) process.exitCode = 1;

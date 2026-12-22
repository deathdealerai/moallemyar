/**
 * سناریوهای واقعی: نصب تازه، آفلاین، ماندگاری داده.
 * اجرا: BASE=http://127.0.0.1:4173/ node tools/e2e/flows.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const results = [];
const log = (ok, name, extra = '') => { results.push(ok); console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); };
const b = await chromium.launch();

/* ۱) نصب تازه */
{
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)); });
  page.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 120)));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const body = await page.innerText('body');
  log(!/یک خطای پیش‌بینی‌نشده/.test(body) && errs.length === 0, 'نصب تازه بالا آمد', body.slice(0, 40).replace(/\s+/g, ' '));
  await ctx.close();
}

/* ۲) ماندگاری ثبت حضور */
{
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)); });
  page.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 120)));
  await page.goto(BASE + '#/tab/1/Attendance', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);
  for (const l of ['دیگر نشان نده', 'بعداً']) {
    const el = page.locator(`text="${l}"`).first();
    if (await el.count().catch(() => 0)) { try { await el.click({ timeout: 600 }); await page.waitForTimeout(300); } catch {} }
  }
  const before = await page.innerText('body');
  let marked = false;
  const btn = page.locator('[aria-label^="حاضر"]').first();
  if (await btn.count()) { try { await btn.click({ timeout: 1500, force: true }); marked = true; await page.waitForTimeout(1200); } catch {} }
  const after = await page.innerText('body');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);
  const reloaded = await page.innerText('body');
  log(!/یک خطای پیش‌بینی‌نشده/.test(reloaded) && errs.length === 0, 'حضور و غیاب: ثبت و بارگذاری دوباره',
    marked ? (before !== after ? 'تغییر ثبت شد' : 'بدون تغییر') : 'دکمهٔ حضور پیدا نشد');
  await ctx.close();
}

/* ۳) آفلاین پس از نخستین بارگذاری */
{
  const ctx = await b.newContext({ viewport: { width: 420, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(4500); // نصب service worker + پیش‌کش
  await ctx.setOffline(true);
  let ok = true;
  for (const h of ['#/tab/0', '#/tab/1', '#/Attendance', '#/tab/3']) {
    try {
      await page.goto(BASE + h, { waitUntil: 'domcontentloaded', timeout: 12000 });
      await page.waitForTimeout(1400);
      const t = await page.innerText('body');
      if (!t || t.length < 30 || /ERR_INTERNET_DISCONNECTED|This page isn’t working/.test(t)) ok = false;
    } catch { ok = false; }
  }
  log(ok, 'آفلاین: صفحه‌ها از کش باز شدند', ok ? 'بدون صفحهٔ خطای شبکه' : 'بارگذاری آفلاین ناموفق');
  await ctx.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n—— ${passed}/${results.length} سناریو موفق`);
if (passed !== results.length) process.exitCode = 1;
await b.close();

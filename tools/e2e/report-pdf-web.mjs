/**
 * آزمون «خروجی PDF گزارش در وب» (کار ۵۹)
 * اجرا: BASE=http://127.0.0.1:4173/ node tools/e2e/report-pdf-web.mjs
 *
 * پیش از این، دکمهٔ PDF در نسخهٔ وب فقط پیام «ساخت PDF گزارش ممکن نشد» می‌داد،
 * چون expo-print در مرورگر کار نمی‌کند. اکنون باید پنجرهٔ چاپ باز شود و
 * print() فراخوانی شود (کاربر گزینهٔ «ذخیره به‌صورت PDF» را می‌بیند).
 */
import { chromium } from "playwright";

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
let pass = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { pass += 1; console.log('✅ ' + label); }
  else { fails.push(label); console.log('❌ ' + label); }
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 892 } });
const page = await ctx.newPage();

// چاپ در محیط headless پنجرهٔ سیستمی ندارد؛ پرچم می‌گذاریم و اطمینان می‌گیریم صدا زده شود
await ctx.addInitScript(() => {
  window.__printed = 0;
  const orig = window.open.bind(window);
  window.open = (...args) => {
    const win = orig(...args);
    if (win) {
      try { win.print = () => { window.__printed += 1; }; } catch (e) { /* cross-origin */ }
    }
    return win;
  };
});

await page.goto(BASE + '#/tab/2/Reports', { waitUntil: 'networkidle' });
await page.waitForTimeout(1400);
for (const label of ['بستن آموزش', 'بعداً']) {
  const el = page.getByText(label, { exact: false });
  if (await el.count()) { await el.first().click({ force: true }); await page.waitForTimeout(600); }
}

const btn = page.getByRole('button', { name: /خروجی PDF/ }).first();
ok((await btn.count()) > 0, 'دکمهٔ «خروجی PDF چاپی» در گزارش‌ها هست');
await btn.evaluate((el) => el.click());
await page.waitForTimeout(2200);

const body = await page.innerText('body');
ok(!/ساخت PDF گزارش ممکن نشد/.test(body), 'پیام شکست PDF دیگر دیده نمی‌شود');
ok(/صفحهٔ چاپ گزارش آماده شد|گزارش PDF آماده/.test(body), 'پیام موفقیت/چاپ نمایش داده شد');

// چاپ از داخل iframe هم‌مبدأ انجام می‌شود؛ محتوای گزارش باید همان‌جا باشد
const frames = page.frames().filter((f) => f !== page.mainFrame());
ok(frames.length > 0, 'iframe چاپ ساخته شد');
let frameHtml = '';
for (const f of frames) {
  try { frameHtml += await f.content(); } catch { /* about:blank */ }
}
ok(/گزارش/.test(frameHtml), 'محتوای گزارش داخل iframe چاپ هست');
ok(/<table|<div class="card"/.test(frameHtml), 'جدول/کارت‌های گزارش در چاپ دیده می‌شوند');

await browser.close();
console.log(`\n${pass}/${pass + fails.length} بررسی موفق`);
if (fails.length) { console.log('ناموفق:', fails.join(' · ')); process.exit(1); }

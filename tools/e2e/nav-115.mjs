/**
 * بررسی تعاملی نسخهٔ ۱٫۱.۱۵: زنگوله، تقویم هیرو و آواتار منوی همبرگری.
 * اجرا: BASE=https://moallemyar-three.vercel.app/ node tools/e2e/nav-115.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 420, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 120)));
const closeTour = async () => {
  for (const l of ['دیگر نشان نده', 'بعداً']) {
    const el = page.locator(`text="${l}"`).first();
    if (await el.count().catch(() => 0)) { try { await el.click({ timeout: 600 }); await page.waitForTimeout(250); } catch {} }
  }
};
const bodyText = async () => (await page.innerText('body')).replace(/\s+/g, ' ');

let pass = 0;
const results = [];
const check = (name, ok, extra = '') => { results.push(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (ok) pass++; };

// ۱) تقویم داخل هیرو → تقویم آموزشی
await page.goto(BASE + '#/tab/0', { waitUntil: 'networkidle' });
await page.waitForTimeout(1400); await closeTour();
const calBtn = page.locator('[aria-label="باز کردن تقویم آموزشی"]').first();
check('دکمهٔ تقویم هیرو وجود دارد', await calBtn.count() > 0);
if (await calBtn.count()) {
  await calBtn.click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(1500); await closeTour();
  const t = await bodyText();
  check('تقویم آموزشی باز شد', /تقویم|رویداد|مناسبت/.test(t) && /#\/tab\/\d\/Calendar/.test(page.url()) || /تقویم آموزشی/.test(t), page.url());
}

// ۲) زنگوله → بخش اعلان‌های تنظیمات
await page.goto(BASE + '#/tab/0', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200); await closeTour();
const bell = page.locator('[aria-label^="اعلان‌ها"]').first();
check('زنگوله با برچسب تازه هست', await bell.count() > 0);
if (await bell.count()) {
  await bell.click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(1800); await closeTour();
  const t = await bodyText();
  check('تنظیمات روی بخش اعلان‌ها باز شد', /یادآور|آلارم|اعلان/.test(t) && /Settings/.test(page.url()), page.url());
}

// ۳) آواتار منوی همبرگری → آواتار و تم
await page.goto(BASE + '#/tab/0', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200); await closeTour();
const menu = page.locator('[aria-label="باز کردن منو"]').first();
if (await menu.count()) { await menu.click().catch(() => {}); await page.waitForTimeout(700); }
const avatar = page.locator('[aria-label="تنظیم آواتار و تم برنامه"]').first();
check('دکمهٔ آواتار در منو هست', await avatar.count() > 0);
if (await avatar.count()) {
  await avatar.click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(1800); await closeTour();
  const t = await bodyText();
  check('تنظیمات روی آواتار و تم باز شد', /آواتار|ظاهر برنامه|اندازهٔ متن/.test(t) && /Settings/.test(page.url()), page.url());
}

console.log(results.join('\n'));
check('بدون خطای صفحه', errors.length === 0, errors.slice(0, 2).join(' | '));
console.log(`\n—— ${pass}/${results.length} بررسی سالم`);
await b.close();
process.exit(pass === results.length ? 0 : 1);

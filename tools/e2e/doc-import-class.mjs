/**
 * آزمون مسیر «ورود از سند با تشخیص کلاس» (کار ۵۸)
 * اجرا: BASE=http://127.0.0.1:4173/ node tools/e2e/doc-import-class.mjs
 *
 * سه چیز سنجیده می‌شود:
 *  ۱) سند → فهرست + کارت «کلاس از سربرگ سند خوانده شد» + دکمهٔ ساختن کلاس تازه
 *  ۲) تأیید کاربر → کلاس ساخته می‌شود و دانش‌آموزان داخل همان کلاس می‌نشینند
 *  ۳) سندِ خراب (گلیف‌جانشین) → پیام صادقانه، نه فهرست بی‌معنا
 */
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const PDF = '/home/user/uploads/9a.pdf';

const CSV = [
  'نام,نام خانوادگی,نام پدر,کد ملی,تلفن,تاریخ تولد',
  'رضا,اسعدی,نادر,2400439737,,',
  'مهدیار,اکبری,عباس,2400450706,,',
  'سارا,کریمی,علی,2400442800,,',
].join('\n');

let pass = 0;
const fails = [];
function ok(cond, label) {
  if (cond) {
    pass += 1;
    console.log('✅ ' + label);
  } else {
    fails.push(label);
    console.log('❌ ' + label);
  }
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 892 }, acceptDownloads: true });
const page = await ctx.newPage();

/**
 * اولین اجرا در این پروفایل: تور آشنایی باز می‌شود و بعد از بستنش، شیت «داده‌های
 * نمونه» می‌آید. هر دو باید بسته شوند تا دکمه‌های صفحه قابل لمس باشند.
 */
async function dismissOverlays(pg) {
  for (const step of [
    () => pg.getByText('بستن آموزش', { exact: false }),
    () => pg.getByText('بعداً', { exact: false }),
  ]) {
    const el = step();
    if (await el.count()) {
      await el.first().click({ force: true }).catch(() => undefined);
      await pg.waitForTimeout(700);
    }
  }
}

async function openPeople(pg = page) {
  await pg.goto(BASE + '#/tab/1/People', { waitUntil: 'networkidle' });
  await pg.waitForTimeout(1400);
  await dismissOverlays(pg);
  const hide = pg.getByText('دیگر نشان نده', { exact: false });
  if (await hide.count()) {
    await hide.first().click({ force: true }).catch(() => undefined);
    await pg.waitForTimeout(400);
  }
}

async function startImport(pg = page) {
  const btn = pg.locator('[aria-label="وارد کردن اطلاعات"]').first();
  await btn.scrollIntoViewIfNeeded();
  const chooser = pg.waitForEvent('filechooser', { timeout: 8000 });
  await btn.click({ force: true });
  const fc = await chooser;
  await fc.setFiles(PDF);
  await pg.waitForTimeout(3000);
}

// ── سناریوی ۱: سربرگ کلاس خوانده شده و کلاس ساخته نشده ────────────────────────
await openPeople();
await page.route('**/api/ai/import', (route) => {
  route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, csv: CSV, source: 'pdf', model: 'test', className: 'هفتم ۱', section: 'الف' }),
  });
});
await startImport();

const body = await page.innerText('body');
ok(/کلاس از سربرگ سند خوانده شد/.test(body), 'کارت «کلاس از سربرگ سند خوانده شد» دیده می‌شود');
ok(/هفتم ۱/.test(body) && /الف/.test(body), 'نام کلاس و شعبه در کارت آمده است');
ok(/دانش‌آموز شناسایی شدند/.test(body), 'شمارش دانش‌آموزان نمایش داده می‌شود');

const createBtn = page.getByRole('button', { name: /ساختن کلاس/ }).first();
ok((await createBtn.count()) > 0, 'گزینهٔ «ساختن کلاس تازه» هست');
const createLabel = (await createBtn.count()) ? (await createBtn.innerText()).replace(/\s+/g, ' ') : '';
ok(/ساختن کلاس «هفتم ۱ الف» و افزودن ۳ دانش‌آموز/.test(createLabel), `برچسب دکمه تأیید درست است (${createLabel})`);

await createBtn.click({ force: true });
await page.waitForTimeout(1500);
const after = await page.innerText('body');
ok(/کلاس تازهٔ «هفتم ۱ الف» ساخته شد/.test(after), 'پیام ساخت کلاس تازه نمایش داده شد');
ok(/هفتم ۱ الف/.test(after), 'کلاس تازه در فهرست کلاس‌ها دیده می‌شود');
const studentsShown = await page.locator('text=اسعدی').count();
ok(studentsShown > 0, 'دانش‌آموزان وارد کلاس تازه شدند');

// ── سناریوی ۲: همان سند، کلاس از قبل ساخته شده ────────────────────────────────
const CSV2 = [
  'نام,نام خانوادگی,نام پدر,کد ملی,تلفن,تاریخ تولد',
  'زهرا,محمدی,حسن,2400449111,,',
  'نگار,رضایی,مجید,2400449222,,',
].join('\n');
const page2 = await ctx.newPage();
await page2.route('**/api/ai/import', (route) => {
  route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, csv: CSV2, source: 'pdf', className: 'کلاس هفتم-۱', section: '' }),
  });
});
await openPeople(page2);
await startImport(page2);
const body2 = await page2.innerText('body');
ok(/افزودن به کلاس موجود «هفتم ۱ الف»/.test(body2), 'کلاس هم‌نام شناسایی شد و «افزودن به کلاس موجود» پیشنهاد شد');
const confirm2 = page2.getByRole('button', { name: /افزودن ۲ دانش‌آموز به «هفتم ۱ الف»/ }).first();
ok((await confirm2.count()) > 0, 'برچسب دکمه به کلاس موجود اشاره می‌کند');
await confirm2.click({ force: true });
await page2.waitForTimeout(1400);
const tabs2 = await page2.locator('[aria-label="هفتم ۱ الف"]').count();
ok(tabs2 === 1, 'کلاس تکراری ساخته نشد و دانش‌آموزان به کلاس موجود رفتند');
const body2b = await page2.innerText('body');
ok(/محمدی/.test(body2b), 'دانش‌آموز تازه در همان کلاس نشست');

// ── سناریوی ۳: سند خراب ──────────────────────────────────────────────────────
const page3 = await ctx.newPage();
await page3.route('**/api/ai/import', (route) => {
  route.fulfill({
    status: 400,
    contentType: 'application/json',
    body: JSON.stringify({
      ok: false,
      code: 'garbled',
      message: 'متن درونی این سند با فونت غیراستاندارد ذخیره شده و نام‌ها قابل اتکا نیست؛ از همان صفحهٔ فهرست عکس بگیر و همان عکس را بفرست.',
    }),
  });
});
await openPeople(page3);
await startImport(page3);
const body3 = await page3.innerText('body');
ok(/فونت غیراستاندارد/.test(body3), 'پیام صادقانهٔ «فونت غیراستاندارد» نمایش داده می‌شود');
ok(!/دانش‌آموز شناسایی شدند/.test(body3), 'هیچ فهرستی برای تأیید ساخته نشد');
ok((await page3.locator('[aria-label="خروجی"]').count()) === 0, 'شیت ورود باز نماند');

await browser.close();
console.log(`\n${pass}/${pass + fails.length} بررسی موفق`);
if (fails.length) {
  console.log('ناموفق:', fails.join(' · '));
  process.exit(1);
}

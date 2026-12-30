/**
 * معلم‌یار — بازآزمون ایراد گزارش‌شدهٔ معلم (نسخهٔ ۱٫۱٫۲۱)
 *
 * ایراد: «وقتی حداقل دو کلاس داشته باشیم گزینهٔ حذف را داریم؛ وقتی یکی باشد و
 * آن یکی را حذف کنیم، دیگر روی کلاس باقی‌مانده علامت حذف نیست.»
 *
 * این اسکریپت دقیقاً همان سناریو را روی نسخهٔ وب اجرا می‌کند:
 *   ۱) با دادهٔ نمونه (چند کلاس) وارد «کلاس‌ها و دانش‌آموزان» می‌شود
 *   ۲) حذف یک کلاس را انجام می‌دهد و بررسی می‌کند دکمهٔ حذف روی کلاس باقی‌مانده **باقی می‌ماند**
 *   ۳) آخرین کلاس را هم حذف می‌کند (تأیید + ۵ ثانیه بازگرداندن) → حالت خالی
 *   ۴) «بازگرداندن» را می‌زند و برمی‌گردد
 *   ۵) با صفر کلاس، همهٔ صفحه‌های وابسته را باز می‌کند تا مطمئن شود کرش/خطای کنسول نیست
 *
 * اجرا:  BASE=http://127.0.0.1:4173/ node tools/e2e/class-delete.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 412, height: 892 } });
await ctx.addInitScript(() => {
  try { localStorage.setItem('moallemyar.tour.v1', JSON.stringify({ done: true })); } catch {}
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 140)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 140)); });

let pass = 0;
const fails = [];
const check = (name, ok, extra = '') => {
  if (ok) { pass += 1; console.log(`✅ ${name}${extra ? ` — ${extra}` : ''}`); }
  else { fails.push(name); console.log(`❌ ${name}${extra ? ` — ${extra}` : ''}`); }
};

async function dismiss() {
  for (const l of ['دیگر نشان نده', 'بعداً']) {
    const el = page.locator(`text="${l}"`).first();
    if (await el.count().catch(() => 0)) { try { await el.click({ timeout: 600 }); await page.waitForTimeout(200); } catch {} }
  }
  const close = page.locator('[aria-label="بستن"]').first();
  if (await close.count().catch(() => 0)) { try { await close.click({ timeout: 600, force: true }); await page.waitForTimeout(150); } catch {} }
}

async function gotoPeople() {
  await page.goto(BASE + '#/tab/1/People', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await dismiss();
}

async function deleteSelectedClass() {
  const trash = page.locator('[aria-label="حذف کلاس"]').first();
  await trash.scrollIntoViewIfNeeded().catch(() => {});
  await trash.click({ force: true });
  await page.waitForTimeout(500);
  const sheet = page.locator('[aria-label="حذف کن"]').first();
  const visible = await sheet.isVisible().catch(() => false);
  check('کلیک سطل، شیت تأیید را باز می‌کند', visible);
  if (!visible) return false;
  await sheet.click({ force: true });
  await page.waitForTimeout(700);
  return true;
}

// ---------------------------------------------------------------- ۱) شروع
await gotoPeople();
const trash0 = page.locator('[aria-label="حذف کلاس"]');
check('در «کلاس‌ها و دانش‌آموزان» دکمهٔ حذف کلاس وجود دارد', (await trash0.count()) > 0);

// ------------------------------------------------- ۲) حذف یکی از کلاس‌ها
const ok1 = await page.locator('[aria-label="حذف کلاس"]').first().isVisible().catch(() => false);
check('پیش از حذف، سطل کلاس مرئی است', ok1);
await deleteSelectedClass();
const trashAfterFirst = await page.locator('[aria-label="حذف کلاس"]').count();
check('پس از حذف یک کلاس، دکمهٔ حذف روی کلاس باقی‌مانده هست (ایراد اصلی)', trashAfterFirst > 0, `سطل‌ها: ${trashAfterFirst}`);

// --------------------------------- ۳) حذف بقیه تا رسیدن به «آخرین کلاس»
let guard = 0;
while ((await page.locator('[aria-label="حذف کلاس"]').count()) > 0 && guard < 6) {
  guard += 1;
  const done = await deleteSelectedClass();
  if (!done) break;
  await page.waitForTimeout(500);
}
const emptyShown = await page.locator('text="هنوز کلاسی نداری"').first().isVisible().catch(() => false);
check('حذف آخرین کلاس ممکن است و حالت خالی نشان داده می‌شود', emptyShown);
const addBtn = await page.locator('[aria-label="ساخت کلاس جدید"]').first().isVisible().catch(() => false);
check('در حالت خالی، دکمهٔ «ساخت کلاس جدید» هست', addBtn);

// ------------------------------------------------- ۴) بازگرداندن (۵ ثانیه)
// مهم: این بررسی باید **بی‌درنگ** بعد از حذف انجام شود؛ اسنک‌بار فقط ۵ ثانیه عمر دارد.
const undo = page.locator('[aria-label="بازگرداندن"]').first();
const undoVisible = await undo.isVisible().catch(() => false);
check('اسنک‌بار «بازگرداندن» پس از حذف نمایش داده می‌شود', undoVisible);
if (undoVisible) {
  await undo.click({ force: true });
  await page.waitForTimeout(800);
  const trashBack = await page.locator('[aria-label="حذف کلاس"]').count();
  check('«بازگرداندن» آخرین کلاس را برمی‌گرداند', trashBack > 0, `سطل‌ها: ${trashBack}`);
}

// ------------------------- ۵) با «صفر کلاس» همهٔ صفحه‌های وابسته نباید کرش کنند
await deleteSelectedClass();
await page.waitForTimeout(600);
const emptyAgain = await page.locator('text="هنوز کلاسی نداری"').first().isVisible().catch(() => false);
check('حذف آخرین کلاس دوباره به حالت خالی می‌رسد', emptyAgain);

const ROUTES = [
  ['تب خانه', '#/tab/0'], ['کلاس من', '#/tab/1'], ['ابزارها', '#/tab/2'],
  ['حضور و غیاب', '#/tab/1/Attendance'], ['دفتر نمرات', '#/tab/1/GradeBook'], ['تکالیف', '#/tab/1/Homework'],
  ['گزارش‌ها', '#/tab/2/Reports'], ['پیامک', '#/tab/2/Sms'], ['آزمون‌ها', '#/tab/2/Exams'],
  ['جلسات', '#/tab/1/Meetings'], ['برنامه هفتگی', '#/tab/1/TeacherSchedule'], ['افراد', '#/tab/1/People'],
];
let routeOk = 0;
for (const [name, hash] of ROUTES) {
  errors.length = 0;
  await page.goto(BASE + hash, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  await dismiss();
  const body = (await page.innerText('body')).replace(/\s+/g, ' ');
  const crashed = /یک خطای پیش‌بینی‌نشده|is not a function|Cannot read|undefined is not/.test(body);
  const ok = !crashed && errors.filter((e) => !/DevTools|favicon/.test(e)).length === 0 && body.length > 20;
  if (ok) routeOk += 1; else console.log(`   ✗ ${name}: ${errors.slice(0, 2).join(' | ') || body.slice(0, 80)}`);
}
check('با صفر کلاس، همهٔ صفحه‌های وابسته بدون کرش باز می‌شوند', routeOk === ROUTES.length, `${routeOk}/${ROUTES.length}`);

await b.close();
console.log(`\n—— ${pass}/${pass + fails.length} بررسی سالم`);
if (fails.length) { console.log('ناموفق: ' + fails.join(' · ')); process.exit(1); }

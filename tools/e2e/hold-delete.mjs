/**
 * e2e «حذف با نگه‌داشتن ۳ ثانیه» — تأیید پیش از حذف + فرصت ۵ ثانیه‌ای بازگرداندن
 *
 * پوشش (پنج فهرست):
 *   ۱) طرح درس   ۲) آزمون‌های من   ۳) تکلیف   ۴) جلسات   ۵) رویدادهای تقویم
 * در هر فهرست: نگه‌داشتن ۳ ثانیه → شیت تأیید → «حذف کن» → اسنک‌بار «بازگرداندن» → بازگشت آیتم
 * و یک تست منفی: نگه‌داشتن کوتاه نباید شیت تأیید بیاورد.
 *
 * اجرا: BASE=http://127.0.0.1:4173/ node tools/e2e/hold-delete.mjs
 *      BASE=https://moallemyar-three.vercel.app/ node tools/e2e/hold-delete.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const HOLD_MS = 3300;
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok, extra });
  console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`);
};

/** نگه‌داشتن دست روی عنصر (ماوس/لمس) برای مدت مشخص */
async function hold(page, locator, ms) {
  // اگر کارت بیرون از کادر دید باشد، اول به دید می‌آید (وگرنه مختصات کلیک بی‌اثر است)
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(150);
  const box = await locator.boundingBox();
  if (!box) throw new Error('عنصر برای نگه‌داشتن پیدا نشد');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

/**
 * بستن دیالوگ‌های مزاحم (تور معرفی و بنر نصب) — طبق سیاست پروژه: هرگز Escape.
 * تور با «دیگر نشان نده» و بنر نصب فقط با «بستن»/«بعداً» بسته می‌شود.
 */
async function dismissOverlays(page) {
  for (let i = 0; i < 3; i += 1) {
    let closed = false;
    const skip = page.getByText('دیگر نشان نده', { exact: false }).first();
    if (await skip.count() && await skip.isVisible().catch(() => false)) {
      await skip.click({ timeout: 3000, force: true }).catch(() => {});
      closed = true;
    }
    const closeBanner = page.locator('[aria-label="بستن"]').first();
    if (!closed && await closeBanner.count() && await closeBanner.isVisible().catch(() => false)) {
      await closeBanner.click({ timeout: 3000, force: true }).catch(() => {});
      closed = true;
    }
    if (!closed) break;
    await page.waitForTimeout(400);
  }
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 420, height: 900 } });

/**
 * تور معرفی را از پیش «دیده‌شده» علامت می‌زنیم تا لایهٔ آن روی دکمه‌ها نیفتد.
 * (بستن دستی تور با کلیک روی «دیگر نشان نده» در نبود عنصرِ هدف شکننده است.)
 */
await page.addInitScript(() => {
  try {
    window.localStorage.setItem('moallemyar.tour.v1', JSON.stringify({ done: true, at: Date.now() }));
  } catch { /* بی‌اهمیت */ }
});

/** باز کردن یک صفحهٔ فهرست و بستن لایه‌های مزاحم (بنر نصب/تور) تا کلیک‌ها بی‌مانع باشد */
async function openList(url) {
  await page.goto(`${BASE}${url}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1700);
  await dismissOverlays(page);
  for (let i = 0; i < 2; i += 1) {
    const close = page.locator('[aria-label="بستن"]').first();
    if (await close.isVisible().catch(() => false)) {
      await close.click({ timeout: 3000, force: true }).catch(() => {});
      await page.waitForTimeout(350);
    }
  }
}

try {
  // ۱) ساخت یک طرح درس
  await openList('#/tab/2/LessonPlans');
  await page.locator('[aria-label="طرح درس جدید"]').first().click({ timeout: 8000 });
  await page.waitForTimeout(600);
  const body = page.locator('textarea').first();
  await body.fill('این یک طرح درس آزمایشی برای سنجش حذف با نگه‌داشتن است.');
  await page.waitForTimeout(300);
  await page.locator('[aria-label="ذخیرهٔ طرح درس"]').first().click();
  await page.waitForTimeout(900);
  const card = page.locator('[aria-label^="طرح درس "]').first();
  check('طرح درس ساخته شد و کارت آن دیده می‌شود', await card.count() > 0);

  const beforeCount = await page.locator('[aria-label^="طرح درس "]').count();

  // ۲) نگه‌داشتن ۳ ثانیه: شیت تأیید باز می‌شود
  const confirmBtn = page.locator('[aria-label="حذف کن"]').first();
  await hold(page, card, HOLD_MS);
  await page.waitForTimeout(500);
  check('نگه‌داشتن ۳ ثانیه شیت تأیید حذف را باز می‌کند', await confirmBtn.isVisible().catch(() => false));

  // ۳) انصراف: هیچ‌چیز حذف نمی‌شود
  await page.locator('[aria-label="انصراف"]').first().click({ timeout: 4000 });
  await page.waitForTimeout(500);
  const afterCancel = await page.locator('[aria-label^="طرح درس "]').count();
  check('«انصراف» چیزی را حذف نمی‌کند', afterCancel === beforeCount, `${beforeCount} → ${afterCancel}`);

  // ۴) حذف با تأیید
  if (!(await confirmBtn.isVisible().catch(() => false))) {
    // شیت با پایان نگه‌داشتن بسته نشده باشد؛ یک‌بار دیگر نگه‌داشتن کامل
    await hold(page, card, HOLD_MS);
    await page.waitForTimeout(700);
  }
  await confirmBtn.click({ timeout: 8000 });
  await page.waitForTimeout(800);
  const afterDelete = await page.locator('[aria-label^="طرح درس "]').count();
  check('پس از تأیید، طرح درس حذف می‌شود', afterDelete === beforeCount - 1, `${beforeCount} → ${afterDelete}`);

  // ۵) اسنک‌بار بازگرداندن
  const undoBtn = page.locator('[aria-label="بازگرداندن"]').first();
  check('اسنک‌بار «بازگرداندن» با ۵ ثانیه فرصت ظاهر می‌شود', await undoBtn.isVisible().catch(() => false));
  await undoBtn.click({ timeout: 4000 });
  await page.waitForTimeout(800);
  const afterUndo = await page.locator('[aria-label^="طرح درس "]').count();
  check('«بازگرداندن» طرح درس را برمی‌گرداند', afterUndo === beforeCount, `${afterDelete} → ${afterUndo}`);

  // ۶) تست منفی: نگه‌داشتن کوتاه‌تر از آستانه، شیت تأیید نمی‌آورد
  await hold(page, page.locator('[aria-label^="طرح درس "]').first(), 900);
  await page.waitForTimeout(400);
  check('نگه‌داشتن ۰٫۹ ثانیه شیت تأیید را باز نمی‌کند', !(await confirmBtn.isVisible().catch(() => false)));

  /* ---------------- بخش دوم: همان رفتار برای «آزمون‌های من» ---------------- */
  await openList('#/tab/2/ExamBuilder');

  // یک سؤال به بانک اضافه می‌شود (بدون آن ساخت آزمون ممکن نیست)
  await page.locator('[aria-label="افزودن سؤال"]').first().click({ timeout: 6000 });
  await page.waitForTimeout(600);
  await page.locator('textarea').first().fill('سؤال آزمایشی برای ساخت آزمون و سنجش حذف با نگه‌داشتن.');
  await page.locator('[aria-label="ذخیره در بانک سؤال"]').first().click({ timeout: 6000 });
  await page.waitForTimeout(900);

  // ساخت آزمون با همان سؤال
  await page.locator('[aria-label="＋ آزمون جدید"]').first().click({ timeout: 6000 });
  await page.waitForTimeout(600);
  await page.locator('[aria-label="عنوان آزمون"]').first().fill('آزمون آزمایشی نگه‌داشتن');
  await page.locator('[aria-label="سؤال آزمایشی برای ساخت آزمون و سنجش حذف با نگه‌داشتن."]').first().click({ timeout: 6000 });
  await page.waitForTimeout(300);
  await page.locator('[aria-label^="ساخت آزمون"]').first().click({ timeout: 6000 });
  await page.waitForTimeout(900);

  const examCard = page.locator('[aria-label="آزمون آزمایشی نگه‌داشتن"]').first();
  const examsBefore = await page.locator('[aria-label="آزمون آزمایشی نگه‌داشتن"]').count();
  check('آزمون ساخته شد و کارت آن دیده می‌شود', examsBefore > 0);

  await hold(page, examCard, HOLD_MS);
  await page.waitForTimeout(600);
  const examConfirm = page.locator('[aria-label="حذف کن"]').first();
  check('نگه‌داشتن ۳ ثانیه روی آزمون، شیت تأیید می‌آورد', await examConfirm.isVisible().catch(() => false));
  await examConfirm.click({ timeout: 8000 });
  await page.waitForTimeout(800);
  const examsAfter = await page.locator('[aria-label="آزمون آزمایشی نگه‌داشتن"]').count();
  check('آزمون پس از تأیید حذف می‌شود', examsAfter === examsBefore - 1, `${examsBefore} → ${examsAfter}`);
  const examUndo = page.locator('[aria-label="بازگرداندن"]').first();
  check('اسنک‌بار بازگرداندن برای آزمون هم می‌آید', await examUndo.isVisible().catch(() => false));
  await examUndo.click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(800);
  const examsRestored = await page.locator('[aria-label="آزمون آزمایشی نگه‌داشتن"]').count();
  check('«بازگرداندن» آزمون را برمی‌گرداند', examsRestored === examsBefore, `${examsAfter} → ${examsRestored}`);

  /* ---------------- بخش سوم: تکلیف، جلسات، رویداد تقویم ---------------- */
  /** چرخهٔ کامل یک فهرست: نگه‌داشتن → تأیید → حذف → بازگرداندن */
  async function holdDeleteUndo(url, cardLocator, label, confirmLabel = 'حذف کن') {
    await openList(url);
    const card = cardLocator();
    const before = await card.count();
    if (!before) { check(`${label}: آیتمی برای تست پیدا شد`, false); return; }

    await hold(page, card.first(), HOLD_MS);
    await page.waitForTimeout(600);
    check(`${label}: نگه‌داشتن ۳ ثانیه شیت تأیید می‌آورد`, await page.locator(`[aria-label="${confirmLabel}"]`).first().isVisible().catch(() => false));
    await page.locator(`[aria-label="${confirmLabel}"]`).first().click({ timeout: 8000 });
    await page.waitForTimeout(800);
    const after = await cardLocator().count();
    check(`${label}: پس از تأیید حذف می‌شود`, after === before - 1, `${before} → ${after}`);
    const undoBtn = page.locator('[aria-label="بازگرداندن"]').first();
    check(`${label}: اسنک‌بار بازگرداندن ظاهر می‌شود`, await undoBtn.isVisible().catch(() => false));
    await undoBtn.click({ timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(800);
    const restored = await cardLocator().count();
    check(`${label}: «بازگرداندن» آیتم را برمی‌گرداند`, restored === before, `${after} → ${restored}`);
  }

  // ۳) تکلیف (دادهٔ نمونه ندارد؛ اول یکی ساخته می‌شود)
  await openList('#/tab/1/Homework');
  await page.locator('[aria-label="تکلیف جدید"]').first().click({ timeout: 6000, force: true });
  await page.waitForTimeout(600);
  await page.locator('[aria-label="عنوان تکلیف"]').first().fill('تکلیف آزمایشی نگه‌داشتن');
  await page.locator('[aria-label="ثبت تکلیف"]').first().click({ timeout: 6000 });
  await page.waitForTimeout(900);
  await holdDeleteUndo('#/tab/1/Homework', () => page.locator('[aria-label="تکلیف آزمایشی نگه‌داشتن"]'), 'تکلیف');

  // ۴) جلسات (دادهٔ نمونه دارد)
  await holdDeleteUndo('#/tab/1/Meetings', () => page.locator('[aria-label^="جلسهٔ "]'), 'جلسه');

  // ۵) رویداد تقویم (دادهٔ نمونهٔ امروز)
  await holdDeleteUndo('#/tab/1/Calendar', () => page.locator('[aria-label="بررسی تکالیف کلاس ۷ٰ١ الف"]'), 'رویداد تقویم');

  // ۶) کارهای من (برنامه‌ریز — دادهٔ نمونه دارد)
  await holdDeleteUndo('#/tab/1/Planner', () => page.locator('[aria-label^="کار "]'), 'کار برنامه‌ریز');

  // ۷) قالب‌های پیامک (دادهٔ نمونه دارد)
  await holdDeleteUndo('#/tab/1/Sms', () => page.locator('[aria-label^="قالب "]'), 'قالب پیامک');

  // ۸) کتابخانه: پنهان‌کردن منبع با تأیید «پنهان کن» و بازگرداندن
  const libCard = () => page.locator('[aria-label="شبکه رشد — بانک محتوای آموزشی درسی"]');
  await holdDeleteUndo('#/tab/2/Library', libCard, 'منبع کتابخانه', 'پنهان کن');

  // ۹) دکمهٔ «بازگرداندن منابع پنهان‌شده»: یک منبع پنهان می‌شود و از همان دکمه برمی‌گردد
  await hold(page, libCard().first(), HOLD_MS);
  await page.waitForTimeout(500);
  await page.locator('[aria-label="پنهان کن"]').first().click({ timeout: 8000 });
  await page.waitForTimeout(700);
  const hiddenCount = await libCard().count();
  check('کتابخانه: منبع پس از «پنهان کن» از فهرست می‌رود', hiddenCount === 0, `کارت‌ها: ${hiddenCount}`);
  const restoreAllBtn = page.locator('[aria-label^="بازگرداندن "]').first();
  check('کتابخانه: دکمهٔ «بازگرداندن منابع پنهان‌شده» ظاهر می‌شود', await restoreAllBtn.isVisible().catch(() => false));
  await restoreAllBtn.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(800);
  check('کتابخانه: دکمهٔ بازگرداندن، منبع را به فهرست برمی‌گرداند', (await libCard().count()) === 1);
} catch (err) {
  check('اجرای سناریو بدون خطا', false, String(err?.message || err).split('\n')[0]);
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n—— ${results.length - failed.length}/${results.length} بررسی سالم`);
if (failed.length) process.exit(1);

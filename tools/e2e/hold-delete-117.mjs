/**
 * e2e کار ۵۰ — حذف با نگه‌داشتن ۳ ثانیه، تأیید پیش از حذف، بازگرداندن ۵ ثانیه‌ای
 *
 * سناریو (روی تولید یا dist محلی):
 *   ۱) رفتن به «طرح درس» و ساختن یک طرح با متن کوتاه
 *   ۲) نگه‌داشتن ۳ ثانیه روی کارت → شیت تأیید «حذف طرح درس» باز می‌شود
 *   ۳) زدن «حذف کن» → کارت می‌رود و اسنک‌بار «بازگرداندن» می‌آید
 *   ۴) زدن «بازگرداندن» → کارت دقیقاً برمی‌گردد
 *   ۵) نگه‌داشتن کوتاه (۱ ثانیه) → هیچ شیتی باز نمی‌شود (تست منفی)
 *
 * اجرا: BASE=http://127.0.0.1:4173/ node tools/e2e/hold-delete-117.mjs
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

try {
  await page.goto(`${BASE}#/tab/2/LessonPlans`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);
  await dismissOverlays(page);

  // بنر نصب روی FAB می‌افتد؛ اول بسته می‌شود (طبق سیاست: فقط «بستن»/«بعداً»)
  await page.locator('[aria-label="بستن"]').first().click({ timeout: 4000, force: true }).catch(() => {});
  await page.waitForTimeout(400);

  // ۱) ساخت یک طرح درس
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
  await page.goto(`${BASE}#/tab/2/ExamBuilder`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);
  await page.locator('[aria-label="بستن"]').first().click({ timeout: 4000, force: true }).catch(() => {});
  await page.waitForTimeout(300);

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
} catch (err) {
  check('اجرای سناریو بدون خطا', false, String(err?.message || err).split('\n')[0]);
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n—— ${results.length - failed.length}/${results.length} بررسی سالم`);
if (failed.length) process.exit(1);

/**
 * تست تعاملی: روی هر صفحه دکمه‌ها یکی‌یکی زده می‌شوند و خطاها ثبت می‌شوند.
 * دکمه‌های مخرب (حذف/پاک‌کردن/بازنشانی/خروج) هرگز زده نمی‌شوند.
 * اجرا: BASE=http://127.0.0.1:4173/ node tools/e2e/clicks.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const SCREENS = [
  ['تب خانه', '#/tab/0'], ['کلاس من', '#/tab/1'], ['ابزارها', '#/tab/2'], ['دستیار', '#/tab/3'], ['بیشتر', '#/tab/4'],
  ['حضور و غیاب', '#/tab/1/Attendance'], ['دفتر نمرات', '#/tab/1/GradeBook'], ['تکالیف', '#/tab/1/Homework'],
  ['طرح درس', '#/tab/2/LessonPlans'], ['آزمون‌ساز', '#/tab/2/ExamBuilder'], ['برنامه امتحانی', '#/tab/2/Exams'],
  ['برنامه هفتگی', '#/tab/1/TeacherSchedule'], ['تقویم', '#/tab/1/Calendar'], ['برنامه‌ریزی', '#/tab/1/Planner'],
  ['کتابخانه', '#/tab/2/Library'], ['ارتباط با والدین', '#/tab/2/ParentComm'], ['پیامک', '#/tab/2/Sms'],
  ['جلسات', '#/tab/1/Meetings'], ['افراد', '#/tab/1/People'], ['گزارش‌ها', '#/tab/2/Reports'],
  ['پروفایل', '#/tab/4/Profile'], ['رشد حرفه‌ای', '#/tab/4/Growth'], ['تنظیمات', '#/tab/4/Settings'], ['درباره', '#/tab/4/About'],
];
const DESTRUCTIVE = /پاک|حذف|بازنشانی|خروج از حساب|حذف حساب|لغو اشتراک|بستن حساب/;
const DISMISS = ['بستن', 'لغو', 'انصراف', 'بعداً', 'دیگر نشان نده', 'باشه', 'متوجه شدم', 'تأیید'];

const b = await chromium.launch();
const page = await (await b.newContext({ viewport: { width: 420, height: 900 } })).newPage();
let sink = [];
page.on('console', (m) => { if (m.type() === 'error') sink.push(m.text().slice(0, 160)); });
page.on('pageerror', (e) => sink.push('pageerror ' + e.message.slice(0, 160)));

async function dismissOverlays() {
  for (const label of DISMISS) {
    const el = page.locator(`text="${label}"`).first();
    if (await el.count().catch(() => 0)) { try { await el.click({ timeout: 450 }); await page.waitForTimeout(220); } catch {} }
  }
}
async function open(hash) {
  await page.goto(BASE + hash, { waitUntil: 'networkidle' });
  await page.waitForTimeout(950);
  await dismissOverlays();
}

let totalClicks = 0;
const bad = [];
for (const [name, hash] of SCREENS) {
  await open(hash);
  const labels = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('[role="button"], button, [aria-label]').forEach((el) => {
      const t = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ');
      if (!t || t.length > 40) return;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return;
      out.push(t);
    });
    return [...new Set(out)];
  });
  const targets = labels.filter((l) => !DESTRUCTIVE.test(l)).slice(0, 10);
  const errs = [];
  for (const label of targets) {
    await open(hash);
    sink = [];
    const safe = label.replace(/"/g, '\\"');
    const el = page.locator(`[aria-label="${safe}"]`).first();
    const loc = (await el.count().catch(() => 0)) ? el : page.locator(`text="${label}"`).first();
    try {
      if (!(await loc.count())) continue;
      await loc.click({ timeout: 1200, force: true });
      totalClicks += 1;
      await page.waitForTimeout(850);
      const body = (await page.innerText('body')).replace(/\s+/g, ' ');
      if (/یک خطای پیش‌بینی‌نشده|Requiring unknown module|is not a function/.test(body)) errs.push(`«${label}» → صفحهٔ خطا`);
      const e = sink.filter((x) => !/DevTools/.test(x));
      if (e.length) errs.push(`«${label}» → ${e[0]}`);
      await dismissOverlays();
    } catch {
      /* عنصر پوشیده/جابه‌جا شد — مهم نیست */
    }
  }
  if (errs.length) bad.push({ hash, errs });
  console.log(`${errs.length ? '❌' : '✅'} ${name.padEnd(18)} دکمه: ${String(targets.length).padStart(2)}${errs.length ? '  → ' + errs.slice(0, 3).join(' | ') : ''}`);
}

console.log(`\n—— ${SCREENS.length - bad.length}/${SCREENS.length} صفحه بی‌خطا · ${totalClicks} کلیک`);
if (bad.length) { for (const r of bad) console.log('  ', r.hash, r.errs.slice(0, 3).join(' | ')); process.exitCode = 1; }
await b.close();

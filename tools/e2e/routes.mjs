/**
 * پیمایش همهٔ مسیرهای نسخهٔ وب و شکار خطا.
 * اجرا: BASE=http://127.0.0.1:4173/ node tools/e2e/routes.mjs
 * پیش‌نیاز: dist ساخته‌شده و سرورِ test/serveDist.mjs در حال اجرا (یا BASE زندهٔ ورسل).
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const ROUTES = [
  ['تب خانه', '#/tab/0'], ['کلاس من', '#/tab/1'], ['ابزارها', '#/tab/2'], ['دستیار', '#/tab/3'], ['بیشتر', '#/tab/4'],
  ['حضور و غیاب', '#/tab/1/Attendance'], ['دفتر نمرات', '#/tab/1/GradeBook'], ['تکالیف', '#/tab/1/Homework'],
  ['طرح درس', '#/tab/2/LessonPlans'], ['آزمون‌ساز', '#/tab/2/ExamBuilder'], ['برنامه امتحانی', '#/tab/2/Exams'],
  ['برنامه هفتگی', '#/tab/1/TeacherSchedule'], ['تقویم', '#/tab/1/Calendar'], ['برنامه‌ریزی', '#/tab/1/Planner'],
  ['کتابخانه', '#/tab/2/Library'], ['ارتباط با والدین', '#/tab/2/ParentComm'], ['پیامک', '#/tab/2/Sms'],
  ['جلسات', '#/tab/1/Meetings'], ['افراد', '#/tab/1/People'], ['گزارش‌ها', '#/tab/2/Reports'],
  ['پروفایل', '#/tab/4/Profile'], ['رشد حرفه‌ای', '#/tab/4/Growth'], ['تنظیمات', '#/tab/4/Settings'], ['درباره', '#/tab/4/About'],
  ['حضور@تب۱', '#/tab/1/Attendance'], ['افراد@تب۱', '#/tab/1/People'], ['تنظیمات@تب۱', '#/tab/1/Settings'],
  ['تقویم@تب۱', '#/tab/1/Calendar'],
];

const b = await chromium.launch();
const page = await (await b.newContext({ viewport: { width: 420, height: 900 } })).newPage();
let sink = [];
page.on('console', (m) => { if (m.type() === 'error') sink.push(m.text().slice(0, 160)); });
page.on('pageerror', (e) => sink.push('pageerror ' + e.message.slice(0, 160)));

let ok = 0;
const bad = [];
for (const [name, hash] of ROUTES) {
  sink = [];
  await page.goto(BASE + hash, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1300);
  for (const l of ['دیگر نشان نده', 'بعداً']) {
    const el = page.locator(`text="${l}"`).first();
    if (await el.count().catch(() => 0)) { try { await el.click({ timeout: 500 }); await page.waitForTimeout(200); } catch {} }
  }
  const body = (await page.innerText('body')).replace(/\s+/g, ' ');
  const crashed = /یک خطای پیش‌بینی‌نشده|is not a function|Requiring unknown module/.test(body);
  const errs = sink.filter((e) => !/DevTools/.test(e));
  const good = !crashed && errs.length === 0 && body.length > 30;
  if (good) ok += 1; else bad.push({ hash, errs });
  console.log(`${good ? '✅' : '❌'} ${name.padEnd(16)} ${body.slice(0, 44)}${errs.length ? ' ⚠ ' + errs[0] : ''}`);
}

console.log(`\n—— ${ok}/${ROUTES.length} مسیر سالم`);
if (bad.length) { for (const x of bad) console.log('  ', x.hash, x.errs.join(' | ')); process.exitCode = 1; }
await b.close();

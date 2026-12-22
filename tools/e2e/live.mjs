// آزمون سایت زندهٔ تولید (ورسل): همهٔ مسیرها + گفت‌وگوی واقعی با دستیار
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'https://moallemyar-three.vercel.app/';
const ROUTES = [
  ['تب خانه', '#/tab/0'], ['کلاس من', '#/tab/1'], ['ابزارها', '#/tab/2'], ['دستیار', '#/tab/3'], ['بیشتر', '#/tab/4'],
  ['حضور و غیاب', '#/tab/1/Attendance'], ['دفتر نمرات', '#/tab/1/GradeBook'], ['تکالیف', '#/tab/1/Homework'],
  ['طرح درس', '#/tab/2/LessonPlans'], ['آزمون‌ساز', '#/tab/2/ExamBuilder'], ['برنامه امتحانی', '#/tab/2/Exams'],
  ['برنامه هفتگی', '#/tab/1/TeacherSchedule'], ['تقویم', '#/tab/1/Calendar'], ['برنامه‌ریزی', '#/tab/1/Planner'],
  ['کتابخانه', '#/tab/2/Library'], ['ارتباط با والدین', '#/tab/2/ParentComm'], ['پیامک', '#/tab/2/Sms'],
  ['جلسات', '#/tab/1/Meetings'], ['افراد', '#/tab/1/People'], ['گزارش‌ها', '#/tab/2/Reports'],
  ['پروفایل', '#/tab/4/Profile'], ['رشد حرفه‌ای', '#/tab/4/Growth'], ['تنظیمات', '#/tab/4/Settings'], ['درباره', '#/tab/4/About'],
];

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 420, height: 900 } });
const page = await ctx.newPage();
let sink = [];
page.on('console', (m) => { if (m.type() === 'error') sink.push(m.text().slice(0, 140)); });
page.on('pageerror', (e) => sink.push('pageerror ' + e.message.slice(0, 140)));

let okCount = 0;
for (const [name, hash] of ROUTES) {
  sink = [];
  await page.goto(BASE + hash, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1400);
  for (const l of ['دیگر نشان نده', 'بعداً']) {
    const el = page.locator(`text="${l}"`).first();
    if (await el.count().catch(() => 0)) { try { await el.click({ timeout: 500 }); await page.waitForTimeout(200); } catch {} }
  }
  const body = (await page.innerText('body')).replace(/\s+/g, ' ');
  const crashed = /یک خطای پیش‌بینی‌نشده|is not a function|Requiring unknown module/.test(body);
  const errs = sink.filter((e) => !/DevTools/.test(e));
  const ok = !crashed && errs.length === 0 && body.length > 30;
  if (ok) okCount += 1;
  console.log(`${ok ? '✅' : '❌'} ${name.padEnd(16)} ${body.slice(0, 42)}${errs.length ? ' ⚠ ' + errs[0] : ''}`);
}

/* گفت‌وگوی واقعی با دستیار روی تولید */
sink = [];
await page.goto(BASE + '#/tab/3', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
const input = page.locator('textarea, input[type="text"]').first();
let aiOk = false, aiNote = '';
if (await input.count()) {
  await input.fill('یک جملهٔ کوتاه برای شروع کلاس بنویس');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(20000);
  const t = await page.innerText('body');
  aiOk = !/undefined is not a function|یک خطای پیش‌بینی‌نشده|Requiring unknown module/.test(t);
  const hasAnswer = t.length > 400;
  aiNote = (t.match(/(خطا[^\n]{0,60}|کلید[^\n]{0,40}|آفلاین|در حال نوشتن)/) || [''])[0];
  console.log(`\n${aiOk && hasAnswer ? '✅' : '❌'} دستیار زنده: ${aiNote || (hasAnswer ? 'پاسخ دریافت شد' : 'بدون پاسخ')} · خطای کنسول: ${sink.length}`);
}

console.log(`\n—— ${okCount}/${ROUTES.length} مسیر تولید سالم`);
await b.close();

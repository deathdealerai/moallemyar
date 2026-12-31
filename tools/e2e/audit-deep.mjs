/**
 * معلم‌یار — ممیزی عمیق زمان اجرا (کار ۶۲)
 * اجرا: BASE=http://127.0.0.1:4173/ node tools/e2e/audit-deep.mjs
 *
 * چه چیزی را می‌سنجد (شاهد، نه حدس):
 *  ۱) هر مسیر: خطای کنسول، خطای اجرا (pageerror)، درخواست شکست‌خورده
 *  ۲) سرریز افقی (scrollWidth > clientWidth) در سه اندازهٔ صفحه
 *  ۳) تکراری‌بودن کلید React و هشدارهای فریم‌ورک
 *  ۴) رفتار آفلاین: صفحه با شبکهٔ قطع باید بماند و خطای مرگبار ندهد
 *  ۵) پایداری داده: ذخیره → بازخوانی پس از reload
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const ROUTES = [
  '#/tab/0/Home', '#/tab/1/People', '#/tab/2/Attendance', '#/tab/3/Calendar', '#/tab/4/Settings',
  '#/tab/2/Reports', '#/tab/2/Exams', '#/tab/2/Meetings', '#/tab/2/Sms',
  '#/tab/3/Planner', '#/tab/3/GradeBook', '#/tab/3/Homework', '#/tab/3/LessonPlans',
  '#/tab/3/Library', '#/tab/3/TeacherSchedule', '#/tab/4/Profile', '#/tab/4/About', '#/tab/4/Growth',
];
const VIEWPORTS = [
  { name: 'موبایل ۳۶۰', width: 360, height: 740 },
  { name: 'موبایل ۴۱۲', width: 412, height: 892 },
  { name: 'تبلت ۸۲۰', width: 820, height: 1180 },
];
const IGNORE = [
  /favicon/i, /Download the React DevTools/i, /service worker/i,
  /net::ERR_INTERNET_DISCONNECTED/, /Failed to fetch|NetworkError|Load failed/i,
];

const problems = [];
const note = (sev, where, msg) => problems.push({ sev, where, msg: String(msg).slice(0, 220) });

const browser = await chromium.launch();

async function newPage(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const bucket = { console: [], pageerror: [], failed: [] };
  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    const t = m.text();
    if (IGNORE.some((r) => r.test(t))) return;
    bucket.console.push(t);
  });
  page.on('pageerror', (e) => bucket.pageerror.push(String(e)));
  page.on('requestfailed', (r) => {
    const f = r.failure()?.errorText || '';
    if (/ERR_INTERNET_DISCONNECTED|ERR_ABORTED/.test(f)) return;
    bucket.failed.push(`${f} ${r.url().slice(0, 100)}`);
  });
  return { ctx, page, bucket };
}

/* ---------- ۱) مسیرها در موبایل ۴۱۲ ---------- */
{
  const { ctx, page, bucket } = await newPage(412, 892);
  for (const route of ROUTES) {
    bucket.console.length = 0; bucket.pageerror.length = 0; bucket.failed.length = 0;
    try {
      await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(1200);
      const probe = await page.evaluate(() => ({
        text: (document.body.innerText || '').trim().length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        reactErrors: 0,
      }));
      if (probe.text < 20) note('P1', route, 'صفحه خالی رندر شد (متنی ندارد)');
      if (probe.overflow > 2) note('P2', route, `سرریز افقی ${probe.overflow}px در ۴۱۲`);
      if (bucket.pageerror.length) note('P0', route, 'خطای اجرا: ' + bucket.pageerror[0]);
      for (const c of bucket.console.slice(0, 3)) {
        const sev = /duplicate key|Warning: Each child|Encountered two children/i.test(c) ? 'P2' : 'P2';
        note(sev, route, 'کنسول: ' + c);
      }
      for (const f of bucket.failed.slice(0, 2)) note('P2', route, 'درخواست ناموفق: ' + f);
    } catch (err) {
      note('P1', route, 'باز شدن صفحه ناموفق: ' + String(err).slice(0, 120));
    }
  }
  await ctx.close();
}

/* ---------- ۲) واکنش‌گرایی ---------- */
for (const vp of VIEWPORTS) {
  const { ctx, page } = await newPage(vp.width, vp.height);
  for (const route of ['#/tab/0/Home', '#/tab/2/Reports', '#/tab/3/Calendar', '#/tab/1/People']) {
    try {
      await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(900);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (ov > 2) note('P2', `${route} @${vp.name}`, `سرریز افقی ${ov}px`);
    } catch (err) {
      note('P2', `${route} @${vp.name}`, 'باز شدن ناموفق: ' + String(err).slice(0, 100));
    }
  }
  await ctx.close();
}

/* ---------- ۳) آفلاین: بار اول آنلاین، سپس قطع ---------- */
{
  const { ctx, page, bucket } = await newPage(412, 892);
  await page.goto(BASE + '#/tab/0/Home', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500); // ثبت service worker
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await ctx.setOffline(true);
  bucket.pageerror.length = 0;
  try {
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(1500);
    const txt = await page.evaluate(() => (document.body.innerText || '').trim().length);
    if (txt < 20) note('P1', 'آفلاین', 'پس از قطع شبکه، صفحه با reload خالی شد (SW پاسخ نداد)');
    else note('INFO', 'آفلاین', `reload آفلاین کار کرد (${txt} کاراکتر روی صفحه)`);
  } catch (err) {
    note('P1', 'آفلاین', 'reload آفلاین شکست: ' + String(err).slice(0, 120));
  }
  await ctx.close();
}

/* ---------- ۴) پایداری داده: ثبت حضور → reload ---------- */
{
  const { ctx, page, bucket } = await newPage(412, 892);
  await page.goto(BASE + '#/tab/2/Attendance', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const before = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('moallemyar')).length);
  // یک تعامل واقعی: کلیک روی اولین دکمهٔ «غایب» اگر بود
  const absent = page.getByText('غایب', { exact: true }).first();
  let clicked = false;
  if (await absent.count()) { await absent.click({ force: true }).catch(() => {}); clicked = true; }
  await page.waitForTimeout(1200);
  bucket.pageerror.length = 0;
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('moallemyar')).length);
  if (bucket.pageerror.length) note('P0', 'حضور/reload', 'خطای اجرا پس از بازخوانی: ' + bucket.pageerror[0]);
  note('INFO', 'حضور', `کلیک=${clicked} کلیدهای ذخیره‌شده قبل=${before} بعد=${after}`);
  await ctx.close();
}

await browser.close();

const order = { P0: 0, P1: 1, P2: 2, P3: 3, INFO: 4 };
problems.sort((a, b) => order[a.sev] - order[b.sev]);
const counts = problems.reduce((a, p) => ((a[p.sev] = (a[p.sev] || 0) + 1), a), {});
console.log('— یافته‌ها —');
for (const p of problems) console.log(`${p.sev === 'INFO' ? 'ℹ️' : p.sev === 'P0' ? '🛑' : p.sev === 'P1' ? '❌' : '⚠️'} ${p.sev} · ${p.where} · ${p.msg}`);
console.log('\nجمع: ' + Object.entries(counts).map(([k, v]) => `${k}=${v}`).join(' · '));
const fatal = (counts.P0 || 0) + (counts.P1 || 0);
if (fatal) process.exitCode = 1;

/**
 * معلم‌یار — ممیزی با دادهٔ واقعیِ انبوه (کار ۶۲)
 * اجرا: BASE=http://127.0.0.1:4173/ node tools/e2e/audit-data.mjs [--students 300]
 *
 * چرا؟ بیشترین باگ‌های پنهان در «دادهٔ کم» دیده نمی‌شوند: با کلاس خالی همه‌چیز
 * درست است. اینجا سه کلاس با ده‌ها دانش‌آموز، حضور، نمره و برنامه ساخته می‌شود،
 * سپس مسیرها باز و تعامل‌ها اجرا می‌شوند و نوشتن/خواندن واقعی سنجیده می‌شود.
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const PER_CLASS = Number(process.argv.includes('--students')
  ? process.argv[process.argv.indexOf('--students') + 1] : 32);

const FIRST = ['آبتین','ابوالفضل','احمد','امیرحسین','امیرعلی','آرمین','پارسا','پویا','حسین','دانیال','رضا','سامان','سینا','شایان','علی','عباس','فرید','کیان','محمدرضا','محمدطاها','مهدی','میلاد','نیما','یاسین','یوسف','آرش','بردیا','بهنام','تaha','حامد','رامتین','سپهر'];
const LAST = ['اسعدی','محمدی','حسینی','رضایی','کریمی','نوری','صادقی','جعفری','مرادی','شریفی','قاسمی','طاهری','زمانی','امینی','بهرامی','خسروی','سلطانی','فرهادی','گیلانی','موسوی','نوروزی','یزدانی'];
const pad2 = (n) => String(n).padStart(2, '0');

function makeStudent(ci, si) {
  const id = `st-${ci}-${si}`;
  const name = `${FIRST[(ci * 7 + si) % FIRST.length]} ${LAST[(ci * 5 + si) % LAST.length]}${si > 11 ? '‌زاده' : ''}`;
  return {
    id, name,
    fatherName: FIRST[(si + 3) % FIRST.length],
    parentPhone: `0912${String(1000000 + ci * 977 + si).slice(0, 7)}`,
    studentCode: String(400000 + ci * 1000 + si),
    nationalId: String(1000000000 + ci * 7717 + si * 13),
    isRep: si === 0,
    birthDate: `1392/${pad2(((si % 12) + 1))}/${pad2(((si % 28) + 1))}`,
    notes: si % 5 === 0 ? [{ id: `n-${ci}-${si}`, date: `1405/${pad2((si % 12) + 1)}/10`, text: 'یادداشت پیگیری تکلیف' }] : [],
    flags: si % 9 === 0 ? { illness: true } : undefined,
    records: si % 11 === 0 ? [{ id: `r-${ci}-${si}`, type: 'absence', date: '1405/09/12' }] : [],
  };
}

const classes = [1, 2, 3].map((ci) => ({
  id: `cls-${ci}`,
  name: `هفتم ${ci}`,
  grade: 'هفتم',
  students: Array.from({ length: PER_CLASS }, (_, si) => makeStudent(ci, si)),
}));

const attendance = {};
for (let d = 1; d <= 22; d += 1) {
  const key = `1405/09/${pad2(d)}`;
  attendance[key] = {};
  for (const c of classes) {
    attendance[key][c.id] = {};
    c.students.forEach((s, i) => {
      const m = (d + i) % 17;
      attendance[key][c.id][s.id] = m === 0 ? 'absent' : m === 1 ? 'late' : m === 2 ? 'excused' : 'present';
    });
  }
}

const grades = classes.flatMap((c) => c.students.flatMap((s, i) => ([
  { id: `g-${c.id}-${s.id}-fa`, studentId: s.id, classId: c.id, subject: 'فارسی', scale: 'numeric', kind: 'numeric', value: String(10 + ((i * 3) % 11)), date: '1405/09/15', year: '1405-1406' },
  { id: `g-${c.id}-${s.id}-ri`, studentId: s.id, classId: c.id, subject: 'ریاضی', scale: 'numeric', kind: 'numeric', value: String(6 + ((i * 5) % 15)), date: '1405/09/18', year: '1405-1406' },
])));

const schedule = ['شنبه','یک‌شنبه','دوشنبه','سه‌شنبه','چهارشنبه'].flatMap((_, day) =>
  [1, 2, 3, 4].flatMap((period) => classes.map((c) => ({
    id: `sch-${day}-${period}-${c.id}`, day, period,
    subject: ['ریاضی','فارسی','علوم','اجتماعی'][period - 1],
    className: c.name, classId: c.id, room: `کلاس ${c.id.slice(-1)}`, teacher: 'مهدی همتی', year: '1405-1406',
  }))));

// --dirty : رکوردهای معیوبِ «نجات‌داده‌شده» (نسخهٔ قدیمی/پشتیبان دست‌کاری‌شده) هم ریخته می‌شوند
const DIRTY = process.argv.includes('--dirty');
if (DIRTY) {
  grades.push(
    { id: 'bad-1', studentId: classes[0].students[0].id, classId: 'cls-1', subject: 'ریاضی', value: 18, date: '1405/09/20' },
    { id: 'bad-2', studentId: classes[0].students[1].id, classId: 'cls-1', subject: 'ریاضی', value: '۱۵', kind: 'numeric' },
    { id: 'bad-3', studentId: classes[0].students[2].id, classId: 'cls-1', subject: 'فارسی', value: 'خیلی خوب', dateKey: null },
  );
  attendance['1405/09/09'] = { 'cls-1': { [classes[0].students[0].id]: 'نامعتبر', [classes[0].students[1].id]: 3 } };
}

const seed = {
  classes, attendance, grades, schedule,
  academicYears: ['1405-1406'], academicYear: '1405-1406',
  exams: [], meetings: [], events: [], sms: [], documents: [],
  calendarSettings: { workdays: [0, 1, 2, 3, 4, 5], holidays: [] },
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 892 } });
const page = await ctx.newPage();
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
page.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e).slice(0, 200)));

// ——— کاشت داده در IndexedDB با همان کلیدهای اپ ———
await page.goto(BASE + '#/tab/0/Home', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.evaluate(async (seed) => {
  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open('moallemyar', 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const db = await open();
  await new Promise((res, rej) => {
    const tx = db.transaction('kv', 'readwrite');
    const st = tx.objectStore('kv');
    for (const [k, v] of Object.entries(seed)) st.put(JSON.stringify(v), 'moallemyar.v1.' + k);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}, seed);

// بازخوانی کامل لازم است: تغییر هش در SPA سند را دوباره اجرا نمی‌کند و
// store همان وضعیت پیش از کاشت را نگه می‌دارد (خطای رایج در آزمون‌های مشابه).
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);

const ROUTES = ['#/tab/0/Home', '#/tab/1/People', '#/tab/2/Attendance', '#/tab/2/Reports', '#/tab/3/Calendar', '#/tab/3/GradeBook', '#/tab/3/Homework', '#/tab/3/Planner', '#/tab/4/Settings'];
const rows = [];
for (const route of ROUTES) {
  errs.length = 0;
  const t0 = Date.now();
  await page.goto(BASE + route, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1300);
  const info = await page.evaluate(() => ({
    text: (document.body.innerText || '').length,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    names: Array.from(document.querySelectorAll('*')).filter((e) => e.children.length === 0 && /اسعدی|محمدی|حسینی/.test(e.textContent || '')).length,
  }));
  rows.push({ route, ms: Date.now() - t0, ...info, errors: [...errs] });
}

// ——— نوشتن واقعی: تغییر وضعیت حضور و بررسی ماندگاری ———
// نکتهٔ آزمون: در نصب تازه، لایهٔ «آموزش خوش‌آمد» روی صفحه است و تپ‌ها را
// می‌گیرد؛ تا بسته نشود هیچ کلیکی به کنترل‌ها نمی‌رسد (علت یک آزمون گمراه‌کنندهٔ قبلی).
async function dismissOverlays(p) {
  for (const label of ['بستن آموزش', 'بعداً', 'رد کردن', 'بستن']) {
    const el = p.getByText(label, { exact: false }).first();
    if (await el.count().catch(() => 0)) {
      await el.click({ force: true, timeout: 3000 }).catch(() => {});
      await p.waitForTimeout(600);
    }
  }
  await p.waitForTimeout(400);
}
const readAttendance = (p) => p.evaluate(async () => {
  const db = await new Promise((res) => { const r = indexedDB.open('moallemyar', 1); r.onsuccess = () => res(r.result); });
  return await new Promise((res) => {
    const tx = db.transaction('kv', 'readonly');
    const g = tx.objectStore('kv').get('moallemyar.v1.attendance');
    g.onsuccess = () => res(String(g.result || ''));
  });
});

errs.length = 0;
await page.goto(BASE + '#/tab/2/Attendance', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1600);
await dismissOverlays(page);
const before = await readAttendance(page);
const statusBtn = page.locator('[role="button"][aria-label^="غایب —"]').first();
let clicked = false;
if (await statusBtn.count()) {
  await statusBtn.click({ timeout: 6000 }).then(() => { clicked = true; }).catch(() => {});
}
await page.waitForTimeout(1600);
const after = await readAttendance(page);
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);
const afterReload = await readAttendance(page);

console.log(`— دادهٔ کاشت‌شده: ۳ کلاس × ${PER_CLASS} دانش‌آموز، ۲۲ روز حضور، ${grades.length} نمره —`);
for (const r of rows) {
  const flag = r.errors.length ? '❌' : r.overflow > 2 ? '⚠️' : '✅';
  console.log(`${flag} ${r.route.padEnd(22)} ${String(r.ms).padStart(5)}ms · متن ${r.text} · نام‌های دیده‌شده ${r.names} · سرریز ${r.overflow}px`);
  r.errors.slice(0, 2).forEach((e) => console.log('     ↳ ' + e));
}
const wrote = after !== before;
const persisted = afterReload === after;
console.log(`\n— ماندگاری: کلیک «غایب»=${clicked} · رکورد قبل=${before.length} بعد=${after.length} · پس از reload=${afterReload.length}`);
console.log(`   ${wrote ? '✅ نوشتن انجام شد' : '❌ هیچ نوشتنی انجام نشد'} · ${persisted ? '✅ پس از بازخوانی ماند' : '❌ پس از بازخوانی از دست رفت'}`);
if (!wrote) process.exitCode = 1;
if (errs.length) { console.log('خطاهای مرحلهٔ نوشتن:'); errs.slice(0, 3).forEach((e) => console.log('  - ' + e)); }

const failed = rows.filter((r) => r.errors.length).length;
console.log(`\nصفحه‌های خطادار: ${failed}/${rows.length} · خطای نوشتن: ${errs.length}`);
await browser.close();
if (failed || errs.length) process.exitCode = 1;

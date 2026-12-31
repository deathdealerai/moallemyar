/**
 * معلم‌یار — گرفتن اسکرین‌شات «داده‌دار» برای صفحهٔ فروشگاه (کار ۶۵)
 * اجرا: BASE=http://127.0.0.1:4173/ node tools/e2e/store-shots.mjs
 *
 * چرا این‌طور؟ صفحه‌های خالی برای فروشگاه بد است. اینجا دادهٔ نمایشی فارسی
 * کاشته می‌شود، آموزش خوش‌آمد بسته می‌شود و از صفحه‌های اصلی عکس گرفته می‌شود.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const OUT = 'test-artifacts/store/raw';
mkdirSync(OUT, { recursive: true });

const NAMES = [
  'آبتین اسعدی دوقزلو','محمدطاها رضایی','امیرحسین کریمی','پارسا نوروزی','دانیال شریفی',
  'سینا قاسمی','محمدرضا طاهری','کیان زمانی','نیما امینی','یاسین بهرامی','بردیا خسروی',
  'سپهر سلطانی','فرید فرهادی','عباس گیلانی','حسین موسوی','مهدی یزدانی','رضا صادقی',
  'پویا جعفری','آرش مرادی','سامان محمدی','شایان حسینی','میلاد اکبری','حامد رحیمی',
  'رامتین صفری','یوسف نوری','علی‌اصغر بیات','ابوالفضل کاظمی','امیرعلی دهقان',
];
const classes = [1, 2, 3].map((ci) => ({
  id: `cls-${ci}`,
  name: `هفتم ${'۱۲۳'[ci - 1]}`,
  grade: 'هفتم',
  students: NAMES.slice(0, 9 + (ci === 1 ? 4 : 0)).map((name, si) => ({
    id: `s-${ci}-${si}`,
    name: si === 0 && ci === 1 ? 'آبتین اسعدی دوقزلو' : names2(ci, si),
    fatherName: 'رضا',
    studentCode: String(4001 + ci * 100 + si),
    isRep: si === 0,
  })),
}));
function names2(ci, si) {
  return NAMES[(ci * 7 + si) % NAMES.length] + (si > 8 ? '‌زاده' : '');
}

const attendance = {};
for (let d = 1; d <= 24; d += 1) {
  const key = `1405/09/${String(d).padStart(2, '0')}`;
  attendance[key] = {};
  for (const c of classes) {
    attendance[key][c.id] = {};
    c.students.forEach((s, i) => {
      const m = (d * 3 + i) % 23;
      attendance[key][c.id][s.id] = m === 0 ? 'absent' : m === 1 ? 'late' : m === 2 ? 'excused' : 'present';
    });
  }
}
const grades = classes.flatMap((c) => c.students.flatMap((s, i) => [
  { id: `g1-${c.id}-${s.id}`, studentId: s.id, classId: c.id, subject: 'فارسی', kind: 'numeric', value: String(12 + ((i * 3) % 9)), dateKey: '1405/09/16' },
  { id: `g2-${c.id}-${s.id}`, studentId: s.id, classId: c.id, subject: 'ریاضی', kind: 'numeric', value: String(9 + ((i * 5) % 12)), dateKey: '1405/09/19' },
  { id: `g4-${c.id}-${s.id}`, studentId: s.id, classId: c.id, subject: 'قرآن', kind: 'numeric', value: String(14 + ((i * 4) % 7)), dateKey: '1405/09/15' },
  { id: `g5-${c.id}-${s.id}`, studentId: s.id, classId: c.id, subject: 'قرآن', kind: 'numeric', value: String(15 + ((i * 2) % 6)), dateKey: '1405/09/23' },
  { id: `g3-${c.id}-${s.id}`, studentId: s.id, classId: c.id, subject: 'علوم', kind: 'numeric', value: String(11 + ((i * 7) % 10)), dateKey: '1405/09/21' },
]));
const schedule = [0, 1, 2, 3].flatMap((day) => [1, 2, 3, 4].flatMap((period) => classes.map((c) => ({
  id: `sch-${day}-${period}-${c.id}`, day, period,
  subject: ['ریاضی', 'فارسی', 'علوم', 'مطالعات'][period - 1],
  className: c.name, classId: c.id, room: `کلاس ${c.id.slice(-1)}`, teacher: 'مهدی همتی علمدارلو', year: '1405-1406',
}))));
const homework = classes.flatMap((c, ci) => [{
  id: `hw-${ci}`, classId: c.id, subject: 'ریاضی', title: 'تمرین فصل ۴ — صفحهٔ ۵۲ تا ۵۵',
  dueDate: '1405/09/25', done: false, createdAt: '1405/09/20',
}]);
const seed = {
  classes, attendance, grades, schedule, homework,
  academicYears: ['1405-1406'], academicYear: '1405-1406',
  exams: [{ id: 'ex-1', subject: 'ریاضی', className: 'هفتم ۱', date: '1405/09/26', time: '۱۰:۰۰', type: 'کتبی', done: false }],
  meetings: [], events: [], sms: [], documents: [],
  calendarSettings: { workdays: [0, 1, 2, 3, 4, 5], holidays: [] },
  profile: { teacherName: 'مهدی همتی علمدارلو', school: 'دبستان شهید بهشتی', province: 'مازندران', city: 'آمل' },
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 892 }, deviceScaleFactor: 3, locale: 'fa-IR' });
const page = await ctx.newPage();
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
  try { localStorage.setItem('moallemyar.install.dismissed', '1'); } catch {}
}, seed);

// نوشتن اپ (seed و debounce) می‌تواند کاشت ما را بازنویسی کند؛ پس سه‌مرحله‌ای:
// کاشت → بازخوانی برای تأیید → در صورت بازنویسی، کاشت دوباره → بازخوانی صفحه.
async function readClasses(page) {
  return page.evaluate(async () => {
    const db = await new Promise((res) => { const r = indexedDB.open('moallemyar', 1); r.onsuccess = () => res(r.result); });
    const raw = await new Promise((res) => {
      const tx = db.transaction('kv', 'readonly');
      const g = tx.objectStore('kv').get('moallemyar.v1.classes');
      g.onsuccess = () => res(g.result || '[]');
    });
    try { return JSON.parse(raw).map((c) => c.name); } catch { return []; }
  });
}
for (let attempt = 0; attempt < 4; attempt += 1) {
  await page.waitForTimeout(1500);
  await page.evaluate(async (seed) => {
    const db = await new Promise((res) => { const r = indexedDB.open('moallemyar', 1); r.onsuccess = () => res(r.result); });
    await new Promise((res, rej) => {
      const tx = db.transaction('kv', 'readwrite');
      const st = tx.objectStore('kv');
      for (const [k, v] of Object.entries(seed)) st.put(JSON.stringify(v), 'moallemyar.v1.' + k);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
  }, seed);
  await page.waitForTimeout(800);
  const names = await readClasses(page);
  console.log('کاشت تلاش', attempt + 1, '→', JSON.stringify(names));
  if (names.includes('هفتم ۱')) break;
}

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);
console.log('پس از بازخوانی →', JSON.stringify(await readClasses(page)));
// بستن آموزش خوش‌آمد و راهنماها تا نما تمیز باشد
for (let i = 0; i < 4; i += 1) {
  let closed = false;
  for (const label of ['بستن آموزش', 'بعداً', 'رد کردن', 'بستن']) {
    const el = page.getByText(label, { exact: false }).first();
    if (await el.count().catch(() => 0)) { await el.click({ force: true }).catch(() => {}); closed = true; await page.waitForTimeout(500); }
  }
  if (!closed) break;
}

// هر تصویر منتظر «نشانهٔ محتوا»ی همان صفحه می‌ماند تا اسکلت بارگذاری ثبت نشود
const shots = [
  ['01-home', '#/tab/0/Home', 'شروع کارهای امروز'],
  ['02-attendance', '#/tab/2/Attendance', 'ثبت با صدا'],
  ['03-people', '#/tab/1/People', 'دانش‌آموز'],
  ['04-calendar', '#/tab/3/Calendar', 'تقویم آموزشی'],
  ['05-gradebook', '#/tab/3/GradeBook', 'دفتر نمرات'],
  ['06-reports', '#/tab/2/Reports', 'گزارش‌ها'],
];
for (const [name, hash, marker] of shots) {
  await page.goto(BASE + hash, { waitUntil: 'domcontentloaded' });
  const ok = await page.getByText(marker, { exact: false }).first()
    .waitFor({ state: 'visible', timeout: 20000 }).then(() => true).catch(() => false);
  if (!ok) console.log('⚠ محتوای', name, 'دیده نشد؛ انتظار زمانی جایگزین شد');
  await page.waitForTimeout(1200);
  for (const label of ['بستن آموزش', 'بعداً', 'بستن']) {
    const el = page.getByText(label, { exact: false }).first();
    if (await el.count().catch(() => 0)) { await el.click({ force: true }).catch(() => {}); await page.waitForTimeout(400); }
  }
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log('✓', name, '| نشانه:', marker);
}
// دستیار هوشمند: از تب ۳
await page.goto(BASE + '#/tab/3', { waitUntil: 'domcontentloaded' });
await page.getByText('دستیار هوشمند', { exact: false }).first().waitFor({ state: 'visible', timeout: 20000 }).catch(() => {});
await page.waitForTimeout(2500);
await page.screenshot({ path: `${OUT}/07-assistant.png` });
console.log('✓ 07-assistant');
await browser.close();

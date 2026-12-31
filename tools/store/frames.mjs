/**
 * معلم‌یار — ساخت قاب‌های تصویر فروشگاه (۱۰۸۰×۱۹۲۰)
 * تصاویر خام را در قاب فارسی با فونت‌های خود اپ می‌گذارد.
 * اجرا:  node tools/store/frames.mjs
 * ورودی: test-artifacts/store/raw/*.png   خروجی: market/screenshots/*.png
 */
import { chromium } from 'playwright';
import { readdirSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(process.cwd());
const RAW = resolve(ROOT, 'test-artifacts/store/raw');
const OUT = resolve(ROOT, 'market/screenshots');
const FONTS = resolve(ROOT, 'web/fonts');
mkdirSync(OUT, { recursive: true });

/** متن هر قاب: [فایل خام، عنوان، توضیح، نشان] */
const FRAMES = [
  ['01-home', 'همه‌چیزِ کلاس، در یک نگاه', 'حضور، نمره، تکلیف و برنامهٔ امروز؛ بدون کاغذ و بدون سردرگمی', 'صفحهٔ خانه'],
  ['02-attendance', 'حضور و غیاب با صدا', 'نام دانش‌آموز را بگویید؛ حضور همان لحظه ثبت می‌شود', 'حضور و غیاب'],
  ['03-people', 'کلاس‌ها و دانش‌آموزان', 'فهرست کلاس، نمایندهٔ کلاس و ورود گروهی اطلاعات از فایل', 'مدیریت کلاس'],
  ['04-calendar', 'تقویم آموزشی و مناسبت‌ها', 'رویداد، تعطیلی و مناسبت‌های ۳۰ روز آینده کنار هم', 'تقویم'],
  ['05-gradebook', 'دفتر نمرات هوشمند', 'مستمر و پایانی، توصیفی و عددی، با میانگین و نمودار کلاس', 'دفتر نمرات'],
  ['06-reports', 'گزارش‌های آماده برای اولیا', 'عملکرد دانش‌آموز، روند حضور و افت نمره — با یک نگاه', 'گزارش‌ها'],
  ['07-assistant', 'دستیار هوشمند معلم', 'طرح درس، آزمون و کارنامه با هوش مصنوعی؛ بدون هیچ تنظیمی', 'دستیار هوشمند'],
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const css = `
@font-face { font-family: 'Titr'; src: url('${pathToFileURL(resolve(FONTS, 'BTitr.woff2')).href}') format('woff2'); }
@font-face { font-family: 'Vazir'; src: url('${pathToFileURL(resolve(FONTS, 'Vazirmatn.woff2')).href}') format('woff2'); font-weight: 400; }
@font-face { font-family: 'Vazir'; src: url('${pathToFileURL(resolve(FONTS, 'VazirmatnBold.woff2')).href}') format('woff2'); font-weight: 700; }
@font-face { font-family: 'Vazir'; src: url('${pathToFileURL(resolve(FONTS, 'VazirmatnMedium.woff2')).href}') format('woff2'); font-weight: 500; }
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: 1080px; height: 1920px; background: #FAFAF7; }
.frame {
  position: relative; width: 1080px; height: 1920px; overflow: hidden;
  background:
    radial-gradient(1200px 700px at 78% -8%, #E4F2F0 0%, rgba(228,242,240,0) 62%),
    radial-gradient(900px 620px at 8% 104%, #EDF6F5 0%, rgba(237,246,245,0) 60%),
    #FAFAF7;
  font-family: 'Vazir', sans-serif; direction: rtl;
  display: flex; flex-direction: column; align-items: center;
}
.brand { position: absolute; top: 74px; right: 72px; display: flex; align-items: center; gap: 14px; }
.brand .dot { width: 54px; height: 54px; border-radius: 16px; background: #127470; color: #fff;
  display: flex; align-items: center; justify-content: center; font-family: 'Titr'; font-size: 30px; }
.brand span { font-weight: 700; font-size: 30px; color: #127470; letter-spacing: -.2px; }
.badge { position: absolute; top: 78px; left: 72px; padding: 10px 24px; border-radius: 999px;
  background: rgba(18,116,112,.10); color: #0E5C58; font-size: 25px; font-weight: 500; }
.head { position: absolute; top: 188px; right: 72px; left: 72px; text-align: right; }
.head h1 { font-family: 'Titr'; font-size: 68px; line-height: 1.35; color: #10262A; }
.head p { margin-top: 16px; font-size: 33px; line-height: 1.75; color: #4A6466; font-weight: 400; }
.rule { width: 96px; height: 8px; border-radius: 8px; background: #127470; margin-top: 26px; }
.phone { position: absolute; top: 448px; left: 50%; transform: translateX(-50%);
  width: 616px; padding: 12px; border-radius: 64px; background: #10262A;
  box-shadow: 0 34px 70px rgba(16,38,42,.24), 0 8px 18px rgba(16,38,42,.12); }
.phone img { display: block; width: 100%; border-radius: 50px; }
.foot { position: absolute; bottom: 46px; right: 0; left: 0; text-align: center; color: #6B8385; font-size: 26px; }
.foot b { color: #127470; font-weight: 700; }
`;

/** قاب معرفی (۰۰) — بدون اسکرین‌شات، با آیکون اپ و چهار ویژگی */
const HERO_CSS = `
.hero { position: relative; width: 1080px; height: 1920px; overflow: hidden; direction: rtl;
  font-family: 'Vazir', sans-serif; display: flex; flex-direction: column; align-items: center;
  background:
    radial-gradient(900px 620px at 82% -6%, #DFF1EF 0%, rgba(223,241,239,0) 60%),
    radial-gradient(760px 520px at 6% 102%, #EAF5F4 0%, rgba(234,245,244,0) 58%),
    #FAFAF7; }
.hero .icon { margin-top: 178px; width: 252px; height: 252px; border-radius: 72px; overflow: hidden;
  box-shadow: 0 26px 54px rgba(16,38,42,.20); background: #127470; }
.hero .icon img { width: 100%; height: 100%; display: block; }
.hero h1 { margin-top: 40px; font-family: 'Titr'; font-size: 104px; color: #10262A; line-height: 1.2; }
.hero .tag { margin-top: 26px; font-size: 36px; line-height: 1.7; color: #4A6466; text-align: center; max-width: 860px; }
.hero .pills { margin-top: 48px; display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; }
.hero .pill { padding: 14px 30px; border-radius: 999px; background: #fff; border: 2px solid #DCEAE8;
  color: #0E5C58; font-size: 29px; font-weight: 500; box-shadow: 0 6px 16px rgba(16,38,42,.06); }
.hero .cards { margin-top: 68px; width: 900px; display: flex; flex-direction: column; gap: 20px; }
.hero .card { display: flex; align-items: center; gap: 26px; background: #fff; border-radius: 28px;
  padding: 29px 32px; border: 2px solid #E4EFED; box-shadow: 0 10px 26px rgba(16,38,42,.06); }
.hero .card .ic { flex: 0 0 76px; width: 76px; height: 76px; border-radius: 22px; background: #E7F3F1;
  color: #127470; display: flex; align-items: center; justify-content: center; font-family: 'Titr'; font-size: 36px; }
.hero .card b { display: block; font-size: 36px; color: #10262A; font-weight: 700; }
.hero .card span { display: block; margin-top: 8px; font-size: 27px; color: #5A7476; }
.hero .foot { position: absolute; bottom: 74px; text-align: center; color: #6B8385; font-size: 27px; }
.hero .foot b { color: #127470; }
`;

async function makeHero() {
  const icon = resolve(ROOT, 'market/icon-512.png');
  if (!existsSync(icon)) throw new Error('آیکون نیست: ' + icon);
  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>${css}${HERO_CSS}</style></head>
<body><div class="hero">
  <div class="icon"><img src="${pathToFileURL(icon).href}" alt=""></div>
  <h1>معلم‌یار</h1>
  <div class="tag">دستیار هوشمند معلم؛ حضور و غیاب، دفتر نمرات، طرح درس و آزمون — همه در یک برنامه</div>
  <div class="pills">
    <div class="pill">فارسی و راست‌به‌چپ</div>
    <div class="pill">آفلاین</div>
    <div class="pill">بدون تبلیغ</div>
    <div class="pill">ورود فهرست از PDF</div>
  </div>
  <div class="cards">
    <div class="card"><div class="ic">۱</div><div><b>حضور و غیاب با صدا</b><span>نام دانش‌آموز را بگویید، حضور همان لحظه ثبت می‌شود</span></div></div>
    <div class="card"><div class="ic">۲</div><div><b>دفتر نمرات و کارنامه</b><span>مستمر و پایانی، توصیفی و عددی، با میانگین و نمودار</span></div></div>
    <div class="card"><div class="ic">۳</div><div><b>طرح درس و آزمون با هوش مصنوعی</b><span>بدون تنظیم، بدون کلید؛ آمادهٔ استفاده در کلاس</span></div></div>
    <div class="card"><div class="ic">۴</div><div><b>تقویم آموزشی و مناسبت‌ها</b><span>رویداد، تعطیلی و مناسبت‌های پیشِ‌رو در یک نگاه</span></div></div>
  </div>
  <div class="foot">طراحی و توسعه: <b>مهدی همتی علمدارلو</b></div>
</div></body></html>`;
  const tmp = resolve(ROOT, 'test-artifacts/store/.frame-hero.html');
  writeFileSync(tmp, html, 'utf8');
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: resolve(OUT, '00-hero.png'), clip: { x: 0, y: 0, width: 1080, height: 1920 } });
  console.log('✓ market/screenshots/00-hero.png');
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error') console.log('⚠', m.text()); });

await makeHero();

for (const [file, title, sub, badge] of FRAMES) {
  const raw = resolve(RAW, `${file}.png`);
  if (!existsSync(raw)) throw new Error(`تصویر خام نیست: ${raw}`);
  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>${css}</style></head>
<body><div class="frame">
  <div class="brand"><div class="dot">م</div><span>معلم‌یار</span></div>
  <div class="badge">${esc(badge)}</div>
  <div class="head"><h1>${esc(title)}</h1><p>${esc(sub)}</p><div class="rule"></div></div>
  <div class="phone"><img src="${pathToFileURL(raw).href}" alt=""></div>
  <div class="foot">دستیار هوشمند معلم — <b>بدون کاغذ، بدون سردرگمی</b></div>
</div></body></html>`;
  const tmp = resolve(ROOT, `test-artifacts/store/.frame-${file}.html`);
  writeFileSync(tmp, html, 'utf8');
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(320);
  const out = resolve(OUT, `${file}.png`);
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: 1080, height: 1920 } });
  console.log('✓', out.replace(ROOT + '/', ''));
}

await browser.close();
const made = readdirSync(OUT).filter((f) => f.endsWith('.png'));
console.log('ساخته شد:', made.length, 'قاب');

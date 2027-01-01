/**
 * معلم‌یار — قاب‌های تصویر فروشگاه (۱۰۸۰×۱۹۲۰) — سبک «شیشهٔ لایه‌ای»
 * تصاویر خام برنامه داخل کارت‌های شیشه‌ای شفاف روی پس‌زمینهٔ رنگی می‌نشینند.
 * اجرا:  node tools/store/frames.mjs
 * ورودی: test-artifacts/store/raw/*.png   خروجی: market/screenshots/*.png
 */
import { chromium } from 'playwright';
import { readdirSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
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
const font = (f) => pathToFileURL(resolve(FONTS, f)).href;

/* ---------- پایه‌ها: فونت + پس‌زمینهٔ لایه‌ای + شیشه ---------- */
const BASE = `
@font-face { font-family: 'Titr'; src: url('${font('BTitr.woff2')}') format('woff2'); }
@font-face { font-family: 'Vazir'; src: url('${font('Vazirmatn.woff2')}') format('woff2'); font-weight: 400; }
@font-face { font-family: 'Vazir'; src: url('${font('VazirmatnMedium.woff2')}') format('woff2'); font-weight: 500; }
@font-face { font-family: 'Vazir'; src: url('${font('VazirmatnBold.woff2')}') format('woff2'); font-weight: 700; }
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: 1080px; height: 1920px; }
.canvas {
  position: relative; width: 1080px; height: 1920px; overflow: hidden; direction: rtl;
  font-family: 'Vazir', sans-serif; color: #F2FBFA;
  background:
    linear-gradient(160deg, #0A3B3B 0%, #0E5C58 34%, #147A73 62%, #1E958C 100%);
}
/* لایه‌های رنگی پشت شیشه تا بلور دیده شود */
.blob { position: absolute; border-radius: 50%; filter: blur(0px); }
.b1 { width: 720px; height: 720px; top: -230px; right: -190px;
  background: radial-gradient(circle at 35% 35%, rgba(126,232,214,.85), rgba(126,232,214,0) 68%); }
.b2 { width: 860px; height: 860px; top: 560px; left: -330px;
  background: radial-gradient(circle at 50% 50%, rgba(88,183,255,.55), rgba(88,183,255,0) 66%); }
.b3 { width: 900px; height: 900px; bottom: -380px; right: -240px;
  background: radial-gradient(circle at 50% 50%, rgba(255,206,138,.48), rgba(255,206,138,0) 66%); }
.b4 { width: 520px; height: 520px; top: 1180px; right: 250px;
  background: radial-gradient(circle at 50% 50%, rgba(174,255,236,.38), rgba(174,255,236,0) 70%); }
.b5 { width: 380px; height: 380px; top: 120px; left: 120px;
  background: radial-gradient(circle at 50% 50%, rgba(255,255,255,.34), rgba(255,255,255,0) 70%); }
.b6 { width: 460px; height: 460px; top: 300px; right: -120px;
  background: radial-gradient(circle at 50% 50%, rgba(120,255,232,.30), rgba(120,255,232,0) 70%); }
.streak { position: absolute; width: 1400px; height: 210px; left: -160px; transform: rotate(-19deg);
  background: linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.16) 42%, rgba(255,255,255,.05) 70%, rgba(255,255,255,0) 100%);
  filter: blur(26px); }
.s1 { top: 210px; }
.s2 { top: 1240px; transform: rotate(-16deg); opacity: .75; }
.grain { position: absolute; inset: 0; opacity: .07;
  background-image: radial-gradient(rgba(255,255,255,.55) 1px, rgba(255,255,255,0) 1px);
  background-size: 5px 5px; }

/* کارت شیشه‌ای: شفافیت + بلور + خط نور بالا و سایهٔ نرم */
.glass {
  position: absolute; border-radius: 46px;
  background: linear-gradient(155deg, rgba(255,255,255,.24), rgba(255,255,255,.10) 46%, rgba(255,255,255,.16));
  backdrop-filter: blur(26px) saturate(150%);
  -webkit-backdrop-filter: blur(26px) saturate(150%);
  border: 1.5px solid rgba(255,255,255,.42);
  box-shadow:
    0 26px 60px rgba(3,26,26,.42),
    0 3px 0 rgba(255,255,255,.30) inset,
    0 -34px 60px rgba(255,255,255,.10) inset;
}
.glass::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
  background: linear-gradient(180deg, rgba(255,255,255,.26) 0%, rgba(255,255,255,0) 20%); }
.glass > * { position: relative; z-index: 2; }

.brand { position: absolute; top: 66px; right: 68px; display: flex; align-items: center; gap: 13px; z-index: 5; }
.brand .dot { width: 50px; height: 50px; border-radius: 15px; display: flex; align-items: center; justify-content: center;
  font-family: 'Titr'; font-size: 28px; color: #0B3C3A;
  background: linear-gradient(150deg, #FFFFFF, #CFF3EC); box-shadow: 0 8px 18px rgba(3,26,26,.28); }
.brand span { font-weight: 700; font-size: 29px; color: #EAF9F7; text-shadow: 0 2px 10px rgba(3,26,26,.35); }
.badge { position: absolute; top: 72px; left: 68px; z-index: 5; padding: 10px 24px; border-radius: 999px;
  font-size: 24px; font-weight: 500; color: #F2FBFA; letter-spacing: .2px;
  background: rgba(255,255,255,.18); border: 1.5px solid rgba(255,255,255,.40);
  backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); }
`;

/* ---------- قاب‌های اسکرین‌شات: عنوان روی شیشه، گوشی روی شیشه ---------- */
const SHOT_CSS = `
.head { top: 150px; right: 56px; left: 56px; padding: 44px 46px 40px; z-index: 4; }
.head h1 { font-family: 'Titr'; font-size: 60px; line-height: 1.34; color: #FFFFFF; text-shadow: 0 3px 18px rgba(3,26,26,.30); }
.head p { margin-top: 14px; font-size: 30px; line-height: 1.7; color: #DDF1EE; font-weight: 400; }
.head .rule { margin-top: 24px; width: 92px; height: 7px; border-radius: 8px;
  background: linear-gradient(90deg, #FFFFFF, rgba(255,255,255,.25)); }
.shelf { top: 474px; right: 84px; left: 84px; height: 1234px; z-index: 3;
  display: flex; align-items: center; justify-content: center; padding: 24px; }
.shelf .inner { position: relative; width: 546px; border-radius: 40px; overflow: hidden;
  box-shadow: 0 28px 54px rgba(3,26,26,.45), 0 0 0 1px rgba(255,255,255,.30); }
.shelf .inner img { display: block; width: 100%; }
.shelf .sheen { position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: 1;
  background: linear-gradient(205deg, rgba(255,255,255,.20) 0%, rgba(255,255,255,0) 30%); }
.foot { bottom: 74px; right: 150px; left: 150px; padding: 20px 26px; border-radius: 999px; z-index: 4;
  display: flex; align-items: center; justify-content: center; gap: 12px;
  font-size: 25px; color: #E9F7F5; }
.foot b { color: #FFFFFF; font-weight: 700; }
.foot i { width: 7px; height: 7px; border-radius: 50%; background: rgba(255,255,255,.75); }
`;

/* ---------- قاب معرفی ---------- */
const HERO_CSS = `
.hero-icon { position: absolute; top: 178px; left: 50%; transform: translateX(-50%);
  width: 236px; height: 236px; border-radius: 66px; overflow: hidden; z-index: 4;
  box-shadow: 0 30px 60px rgba(3,26,26,.45), 0 0 0 1.5px rgba(255,255,255,.42);
  background: #127470; }
.hero-icon img { width: 100%; height: 100%; display: block; }
.hero-title { position: absolute; top: 452px; left: 56px; right: 56px; text-align: center; z-index: 4; }
.hero-title h1 { font-family: 'Titr'; font-size: 104px; color: #FFFFFF; line-height: 1.2; text-shadow: 0 4px 22px rgba(3,26,26,.34); }
.hero-title p { margin: 18px auto 0; max-width: 860px; font-size: 33px; line-height: 1.7; color: #DDF1EE; }
.pills { position: absolute; top: 752px; left: 0; right: 0; display: flex; flex-wrap: wrap; justify-content: center;
  gap: 14px; z-index: 4; }
.pill { padding: 13px 28px; border-radius: 999px; font-size: 26px; font-weight: 500; color: #F4FCFB;
  background: rgba(255,255,255,.16); border: 1.5px solid rgba(255,255,255,.40);
  backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
  box-shadow: 0 10px 24px rgba(3,26,26,.20); }
.cards { position: absolute; top: 890px; left: 92px; right: 92px; display: flex; flex-direction: column; gap: 22px; z-index: 4; }
.card { position: relative; display: flex; align-items: center; gap: 24px; padding: 26px 30px; border-radius: 34px;
  background: linear-gradient(150deg, rgba(255,255,255,.26), rgba(255,255,255,.10));
  backdrop-filter: blur(24px) saturate(150%); -webkit-backdrop-filter: blur(24px) saturate(150%);
  border: 1.5px solid rgba(255,255,255,.40); box-shadow: 0 20px 44px rgba(3,26,26,.30), 0 2px 0 rgba(255,255,255,.28) inset; }
.card .ic { flex: 0 0 68px; width: 68px; height: 68px; border-radius: 21px; display: flex; align-items: center; justify-content: center;
  font-family: 'Titr'; font-size: 33px; color: #0A3B3B;
  background: linear-gradient(150deg, #FFFFFF, #D3F1EA); box-shadow: 0 8px 18px rgba(3,26,26,.22); }
.card b { display: block; font-size: 33px; font-weight: 700; color: #FFFFFF; }
.card span { display: block; margin-top: 6px; font-size: 25px; color: #D9EFEC; }
.hero-foot { position: absolute; bottom: 86px; left: 0; right: 0; text-align: center; font-size: 26px; color: #D3EBE8; z-index: 4; }
.hero-foot b { color: #FFFFFF; }
`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error') console.log('⚠', m.text()); });

const shoot = async (html, file) => {
  const tmp = resolve(ROOT, `test-artifacts/store/.frame-${file}.html`);
  writeFileSync(tmp, html, 'utf8');
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(340);
  await page.screenshot({ path: resolve(OUT, `${file}.png`), clip: { x: 0, y: 0, width: 1080, height: 1920 } });
  console.log('✓ market/screenshots/' + file + '.png →', html.length, 'بایت HTML');
};

/* ---------- ۱) قاب معرفی ---------- */
async function makeHero() {
  const icon = resolve(ROOT, 'market/icon-512.png');
  if (!existsSync(icon)) throw new Error('آیکون نیست: ' + icon);
  const cards = [
    ['۱', 'حضور و غیاب با صدا', 'نام دانش‌آموز را بگویید، حضور همان لحظه ثبت می‌شود'],
    ['۲', 'دفتر نمرات و کارنامه', 'مستمر و پایانی، توصیفی و عددی، با میانگین و نمودار'],
    ['۳', 'طرح درس و آزمون با هوش مصنوعی', 'بدون تنظیم، بدون کلید؛ آمادهٔ استفاده در کلاس'],
    ['۴', 'تقویم آموزشی و مناسبت‌ها', 'رویداد، تعطیلی و مناسبت‌های پیشِ‌رو در یک نگاه'],
  ].map(([n, t, s]) => `<div class="card"><div class="ic">${n}</div><div><b>${esc(t)}</b><span>${esc(s)}</span></div></div>`).join('');

  await shoot(`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>${BASE}${HERO_CSS}</style></head>
<body><div class="canvas">
  <div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div><div class="blob b4"></div><div class="blob b5"></div><div class="blob b6"></div><div class="streak s1"></div><div class="streak s2"></div><div class="grain"></div>
  <div class="hero-icon"><img src="${pathToFileURL(icon).href}" alt=""></div>
  <div class="hero-title">
    <h1>معلم‌یار</h1>
    <p>دستیار هوشمند معلم؛ حضور و غیاب، دفتر نمرات، طرح درس و آزمون — همه در یک برنامه</p>
  </div>
  <div class="pills">
    <div class="pill">فارسی و راست‌به‌چپ</div>
    <div class="pill">آفلاین</div>
    <div class="pill">بدون تبلیغ</div>
    <div class="pill">ورود فهرست از PDF</div>
  </div>
  <div class="cards">${cards}</div>
  <div class="hero-foot">طراحی و توسعه: <b>مهدی همتی علمدارلو</b></div>
</div></body></html>`, '00-hero');
}

/* ---------- ۲) قاب‌های اسکرین‌شات ---------- */
async function makeShots() {
  for (const [file, title, sub, badge] of FRAMES) {
    const raw = resolve(RAW, `${file}.png`);
    if (!existsSync(raw)) throw new Error(`تصویر خام نیست: ${raw}`);
    await shoot(`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>${BASE}${SHOT_CSS}</style></head>
<body><div class="canvas">
  <div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div><div class="blob b4"></div><div class="blob b5"></div><div class="blob b6"></div><div class="streak s1"></div><div class="streak s2"></div><div class="grain"></div>
  <div class="brand"><div class="dot">م</div><span>معلم‌یار</span></div>
  <div class="badge">${esc(badge)}</div>
  <div class="glass head">
    <h1>${esc(title)}</h1>
    <p>${esc(sub)}</p>
    <div class="rule"></div>
  </div>
  <div class="glass shelf"><div class="inner"><img src="${pathToFileURL(raw).href}" alt=""><div class="sheen"></div></div></div>
  <div class="glass foot">دستیار هوشمند معلم <i></i> <b>بدون کاغذ، بدون سردرگمی</b></div>
</div></body></html>`, file);
  }
}

await makeHero();
await makeShots();
await browser.close();
const made = readdirSync(OUT).filter((f) => f.endsWith('.png'));
console.log('ساخته شد:', made.length, 'قاب');

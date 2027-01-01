/**
 * معلم‌یار — بازرسی طراحی با ۴ فیلتر
 *   ۱) سلیقه (Taste)        → اندازه‌گیری «حس بصری»: ریتم فاصله‌ها، مقیاس تیترها، یکسانی گوشه‌ها/سایه‌ها
 *   ۲) استاندارد (Guidelines)→ WCAG AA (کنتراست ۴٫۵/۳)، حداقل اندازهٔ هدف لمسی ۴۴/۴۸، سرریز افقی، فونت
 *   ۳) شناخت برند (Awesome) → شمارش «سیگنال‌های برندی»: کنش اصلی یکتا، سلسله‌مراتب، حالت خالی، برچسب‌گذاری
 *   ۴) Playwright           → همین اسکریپت اجرا و آزمون نهایی است
 *
 * اجرا:  node tools/e2e/design-audit.mjs            (سرور محلی روی 4173)
 *        BASE=https://moallemyar-three.vercel.app/ node tools/e2e/design-audit.mjs
 * خروجی: test-artifacts/audit/report.json  +  screenshots/*
 */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const OUT = 'test-artifacts/audit';

const ROUTES = [
  ['home', 'تب خانه', '#/tab/0'],
  ['class', 'کلاس من', '#/tab/1'],
  ['tools', 'ابزارها', '#/tab/2'],
  ['ai', 'دستیار', '#/tab/3'],
  ['more', 'بیشتر', '#/tab/4'],
  ['attendance', 'حضور و غیاب', '#/tab/1/Attendance'],
  ['gradebook', 'دفتر نمرات', '#/tab/1/GradeBook'],
  ['homework', 'تکالیف', '#/tab/1/Homework'],
  ['lessonplans', 'طرح درس', '#/tab/2/LessonPlans'],
  ['exambuilder', 'آزمون‌ساز', '#/tab/2/ExamBuilder'],
  ['exams', 'برنامه امتحانی', '#/tab/2/Exams'],
  ['schedule', 'برنامه هفتگی', '#/tab/1/TeacherSchedule'],
  ['calendar', 'تقویم', '#/tab/1/Calendar'],
  ['planner', 'برنامه‌ریزی', '#/tab/1/Planner'],
  ['library', 'کتابخانه', '#/tab/2/Library'],
  ['parentcomm', 'ارتباط با والدین', '#/tab/2/ParentComm'],
  ['sms', 'پیامک', '#/tab/2/Sms'],
  ['meetings', 'جلسات', '#/tab/1/Meetings'],
  ['people', 'افراد', '#/tab/1/People'],
  ['reports', 'گزارش‌ها', '#/tab/2/Reports'],
  ['profile', 'پروفایل', '#/tab/4/Profile'],
  ['growth', 'رشد حرفه‌ای', '#/tab/4/Growth'],
  ['settings', 'تنظیمات', '#/tab/4/Settings'],
  ['about', 'درباره', '#/tab/4/About'],
];
// پوشش تم تیره: صفحه‌هایی که بیشترین «متن روی سطح رنگی» را دارند
const DARK_ROUTES = ['home', 'class', 'tools', 'ai', 'settings', 'people', 'profile', 'reports', 'exams', 'library', 'planner', 'attendance', 'growth'];

const HARNESS = () => {
  const rgb = (s) => {
    const m = (s || '').match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[,/ ]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = [r, g, b].map((c) => {
      const v = c / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };
  // پس‌زمینه‌های ممکن یک عنصر:
  //  الف) رنگ‌های مات و توقف‌های گرادیانِ نیاکان
  //  ب) لایه‌های «پوشاننده» که خواهر/برادر نیاکان‌اند (گرادیان هدر دقیقاً همین‌طور رندر می‌شود:
  //     عنوان روی لایهٔ گرادیان شناور است، نه داخل آن) — بدون این، کنتراستِ سفید روی هدر
  //     اشتباهاً ۱٫۰۵ گزارش می‌شد.
  const bgColors = (el) => {
    const out = [];
    const box = el.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    // خروجی: true اگر این لایه پس‌زمینهٔ واقعی باشد (مات یا گرادیان)
    const read = (styles, sink) => {
      const img = styles.backgroundImage || '';
      if (img.includes('gradient')) {
        const stops = (img.match(/rgba?\([^)]+\)/g) || []).map((c) => rgb(c)).filter((v) => v && v.a >= 0.85);
        if (stops.length) { sink.push(...stops); return true; }
      }
      const c = rgb(styles.backgroundColor);
      if (c && c.a >= 0.85) { sink.push(c); return true; }
      return false;
    };
    let node = el;
    let childOnPath = el;
    while (node && node !== document.documentElement) {
      // نزدیک‌ترین لایهٔ مات/گرادیان «بالاتر از» همین عنصر، پس‌زمینهٔ واقعی است؛
      // بعد از آن دیگر نباید بالاتر رفت (وگرنه پس‌زمینهٔ صفحه جای گرادیان هدر می‌نشیند).
      // نخست لایه‌های پوشانندهٔ خواهر (نشانگر بخش‌بندی‌شده، لایهٔ گرادیان هدر …)
      let found = false;
      if (node !== el) {
        for (const sib of Array.from(node.children)) {
          if (sib === childOnPath) continue;
          const r = sib.getBoundingClientRect();
          if (r.width < 4 || r.height < 4) continue;
          if (!(r.left - 1 <= cx && cx <= r.right + 1 && r.top - 1 <= cy && cy <= r.bottom + 1)) continue;
          if (read(getComputedStyle(sib), out)) { found = true; break; }
        }
      }
      if (found) break;
      if (read(getComputedStyle(node), out)) break;
      childOnPath = node;
      node = node.parentElement;
    }
    if (!out.length) {
      const body = rgb(getComputedStyle(document.body).backgroundColor);
      out.push(body && body.a >= 0.85 ? body : { r: 255, g: 255, b: 255, a: 1 });
    }
    return out;
  };
  const over = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1,
  });
  const worstRatio = (fg, bgs) => Math.min(...bgs.map((bg) => ratio(over(fg, bg), bg)));

  const visible = (el) => {
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) < 0.15) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > -50 && r.top < innerHeight + 600;
  };
  const path = (el) => {
    const bits = [];
    let n = el;
    for (let i = 0; i < 4 && n && n !== document.body; i += 1) {
      const label = n.getAttribute('aria-label') || (n.id ? `#${n.id}` : '');
      bits.unshift(`${n.tagName.toLowerCase()}${label ? `[${label.slice(0, 24)}]` : ''}`);
      n = n.parentElement;
    }
    return bits.join('>');
  };

  const textNodes = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const txt = (node.textContent || '').trim();
    if (txt.length < 2) continue;
    const el = node.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const st = getComputedStyle(el);
    const size = parseFloat(st.fontSize);
    const weight = Number(st.fontWeight) || 400;
    const color = rgb(st.color);
    if (!color) continue;
    const r = worstRatio(color, bgColors(el));
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const need = large ? 3 : 4.5;
    if (r < need - 0.02) {
      textNodes.push({ text: txt.slice(0, 40), path: path(el), size: +size.toFixed(1), weight, ratio: +r.toFixed(2), need, color: st.color });
    }
  }

  const targets = [];
  document.querySelectorAll('button,[role="button"],a,[tabindex="0"],[role="tab"],[role="link"]').forEach((el) => {
    if (!visible(el)) return;
    const r = el.getBoundingClientRect();
    if (r.height < 40 || r.width < 40) {
      targets.push({ path: path(el), w: Math.round(r.width), h: Math.round(r.height), label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30) });
    }
  });

  const radii = new Set();
  const shadows = new Set();
  const paddings = new Set();
  const sizes = new Set();
  const fonts = new Set();
  let cards = 0;
  document.querySelectorAll('div').forEach((el) => {
    const st = getComputedStyle(el);
    if (st.display === 'none') return;
    if (el.children.length === 0 && (el.textContent || '').trim().length > 1) fonts.add(st.fontFamily.split(',')[0].trim());
    if (st.borderRadius && st.borderRadius !== '0px') {
      // دایره‌ها (شعاع = نیمی از ضلع) از مقیاس گوشه‌ها بیرون‌اند
      const r = parseFloat(st.borderRadius);
      const rect = el.getBoundingClientRect();
      const circle = Number.isFinite(r) && Math.abs(rect.width - 2 * r) <= 2 && Math.abs(rect.height - 2 * r) <= 2;
      if (!circle) radii.add(st.borderRadius);
    }
    if (st.boxShadow && st.boxShadow !== 'none') { shadows.add(st.boxShadow); cards += 1; }
    if (st.padding && st.padding !== '0px') paddings.add(st.padding);
    if (st.fontSize) sizes.add(Math.round(parseFloat(st.fontSize)));
  });

  const truncatedTabs = [];
  document.querySelectorAll('[role="tab"]').forEach((el) => {
    const label = el.querySelector('div[dir], span');
    if (!label) return;
    if (label.scrollWidth > label.clientWidth + 1) truncatedTabs.push((label.textContent || '').trim().slice(0, 24));
  });

  return {
    truncatedTabs,
    tinyTargets: targets.filter((t) => t.h < 24 || t.w < 24).length,
    overflowX: document.documentElement.scrollWidth - innerWidth,
    scrollH: document.documentElement.scrollHeight,
    lowContrast: textNodes.slice(0, 40),
    lowContrastCount: textNodes.length,
    smallTargets: targets.slice(0, 30),
    smallTargetsCount: targets.length,
    distinctRadii: [...radii],
    distinctShadows: shadows.size,
    distinctPaddings: [...paddings].slice(0, 40),
    fontSizeScale: [...sizes].sort((a, b) => a - b),
    fonts: [...fonts],
  };
};

await mkdir(`${OUT}/shots`, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 892 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message.slice(0, 120)));
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 120)); });

const report = { base: BASE, at: new Date().toISOString(), routes: {} };

async function prep(theme) {
  await page.addInitScript((t) => {
    try {
      localStorage.setItem('moallemyar.tour.v1', JSON.stringify({ done: true }));
      if (t === "dark") localStorage.setItem("moallemyar.theme.v1", JSON.stringify("dark"));
      else localStorage.setItem("moallemyar.theme.v1", JSON.stringify("light"));
    } catch {}
  }, theme);
}

for (const theme of ['light', 'dark']) {
  const list = theme === 'light' ? ROUTES : ROUTES.filter(([k]) => DARK_ROUTES.includes(k));
  for (const [key, name, hash] of list) {
    const c = await browser.newContext({ viewport: { width: 412, height: 892 }, deviceScaleFactor: 2 });
    await c.addInitScript((t) => {
      try {
        localStorage.setItem('moallemyar.tour.v1', JSON.stringify({ done: true }));
        localStorage.setItem("moallemyar.theme.v1", JSON.stringify(t));
      } catch {}
    }, theme);
    const p = await c.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 120)));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)); });
    await p.goto(BASE + hash, { waitUntil: 'networkidle' });
    await p.waitForTimeout(1200);
    for (const lbl of ['دیگر نشان نده', 'بعداً']) {
      const el = p.locator(`text="${lbl}"`).first();
      if (await el.count().catch(() => 0)) { try { await el.click({ timeout: 600 }); await p.waitForTimeout(200); } catch {} }
    }
    const banner = p.locator('[aria-label="بستن"]').first();
    if (await banner.count().catch(() => 0)) { try { await banner.click({ timeout: 600, force: true }); await p.waitForTimeout(150); } catch {} }

    const data = await p.evaluate(HARNESS);
    const file = `${OUT}/shots/${theme}-${key}.png`;
    await p.screenshot({ path: file, fullPage: false });
    report.routes[`${theme}:${key}`] = { name, hash, file, errors: errs.filter((e) => !/DevTools|favicon/.test(e)), ...data };
    await c.close();
  }
}

// ---- پاس دوم: گوشی باریک واقعی (۳۷۵×۸۱۲) ----
// کار ۶۶ — گیت پیش‌تر فقط ۴۱۲px را می‌سنجید؛ صفحه‌هایی که در ۳۷۵px می‌شکنند از چشم گیت
// دور می‌ماندند. این پاس فقط دو سنجهٔ حیاتی را می‌سنجد: سرریز افقی و هدف لمسی < ۲۴px.
const NARROW = { width: 375, height: 812 };
const NARROW_ROUTES = [
  ['home', 'تب خانه', '#/tab/0'],
  ['class', 'کلاس من', '#/tab/1'],
  ['tools', 'ابزارها', '#/tab/2'],
  ['ai', 'دستیار', '#/tab/3'],
  ['more', 'بیشتر', '#/tab/4'],
  ['attendance', 'حضور و غیاب', '#/tab/1/Attendance'],
  ['gradebook', 'دفتر نمرات', '#/tab/1/GradeBook'],
  ['reports', 'گزارش‌ها', '#/tab/2/Reports'],
  ['calendar', 'تقویم', '#/tab/1/Calendar'],
  ['settings', 'تنظیمات', '#/tab/4/Settings'],
  ['about', 'درباره', '#/tab/4/About'],
  ['people', 'افراد', '#/tab/1/People'],
];
report.narrow = {};
for (const [key, name, hash] of NARROW_ROUTES) {
  const c = await browser.newContext({ viewport: NARROW, deviceScaleFactor: 2 });
  await c.addInitScript(() => {
    try {
      localStorage.setItem('moallemyar.tour.v1', JSON.stringify({ done: true }));
      localStorage.setItem('moallemyar.theme.v1', JSON.stringify('light'));
    } catch {}
  });
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 120)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)); });
  await p.goto(BASE + hash, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  for (const lbl of ['دیگر نشان نده', 'بعداً']) {
    const el = p.locator(`text="${lbl}"`).first();
    if (await el.count().catch(() => 0)) { try { await el.click({ timeout: 600 }); await p.waitForTimeout(150); } catch {} }
  }
  const data = await p.evaluate(HARNESS);
  report.narrow[`narrow:${key}`] = {
    name, hash, errors: errs.filter((e) => !/DevTools|favicon/.test(e)),
    overflowX: data.overflowX, tinyTargets: data.tinyTargets,
    smallTargetsCount: data.smallTargetsCount, smallTargetsTop: data.smallTargets.slice(0, 6),
  };
  await c.close();
}

// تور آموزش: هدف‌های لمسی شیت راهنما در ۳۷۵px (این شیت در پاس‌های بالا بسته می‌شود)
{
  const c = await browser.newContext({ viewport: NARROW, deviceScaleFactor: 2 });
  const p = await c.newPage();
  await p.goto(BASE + '#/tab/0', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1600);
  const d = await p.evaluate(HARNESS);
  report.narrow['narrow:tour'] = {
    name: 'تور آموزش', hash: '#/tab/0', errors: [],
    overflowX: d.overflowX, tinyTargets: d.tinyTargets,
    smallTargetsCount: d.smallTargetsCount, smallTargetsTop: d.smallTargets.slice(0, 8),
  };
  await c.close();
}

await browser.close();

// ---- سنجه‌های پاس ۳۷۵px ----
const rows = Object.entries(report.routes);
const agg = {
  routes: rows.length,
  withErrors: rows.filter(([, r]) => r.errors.length).map(([k, r]) => ({ k, e: r.errors })),
  overflow: rows.filter(([, r]) => r.overflowX > 0).map(([k, r]) => ({ k, px: r.overflowX })),
  totalLowContrast: rows.reduce((s, [, r]) => s + r.lowContrastCount, 0),
  totalSmallTargets: rows.reduce((s, [, r]) => s + r.smallTargetsCount, 0),
  radii: [...new Set(rows.flatMap(([, r]) => r.distinctRadii))],
  paddings: [...new Set(rows.flatMap(([, r]) => r.distinctPaddings))],
  fonts: [...new Set(rows.flatMap(([, r]) => r.fonts))],
  fontSizes: [...new Set(rows.flatMap(([, r]) => r.fontSizeScale))].sort((a, b) => a - b),
  shadowsMax: Math.max(...rows.map(([, r]) => r.distinctShadows)),
  lowContrastTop: rows
    .flatMap(([k, r]) => r.lowContrast.map((x) => ({ route: k, ...x })))
    .sort((a, b) => a.ratio - b.ratio)
    .slice(0, 25),
  smallTargetsTop: rows
    .flatMap(([k, r]) => r.smallTargets.map((x) => ({ route: k, ...x })))
    .sort((a, b) => a.h - b.h)
    .slice(0, 25),
};
report.summary = agg;
await writeFile(`${OUT}/report.json`, JSON.stringify(report, null, 1), 'utf8');

console.log(`مسیرهای بازرسی‌شده: ${agg.routes}`);
console.log(`خطای کنسول: ${agg.withErrors.length ? JSON.stringify(agg.withErrors) : 'هیچ ✅'}`);
console.log(`سرریز افقی: ${agg.overflow.length ? JSON.stringify(agg.overflow) : 'هیچ ✅'}`);
console.log(`متن کم‌کنتراست: ${agg.totalLowContrast} · هدف لمسی کوچک: ${agg.totalSmallTargets}`);
console.log(`شعاع گوشه‌ها (${agg.radii.length}): ${agg.radii.join(' · ')}`);
console.log(`مقیاس اندازهٔ فونت: ${agg.fontSizes.join(' · ')}`);
console.log(`فونت‌ها: ${agg.fonts.join(' · ')}`);
console.log(`حداکثر سایهٔ متمایز در یک صفحه: ${agg.shadowsMax}`);
console.log('پایین‌ترین کنتراست‌ها:');
for (const x of agg.lowContrastTop.slice(0, 12)) console.log(`  ${x.ratio} (<${x.need}) ${x.size}px «${x.text}» @ ${x.route} ${x.path}`);
console.log('کوچک‌ترین هدف‌های لمسی:');
for (const x of agg.smallTargetsTop.slice(0, 12)) console.log(`  ${x.w}×${x.h} «${x.label}» @ ${x.route} ${x.path}`);

// ---- سنجه‌های پاس ۳۷۵px ----
const narrowRows = Object.entries(report.narrow || {});
const narrowOverflow = narrowRows.filter(([, r]) => r.overflowX > 0);
const narrowTiny = narrowRows.reduce((sum, [, r]) => sum + (r.tinyTargets || 0), 0);
const narrowErrors = narrowRows.filter(([, r]) => r.errors.length);
console.log(`\n— عرض ۳۷۵px (${narrowRows.length} مسیر) —`);
console.log(`سرریز افقی: ${narrowOverflow.length ? narrowOverflow.map(([k, r]) => `${k}:${r.overflowX}px`).join(' · ') : 'هیچ ✅'}`);
console.log(`هدف لمسی زیر ۲۴px: ${narrowTiny} · خطای کنسول: ${narrowErrors.length || 'هیچ'}`);


// ---- گیت کیفیت (اجرا با --gate) ----
// کار ۵۵ — مقیاس شعاع سامانهٔ طراحی: ۴/۸/۱۲/۱۶/۲۰/۲۴/۲۸ + pill
const ALLOWED_RADII = new Set(['4px','8px','12px','16px','20px','24px','28px','999px','50%']);
const ALLOWED_FONTS = new Set(['Vazirmatn', 'VazirmatnMedium', 'VazirmatnBold', 'BTitr', 'BNazanin', 'Lalezar', 'ionicons', 'Ionicons']);
const problems = [];
if (agg.withErrors.length) problems.push(`خطای کنسول در ${agg.withErrors.length} مسیر`);
if (agg.overflow.length) problems.push(`سرریز افقی در ${agg.overflow.length} مسیر`);
const truncated = rows.filter(([, r]) => (r.truncatedTabs || []).length);
if (truncated.length) problems.push(`برچسب تب بریده‌شده در ${truncated.length} مسیر`);
const tiny = rows.reduce((sum, [, r]) => sum + (r.tinyTargets || 0), 0);
if (tiny > 0) problems.push(`${tiny} هدف لمسی کوچک‌تر از ۲۴px (حداقل WCAG 2.5.8)`);
const badRadii = agg.radii.filter((r) => {
  if (ALLOWED_RADII.has(r)) return false;
  // چندمقداری (گوشه‌های تک‌طرفه) و دایره‌های کوچک/بزرگ مجازند
  if (r.trim().includes(' ')) return false;
  const px = parseFloat(r);
  if (!Number.isFinite(px)) return true;
  return px > 9 && px < 30;   // فقط شعاع‌های میانی باید از مقیاس باشند
});
if (badRadii.length) problems.push(`شعاع گوشهٔ خارج از مقیاس: ${badRadii.join(', ')}`);
const badFonts = agg.fonts.filter((f) => !ALLOWED_FONTS.has(f.replace(/"/g, '')));
if (badFonts.length) problems.push(`فونت خارج از خانوادهٔ برند: ${badFonts.join(', ')}`);
const severe = agg.lowContrastTop.filter((x) => x.ratio < 4.5);
if (severe.length) problems.push(`${agg.totalLowContrast} متن زیر کنتراست AA`);
// کار ۶۶ — گیت عرض ۳۷۵px: سرریز افقی و هدف لمسی زیر ۲۴px (WCAG 2.5.8) ممنوع
if (narrowOverflow.length) problems.push(`سرریز افقی در عرض ۳۷۵px: ${narrowOverflow.map(([k, r]) => `${k} (${r.overflowX}px)`).join(', ')}`);
if (!narrowRows.length) problems.push('پاس ۳۷۵px اجرا نشد');
if (narrowTiny > 0) problems.push(`${narrowTiny} هدف لمسی زیر ۲۴px در عرض ۳۷۵px`);
if (narrowErrors.length) problems.push(`خطای کنسول در عرض ۳۷۵px: ${narrowErrors.map(([k]) => k).join(', ')}`);

console.log('\n— گیت —');
if (!problems.length) console.log('✅ همهٔ سنجه‌ها در محدودهٔ استاندارد است.');
else problems.forEach((p) => console.log('⚠️ ' + p));
if (process.argv.includes('--gate') && problems.length) process.exit(1);

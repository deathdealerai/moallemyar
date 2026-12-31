/**
 * آزمون هندسی اینفوگرافیک (کار ۵۹) — سرریز متن از کادر و فونت برند
 * اجرا: node tools/e2e/infographic-bbox.mjs
 *
 * چرا این آزمون: تنها ایراد بصری‌ای که هیچ آزمونی نداشت، «بیرون‌زدن متن از
 * کادر» بود. اینجا همان خروجی واقعی در مرورگر با فونت‌های BTitr/BNazanin
 * رندر می‌شود و bbox هر متن با جعبهٔ مجازش سنجیده می‌شود.
 */
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';

import { fileURLToPath } from 'node:url';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = mkdtempSync(join(tmpdir(), 'info-bbox-'));

// ۱) تولید SVG با محتوای واقعیِ دراز (بدترین حالت)
const genPath = join(dir, 'gen.ts');
writeFileSync(
  genPath,
  `import { buildInfographicSvg } from '${ROOT}/lib/teacher/infographic';
const data = {
  title: 'چرخهٔ آب در طبیعت و نقش آن در زندگی روزمرهٔ ما',
  subtitle: 'علوم تجربی · پایهٔ ششم دبستان · فصل آب و هوا — خلاصهٔ تصویری برای مرور سریع در کلاس',
  footer: 'جمع‌بندی: آب هیچ‌گاه از بین نمی‌رود؛ فقط شکل و جای آن عوض می‌شود — آمادهٔ مرور در کلاس',
  source: 'ai',
  items: [
    { title: 'تبخیر آب از سطح دریاها و دریاچه‌ها', detail: 'خورشید سطح آب را گرم می‌کند و مولکول‌های آب با گرفتن انرژی به بخار آب تبدیل می‌شوند و به آسمان می‌روند.' },
    { title: 'میعان و تشکیل ابرها', detail: 'بخار آب در ارتفاعات سرد می‌شود، به قطره‌های بسیار ریز تبدیل می‌شود و ابرها را می‌سازد.' },
    { title: 'بارش باران و برف', detail: 'قطره‌های آب در ابر به هم می‌پیوندند، سنگین می‌شوند و به‌صورت باران یا برف به زمین برمی‌گردند.' },
    { title: 'جمع‌آوری آب در رودها و دریاها', detail: 'بخشی از آب باران در زمین فرو می‌رود و بخشی در رودها جمع می‌شود و دوباره به دریا می‌رسد.' },
    { title: 'نقش گیاهان و جنگل‌ها', detail: 'ریشهٔ گیاهان آب را نگه می‌دارد و برگ‌ها با تعرق، بخار آب را به هوا برمی‌گردانند.' },
    { title: 'اثر انسان بر چرخهٔ آب', detail: 'ساختن سد، خشک‌کردن تالاب‌ها و آلودگی آب، چرخهٔ طبیعی را کند و ناهموار می‌کند.' },
    { title: 'صرفه‌جویی در خانه', detail: 'بستن شیر آب هنگام مسواک زدن و تعمیر شیرهای چکه‌کن هر روز ده‌ها لیتر آب را نجات می‌دهد.' },
    { title: 'اندازه‌گیری بارش در کلاس', detail: 'با یک ظرف مدرج ساده می‌توان بارش ماهانهٔ شهر را ثبت کرد و نمودار آن را در کلاس کشید.' },
    { title: 'آزمایش کوچک تبخیر', detail: 'دو بشقاب آب را یکی در آفتاب و یکی در سایه بگذارید و پس از یک روز تفاوت سطح آب را مقایسه کنید.' },
    { title: 'واژه‌های کلیدی درس', detail: 'تبخیر، میعان، بارش، جمع‌آوری، تعرق و نفوذ — هر شش واژه را روی تخته بنویسید و با هم مرور کنید.' },
    { title: 'پرسش پایانی برای دانش‌آموزان', detail: 'اگر خورشید چند روز نتابد، سرعت تبخیر چه تغییری می‌کند؟ پاسخ خود را با دلیل بنویسید.' },
    { title: 'منبع و نکتهٔ دبیر', detail: 'این خلاصه بر پایهٔ کتاب علوم ششم تنظیم شده است؛ هر عدد و اندازه را با کتاب رسمی تطبیق دهید.' },
  ],
};
process.stdout.write(buildInfographicSvg(data as any));
`,
);
const bundle = join(dir, 'gen.cjs');
execFileSync(process.platform === 'win32' ? join(ROOT, 'node_modules/.bin/esbuild.cmd') : join(ROOT, 'node_modules/.bin/esbuild'), [genPath, '--bundle', '--platform=node', '--format=cjs', `--outfile=${bundle}`, '--log-level=error'], { stdio: 'inherit' });
const svg = execFileSync('node', [bundle], { encoding: 'utf8' });
writeFileSync(join(dir, 'info.svg'), svg);

// ۲) رندر با فونت‌های واقعی برند
const b64 = (p) => readFileSync(p).toString('base64');
const titr = b64(`${ROOT}/assets/fonts/borna-rayaneh/BTITRBD.ttf`);
const nazanin = b64(`${ROOT}/assets/fonts/borna-rayaneh/BNAZANIN.ttf`);
const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<style>
@font-face{font-family:'BTitr';src:url(data:font/ttf;base64,${titr}) format('truetype');font-display:block}
@font-face{font-family:'BNazanin';src:url(data:font/ttf;base64,${nazanin}) format('truetype');font-display:block}
html,body{margin:0;padding:0;background:#fff}
svg{display:block;width:900px;height:auto}
</style></head><body>${svg}</body></html>`;
writeFileSync(join(dir, 'page.html'), html);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 1400 } });
await page.goto('file://' + join(dir, 'page.html'));
await page.evaluate(() => document.fonts.ready.then(() => true));
await page.waitForTimeout(400);

const result = await page.evaluate(() => {
  const svgEl = document.querySelector('svg');
  const rootBox = svgEl.getBBox();
  const width = Number(svgEl.getAttribute('width'));
  const texts = [...svgEl.querySelectorAll('text')].map((t) => {
    const b = t.getBBox();
    return {
      text: (t.textContent || '').slice(0, 34),
      x0: +b.x.toFixed(1),
      x1: +(b.x + b.width).toFixed(1),
      y: +b.y.toFixed(1),
      y1: +(b.y + b.height).toFixed(1),
      size: Number(t.getAttribute('font-size')),
      family: t.getAttribute('font-family') || '',
      anchor: t.getAttribute('text-anchor') || 'start',
      dir: t.getAttribute('direction') || '',
    };
  });
  return { width, height: Number(svgEl.getAttribute('height')), texts };
});

const failures = [];
const CARD = { left: 52, right: 848, textLeft: 268, textRight: 756 };
for (const t of result.texts) {
  // هر متن باید داخل بوم باشد
  if (t.x0 < -0.5 || t.x1 > result.width + 0.5) failures.push(`خارج از بوم: «${t.text}» ${t.x0}→${t.x1}`);
  // متن‌های بدنه (زیر سربرگ) باید داخل عرض مجاز ستون متن باشند
  const isHeader = t.y < 236;
  // فقط متن‌های ستون متن (anchor=start) عرض مجاز دارند؛
  // اعداد ریل و برچسب‌های وسط‌چین در جای خودشان جدا سنجیده می‌شوند.
  const isColumnText = !isHeader && t.anchor === 'start' && t.size >= 18;
  if (isColumnText) {
    if (t.x1 > CARD.textRight + 1.5) failures.push(`از لبهٔ راست متن بیرون زده: «${t.text}» → ${t.x1}`);
    if (t.x0 < CARD.textLeft - 1.5) failures.push(`از لبهٔ چپ متن بیرون زده: «${t.text}» → ${t.x0}`);
  }
  // برچسب‌های وسط‌چین باید داخل کارت خودشان بمانند
  if (!isHeader && t.anchor === 'middle') {
    if (t.x0 < CARD.left - 1.5 || t.x1 > CARD.right + 1.5) failures.push(`برچسب از کارت بیرون زده: «${t.text}» ${t.x0}→${t.x1}`);
  }
  // جهت و لنگر: متن راست‌به‌چپ باید anchor=start داشته باشد
  if (isColumnText && t.dir === 'rtl' && t.anchor !== 'start') {
    failures.push(`لنگر اشتباه برای متن RTL: «${t.text}» anchor=${t.anchor}`);
  }
  // فونت برند
  if (!/BTitr|BNazanin/.test(t.family)) failures.push(`فونت غیربرند: «${t.text}» ${t.family}`);
}

console.log(`بوم: ${result.width}×${result.height} · ${result.texts.length} متن`);
const worst = result.texts
  .filter((t) => t.y >= 236 && t.anchor === 'start' && t.size >= 18)
  .sort((a, b) => a.x0 - b.x0)[0];
if (worst) console.log(`چپ‌ترین خط بدنه: x0=${worst.x0} (حد مجاز ${CARD.textLeft}) — «${worst.text}»`);

if (failures.length) {
  console.log(`\n❌ ${failures.length} ایراد هندسی:`);
  for (const f of failures.slice(0, 12)) console.log('  · ' + f);
  await browser.close();
  process.exit(1);
}
console.log('\n✅ همهٔ متن‌ها داخل کادر خودشان‌اند؛ فونت‌ها BTitr/BNazanin؛ لنگر RTL درست.');
await browser.close();

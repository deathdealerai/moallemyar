import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const ROOT='/home/user/moallemyar';
const dir = mkdtempSync(join(tmpdir(), 'info-shot-'));
// دوباره از همان اسکریپت آزمون استفاده می‌کنیم: SVG را بساز
writeFileSync(join(dir,'gen.ts'), `import { buildInfographicSvg } from '${ROOT}/lib/teacher/infographic';
const data = { title: 'چرخهٔ آب در طبیعت', subtitle: 'علوم تجربی · پایهٔ ششم · فصل آب و هوا', footer: 'آب از بین نمی‌رود؛ فقط شکل و جای آن عوض می‌شود — آمادهٔ مرور در کلاس', source: 'ai', items: [
 { title: 'تبخیر', detail: 'خورشید سطح دریا را گرم می‌کند و آب به بخار تبدیل می‌شود و بالا می‌رود.' },
 { title: 'میعان', detail: 'بخار در ارتفاع سرد می‌شود و قطره‌های ریز ابرها را می‌سازد.' },
 { title: 'بارش', detail: 'قطره‌ها سنگین می‌شوند و به‌صورت باران یا برف برمی‌گردند.' },
 { title: 'جمع‌آوری', detail: 'آب در رودها و دریاها جمع می‌شود و چرخه ادامه می‌یابد.' },
]};
process.stdout.write(buildInfographicSvg(data));`);
execFileSync(join(ROOT,'node_modules/.bin/esbuild'),[join(dir,'gen.ts'),'--bundle','--platform=node','--format=cjs',`--outfile=${join(dir,'gen.cjs')}`,'--log-level=error']);
const svg = execFileSync('node',[join(dir,'gen.cjs')],{encoding:'utf8'});
const b64=(p)=>readFileSync(p).toString('base64');
const html = `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><style>
@font-face{font-family:'BTitr';src:url(data:font/ttf;base64,${b64(ROOT+'/assets/fonts/borna-rayaneh/BTITRBD.ttf')}) format('truetype');font-display:block}
@font-face{font-family:'BNazanin';src:url(data:font/ttf;base64,${b64(ROOT+'/assets/fonts/borna-rayaneh/BNAZANIN.ttf')}) format('truetype');font-display:block}
body{margin:0;background:#fff}svg{display:block;width:900px;height:auto}</style></head><body>${svg}</body></html>`;
writeFileSync(join(dir,'p.html'), html);
const b = await chromium.launch();
const p = await b.newPage({ viewport:{width:940,height:1300} });
await p.goto('file://'+join(dir,'p.html'));
await p.evaluate(()=>document.fonts.ready.then(()=>true));
await p.waitForTimeout(400);
await p.locator('svg').screenshot({ path:'/tmp/info-new.png' });
await b.close();

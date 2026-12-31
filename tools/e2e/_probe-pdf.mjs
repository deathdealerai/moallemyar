import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport:{width:412,height:892} });
p.on('console', m => { if (m.type()==='error') console.log('console:', m.text().slice(0,140)); });
p.on('pageerror', e => console.log('pageerror:', String(e).slice(0,200)));
await p.goto('http://127.0.0.1:4173/#/tab/2/Reports', { waitUntil:'networkidle' });
await p.waitForTimeout(1400);
for (const l of ['بستن آموزش','بعداً']) { const el=p.getByText(l,{exact:false}); if (await el.count()) { await el.first().click({force:true}); await p.waitForTimeout(600);} }
const btn = p.getByRole('button', { name: /خروجی PDF/ }).first();
console.log('btn count', await btn.count(), '| label:', (await btn.innerText()).replace(/\s+/g,' '));
await btn.evaluate(el => el.click());
await p.waitForTimeout(1500);
const body = await p.innerText('body');
const lines = body.split('\n').filter(l => /گزارش|PDF|چاپ/.test(l));
console.log('lines:', lines.slice(0,8));
console.log('frames:', p.frames().length, '| iframes in DOM:', await p.evaluate(() => document.querySelectorAll('iframe').length));
await b.close();

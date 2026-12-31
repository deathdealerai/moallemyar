import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport:{width:412,height:892} });
p.on('console', m => console.log('console', m.type(), m.text().slice(0,200)));
p.on('pageerror', e => console.log('pageerror', String(e).slice(0,200)));
await p.goto('http://127.0.0.1:4173/#/tab/2/Reports', { waitUntil:'networkidle' });
await p.waitForTimeout(1400);
for (const l of ['بستن آموزش','بعداً']) { const el=p.getByText(l,{exact:false}); if (await el.count()) { await el.first().click({force:true}); await p.waitForTimeout(600);} }
const btn = p.getByRole('button', { name: /خروجی PDF/ }).first();
await btn.evaluate(el => el.click());
await p.waitForTimeout(1800);
console.log('iframes:', await p.evaluate(() => document.querySelectorAll('iframe').length));
await b.close();

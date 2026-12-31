import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport:{width:412,height:892} });
const logs=[];
p.on('console', m => logs.push(m.type()+': '+m.text().slice(0,200)));
p.on('pageerror', e => logs.push('pageerror: '+String(e).slice(0,200)));
await p.goto('http://127.0.0.1:4173/#/tab/2/Reports', { waitUntil:'networkidle' });
await p.waitForTimeout(1500);
for (const l of ['بستن آموزش','بعداً','بستن']) { const el=p.getByText(l,{exact:false}); if (await el.count()) { await el.first().click({force:true}).catch(()=>{}); await p.waitForTimeout(500);} }
const el = p.getByText('خروجی PDF چاپی', { exact:false }).first();
console.log('count:', await p.getByText('خروجی PDF چاپی',{exact:false}).count());
await el.scrollIntoViewIfNeeded();
const box = await el.boundingBox();
console.log('box:', box);
if (box) await p.mouse.click(box.x+box.width/2, box.y+box.height/2);
await p.waitForTimeout(1500);
// try opening print dialog suppression
console.log('iframes:', await p.evaluate(() => document.querySelectorAll('iframe').length));
const txt = await p.evaluate(() => document.body.innerText.split('\n').filter(l=>/گزارش|PDF|چاپ/.test(l)).slice(0,12));
console.log('texts:', txt);
console.log('logs:', logs.filter(l=>/report-pdf|error/i.test(l)).slice(0,10));
await b.close();

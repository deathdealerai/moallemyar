import { chromium } from 'playwright';
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:420,height:900}});
await p.addInitScript(()=>{ try{localStorage.setItem('moallemyar.tour.v1', JSON.stringify({done:true,at:Date.now()}));}catch{} });
await p.goto('http://127.0.0.1:4173/#/tab/2/ExamBuilder',{waitUntil:'networkidle'}); await p.waitForTimeout(2200);
await p.locator('[aria-label="بستن"]').first().click({timeout:4000,force:true}).catch(()=>{});
await p.waitForTimeout(400);
console.log('buttons:', await p.locator('[role="button"]').evaluateAll(els=>els.map(e=>e.getAttribute('aria-label')).filter(Boolean).slice(0,15)));
// افزودن سؤال
await p.getByText('افزودن سؤال', {exact:false}).first().click({timeout:6000}).catch(e=>console.log('addq fail', e.message.slice(0,60)));
await p.waitForTimeout(800);
console.log('textarea count', await p.locator('textarea').count());
await b.close();

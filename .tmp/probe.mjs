import { chromium } from 'playwright';
const BASE='http://127.0.0.1:4173/';
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:420,height:900}});
await p.goto(`${BASE}#/tab/2/LessonPlans`,{waitUntil:'networkidle'}); await p.waitForTimeout(2500);
for (const l of ['دیگر نشان نده','بعداً','بستن']) {
  const x=p.locator(`[aria-label="${l}"]`).first();
  if (await x.count()) { await x.click({timeout:2000}).catch(()=>{}); await p.waitForTimeout(300); }
}
console.log('FAB:', await p.locator('[aria-label="طرح درس جدید"]').count());
console.log('buttons:', await p.locator('[role="button"]').count());
const texts = await p.locator('[role="button"]').evaluateAll(els=>els.slice(0,25).map(e=>e.getAttribute('aria-label')||e.textContent?.slice(0,25)));
console.log(texts);
await b.close();

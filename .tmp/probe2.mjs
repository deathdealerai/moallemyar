import { chromium } from 'playwright';
const BASE='http://127.0.0.1:4173/';
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:420,height:900}});
p.on('console', m=>{ if(m.type()==='error') console.log('console:', m.text().slice(0,120)); });
await p.goto(`${BASE}#/tab/2/LessonPlans`,{waitUntil:'networkidle'}); await p.waitForTimeout(2500);
for (const l of ['دیگر نشان نده','بعداً']) { const x=p.locator(`[aria-label="${l}"]`).first(); if (await x.count()) { await x.click({timeout:2000}).catch(()=>{}); await p.waitForTimeout(300);} }
await p.locator('[aria-label="طرح درس جدید"]').first().click();
await p.waitForTimeout(900);
console.log('textareas:', await p.locator('textarea').count());
console.log('sheet buttons:', await p.locator('[role="button"]').evaluateAll(els=>els.map(e=>e.getAttribute('aria-label')).filter(Boolean)));
await p.locator('textarea').first().fill('طرح درس آزمایشی برای سنجش حذف با نگه‌داشتن.');
await p.waitForTimeout(300);
const save = p.locator('[aria-label="ذخیرهٔ طرح درس"]').first();
console.log('save visible:', await save.isVisible().catch(()=>false), 'count', await save.count());
await save.click({timeout:5000}).catch(e=>console.log('click err', e.message.slice(0,80)));
await p.waitForTimeout(1500);
console.log('cards:', await p.locator('[aria-label^="طرح درس "]').count());
await b.close();

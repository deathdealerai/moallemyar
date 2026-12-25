import { chromium } from 'playwright';
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:420,height:900}});
await p.addInitScript(()=>{ try{localStorage.setItem('moallemyar.tour.v1', JSON.stringify({done:true,at:Date.now()}));}catch{} });
await p.goto('http://127.0.0.1:4173/#/tab/2/LessonPlans',{waitUntil:'networkidle'}); await p.waitForTimeout(2000);
// ساخت طرح درس
await p.locator('[aria-label="طرح درس جدید"]').first().click({timeout:8000});
await p.waitForTimeout(600);
await p.locator('textarea').first().fill('طرح درس آزمایشی.');
await p.locator('[aria-label="ذخیرهٔ طرح درس"]').first().click({timeout:8000});
await p.waitForTimeout(1200);
console.log('cards', await p.locator('[aria-label^="طرح درس "]').count());
// آزمون مسیر دکمهٔ سطل حذف
await p.locator('[aria-label="حذف طرح درس"]').first().click({timeout:5000});
await p.waitForTimeout(700);
console.log('confirm btn count (after trash click):', await p.locator('[aria-label="حذف کن"]').count());
await p.screenshot({path:'.tmp/shot4.png'});
await b.close();

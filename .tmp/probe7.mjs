import { chromium } from 'playwright';
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:420,height:900}});
await p.addInitScript(()=>{ try{localStorage.setItem('moallemyar.tour.v1', JSON.stringify({done:true,at:Date.now()}));}catch{} });
await p.goto('http://127.0.0.1:4173/#/tab/2/LessonPlans',{waitUntil:'networkidle'}); await p.waitForTimeout(2000);
await p.locator('[aria-label="بستن"]').first().click({timeout:4000,force:true}).catch(()=>{});
await p.waitForTimeout(400);
await p.locator('[aria-label="طرح درس جدید"]').first().click({timeout:8000});
await p.waitForTimeout(600);
await p.locator('textarea').first().fill('طرح درس آزمایشی نگه‌داشتن.');
await p.locator('[aria-label="ذخیرهٔ طرح درس"]').first().click({timeout:8000});
await p.waitForTimeout(1200);

// ۱) مسیر دکمهٔ سطل
await p.locator('[aria-label="حذف طرح درس"]').first().click({timeout:5000});
await p.waitForTimeout(700);
console.log('sheet via trash:', await p.locator('[aria-label="حذف کن"]').count());
await p.locator('[aria-label="انصراف"]').first().click({timeout:4000}).catch(()=>{});
await p.waitForTimeout(500);

// ۲) نگه‌داشتن با ماوس
const card = p.locator('[aria-label^="طرح درس "]').first();
const box = await card.boundingBox();
await p.mouse.move(box.x+box.width/2, box.y+box.height/2);
await p.mouse.down();
await p.waitForTimeout(3500);
console.log('sheet after 3.5s hold (mouse):', await p.locator('[aria-label="حذف کن"]').count());
await p.mouse.up();
await p.waitForTimeout(500);
console.log('sheet after release:', await p.locator('[aria-label="حذف کن"]').count());
await p.screenshot({path:'.tmp/shot6.png'});
await b.close();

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

const del = p.locator('[aria-label="حذف کن"]').first();
console.log('before: visible', await del.isVisible().catch(()=>false), 'count', await del.count());

// نگه‌داشتن ماوس ۳٫۴ ثانیه
const card = p.locator('[aria-label^="طرح درس "]').first();
const box = await card.boundingBox();
await p.mouse.move(box.x+box.width/2, box.y+box.height/2);
await p.mouse.down();
await p.waitForTimeout(3400);
console.log('during hold: visible', await del.isVisible().catch(()=>false));
await p.screenshot({path:'.tmp/shot7.png'});
await p.mouse.up();
await p.waitForTimeout(600);
console.log('after release: visible', await del.isVisible().catch(()=>false));
await p.screenshot({path:'.tmp/shot8.png'});
await b.close();

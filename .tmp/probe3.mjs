import { chromium } from 'playwright';
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:420,height:900}});
await p.goto('http://127.0.0.1:4173/#/tab/2/LessonPlans',{waitUntil:'networkidle'}); await p.waitForTimeout(3000);
await p.screenshot({path:'.tmp/shot1.png'});
const labels = await p.locator('[role="button"]').evaluateAll(els=>els.map(e=>e.getAttribute('aria-label')||(e.textContent||'').slice(0,30)));
console.log(labels.slice(0,20));
await b.close();

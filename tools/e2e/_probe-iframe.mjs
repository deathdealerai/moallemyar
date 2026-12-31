import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport:{width:412,height:892} });
await p.goto('http://127.0.0.1:4173/#/tab/2/Reports', { waitUntil:'networkidle' });
await p.waitForTimeout(1200);
const out = await p.evaluate(async () => {
  const log = [];
  try {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;height:1200px;border:0;';
    document.body.appendChild(iframe);
    const win = iframe.contentWindow;
    const doc = win && win.document;
    log.push('win=' + !!win + ' doc=' + !!doc);
    doc.open(); doc.write('<h1>تست گزارش</h1>'); doc.close();
    log.push('written');
    await new Promise(r => setTimeout(r, 200));
    try { win.focus(); log.push('focus ok'); } catch (e) { log.push('focus err: ' + e.message); }
    try { win.print(); log.push('print ok'); } catch (e) { log.push('print err: ' + e.message); }
    log.push('body: ' + doc.body.innerHTML.slice(0, 60));
  } catch (e) { log.push('outer err: ' + e.message); }
  return log;
});
console.log(out);
await b.close();

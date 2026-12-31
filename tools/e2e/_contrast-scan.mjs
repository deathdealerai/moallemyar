import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const ROUTES = ['#/tab/0','#/tab/1','#/tab/1/Attendance','#/tab/1/GradeBook','#/tab/1/People','#/tab/1/Homework','#/tab/2','#/tab/2/Reports','#/tab/2/Sms','#/tab/3','#/tab/1/LessonPlans','#/tab/1/Exams'];
const b = await chromium.launch();
for (const theme of ['dark','light']) {
  const ctx = await b.newContext({ viewport:{width:412,height:892}, colorScheme: theme });
  await ctx.addInitScript((t) => { try {
    localStorage.setItem('moallemyar.tour.v1', JSON.stringify({done:true}));
    const raw = localStorage.getItem('moallemyar.data.v1');
    const st = raw ? JSON.parse(raw) : {settings:{}};
    st.settings = { ...(st.settings||{}), theme: t };
    localStorage.setItem('moallemyar.data.v1', JSON.stringify(st));
  } catch {} }, theme);
  const p = await ctx.newPage();
  const all = [];
  for (const hash of ROUTES) {
    await p.goto(BASE + hash, { waitUntil:'networkidle' }); await p.waitForTimeout(900);
    const bad = await p.evaluate(() => {
      const lum = (c) => { const [r,g,b] = c.map(v=>{v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4)}); return 0.2126*r+0.7152*g+0.0722*b; };
      const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if(!m) return null; const p=m[1].split(',').map(parseFloat); return {rgb:p.slice(0,3), a:p.length>3?p[3]:1}; };
      const bgOf = (el) => { let e=el; while(e){ const st=getComputedStyle(e); if (st.backgroundImage && st.backgroundImage!=='none') return null; const c=parse(st.backgroundColor); if(c && c.a>0.9) return c.rgb; e=e.parentElement; } return [255,255,255]; };
      const vis = (el) => { const r=el.getBoundingClientRect(); const s=getComputedStyle(el); return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&parseFloat(s.opacity)>0.1; };
      const out = [];
      for (const el of [...document.querySelectorAll('*')]) {
        if (el.children.length) continue;
        const txt = (el.textContent||'').trim(); if (!txt || !vis(el)) continue;
        const st = getComputedStyle(el); const fg = parse(st.color); if(!fg) continue;
        const bg = bgOf(el); if (!bg) continue; // روی گرادیان: رد شو
        const L1=lum(fg.rgb), L2=lum(bg);
        const ratio=(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);
        const size=parseFloat(st.fontSize), bold=parseInt(st.fontWeight)>=700;
        const need=(size>=24||(size>=18.66&&bold))?3:4.5;
        if (ratio<need) out.push({t:txt.slice(0,26), size, ratio:+ratio.toFixed(2), fg:st.color, bg:`rgb(${bg.join(',')})`});
      }
      return out;
    });
    if (bad.length) all.push({ hash, bad });
  }
  console.log(`\n=== ${theme} ===`);
  for (const r of all) { console.log(r.hash); for (const x of r.bad) console.log('   ', JSON.stringify(x)); }
  if (!all.length) console.log('  ✅ هیچ متن کم‌کنتراستی یافت نشد');
  await ctx.close();
}
await b.close();

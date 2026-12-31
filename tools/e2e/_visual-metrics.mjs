import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const ROUTES = [['home','#/tab/0'],['class','#/tab/1'],['gradebook','#/tab/1/GradeBook'],['attendance','#/tab/1/Attendance'],['ai','#/tab/3']];
const b = await chromium.launch();
const out = {};
for (const theme of ['light','dark']) {
  const ctx = await b.newContext({ viewport:{width:412,height:892}, deviceScaleFactor:2, colorScheme: theme });
  await ctx.addInitScript((t) => { try {
    localStorage.setItem('moallemyar.tour.v1', JSON.stringify({done:true}));
    const raw = localStorage.getItem('moallemyar.data.v1');
    const st = raw ? JSON.parse(raw) : {settings:{}};
    st.settings = { ...(st.settings||{}), theme: t };
    localStorage.setItem('moallemyar.data.v1', JSON.stringify(st));
  } catch {} }, theme);
  const p = await ctx.newPage();
  for (const [name, hash] of ROUTES) {
    await p.goto(BASE + hash, { waitUntil:'networkidle' });
    await p.waitForTimeout(1200);
    const m = await p.evaluate(() => {
      const lum = (c) => { const [r,g,b] = c.map(v=>{v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4)}); return 0.2126*r+0.7152*g+0.0722*b; };
      const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if(!m) return null; const p=m[1].split(',').map(x=>parseFloat(x)); return {rgb:p.slice(0,3), a: p.length>3?p[3]:1}; };
      const bgOf = (el) => { let e=el; while(e){ const c=parse(getComputedStyle(e).backgroundColor); if(c && c.a>0.5) return c.rgb; e=e.parentElement; } return [255,255,255]; };
      const vis = (el) => { const r=el.getBoundingClientRect(); const s=getComputedStyle(el); return r.width>0 && r.height>0 && s.visibility!=='hidden' && s.display!=='none' && parseFloat(s.opacity)>0.1; };
      const isTextFont = (el) => /Vazirmatn|BTitr|Lalezar|sans-serif|system-ui/i.test(getComputedStyle(el).fontFamily);
      // گلیف آیکون با font-size اندازه می‌گیرد؛ در مقیاس تایپ شمرده نمی‌شود
      const texts = [...document.querySelectorAll('*')].filter(el => el.children.length===0 && el.textContent.trim().length>0 && vis(el) && isTextFont(el));
      const sizes = texts.map(el => parseFloat(getComputedStyle(el).fontSize));
      let low = 0; const lowSamples = [];
      for (const el of texts) {
        const st = getComputedStyle(el); const fg = parse(st.color); if(!fg) continue;
        const bg = bgOf(el); const L1=lum(fg.rgb), L2=lum(bg);
        const ratio = (Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);
        const size = parseFloat(st.fontSize), bold = parseInt(st.fontWeight)>=700;
        const need = (size>=24 || (size>=18.66 && bold)) ? 3 : 4.5;
        if (ratio < need) { low++; if (lowSamples.length<3) lowSamples.push({t:el.textContent.trim().slice(0,22), size, ratio:+ratio.toFixed(2)}); }
      }
      const interactive = [...document.querySelectorAll('button,a,[role=button],[aria-label],[tabindex="0"]')].filter(vis);
      const dims = interactive.map(el => { const r = el.getBoundingClientRect(); return Math.min(r.width, r.height); });
      const radii = new Set([...document.querySelectorAll('div,button')].filter(vis).map(el=>getComputedStyle(el).borderRadius).filter(r=>r && r!=='0px'));
      const fonts = new Set(texts.map(el=>getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g,'')));
      return {
        textNodes: texts.length,
        minFont: Math.min(...sizes), maxFont: Math.max(...sizes),
        fontSizes: [...new Set(sizes)].sort((a,b)=>a-b),
        below12: sizes.filter(s=>s<12).length,
        lowContrast: low, lowSamples,
        targets: interactive.length,
        below44: dims.filter(d=>d<44).length,
        below24: dims.filter(d=>d<24).length,
        radii: radii.size, fonts: [...fonts],
      };
    });
    out[`${theme}:${name}`] = m;
    await p.screenshot({ path: `/tmp/vm-${theme}-${name}.png` });
  }
  await ctx.close();
}
await b.close();
console.log(JSON.stringify(out, null, 1));

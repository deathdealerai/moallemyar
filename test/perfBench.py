"""بنچمارک‌های اختصاصی اپ (Playwright): حجم دانلود، زمان تعامل، آفلاین، حافظه، ذخیره‌سازی، Slow 4G.

اجرا:  python3 test/perfBench.py   →  خروجی JSON در test-artifacts/bench.json
"""
import json, time, statistics
from playwright.sync_api import sync_playwright
EXE='/home/user/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome'
import os
BASE=os.environ.get('BASE_URL','https://moallemyar-three.vercel.app').rstrip('/')
R={}

def dismiss(pg):
    for lbl in ['بستن آموزش','بعداً']:
        try:
            el=pg.get_by_text(lbl,exact=False).first
            if el.count(): el.click(force=True); time.sleep(.5)
        except Exception: pass

with sync_playwright() as p:
    b=p.chromium.launch(executable_path=EXE,args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':390,'height':844})
    pg=ctx.new_page()
    pg.add_init_script("""
      window.__lt=[]; window.__lcp=0;
      new PerformanceObserver(l=>{for(const e of l.getEntries()) window.__lt.push(e.duration)}).observe({type:'longtask',buffered:true});
      new PerformanceObserver(l=>{const e=l.getEntries(); window.__lcp=e[e.length-1].startTime}).observe({type:'largest-contentful-paint',buffered:true});
    """)
    # ---------- ۱) بارگذاری اول: منابع و متریک‌ها ----------
    pg.goto(BASE+'/', wait_until='networkidle'); time.sleep(3)
    dismiss(pg)
    res = pg.evaluate("""() => {
      const rs = performance.getEntriesByType('resource').map(r=>({n:r.name.split('/').pop(), t:r.initiatorType, size:r.transferSize||0, dur:Math.round(r.duration)}));
      const nav = performance.getEntriesByType('navigation')[0];
      const paint = {}; performance.getEntriesByType('paint').forEach(e=>paint[e.name]=Math.round(e.startTime));
      const lt = window.__lt||[];
      const byType={}; rs.forEach(r=>byType[r.t]=(byType[r.t]||0)+r.size);
      const big = rs.slice().sort((a,b)=>b.size-a.size).slice(0,8);
      return {count: rs.length, totalKB: Math.round(rs.reduce((s,r)=>s+r.size,0)/1024),
              byTypeKB: Object.fromEntries(Object.entries(byType).map(([k,v])=>[k,Math.round(v/1024)])),
              biggest: big.map(r=>({name:r.n, KB:Math.round(r.size/1024)})),
              fcp: paint['first-contentful-paint']||0, lcp: Math.round(window.__lcp||0),
              domContentLoaded: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd),
              ttfb: Math.round(nav.responseStart - nav.requestStart),
              longTasks: lt.length, tbtMs: Math.round(lt.reduce((s,d)=>s+Math.max(0,d-50),0)), mainThreadBlocking: Math.round(lt.reduce((a,d)=>a+d,0))};
    }""")
    R['first_load']=res

    # ---------- ۲) واکنش‌پذیری: جابه‌جایی بین تب‌ها (INP) ----------
    lat=[]
    for tab in [1,2,3,4,0]:
        t0=time.time()
        pg.evaluate(f"location.hash='#/tab/{tab}'")
        try:
            pg.wait_for_function("() => document.querySelectorAll('[role=tab]').length>0", timeout=8000)
        except Exception: pass
        pg.wait_for_timeout(120)
        lat.append(round((time.time()-t0)*1000))
    R['tab_switch_ms']={'values':lat,'median':statistics.median(lat)}

    # ---------- ۳) باز کردن شیت ورود اطلاعات (تعامل سنگین) ----------
    pg.evaluate("location.hash='#/tab/1'"); time.sleep(2)
    t0=time.time()
    pg.get_by_text('افزودن کلاس/دانش‌آموز',exact=False).first.click(force=True)
    pg.get_by_text('مدیریت کلاس‌ها، دانش‌آموزان و پروندهٔ تحصیلی',exact=False).first.wait_for(state='visible',timeout=15000)
    R['open_people_ms']=round((time.time()-t0)*1000)
    t0=time.time()
    pg.get_by_text('کلاس جدید',exact=False).first.click(force=True)
    pg.get_by_label('نام کلاس',exact=False).first.wait_for(state='visible',timeout=15000)
    R['open_sheet_ms']=round((time.time()-t0)*1000)
    pg.get_by_text('انصراف',exact=False).first.click(force=True) if pg.get_by_text('انصراف',exact=False).count() else None

    # ---------- ۴) حافظه ----------
    cdp=ctx.new_cdp_session(pg)
    cdp.send('Performance.enable')
    m={x['name']:x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}
    R['memory']={'JSHeapUsedMB':round(m.get('JSHeapUsedSize',0)/1048576,1),'Nodes':int(m.get('Nodes',0)),'Listeners':int(m.get('JSEventListeners',0))}

    # ---------- ۵) ذخیره‌سازی محلی (۱۰۰ دانش‌آموز) ----------
    R['storage_ms']=pg.evaluate("""async () => {
      const students = Array.from({length:100},(_,i)=>({id:'s'+i,name:'دانش‌آموز شمارهٔ '+i,phone:'091200000'+i,nationalId:'24004'+i,grades:[1,2,3],attendance:{}}));
      const blob = {students, at:Date.now()};
      const t0=performance.now();
      const db = await new Promise((res,rej)=>{const r=indexedDB.open('__bench',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
      await new Promise((res,rej)=>{const tx=db.transaction('kv','readwrite');tx.objectStore('kv').put(blob,'k');tx.oncomplete=res;tx.onerror=()=>rej(tx.error);});
      const w=performance.now()-t0;
      const t1=performance.now();
      const got = await new Promise((res,rej)=>{const tx=db.transaction('kv','readonly');const q=tx.objectStore('kv').get('k');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
      const r2=performance.now()-t1;
      db.close(); indexedDB.deleteDatabase('__bench');
      return {write_ms:Math.round(w), read_ms:Math.round(r2), bytes: JSON.stringify(blob).length, ok: got.students.length===100};
    }""")
    ctx.close()

    # ---------- ۶) شروع آفلاین (PWA) ----------
    ctx2=b.new_context(viewport={'width':390,'height':844})
    pg2=ctx2.new_page()
    pg2.goto(BASE+'/', wait_until='networkidle'); time.sleep(4)
    pg2.wait_for_function("() => navigator.serviceWorker && navigator.serviceWorker.controller", timeout=20000)
    time.sleep(2)
    ctx2.set_offline(True)
    t0=time.time()
    try:
        pg2.reload(wait_until='domcontentloaded', timeout=30000)
    except Exception as e:
        pass
    ok=False
    for _ in range(40):
        try:
            if pg2.get_by_text('شروع سریع', exact=False).count():
                ok=True; break
        except Exception: pass
        time.sleep(0.25)
    R['offline']={'boot_ms':round((time.time()-t0)*1000),'home_rendered_offline':ok}
    ctx2.set_offline(False); ctx2.close()

    # ---------- ۷) کندی شبکه (Slow 4G) ----------
    ctx3=b.new_context(viewport={'width':390,'height':844})
    pg3=ctx3.new_page()
    pg3.add_init_script("window.__lcp=0;new PerformanceObserver(l=>{const e=l.getEntries();window.__lcp=e[e.length-1].startTime}).observe({type:'largest-contentful-paint',buffered:true});")
    cdp3=ctx3.new_cdp_session(pg3)
    cdp3.send('Network.enable')
    cdp3.send('Network.emulateNetworkConditions', {'offline':False,'latency':150,'downloadThroughput':int(1.6*1024*1024/8),'uploadThroughput':int(750*1024/8)})
    cdp3.send('Emulation.setCPUThrottlingRate', {'rate':4})
    t0=time.time()
    pg3.goto(BASE+'/', wait_until='domcontentloaded', timeout=120000)
    try:
        pg3.get_by_text('شروع سریع', exact=False).first.wait_for(state='visible', timeout=120000)
    except Exception: pass
    R['slow4g']={'time_to_home_ms':round((time.time()-t0)*1000),
                 'lcp_ms':pg3.evaluate("Math.round(window.__lcp||0)"),
                 'fcp_ms':pg3.evaluate("Math.round((performance.getEntriesByName('first-contentful-paint')[0]||{}).startTime||0)")}
    ctx3.close(); b.close()
print(json.dumps(R, ensure_ascii=False, indent=1))
import pathlib; pathlib.Path('test-artifacts').mkdir(exist_ok=True); open('test-artifacts/bench.json','w').write(json.dumps(R, ensure_ascii=False))

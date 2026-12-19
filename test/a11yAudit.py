"""پویش دسترس‌پذیری با axe-core (صفحهٔ اول با پنجرهٔ آموزش باز).

اجرا:  AXE_PATH=node_modules/axe-core/axe.min.js python3 test/a11yAudit.py
"""
import json, os, time
from playwright.sync_api import sync_playwright
EXE='/home/user/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome'
AXE=open(os.environ.get('AXE_PATH','/tmp/lh/node_modules/axe-core/axe.min.js'),encoding='utf-8').read()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=EXE,args=['--no-sandbox','--disable-dev-shm-usage'])
    pg=b.new_page(viewport={'width':390,'height':844})
    pg.goto(os.environ.get('BASE_URL','https://moallemyar-three.vercel.app').rstrip('/')+'/',wait_until='networkidle'); time.sleep(3)
    pg.add_script_tag(content=AXE)
    r=pg.evaluate("""async () => {
      const r = await axe.run(document, {runOnly:['aria-dialog-name','aria-prohibited-attr']});
      return r.violations.map(v=>({id:v.id, n:v.nodes.length, nodes:v.nodes.slice(0,10).map(n=>({html:n.html.slice(0,180)}))}));
    }""")
    print(json.dumps(r,ensure_ascii=False,indent=1)[:3500])
    b.close()

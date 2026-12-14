"""
گرفتن اسکرین‌شات مرجع از صفحه‌های کلیدی معلم‌یار برای اثبات «عدم تغییر ظاهر» پس از بازنویسی کد.

استفاده:
    python3 tools/visual_capture.py <out_dir>
"""
import os
import sys

from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://127.0.0.1:4180')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/user/visual/out'
os.makedirs(OUT, exist_ok=True)

FREEZE_CSS = (
    '*{transition:none !important;animation:none !important;'
    'caret-color:transparent !important}'
)

# تب‌های نوار پایین (ویوپورت ۴۳۰×۹۲۰). نوار پایین روی همهٔ تب‌ها هست.
TAB_X = {0: 384, 1: 300, 2: 217, 3: 133, 4: 48}
TAB_Y = 870


def shot(pg, name):
    """دو عکس پشت‌سرهم؛ دومی پس از تثبیت انیمیشن‌ها ذخیره می‌شود."""
    pg.wait_for_timeout(500)
    pg.screenshot(path=os.path.join(OUT, f'{name}.png'))
    pg.wait_for_timeout(700)
    pg.screenshot(path=os.path.join(OUT, f'{name}.png'))


def fresh(pg):
    pg.goto(BASE + '/', wait_until='networkidle', timeout=60000)
    pg.wait_for_timeout(3000)


def open_drawer(pg):
    pg.get_by_label('باز کردن منو').first.click(force=True)
    pg.wait_for_timeout(1100)


def close_drawer(pg):
    """بستن منو با کلیک روی ناحیهٔ تیره (Escape در وب کار نمی‌کند)."""
    pg.mouse.click(24, 500)
    pg.wait_for_timeout(1200)


def tab(pg, i, name):
    pg.mouse.click(TAB_X[i], TAB_Y)
    pg.wait_for_timeout(1400)
    shot(pg, name)


def screen_via_drawer(pg, label, name):
    fresh(pg)
    open_drawer(pg)
    try:
        pg.get_by_text(label, exact=True).last.click(force=True, timeout=8000)
    except Exception as exc:  # noqa: BLE001
        print(f'!! {name}: {exc}')
        return
    pg.wait_for_timeout(1600)
    shot(pg, name)


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={'width': 430, 'height': 920}, device_scale_factor=1, locale='fa-IR')
    ctx.add_init_script("try{localStorage.setItem('moallemyar.install.dismissed','1')}catch(e){}")
    # تصادفی‌سازی را ثابت می‌کنیم تا «جملهٔ مدیریت» و انتخاب‌های تصادفی در هر اجرا یکی باشند
    ctx.add_init_script("(()=>{let s=0.42;Math.random=()=>{s=(s*9301+49297)%233280;return s/233280;};})()")
    ctx.add_init_script(
        "document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');"
        f"s.textContent='{FREEZE_CSS}';document.head.appendChild(s);}})"
    )
    pg = ctx.new_page()
    fresh(pg)

    shot(pg, '01-dashboard')
    pg.mouse.wheel(0, 900)
    pg.wait_for_timeout(800)
    shot(pg, '02-dashboard-scrolled')
    pg.mouse.wheel(0, -2400)
    pg.wait_for_timeout(600)

    open_drawer(pg)
    shot(pg, '03-drawer')
    close_drawer(pg)

    tab(pg, 1, '04-education')
    tab(pg, 2, '05-planner')
    tab(pg, 3, '06-finance')
    tab(pg, 4, '07-calendar')

    fresh(pg)
    for label, name in [
        ('برنامه کلاسی', '08-schedule'),
        ('جلسات با اولیا', '09-meetings'),
        ('پیامک', '10-sms'),
        ('تنظیمات', '11-settings'),
        ('همهٔ امکانات (نمای شبکه‌ای)', '12-more'),
        ('شوراها', '13-councils'),
    ]:
        screen_via_drawer(pg, label, name)

    browser.close()

print('captured →', OUT)

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
معلم‌یار — ساخت تصاویر صفحه‌نمایش فروشگاه (۱۰۸۰×۱۹۲۰) از نسخهٔ وب.

اجرا:
    PLAYWRIGHT_BROWSERS_PATH=/opt/playwright/browsers python3 tools/store-screenshots.py [BASE_URL]

BASE_URL پیش‌فرض: http://127.0.0.1:4180
خروجی: store/bazaar/screenshots/01..06.png (۱۰۸۰×۱۹۲۰) + feature-graphic.png + icon-512.png
"""
import os
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4180"
OUT = Path(__file__).resolve().parent.parent / "store" / "bazaar"
SHOTS = OUT / "screenshots"      # تصاویر خام برنامه (۱۰۸۰×۱۹۲۰) — همین‌ها را در پنل بازار بگذار
MKT = OUT / "marketing"          # نسخهٔ قاب‌دار با عنوان، برای معرفی و شبکه‌های اجتماعی
SHOTS.mkdir(parents=True, exist_ok=True)
MKT.mkdir(parents=True, exist_ok=True)

# (نام فایل، مسیر، عنوان روی تصویر، زیرعنوان)
PAGES = [
    ("01-dashboard", "/#/tab/0", "همه‌چیز در یک نگاه", "داشبورد روز: حضور، کارها و یادآورها"),
    ("02-attendance", "/#/tab/1", "حضور و غیاب در چند ثانیه", "ثبت با یک لمس یا با صدا"),
    ("03-people", "/#/People", "پروندهٔ دانش‌آموزان", "شمارهٔ اولیا، کلاس و گزارش حضور"),
    ("04-finance", "/#/tab/3", "امور مالی و فاکتورها", "پیوست تصویر فاکتور و جمع ماهانه"),
    ("05-meetings", "/#/Meetings", "جلسات با اولیا و صورت‌جلسه", "تصمیم‌ها، یادداشت صوتی و خروجی چاپی"),
    ("06-councils", "/#/Councils", "شوراهای مدرسه", "مصوبات و پیگیری، همه در یک‌جا"),
    ("07-links", "/#/Links", "پیوندها و شبکه‌های اجتماعی", "سامانه‌های اداری و صفحه‌های معلمانه‌ها"),
    ("08-schedule", "/#/Schedule", "برنامهٔ کلاسی و تقویم", "هفتهٔ کاری، زنگ‌ها و مناسبت‌ها"),
]

# رنگ‌های برند (هم‌خوان با اپ)
BRAND = "#6C5CD0"

def caption_html(title: str, sub: str) -> str:
    return f"""
    <div class="cap">
      <div class="t">{title}</div>
      <div class="s">{sub}</div>
    </div>"""

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        # صفحهٔ برنامه: ۳۶۰×۶۴۰ با ضریب ۳ → ۱۰۸۰×۱۹۲۰
        ctx = browser.new_context(viewport={"width": 360, "height": 640}, device_scale_factor=3,
                                  locale="fa-IR", timezone_id="Asia/Tehran")
        # راهنما/نصب/به‌روزرسانی را رد می‌کنیم تا تصویر، خودِ برنامه باشد
        ctx.add_init_script(
            "try{localStorage.setItem('moallemyar.install.dismissed','1');"
            "localStorage.setItem('moallemyar.update.dismissed.v1','1');"
            "localStorage.setItem('moallemyar.tour.v1', JSON.stringify({done:true}));}catch(e){}"
        )
        page = ctx.new_page()
        for name, path, title, sub in PAGES:
            page.goto(BASE + path, wait_until="networkidle")
            page.wait_for_timeout(2200)
            shot = SHOTS / f"{name}.png"
            page.screenshot(path=str(shot))
            print("•", shot.name, shot.stat().st_size // 1024, "KB")
        ctx.close()

        # قاب معرفی ۱۰۸۰×۱۹۲۰: تصویر برنامه + نوار عنوان
        # (از فایل HTML روی دیسک استفاده می‌کنیم تا تصویرهای file:// بارگذاری شوند)
        poster_ctx = browser.new_context(viewport={"width": 1080, "height": 1920})
        poster = poster_ctx.new_page()
        tmpdir = Path(tempfile.mkdtemp(prefix="moallemyar-frame-"))
        font_bold = Path("/home/user/moallemyar/dist/fonts/VazirmatnBold.woff2")
        for name, _p, title, sub in PAGES:
            raw = (SHOTS / f"{name}.png").resolve()
            html_file = tmpdir / f"{name}.html"
            html_file.write_text(f"""
            <html><head><meta charset="utf-8"><style>
              @font-face {{ font-family:'V'; src:url('file://{font_bold}'); font-weight:700; }}
              html,body {{ margin:0; width:1080px; height:1920px; overflow:hidden;
                font-family:'V',Tahoma,sans-serif; }}
              .wrap {{ position:relative; width:1080px; height:1920px;
                background:linear-gradient(160deg,#6C5CD0 0%,#48797D 100%); }}
              .cap {{ position:absolute; top:78px; right:64px; left:64px; text-align:right; color:#fff; }}
              .t {{ font-size:66px; font-weight:700; line-height:1.35; }}
              .s {{ font-size:34px; opacity:.9; margin-top:14px; }}
              .phone {{ position:absolute; top:430px; right:130px; width:820px; height:1456px;
                border-radius:56px; overflow:hidden; box-shadow:0 40px 90px rgba(20,15,60,.45);
                border:14px solid #141a2b; background:#fff; }}
              .phone img {{ width:100%; height:100%; display:block; }}
            </style></head><body><div class="wrap">
              <div class="cap"><div class="t">{title}</div><div class="s">{sub}</div></div>
              <div class="phone"><img src="file://{raw}"></div>
            </div></body></html>""", encoding="utf-8")
            poster.goto(html_file.as_uri())
            poster.wait_for_timeout(700)
            poster.screenshot(path=str(MKT / f"{name}-frame.png"))
            print("• قاب:", name)
        poster_ctx.close()
        browser.close()

    # آیکون ۵۱۲ و تصویر شاخص ۱۰۲۴×۵۰۰ از آیکون رسمی
    try:
        from PIL import Image
        icon = Image.open(Path("/home/user/moallemyar/web/icons/v4/icon-512.png")).convert("RGBA")
        icon.save(OUT / "icon-512.png")
        canvas = Image.new("RGB", (1024, 500), "#48797D")
        # گرادیان ساده
        px = canvas.load()
        for y in range(500):
            for x in range(1024):
                t = (x / 1024 * 0.6 + y / 500 * 0.4)
                r = int(108 * (1 - t) + 72 * t)
                g = int(92 * (1 - t) + 121 * t)
                b = int(208 * (1 - t) + 125 * t)
                px[x, y] = (r, g, b)
        big = icon.resize((300, 300), Image.LANCZOS)
        canvas.paste(big, (72, 100), big)
        canvas.save(OUT / "feature-graphic.png")
        print("• icon-512.png و feature-graphic.png ساخته شد")
    except Exception as e:  # noqa: BLE001
        print("! ساخت آیکون/کاور:", e)

if __name__ == "__main__":
    main()

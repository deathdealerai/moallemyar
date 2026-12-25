#!/usr/bin/env python3
"""
معلم‌یار — ساخت همهٔ آیکون‌های برنامه از یک «مرجع واحد» لوگو
طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵

قاعده‌های هندسی (تا لوگو هیچ‌جا کراپ/پوشانده نشود):
  • همهٔ آیکون‌ها با bbox واقعیِ لوگو «دقیقاً وسط» می‌نشینند (حاشیهٔ چهار طرف مساوی).
  • آیکون تطبیقی اندروید (foreground 108dp): لوگو طوری کوچک می‌شود که قطر جعبهٔ
    لوگو ≤ ۰٫۶۰ کانواس باشد؛ ناحیهٔ ایمنِ ماسک‌ها ۶۶/۱۰۸ = ۰٫۶۱ است، پس دایره،
    اسکوئرکل، مربع گردگوشه و قطره هم چیزی از آن نمی‌برند.
  • آیکون گرد (ic_launcher_round): چون ماسک دایرهٔ کامل است، لوگو کوچک‌تر (۰٫۵۰).
  • آیکون مربعی قدیمی/فروشگاه/آی‌او‌اس: ۰٫۵۸ (گوشه‌ها فقط گردگوشه می‌شوند).
  • وب: icon-* = ۰٫۷۴ (بدون ماسک)، maskable-* = ۰٫۵۶ (ناحیهٔ ایمن ۸۰٪)،
    apple-touch = ۰٫۶۲، فاوآیکون کوچک = ۰٫۸۶ (خوانایی در ۱۶px بدون برش).
اجرا:  python3 tools/icons/make_icons.py
"""
from PIL import Image
import numpy as np
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'assets', 'android-icon-foreground.png')  # لوگوی سفید روی شفاف (وسط‌چین)
BG = (79, 123, 126, 255)  # #4F7B7E — همان themeColor برنامه

def load_logo() -> Image.Image:
    """لوگو را به bbox واقعیِ پیکسل‌ها می‌برد (حاشیهٔ شفاف دورش بریده می‌شود)."""
    im = Image.open(SRC).convert('RGBA')
    a = np.array(im)
    alpha = a[..., 3] > 24
    ys, xs = np.nonzero(alpha)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    return im.crop((x0, y0, x1 + 1, y1 + 1))

def fit(img: Image.Image, frac: float, size: int) -> Image.Image:
    """لوگو را مقیاس می‌دهد؛ ابعاد نهایی طوری‌اند که (size−w) و (size−h) زوج باشند.

    چرا زوج؟ تا با تقسیم صحیح، حاشیهٔ چپ/راست و بالا/پایین «دقیقاً» برابر شود و
    لوگو حتی یک پیکسل هم به کنار نچسبد (وسط‌چینی پیکسل‌دقیق).
    """
    w, h = img.size
    target = size * frac
    for d in (0, 1, 2):  # اصلاح پیکسلی برای رسیدن به چیدمان دقیق
        t = int(round(target)) - d
        scale = t / max(w, h)
        nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
        if (size - nw) % 2 == 0 and (size - nh) % 2 == 0:
            return img.resize((nw, nh), Image.LANCZOS)
    return img.resize((nw, nh), Image.LANCZOS)

def centered_canvas(logo: Image.Image, size: int, bg=None, circle=False) -> Image.Image:
    """بوم با لوگوی دقیقاً وسط‌چین (حاشیهٔ مساوی در چهار طرف)."""
    if bg is None:
        canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    elif circle:
        canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        from PIL import ImageDraw
        ImageDraw.Draw(canvas).ellipse([0, 0, size - 1, size - 1], fill=bg)
    else:
        canvas = Image.new('RGBA', (size, size), bg)
    x = (size - logo.size[0]) // 2
    y = (size - logo.size[1]) // 2
    canvas.alpha_composite(logo, (x, y))
    return canvas

def save(img: Image.Image, path: str):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, optimize=True)
    print('  ✓', os.path.relpath(path, ROOT), img.size)

def main():
    logo = load_logo()
    print('مرجع لوگو:', logo.size)

    # ---- دارایی‌های اصلی اپ (Expo/Play/iOS) ----
    save(centered_canvas(fit(logo, 0.58, 1024), 1024, BG), os.path.join(ROOT, 'assets', 'icon.png'))
    save(centered_canvas(fit(logo, 0.58, 256), 256, BG), os.path.join(ROOT, 'assets', 'icon-256.png'))
    save(centered_canvas(fit(logo, 0.80, 128), 128, BG), os.path.join(ROOT, 'assets', 'favicon.png'))

    # آیکون تطبیقی: پیش‌زمینهٔ شفاف + پس‌زمینهٔ یک‌رنگ + مونوکروم
    save(centered_canvas(fit(logo, 0.50, 1024), 1024), os.path.join(ROOT, 'assets', 'android-icon-foreground.png'))
    save(Image.new('RGBA', (1024, 1024), BG), os.path.join(ROOT, 'assets', 'android-icon-background.png'))
    save(centered_canvas(fit(logo, 0.50, 1024), 1024), os.path.join(ROOT, 'assets', 'android-icon-monochrome.png'))
    adaptive = Image.alpha_composite(Image.new('RGBA', (1024, 1024), BG), centered_canvas(fit(logo, 0.50, 1024), 1024))
    save(adaptive, os.path.join(ROOT, 'assets', 'adaptive-icon.png'))
    save(centered_canvas(fit(logo, 0.52, 1024), 1024), os.path.join(ROOT, 'assets', 'splash-icon.png'))

    # ---- منابع اندروید (همان چیزی که در APK می‌رود) ----
    dens = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
    for name, base in dens.items():
        d = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res', f'mipmap-{name}')
        save(centered_canvas(fit(logo, 0.58, base), base, BG), os.path.join(d, 'ic_launcher.webp'))
        save(centered_canvas(fit(logo, 0.50, base), base, BG, circle=True), os.path.join(d, 'ic_launcher_round.webp'))
        fg = int(base * 108 / 48)  # 108dp در همان چگالی
        save(centered_canvas(fit(logo, 0.50, fg), fg), os.path.join(d, 'ic_launcher_foreground.webp'))
        save(centered_canvas(fit(logo, 0.50, fg), fg), os.path.join(d, 'ic_launcher_monochrome.webp'))
        save(Image.new('RGBA', (fg, fg), BG), os.path.join(d, 'ic_launcher_background.webp'))

    # ---- آیکون‌های وب/PWA ----
    web = os.path.join(ROOT, 'web', 'icons', 'v4')
    for s in (16, 32, 48, 64, 96, 128, 152, 167, 180, 192, 256, 384, 512):
        frac = 0.80 if s <= 32 else 0.74
        save(centered_canvas(fit(logo, frac, s), s, BG), os.path.join(web, f'icon-{s}.png'))
    for s in (192, 512):
        save(centered_canvas(fit(logo, 0.56, s), s, BG), os.path.join(web, f'maskable-{s}.png'))
    save(centered_canvas(fit(logo, 0.62, 180), 180, BG), os.path.join(web, 'apple-touch-icon.png'))
    print('تمام شد.')

if __name__ == '__main__':
    main()

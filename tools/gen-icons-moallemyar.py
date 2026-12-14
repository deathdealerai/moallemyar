#!/usr/bin/env python3
"""
ساخت همهٔ آیکون‌های معلم‌یار از لوگوی رسمی آپلودشده.
منبع: icons-v4/master/moallemyar-logo.png (تصویر مربع ۲۰۴۸ با زمینهٔ سبزآبی و خطاطی سفید «معلم‌یار»)
خروجی‌ها:
  • assets/icon.png، adaptive-icon، favicon، android-icon-*، logo-transparent، splash
  • web/icons/v4/* (۱۶ تا ۵۱۲ + maskable + apple-touch)
  • store/bazaar/icon-512.png
  • اگر پوشهٔ android ساخته شده باشد: mipmapها و splashscreen اندروید
اجرا:  python3 tools/gen-icons-moallemyar.py [مسیر-تصویر-لوگو]
"""
from pathlib import Path
from statistics import median
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
MASTER_DIR = ROOT / 'icons-v4' / 'master'
SRC = MASTER_DIR / 'moallemyar-logo.png'
WHITE = MASTER_DIR / 'logo-white-moallemyar.png'


def sample_bg(src: Image.Image):
    """میانهٔ رنگ چهار گوشهٔ تصویر = رنگ رسمی زمینهٔ برند"""
    w, h = src.size
    b = max(10, w // 10)
    pts = []
    for box in [(0, 0, b, b), (w - b, 0, w, b), (0, h - b, b, h), (w - b, h - b, w, h)]:
        crop = src.crop(box)
        px = list(crop.getdata())[::997]
        pts += px
    return tuple(int(median(c)) for c in zip(*pts))


def white_logo(src: Image.Image) -> Image.Image:
    """لوگوی سفید روی شفاف: زمینهٔ سبزآبی روشنایی ~۱۲۳ و لوگو ~۲۵۰ دارد؛ رمپ نرم برای لبه‌ها"""
    lum = src.convert('L')
    alpha = lum.point(lambda v: 0 if v < 150 else (255 if v > 215 else int((v - 150) * 255 / 65)))
    white = Image.new('RGBA', src.size, (255, 255, 255, 0))
    white.putalpha(alpha)
    bbox = white.getbbox()
    return white.crop(bbox) if bbox else white


def fit(canvas: int, logo: Image.Image, ratio: float) -> Image.Image:
    w = int(canvas * ratio)
    h = max(1, int(logo.size[1] * w / logo.size[0]))
    small = logo.resize((w, h), Image.LANCZOS)
    out = Image.new('RGBA', (canvas, canvas), (0, 0, 0, 0))
    out.alpha_composite(small, ((canvas - w) // 2, (canvas - h) // 2))
    return out


def circle(img: Image.Image) -> Image.Image:
    mask = Image.new('L', img.size, 0)
    d = ImageDraw.Draw(mask)
    d.ellipse([0, 0, img.size[0] - 1, img.size[1] - 1], fill=255)
    out = img.copy()
    out.putalpha(mask)
    return out


def main() -> None:
    src_path = Path(sys.argv[1]) if len(sys.argv) > 1 else SRC
    src = Image.open(src_path).convert('RGB')
    MASTER_DIR.mkdir(parents=True, exist_ok=True)
    # نسخهٔ مرجع پروژه با بیشینهٔ ۲۰۴۸ نگه داشته می‌شود (عین آپلود کاربر)
    src.save(SRC)
    bg = sample_bg(src)
    hexcol = '#%02X%02X%02X' % bg
    print(f'رنگ زمینهٔ برند: {hexcol} {bg}')

    logo = white_logo(src)
    logo.save(WHITE)

    # ── آیکون اصلی اپ: خود تصویر رسمی، بدون بازترکیب ──
    src.resize((1024, 1024), Image.LANCZOS).save(ROOT / 'assets' / 'icon.png')
    src.resize((1024, 1024), Image.LANCZOS).save(ROOT / 'assets' / 'adaptive-icon.png')
    src.resize((48, 48), Image.LANCZOS).save(ROOT / 'assets' / 'favicon.png')
    src.resize((512, 512), Image.LANCZOS).save(ROOT / 'store' / 'bazaar' / 'icon-512.png')

    # لوگوی شفاف (Splash/Drawer) با بیشینهٔ عرض ۱۰۲۴
    tw = 1024
    th = max(1, int(logo.size[1] * tw / logo.size[0]))
    logo.resize((tw, th), Image.LANCZOS).save(ROOT / 'assets' / 'logo-transparent.png')

    # آیکون تطبیقی اندروید: پیش‌زمینهٔ شفاف در ناحیهٔ امن + زمینهٔ یکدست برند
    fit(1024, logo, 0.62).save(ROOT / 'assets' / 'android-icon-foreground.png')
    Image.new('RGB', (1024, 1024), bg).save(ROOT / 'assets' / 'android-icon-background.png')
    fit(1024, logo, 0.62).save(ROOT / 'assets' / 'android-icon-monochrome.png')

    # صفحهٔ شروع Expo: لوگوی شفاف روی رنگ پس‌زمینهٔ app.json
    fit(1024, logo, 0.86).save(ROOT / 'assets' / 'splash.png')

    # ── وب (PWA) ──
    web = ROOT / 'web' / 'icons' / 'v4'
    web.mkdir(parents=True, exist_ok=True)
    for s in (16, 32, 48, 64, 96, 128, 152, 167, 180, 192, 256, 384, 512):
        src.resize((s, s), Image.LANCZOS).save(web / f'icon-{s}.png')
    for s in (192, 512):
        # ماسک‌پذیر: تصویر کامل با حاشیهٔ امن روی زمینهٔ برند
        inner = int(s * 0.8)
        canvas = Image.new('RGB', (s, s), bg)
        canvas.paste(src.resize((inner, inner), Image.LANCZOS), ((s - inner) // 2, (s - inner) // 2))
        canvas.save(web / f'maskable-{s}.png')
    src.resize((180, 180), Image.LANCZOS).save(web / 'apple-touch-icon.png')

    # ── منابع بومی اندروید (فقط اگر prebuild شده باشد) ──
    res = ROOT / 'android' / 'app' / 'src' / 'main' / 'res'
    if (ROOT / 'android').exists():
        dens = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
        fg_dens = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}
        for name, size in dens.items():
            d = res / f'mipmap-{name}'
            d.mkdir(parents=True, exist_ok=True)
            src.resize((size, size), Image.LANCZOS).convert('RGBA').save(d / 'ic_launcher.webp', 'WEBP', quality=95, method=6)
            circle(src.resize((size, size), Image.LANCZOS).convert('RGBA')).save(d / 'ic_launcher_round.webp', 'WEBP', quality=95, method=6)
        for name, size in fg_dens.items():
            d = res / f'mipmap-{name}'
            d.mkdir(parents=True, exist_ok=True)
            fit(size, logo, 0.62).save(d / 'ic_launcher_foreground.webp', 'WEBP', quality=95, method=6)
            Image.new('RGBA', (size, size), bg + (255,)).save(d / 'ic_launcher_background.webp', 'WEBP', quality=95, method=6)
            fit(size, logo, 0.62).save(d / 'ic_launcher_monochrome.webp', 'WEBP', quality=95, method=6)
        for name, size in {'mdpi': 288, 'hdpi': 432, 'xhdpi': 576, 'xxhdpi': 864, 'xxxhdpi': 1152}.items():
            d = res / f'drawable-{name}'
            d.mkdir(parents=True, exist_ok=True)
            fit(size, logo, 0.72).save(d / 'splashscreen_logo.png')

    print(f'✓ آیکون‌های معلم‌یار ساخته شد — رنگ برند {hexcol}')


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""
ساخت همهٔ آیکون‌های معلم‌یار از تصویر مرجع (icons-v4).

منبع: `icons-v4/master/seedream-5.0-pro.png` (طرح تازه: لوگوی «مدیر» روی زمینهٔ سبزآبی)
خروجی‌ها:
  • assets/icon.png، adaptive-icon، favicon، android-icon-*
  • web/icons/v4/* (۱۶ تا ۵۱۲ + maskable + apple-touch)
  • android/app/src/main/res/mipmap-*/ic_launcher*.webp (آیکون APK)
  • android/app/src/main/res/drawable-*/splashscreen_logo.png (صفحهٔ شروع اندروید)
  • assets/splash.png (صفحهٔ شروع Expo)

اجرا:  python3 tools/gen-icons-v4.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'icons-v4' / 'master' / 'seedream-5.0-pro.png'
LOGO = ROOT / 'icons-v4' / 'master' / 'logo-white.png'      # لوگوی سفید روی شفاف
BACKDROP = ROOT / 'icons-v4' / 'master' / 'backdrop.png'    # زمینهٔ تمام‌صفحه

TEAL = (72, 121, 125)      # #48797D — رنگ رسمی برند


def white_logo() -> Image.Image:
    """لوگوی سفید با کانال آلفا از تصویر مرجع (پیکسل‌های روشن = لوگو)"""
    if LOGO.exists():
        return Image.open(LOGO).convert('RGBA')
    src = Image.open(SRC).convert('RGB')
    lum = src.convert('L')
    # زمینهٔ سبزآبی روشنایی ~۱۱۸ دارد و لوگو ~۲۵۰؛ فاصلهٔ نرم برای لبه‌های نرم
    alpha = lum.point(lambda v: 0 if v < 150 else (255 if v > 215 else int((v - 150) * 255 / 65)))
    white = Image.new('RGBA', src.size, (255, 255, 255, 0))
    white.putalpha(alpha)
    bbox = white.getbbox()
    white = white.crop(bbox)
    white.save(LOGO)
    return white


def backdrop() -> Image.Image:
    """زمینهٔ تیره/تمام‌صفحهٔ برند"""
    if BACKDROP.exists():
        return Image.open(BACKDROP).convert('RGB')
    img = Image.new('RGB', (1024, 1024), TEAL)
    img.save(BACKDROP)
    return img


def fit(canvas: int, logo: Image.Image, ratio: float) -> Image.Image:
    """لوگو با عرض `ratio` از بوم، وسط‌چین، روی زمینهٔ شفاف"""
    w = int(canvas * ratio)
    h = int(logo.size[1] * w / logo.size[0])
    small = logo.resize((w, h), Image.LANCZOS)
    out = Image.new('RGBA', (canvas, canvas), (0, 0, 0, 0))
    out.alpha_composite(small, ((canvas - w) // 2, (canvas - h) // 2))
    return out


def square(size: int, logo: Image.Image, bg: Image.Image, logo_ratio: float = 0.82) -> Image.Image:
    """آیکون مربع تمام‌صفحه: زمینهٔ برند + لوگوی سفید وسط"""
    base = bg.resize((size, size), Image.LANCZOS).convert('RGBA')
    base.alpha_composite(fit(size, logo, logo_ratio))
    return base


def rounded(img: Image.Image, radius_ratio: float = 0.22) -> Image.Image:
    mask = Image.new('L', img.size, 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, img.size[0] - 1, img.size[1] - 1], radius=int(img.size[0] * radius_ratio), fill=255)
    out = img.copy()
    out.putalpha(mask)
    return out


def circle(img: Image.Image) -> Image.Image:
    mask = Image.new('L', img.size, 0)
    d = ImageDraw.Draw(mask)
    d.ellipse([0, 0, img.size[0] - 1, img.size[1] - 1], fill=255)
    out = img.copy()
    out.putalpha(mask)
    return out


def main() -> None:
    logo = white_logo()
    bg = backdrop()
    (ROOT / 'web' / 'icons' / 'v4').mkdir(parents=True, exist_ok=True)

    # ── آیکون اپ (Expo / APK / iOS) ──────────────────────────────────────
    square(1024, logo, bg).convert('RGB').save(ROOT / 'assets' / 'icon.png')
    square(1024, logo, bg).convert('RGB').save(ROOT / 'assets' / 'adaptive-icon.png')
    square(48, logo, bg, 0.9).convert('RGB').save(ROOT / 'assets' / 'favicon.png')

    # آیکون تطبیقی اندروید: پیش‌زمینهٔ شفاف (لوگو در ناحیهٔ ایمن ۶۰٪) + زمینهٔ یکدست
    fit(1024, logo, 0.58).save(ROOT / 'assets' / 'android-icon-foreground.png')
    Image.new('RGB', (1024, 1024), TEAL).save(ROOT / 'assets' / 'android-icon-background.png')
    fit(1024, logo, 0.58).save(ROOT / 'assets' / 'android-icon-monochrome.png')

    # ── وب (PWA) ────────────────────────────────────────────────────────
    web = ROOT / 'web' / 'icons' / 'v4'
    for s in (16, 32, 48, 64, 96, 128, 152, 167, 180, 192, 256, 384, 512):
        square(s, logo, bg, 0.86).convert('RGB').save(web / f'icon-{s}.png')
    for s in (192, 512):
        # ماسک‌پذیر: لوگو کاملاً داخل دایرهٔ ایمن (۸۰٪) می‌ماند
        square(s, logo, bg, 0.62).convert('RGB').save(web / f'maskable-{s}.png')
    square(180, logo, bg, 0.82).convert('RGB').save(web / 'apple-touch-icon.png')

    # ── آیکون‌های بومی اندروید (داخل APK) ────────────────────────────────
    res = ROOT / 'android' / 'app' / 'src' / 'main' / 'res'
    dens = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
    fg_dens = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}
    for name, size in dens.items():
        d = res / f'mipmap-{name}'
        d.mkdir(parents=True, exist_ok=True)
        square(size, logo, bg, 0.86).convert('RGBA').save(d / 'ic_launcher.webp', 'WEBP', quality=95, method=6)
        circle(square(size, logo, bg, 0.70)).save(d / 'ic_launcher_round.webp', 'WEBP', quality=95, method=6)
    for name, size in fg_dens.items():
        d = res / f'mipmap-{name}'
        fit(size, logo, 0.58).save(d / 'ic_launcher_foreground.webp', 'WEBP', quality=95, method=6)
        Image.new('RGBA', (size, size), TEAL + (255,)).save(d / 'ic_launcher_background.webp', 'WEBP', quality=95, method=6)
        fit(size, logo, 0.58).save(d / 'ic_launcher_monochrome.webp', 'WEBP', quality=95, method=6)

    # ── صفحهٔ شروع اندروید ──────────────────────────────────────────────
    for name, size in {'mdpi': 288, 'hdpi': 432, 'xhdpi': 576, 'xxhdpi': 864, 'xxxhdpi': 1152}.items():
        d = res / f'drawable-{name}'
        d.mkdir(parents=True, exist_ok=True)
        fit(size, logo, 0.72).save(d / 'splashscreen_logo.png')

    # ── صفحهٔ شروع Expo (وب/گوشی) ───────────────────────────────────────
    fit(1024, logo, 0.86).save(ROOT / 'assets' / 'splash.png')

    print('✓ آیکون‌های v4 ساخته شد')
    for p in [ROOT / 'web' / 'icons' / 'v4', ROOT / 'android' / 'app' / 'src' / 'main' / 'res']:
        print(f'  • {p.relative_to(ROOT)}')


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""
ساخت آیکون‌های برنامه از لوگوی اصلی، با فاصلهٔ یکسان تا لبهٔ ماسک دایره‌ای.

چرا؟ در نسخهٔ قبلی، لوگو تا نزدیک لبهٔ آیکون می‌رفت و در ماسک دایره‌ای لانچر
اندروید، فاصله‌ها نامتقارن دیده می‌شد. قاعدهٔ اینجا ساده است: کادر لوگو
(نقطه‌های اکستریم آن) روی محیط یک دایرهٔ هم‌مرکز می‌نشیند، پس فاصله تا لبه در
چهار جهت یکسان می‌شود و مرکز بصری لوگو دقیقاً مرکز آیکون است.

خروجی‌ها:
  assets/android-icon-foreground.png  (شفاف، برای آیکون تطبیقی اندروید ۸+)
  assets/android-icon-monochrome.png  (همان، برای آیکون تک‌رنگ اندروید ۱۳+)
  assets/android-icon-background.png  (رنگ برند یکدست)
  assets/icon.png                     (آیکون مربعی قدیمی/فروشگاه، ۱۰۲۴)
  assets/icon-256.png                 (نمونهٔ کوچک)
  market/icon-512.png                 (آیکون فهرست فروشگاه)
  assets/favicon.png                  (۷۲×۷۲ برای وب)

اجرا:  python3 tools/make-icons.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC_LOGO = ROOT / "assets" / "logo-transparent.png"
BRAND = (79, 123, 126, 255)  # #4F7B7E
CANVAS = 1024
# شعاع «محدودهٔ امن» اندروید: ۶۶٪ قطر قابل دیدن است؛ کمی محافظه‌کارتر می‌گیریم
SAFE_RADIUS_RATIO = 0.315  # از نیم‌قطر بوم


def ink_layer(size: int = CANVAS) -> Image.Image:
    """لوگوی سفید، بریده تا مرز مرکب و کوچک‌شده تا در دایرهٔ امن جا شود"""
    logo = Image.open(SRC_LOGO).convert("RGBA")
    bbox = logo.getchannel("A").getbbox()
    logo = logo.crop(bbox)  # فقط مرکب

    safe_r = size * SAFE_RADIUS_RATIO
    half_diagonal = ((logo.width / 2) ** 2 + (logo.height / 2) ** 2) ** 0.5
    scale = safe_r / half_diagonal
    new_size = (max(1, round(logo.width * scale)), max(1, round(logo.height * scale)))
    logo = logo.resize(new_size, Image.LANCZOS)
    return logo


def centered(logo: Image.Image, size: int, background=None) -> Image.Image:
    """قرار دادن مرکز لوگو روی مرکز بوم (فاصلهٔ چهار طرف یکسان)"""
    canvas = Image.new("RGBA", (size, size), background if background else (0, 0, 0, 0))
    x = (size - logo.width) // 2
    y = (size - logo.height) // 2
    canvas.alpha_composite(logo, (x, y))
    return canvas


def main() -> None:
    logo = ink_layer()

    fg_path = ROOT / "assets" / "android-icon-foreground.png"
    centered(logo, CANVAS).save(fg_path)

    mono = Image.new("RGBA", logo.size, (255, 255, 255, 255))
    centered(mono, CANVAS).save(ROOT / "assets" / "android-icon-monochrome.png")

    Image.new("RGBA", (CANVAS, CANVAS), BRAND).save(ROOT / "assets" / "android-icon-background.png")

    # آیکون مربعی: مرکب کمی بزرگ‌تر (۵۶٪ عرض بوم) چون ماسک دایره‌ای روی آن نیست
    square = logo.resize(
        (round(logo.width * 1.16), round(logo.height * 1.16)), Image.LANCZOS
    )
    centered(square, CANVAS, BRAND).convert("RGB").save(ROOT / "assets" / "icon.png")
    centered(square, CANVAS, BRAND).convert("RGB").resize((256, 256), Image.LANCZOS).save(
        ROOT / "assets" / "icon-256.png"
    )

    market = ROOT / "market"
    market.mkdir(exist_ok=True)
    m_logo = logo.resize((round(logo.width * 0.72), round(logo.height * 0.72)), Image.LANCZOS)
    centered(m_logo, 512, BRAND).convert("RGB").save(market / "icon-512.png")

    fav = logo.resize((round(logo.width * 0.30), round(logo.height * 0.30)), Image.LANCZOS)
    centered(fav, 72, BRAND).convert("RGB").save(ROOT / "assets" / "favicon.png")

    # گزارش کوتاه برای بازبینی
    w, h = logo.size
    print(f"مرکب ساخته‌شده: {w}×{h} در بوم {CANVAS} (قطر امن {round(CANVAS * SAFE_RADIUS_RATIO * 2)})")
    print("✔ آیکون‌ها به‌روزرسانی شدند")


if __name__ == "__main__":
    main()

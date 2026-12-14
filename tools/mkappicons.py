"""بازتولید آیکون‌های معلم‌یار به‌صورت «پُر تا لبه» (full-bleed)

مشکل: آیکون‌های maskable و لایهٔ adaptive با حاشیهٔ امن ۱۵٪ ساخته شده بودند؛ روی اندروید
که خودش ماسک می‌زند، این حاشیه به‌شکل «فضای خالی» دیده می‌شد.
راه‌حل: طرح ۱٫۱۲ برابر بزرگ می‌شود تا گوشه‌های گردِ فایل اصلی بیرون از کادر بیفتند؛
نتیجه یک مربع تمام‌لبه است که ماسک سیستم رویش می‌نشیند و هیچ فاصله‌ای نمی‌ماند.
"""
from PIL import Image

SRC = 'assets/icon.png'
SCALE = 1.12

im = Image.open(SRC).convert('RGBA')
W, H = im.size
big = im.resize((int(W * SCALE), int(H * SCALE)), Image.LANCZOS)
ox = (big.width - W) // 2
oy = (big.height - H) // 2
full = big.crop((ox, oy, ox + W, oy + H))          # مربع تمام‌لبه، بدون گوشهٔ شفاف
full_rgb = Image.new('RGB', full.size, (22, 42, 98))
full_rgb.paste(full, (0, 0), full)

def save(img, path):
    img.save(path, optimize=True)
    print(f'{path:46s} {img.size} {img.mode}')

# ---- سازندهٔ اپ (iOS/EAS + پیش‌نمایش) ----
save(full_rgb, 'assets/icon.png')
save(full, 'assets/android-icon-foreground.png')          # لایهٔ پیش‌زمینهٔ adaptive، تمام‌لبه
save(full_rgb, 'assets/adaptive-icon.png')

# ---- پس‌زمینهٔ adaptive: رنگ یکدست هم‌رنگ لبهٔ آیکون ----
bg = Image.new('RGB', (1024, 1024), (18, 34, 80))
save(bg, 'assets/android-icon-background.png')

# ---- favicon ----
save(full.convert('RGB').resize((48, 48), Image.LANCZOS), 'assets/favicon.png')

# ---- آیکون‌های PWA (وب) ----
for size, name in [(192, 'icon-192.png'), (512, 'icon-512.png')]:
    save(full_rgb.resize((size, size), Image.LANCZOS), f'web/icons/{name}')
    save(full_rgb.resize((size, size), Image.LANCZOS), f'dist/icons/{name}')
# maskable: همان طرح تمام‌لبه (اندروید خودش ماسک می‌زند)
save(full_rgb.resize((512, 512), Image.LANCZOS), 'web/icons/maskable-512.png')
save(full_rgb.resize((512, 512), Image.LANCZOS), 'dist/icons/maskable-512.png')
# iOS: اپل خودش گوشه‌گرد می‌کند، بدون شفافیت
save(full_rgb.resize((180, 180), Image.LANCZOS), 'web/icons/apple-touch-icon.png')
save(full_rgb.resize((180, 180), Image.LANCZOS), 'dist/icons/apple-touch-icon.png')

# ---- آیکون ۱۵۲ برای iOS/ویندوز کوچک و ۳۲ برای زبانه ----
save(full_rgb.resize((152, 152), Image.LANCZOS), 'web/icons/icon-152.png')
save(full_rgb.resize((32, 32), Image.LANCZOS), 'web/icons/icon-32.png')

print('done — full-bleed icon set')

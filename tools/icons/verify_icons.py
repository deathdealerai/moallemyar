#!/usr/bin/env python3
"""
معلم‌یار — بازرسی آیکون‌ها: وسط‌چینی و «هیچ‌جای لوگو کراپ/پوشانده نشود»
طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵

چه چیزی را می‌سنجد؟
  ۱) وسط‌چینی: |حاشیهٔ چپ−راست| ≤ ۱px و |بالا−پایین| ≤ ۱px (نسبت به bbox لوگو)
  ۲) ایمنی ماسک: لوگو زیر ماسک‌های واقعی سیستم‌عامل‌ها کامل می‌ماند:
     دایره ۶۶/۱۰۸ (اندروید تطبیقی)، اسکوئرکل، مربع گردگوشه، دایره ۸۰٪ (maskable)،
     مربع گردگوشهٔ iOS؛ درصد پیکسل بریده‌شده باید ۰ باشد.
  ۳) فاوآیکون‌ها: هیچ پیکسلی از لوگو نباید به لبهٔ بوم بچسبد (حاشیه ≥ ۲٪).
اجرا: python3 tools/icons/verify_icons.py   (خروج ۱ = ایراد)
"""
import os, sys, glob

try:
    from PIL import Image, ImageDraw
    import numpy as np
except ModuleNotFoundError:  # محلی که Pillow ندارد (مثلاً رانر بدون pip)
    print('⏭️ Pillow نصب نیست — این آزمون رد شد؛ آزمون وسط‌چینی PNG در `npm test` اجرا می‌شود.')
    sys.exit(0)

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

def logo_mask(path: str):
    """ماسک «لوگو»: پیکسل‌هایی که رنگشان با رنگِ غالب پس‌زمینه فرق دارد.

    نکته: مرجع، رنگِ غالب تصویر است نه گوشه — آیکون گرد/شفاف گوشهٔ خالی دارد و
    اگر گوشه مرجع شود، خودِ دایرهٔ پس‌زمینه «لوگو» شمرده می‌شود (خطای سنجش).
    """
    im = Image.open(path).convert('RGBA')
    a = np.array(im)
    n = im.size[0]
    rgb = a[..., :3].astype(np.int32)
    # رنگ غالب (mode) روی نمونهٔ کاهش‌یافته برای سرعت
    flat = rgb.reshape(-1, 3)[::max(1, rgb.reshape(-1, 3).shape[0] // 20000)]
    codes = flat[:, 0] * 65536 + flat[:, 1] * 256 + flat[:, 2]
    vals, counts = np.unique(codes, return_counts=True)
    bgcode = int(vals[counts.argmax()])
    bg = np.array([(bgcode >> 16) & 255, (bgcode >> 8) & 255, bgcode & 255])
    diff = np.abs(rgb - bg).sum(axis=2)
    # پیکسل‌های کاملاً شفاف «پس‌زمینه»اند، نه لوگو (آیکون گرد/شفاف)
    mask = (diff > 40) & (a[..., 3] > 24)
    if a[..., 3].max() < 250 and mask.sum() == 0:
        mask = a[..., 3] > 24
    return mask, n

def circle(n, frac):
    m = Image.new('L', (n, n), 0)
    d = int(n * frac)
    o = (n - d) // 2
    ImageDraw.Draw(m).ellipse([o, o, o + d - 1, o + d - 1], fill=255)
    return np.array(m) > 127

def rounded(n, inset, radius):
    m = Image.new('L', (n, n), 0)
    o = int(n * inset)
    ImageDraw.Draw(m).rounded_rectangle([o, o, n - 1 - o, n - 1 - o], radius=int(n * radius), fill=255)
    return np.array(m) > 127

def squircle(n, frac):
    s = n
    y, x = np.mgrid[0:s, 0:s]
    c = (s - 1) / 2
    r = s * frac / 2
    return (np.abs((x - c) / r) ** 4 + np.abs((y - c) / r) ** 4) <= 1

def teardrop(n, frac):
    m = Image.new('L', (n, n), 0)
    d = int(n * frac)
    o = (n - d) // 2
    dr = ImageDraw.Draw(m)
    dr.ellipse([o, o, o + d - 1, o + d - 1], fill=255)
    dr.rectangle([n - 1 - o - d * 0.16, n - 1 - o - d * 0.16, n - 1, n - 1], fill=0)
    return np.array(m) > 127

# آیکون تطبیقی: کل بوم ۱۰۸dp است و فقط ۶۶dp وسط تضمین‌شده است
ADAPTIVE_MASKS = {
    'دایره ۶۶/۱۰۸': lambda n: circle(n, 66 / 108),
    'اسکوئرکل': lambda n: squircle(n, 0.72),
    'مربع گردگوشه': lambda n: rounded(n, 0.10, 0.16),
    'قطره': lambda n: teardrop(n, 66 / 108),
}
# آیکون کامل (قدیمی/فروشگاه/وب): ماسک سیستم‌عامل داخل خود بوم می‌افتد
FULL_MASKS = {
    'دایرهٔ کامل': lambda n: circle(n, 1.0),
    'گردگوشهٔ اندروید': lambda n: rounded(n, 0.0, 0.16),
    'گردگوشهٔ iOS': lambda n: rounded(n, 0.0, 0.22),
    'اسکوئرکل': lambda n: squircle(n, 1.0),
}
# آیکون maskable وب: ناحیهٔ ایمن دایرهٔ ۸۰٪
MASKABLE_MASKS = {'maskable ۸۰٪': lambda n: circle(n, 0.80)}
# فاوآیکون: هیچ ماسکی اعمال نمی‌شود؛ فقط نباید به لبه بچسبد
NO_MASK: dict = {}

TARGETS = [
    ('assets/icon.png', 'آیکون فروشگاه/اپ', FULL_MASKS),
    ('assets/icon-256.png', 'آیکون ۲۵۶', FULL_MASKS),
    ('assets/adaptive-icon.png', 'آیکون تطبیقی (ترکیب)', ADAPTIVE_MASKS),
    ('assets/android-icon-foreground.png', 'اندروید foreground', ADAPTIVE_MASKS),
    ('assets/android-icon-monochrome.png', 'اندروید monochrome', ADAPTIVE_MASKS),
    ('assets/splash-icon.png', 'اسپلش', NO_MASK),
    ('assets/favicon.png', 'فاوآیکون', NO_MASK),
    ('web/icons/v4/icon-512.png', 'وب ۵۱۲', FULL_MASKS),
    ('web/icons/v4/icon-192.png', 'وب ۱۹۲', FULL_MASKS),
    ('web/icons/v4/icon-16.png', 'وب ۱۶', NO_MASK),
    ('web/icons/v4/icon-32.png', 'وب ۳۲', NO_MASK),
    ('web/icons/v4/maskable-512.png', 'وب maskable ۵۱۲', MASKABLE_MASKS),
    ('web/icons/v4/maskable-192.png', 'وب maskable ۱۹۲', MASKABLE_MASKS),
    ('web/icons/v4/apple-touch-icon.png', 'iOS apple-touch', FULL_MASKS),
]
for d in ('mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'):
    TARGETS.append((f'android/app/src/main/res/mipmap-{d}/ic_launcher.webp', f'{d}/ic_launcher', FULL_MASKS))
    TARGETS.append((f'android/app/src/main/res/mipmap-{d}/ic_launcher_round.webp', f'{d}/ic_launcher_round', FULL_MASKS))
    TARGETS.append((f'android/app/src/main/res/mipmap-{d}/ic_launcher_foreground.webp', f'{d}/foreground ۱۰۸', ADAPTIVE_MASKS))
    TARGETS.append((f'android/app/src/main/res/mipmap-{d}/ic_launcher_monochrome.webp', f'{d}/monochrome ۱۰۸', ADAPTIVE_MASKS))

def main():
    problems = []
    print(f'{"پرونده":52s} {"چپ-راست":>9s} {"بالا-پایین":>11s}  ماسک‌های بریده')
    for rel, label, masks in TARGETS:
        path = os.path.join(ROOT, rel)
        if not os.path.exists(path):
            problems.append(f'{rel}: پیدا نشد')
            continue
        mask, n = logo_mask(path)
        total = int(mask.sum())
        if total == 0:
            problems.append(f'{rel}: لوگو خالی است')
            continue
        ys, xs = np.nonzero(mask)
        x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
        dLR = abs(x0 - (n - 1 - x1))
        dTB = abs(y0 - (n - 1 - y1))
        cut = []
        for name, fn in masks.items():
            m = fn(n)
            lost = int((mask & ~m).sum())
            if lost:
                cut.append(f'{name}={lost/total*100:.2f}%')
                problems.append(f'{rel}: زیر ماسک «{name}» {lost/total*100:.2f}% بریده می‌شود')
        # حاشیهٔ لبه (برای فاوآیکون‌های کوچک)
        edge = 0
        if n <= 128:
            edge = min(x0, y0, n - 1 - x1, n - 1 - y1)
            if edge < max(1, int(n * 0.02)):
                problems.append(f'{rel}: لوگو به لبه چسبیده (حاشیه {edge}px)')
        if dLR > 1 or dTB > 1:
            problems.append(f'{rel}: وسط‌چین نیست (Δافقی={dLR}px، Δعمودی={dTB}px)')
        status = 'بدون برش' if not cut else ' · '.join(cut)
        print(f'{label:52s} {dLR:>9d} {dTB:>11d}  {status}')

    print()
    if problems:
        print(f'❌ {len(problems)} ایراد:')
        for p in problems:
            print('   -', p)
        return 1
    print('✅ همهٔ آیکون‌ها وسط‌چین‌اند و زیر هیچ ماسک سیستمی بریده نمی‌شوند.')
    return 0

if __name__ == '__main__':
    sys.exit(main())

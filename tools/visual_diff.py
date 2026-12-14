"""مقایسهٔ پیکسلی دو دستهٔ اسکرین‌شات (مرجع در برابر پس از بازنویسی)."""
import os
import sys

from PIL import Image, ImageChops

A = sys.argv[1]
B = sys.argv[2]
OUT = sys.argv[3] if len(sys.argv) > 3 else None
TOL = int(os.environ.get('TOL', '12'))  # اختلاف مجاز هر کانال
# آستانهٔ نویز: بخش‌های متحرک (گرادیان هدر داشبورد) در هر اجرا کمی جابه‌جا می‌شوند
NOISE = float(os.environ.get('NOISE', '1.0'))
bad = 0
for name in sorted(os.listdir(A)):
    if not name.endswith('.png'):
        continue
    pa, pb = os.path.join(A, name), os.path.join(B, name)
    if not os.path.exists(pb):
        print(f'MISSING {name}')
        bad += 1
        continue
    ia, ib = Image.open(pa).convert('RGB'), Image.open(pb).convert('RGB')
    if ia.size != ib.size:
        print(f'SIZE   {name}: {ia.size} != {ib.size}')
        bad += 1
        continue
    diff = ImageChops.difference(ia, ib).convert('L')
    mask = diff.point(lambda v: 255 if v > TOL else 0)
    n = sum(1 for v in mask.getdata() if v)
    total = ia.size[0] * ia.size[1]
    pct = 100.0 * n / total
    if n and pct <= NOISE:
        box = mask.getbbox()
        print(f'NOISE  {name}: {n} px ({pct:.3f}% ≤ آستانهٔ {NOISE}%) bbox={box}')
    elif n:
        box = mask.getbbox()
        print(f'DIFF   {name}: {n} px ({pct:.3f}%) bbox={box}')
        bad += 1
        if OUT:
            os.makedirs(OUT, exist_ok=True)
            mask.save(os.path.join(OUT, name.replace('.png', '-diff.png')))
    else:
        print(f'OK     {name}')
print('---')
print('نتیجه:', 'یکسان' if bad == 0 else f'{bad} تصویر متفاوت')

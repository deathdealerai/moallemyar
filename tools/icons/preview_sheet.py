#!/usr/bin/env python3
"""برگهٔ پیش‌نمایش: هر آیکون زیر ماسک واقعی سیستم‌عامل‌ها (برای بازبینی چشمی معلم)."""
from PIL import Image, ImageDraw, ImageFont
import numpy as np, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BG_PAGE = (245, 244, 251, 255)

def circle(n, frac=1.0):
    m = Image.new('L', (n, n), 0); d = int(n*frac); o=(n-d)//2
    ImageDraw.Draw(m).ellipse([o,o,o+d-1,o+d-1], fill=255); return m

def rounded(n, radius_frac=0.22, inset=0.0):
    m = Image.new('L', (n, n), 0); o=int(n*inset)
    ImageDraw.Draw(m).rounded_rectangle([o,o,n-1-o,n-1-o], radius=int(n*radius_frac), fill=255); return m

def squircle(n, frac=1.0):
    c=(n-1)/2; r=n*frac/2
    y,x=np.mgrid[0:n,0:n]
    inside=(np.abs((x-c)/r)**4+np.abs((y-c)/r)**4)<=1
    return Image.fromarray((inside*255).astype(np.uint8))

def masked(path, size, mask_fn):
    icon = Image.open(os.path.join(ROOT, path)).convert('RGBA').resize((size,size), Image.LANCZOS)
    m = mask_fn(size)
    out = Image.new('RGBA', (size,size), (0,0,0,0))
    out.paste(icon, (0,0), m)
    return out

CELL = 176
LABEL_H = 26
items = [
    ('اندروید تطبیقی — دایره', 'assets/adaptive-icon.png', lambda n: circle(n, 66/108)),
    ('اندروید تطبیقی — اسکوئرکل', 'assets/adaptive-icon.png', lambda n: squircle(n, 0.72)),
    ('اندروید تطبیقی — گردگوشه', 'assets/adaptive-icon.png', lambda n: rounded(n, 0.16, 0.10)),
    ('آیکون گرد قدیمی', 'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.webp', lambda n: circle(n, 1.0)),
    ('آیکون مربعی (قدیمی/فروشگاه)', 'assets/icon.png', lambda n: rounded(n, 0.16)),
    ('iOS (apple-touch)', 'web/icons/v4/apple-touch-icon.png', lambda n: rounded(n, 0.22)),
    ('وب maskable (دایرهٔ ۸۰٪)', 'web/icons/v4/maskable-512.png', lambda n: circle(n, 0.80)),
    ('وب/نصب PWA', 'web/icons/v4/icon-512.png', lambda n: rounded(n, 0.16)),
]
cols = 4
rows = (len(items)+cols-1)//cols
W, H = cols*CELL, rows*(CELL+LABEL_H) + 70
sheet = Image.new('RGBA', (W, H), BG_PAGE)
d = ImageDraw.Draw(sheet)
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
except Exception:
    font = ImageFont.load_default()
d.text((12, 16), 'Moallemyar 1.1.16 - icon masks preview / پيش‌نماي ماسک‌ها', fill=(40,52,60,255), font=font)
for i,(label, path, fn) in enumerate(items):
    r, c = divmod(i, cols)
    x = c*CELL + (CELL-140)//2
    y = 56 + r*(CELL+LABEL_H)
    sheet.alpha_composite(masked(path, 140, fn), (x, y))
    d.text((c*CELL+10, y+146), str(i+1), fill=(20,90,90,255), font=font)
out = os.path.join(ROOT, 'market', 'icon-masks-preview-1.1.16.png')
sheet.convert('RGB').save(out, optimize=True)
print('ساخته شد:', os.path.relpath(out, ROOT), sheet.size)

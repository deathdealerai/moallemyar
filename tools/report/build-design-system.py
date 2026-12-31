#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
صفحهٔ «سامانهٔ طراحی معلم‌یار» — نمای زندهٔ توکن‌ها + قبل/بعد.
مبنای اعداد: tools/e2e/_visual-metrics.mjs (قبل) و همان اسکریپت بعد از کار ۵۵.
"""
import base64, io, json, pathlib
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
EV = ROOT / 'market' / 'evidence'
OUT = ROOT / 'market' / 'design-system.html'

# ------------------------------------------------------------------ رنگ‌ها
LIGHT = dict(bg='#FAFAF7', card='#FFFFFF', cardAlt='#F1F7F6', text='#14292B', subtext='#486163',
             muted='#5A7073', border='#E3EDEC', primary='#127470', primaryDeep='#0F5F6B',
             primarySoft='#E2F2F0', accent='#0F8078', success='#0F7A38', warning='#A85A05', danger='#C42B31')
DARK = dict(bg='#0B1516', card='#122021', cardAlt='#182D2E', text='#EAF6F5', subtext='#A7C3C3',
            muted='#85A3A3', border='#1F3A3A', primary='#4FC3BD', primaryDeep='#2A9D96',
            primarySoft='#143231', accent='#7BD8D2', success='#34D399', warning='#FBBF24', danger='#F2686C')

def _rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

def lum(h):
    def f(c):
        v = c / 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = _rgb(h)
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)

def ratio(a, b):
    la, lb = lum(a), lum(b)
    hi, lo = max(la, lb), min(la, lb)
    return round((hi + 0.05) / (lo + 0.05), 2)

PAIRS = [
    ('متن اصلی روی پس‌زمینه', 'text', 'bg', 4.5),
    ('متن روی کارت', 'text', 'card', 4.5),
    ('متن ثانویه روی کارت', 'subtext', 'card', 4.5),
    ('متن کم‌رنگ (متادیتا)', 'muted', 'card', 4.5),
    ('برند روی کارت', 'primary', 'card', 4.5),
    ('موفق روی کارت', 'success', 'card', 4.5),
    ('هشدار روی کارت', 'warning', 'card', 4.5),
    ('خطر روی کارت', 'danger', 'card', 4.5),
    ('برند روی تُنِ برند', 'primary', 'primarySoft', 4.5),
]

def img64(path, width=340, quality=64):
    im = Image.open(path)
    im = im.convert('RGB')
    r = width / im.width
    im = im.resize((width, max(1, int(im.height * r))), Image.LANCZOS)
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=quality, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()

def load_metrics(p):
    try:
        return json.loads(pathlib.Path(p).read_text())
    except Exception:
        return {}

BEFORE = load_metrics('/tmp/vm.json')
AFTER = load_metrics('/tmp/vm3.json')

def row_metrics(data, key):
    v = data.get(key)
    if not v: return '—'
    return f"{v['minFont']}px · {len(v['fontSizes'])} اندازه · {v['lowContrast']} کم‌کنتراست · {v['radii']} شعاع"

# ------------------------------------------------------------------ CSS
CSS = """
:root{
  --bg:#FAFAF7; --card:#FFFFFF; --card-alt:#F1F7F6; --ink:#14292B; --sub:#486163; --muted:#5A7073;
  --line:#E3EDEC; --brand:#127470; --brand-deep:#0F5F6B; --brand-soft:#E2F2F0;
  --ok:#0F7A38; --warn:#A85A05; --bad:#C42B31;
  --r1:8px; --r2:12px; --r3:16px; --r4:20px; --r5:24px; --pill:999px;
  --s1:4px; --s2:8px; --s3:12px; --s4:16px; --s5:24px; --s6:32px; --s7:40px;
  --e1:0 4px 12px rgba(18,49,47,.05), 0 1px 2px rgba(18,49,47,.028);
  --e2:0 8px 20px rgba(18,49,47,.08), 0 2px 6px rgba(18,49,47,.048);
  --e3:0 14px 32px rgba(18,49,47,.12), 0 4px 10px rgba(18,49,47,.068);
  --t-fast:140ms; --t-normal:200ms; --ease:cubic-bezier(.2,0,0,1);
  --t12:12px; --t14:14px; --t16:16px; --t18:18px; --t21:21px; --t24:24px; --t28:28px; --t33:33px;
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);
     font-family:"Vazirmatn","Segoe UI",Tahoma,sans-serif;font-size:16px;line-height:1.7}
.wrap{max-width:1100px;margin:0 auto;padding:0 24px 64px}
header.hero{background:linear-gradient(135deg,#127470,#0F5F6B 60%,#0B4744);color:#EAFBF8;padding:44px 0 38px;border-bottom:4px solid #083B39}
header.hero h1{margin:0 0 10px;font-size:28px;line-height:1.45;font-weight:800}
header.hero p{margin:0;color:#BFE7E2;font-size:15px}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.chips span{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:4px 12px;font-size:12.5px}
h2{font-size:21px;color:#0B4F4A;margin:38px 0 14px;padding-bottom:8px;border-bottom:2px solid var(--brand-soft)}
h3{font-size:17px;color:#0F5F58;margin:24px 0 8px}
p{margin:8px 0}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);font-size:14px;margin:12px 0}
th,td{padding:9px 11px;text-align:right;border-bottom:1px solid var(--line);vertical-align:middle}
th{background:#EEF5F3;color:#0B4F4A;font-size:13px}
td.c,th.c{text-align:center}
code{background:#EAF1EF;padding:1px 6px;border-radius:6px;font-size:13px;direction:ltr;display:inline-block}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--r3);padding:16px 18px;margin:14px 0;box-shadow:var(--e1)}
.note{background:#FDF4E5;border:1px solid #F0D9B3;border-radius:var(--r2);padding:12px 16px;font-size:14px}
.ok{background:#E9F7EE;border:1px solid #C6E6CD;border-radius:var(--r2);padding:12px 16px;font-size:14px}
.bad{background:#FDEAEA;border:1px solid #F3C7C7;border-radius:var(--r2);padding:12px 16px;font-size:14px}
.lead{background:#fff;border-inline-start:5px solid var(--brand);border-radius:var(--r2);padding:14px 18px;margin:16px 0;box-shadow:var(--e1)}
.small{font-size:13px;color:var(--sub)}
.grid{display:grid;gap:16px}
.g2{grid-template-columns:1fr 1fr}
.g3{grid-template-columns:repeat(3,1fr)}
@media(max-width:820px){.g2,.g3{grid-template-columns:1fr}}
/* دمو شبکه */
.grid-demo{display:grid;grid-template-columns:repeat(12,1fr);gap:8px;margin:10px 0}
.grid-demo i{display:block;height:36px;background:var(--brand-soft);border:1px dashed #9FCFC8;border-radius:6px}
.device{border:1px solid var(--line);border-radius:var(--r3);padding:10px;background:#fff;box-shadow:var(--e1)}
.device .bar{display:flex;justify-content:space-between;font-size:12.5px;color:var(--sub);margin-bottom:6px}
/* دمو تایپ */
.type-row{display:flex;align-items:baseline;gap:14px;padding:8px 0;border-bottom:1px dashed var(--line)}
.type-row b{min-width:150px;font-weight:700;color:var(--brand-deep)}
.type-row span{color:var(--muted);font-size:12.5px;min-width:120px}
/* دمو فاصله */
.space-row{display:flex;align-items:center;gap:12px;margin:6px 0;font-size:13px}
.space-row i{display:block;height:16px;background:linear-gradient(90deg,var(--brand),#22A99B);border-radius:4px}
/* دمو ارتفاع */
.elev{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin:12px 0}
@media(max-width:700px){.elev{grid-template-columns:1fr 1fr}}
.elev div{background:#fff;border-radius:var(--r3);padding:14px;text-align:center;font-size:13px;color:var(--sub)}
/* دمو کامپوننت */
.comp{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:10px 0}
.btn{border:0;border-radius:var(--r2);padding:12px 18px;min-height:44px;font:inherit;font-weight:700;cursor:pointer;
     background:var(--brand);color:#fff;transition:transform var(--t-fast) var(--ease),box-shadow var(--t-fast) var(--ease),background var(--t-fast)}
.btn:hover{box-shadow:var(--e2);transform:translateY(-1px)}
.btn:active{transform:scale(.975)}
.btn.ghost{background:#fff;color:var(--brand-deep);border:1px solid var(--line)}
.btn.danger{background:var(--bad)}
.btn:focus-visible{outline:3px solid #7BD8D2;outline-offset:2px}
.chip{border:1px solid var(--line);background:#fff;border-radius:var(--pill);padding:8px 14px;font-size:14px;color:var(--sub);cursor:pointer;transition:background var(--t-fast),color var(--t-fast)}
.chip[aria-pressed="true"]{background:var(--brand-soft);border-color:#9FCFC8;color:var(--brand-deep);font-weight:700}
.field{border:1px solid var(--line);border-radius:var(--r2);padding:12px 14px;background:#fff;min-height:44px;display:flex;align-items:center;color:var(--muted);font-size:14px;transition:box-shadow var(--t-fast)}
.field:focus-within{box-shadow:0 0 0 3px #CBE9E5;border-color:#9FCFC8}
.pill-lg{display:inline-flex;align-items:center;gap:6px;border-radius:var(--pill);padding:6px 12px;font-size:13px;font-weight:700;background:var(--brand-soft);color:var(--brand-deep)}
.stat{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.stat div{background:#fff;border:1px solid var(--line);border-radius:var(--r3);padding:14px;text-align:center;box-shadow:var(--e1)}
.stat b{display:block;font-size:24px;color:var(--brand-deep)}
.stat span{font-size:12.5px;color:var(--sub)}
.toast{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#0F2A28;color:#EAFBF8;border-radius:var(--r2);padding:12px 14px;box-shadow:var(--e3);font-size:14px}
.toast button{background:transparent;border:1px solid rgba(255,255,255,.45);color:#fff;border-radius:var(--r1);padding:6px 12px;cursor:pointer;font:inherit}
.sheet{background:#fff;border-radius:var(--r5) var(--r5) 0 0;padding:16px 18px;box-shadow:var(--e3);border:1px solid var(--line);border-bottom:0}
.shots{display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start}
.shots figure{margin:0}
.shots img{display:block;border-radius:var(--r2);border:1px solid var(--line);background:#fff}
.shots figcaption{font-size:12.5px;color:var(--sub);text-align:center;margin-top:6px}
.dark-demo{background:#0B1516;border-radius:var(--r3);padding:16px;color:#EAF6F5}
.dark-demo .card{background:#122021;border-color:#1F3A3A;box-shadow:0 4px 12px rgba(0,0,0,.3)}
footer{margin-top:34px;border-top:1px solid var(--line);padding-top:14px;font-size:13px;color:var(--sub)}
"""

h = [f'<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="utf-8">',
     '<meta name="viewport" content="width=device-width,initial-scale=1">',
     '<title>سامانهٔ طراحی معلم‌یار — توکن‌ها و بازطراحی بصری</title>',
     f'<style>{CSS}</style></head><body>',
     '<header class="hero"><div class="wrap">',
     '<h1>سامانهٔ طراحی معلم‌یار — بازطراحی بصری با توکن</h1>',
     '<p>سلسله‌مراتب، شبکهٔ ۱۲ ستونی، شبکهٔ ۸ پیکسلی، مقیاس مُدولار تایپ، کنتراست AA، عمق سه‌سطحی و ریزتعامل‌ها</p>',
     '<div class="chips"><span>کار ۵۵</span><span>۱۰ گلوبال توکن</span>'
     '<span>۲۷۴ تست سبز</span><span>۳۷ مسیر × ۲ تم بازرسی شد</span></div>',
     '</div></header><div class="wrap">']

h.append('<div class="lead"><b>چه چیزی واقعاً تغییر کرد (اندازه‌گیری‌شده، نه ادعا):</b> '
 'اندازه‌های متن از <b>۱۸ مقدار پراکنده (۱۰٫۵ تا ۴۴)</b> به <b>۶ پلهٔ مُدولار</b> رسید؛ '
 'کوچک‌ترین متن از <b>۱۰٫۵px</b> به <b>۱۲px</b> (کف مطلق) رفت؛ '
 'متن‌های زیر AA از <b>۱۲ مورد</b> به <b>صفر</b> رسید (در ۱۲ مسیر × ۲ تم)؛ '
 'شعاع گوشه از <b>۱۵ مقدار</b> به <b>۵ خانواده + pill</b>؛ '
 'و فاصله‌ها از مقادیر ۲۲/۳۰/۱۴/۱۸ به <b>شبکهٔ ۴/۸/۱۲/۱۶/۲۴/۳۲</b> منتقل شد.</div>')

# ---------------- جدول قبل/بعد
h.append('<h2>۱) قبل ↔ بعد (خروجی اندازه‌گیری DOM)</h2>')
h.append('<table><thead><tr><th>مسیر</th><th>قبل</th><th>بعد</th></tr></thead><tbody>')
for key, label in [('light:home','خانه'), ('light:class','کلاس من'), ('light:gradebook','دفتر نمرات'),
                   ('light:attendance','حضور و غیاب'), ('light:ai','دستیار هوشمند')]:
    h.append(f'<tr><td><b>{label}</b></td><td class="small">{row_metrics(BEFORE, key)}</td>'
             f'<td class="small"><b style="color:#0F7A38">{row_metrics(AFTER, key)}</b></td></tr>')
h.append('</tbody></table>')
h.append('<p class="small">ستون «اندازه» فقط گره‌های متنی با فونت برند (Vazirmatn/BTitr) را می‌شمارد؛ '
 'گلیف آیکون با font-size اندازه می‌گیرد و در مقیاس تایپ حساب نمی‌شود. '
 '<b>توجه صادقانه:</b> شمارِ «کم‌کنتراست» در ستون قبل شامل موارد <b>کاذب</b> روی هدر گرادیانی است '
 '(ابزار نمی‌تواند پس‌زمینهٔ گرادیانی را بخواند و نسبت را نادرست می‌سنجد)؛ موارد <b>واقعی</b> و رفع‌شده در بخش ۶ فهرست شده‌اند.</p>')

# ---------------- شبکه
h.append('<h2>۲) شبکهٔ ۱۲ ستونی و سه نقطهٔ شکست</h2>')
h.append('<div class="grid g3">')
for name, width, span, cols in [('موبایل', 412, 12, 1), ('تبلت', 820, 6, 2), ('دسکتاپ', 1280, 4, 3)]:
    h.append(f'<div class="device"><div class="bar"><b>{name}</b><span>{width}px · هر کارت {span} ستون · {cols} ستون کارت</span></div>'
             '<div class="grid-demo">' + ''.join('<i></i>' for _ in range(12)) + '</div>'
             f'<div class="small">حاشیه: {16 if width<600 else 24 if width<1024 else 32}px · گاتر: {16 if width<600 else 20 if width<1024 else 24}px</div></div>')
h.append('</div>')
h.append('<p class="small">منبع: <code>GRID</code> و <code>BREAKPOINTS</code> در <code>lib/design/tokens.ts</code>؛ '
 'هوک <code>useLayout()</code> پهنای هر کارت را از ۱۲ ستون تقسیم می‌کند (۱۲ / ۶ / ۴).</p>')

# ---------------- فاصله
h.append('<h2>۳) شبکهٔ ۸ پیکسلی</h2><div class="card">')
for name, val in [('xxs', 4), ('xs', 8), ('sm', 12), ('md', 16), ('lg', 24), ('xl', 32), ('xxl', 40), ('xxxl', 48), ('huge', 64)]:
    h.append(f'<div class="space-row"><b style="min-width:60px">{name}</b><i style="width:{val*2}px"></i><span>{val}px</span></div>')
h.append('</div>')

# ---------------- تایپ
h.append('<h2>۴) مقیاس مُدولار تایپوگرافی (نسبت ≈۱٫۱۷، کف ۱۲px)</h2><div class="card">')
for name, size, use in [('caption', 12, 'متادیتا، برچسب ریز'), ('label', 14, 'برچسب فرم و چیپ'),
                        ('body', 16, 'متن اصلی'), ('bodyStrong', 18, 'مقدار کارت'),
                        ('subtitle', 21, 'عنوان بخش'), ('title', 24, 'عنوان صفحه')]:
    h.append(f'<div class="type-row"><b>{name}</b><span style="font-size:{size}px">نمونهٔ متن فارسی معلم‌یار</span>'
             f'<span>{size}px · سطر {round(size*(1.6 if size<=14 else 1.55 if size<=21 else 1.3))}px · {use}</span></div>')
h.append('</div>')
h.append('<div class="note">کامپوننت <code>T</code> هر اندازهٔ خواسته‌شده را با <code>snapType()</code> به نزدیک‌ترین پله می‌چسباند '
 'و سطر را از <code>lineHeightFor()</code> می‌گیرد؛ پس هیچ صفحه‌ای نمی‌تواند از مقیاس بیرون بزند — '
 'و تستِ «انضباط بصری» در CI جلوی عدد جادویی را می‌گیرد.</div>')

# ---------------- شعاع و ارتفاع
h.append('<h2>۵) شعاع‌ها و عمق سه‌سطحی</h2>')
h.append('<div class="comp">' + ''.join(
    f'<div style="width:88px;height:64px;background:var(--brand-soft);border:1px solid #9FCFC8;border-radius:{px}px;display:flex;align-items:center;justify-content:center;font-size:12px;color:#0F5F6B">{name} {px}px</div>'
    for name, px in [('xs', 8), ('sm', 12), ('md', 16), ('lg', 20), ('xl', 24)]) + '</div>')
h.append('<div class="elev">'
         '<div style="box-shadow:none;border:1px solid var(--line)">سطح ۰<br><span class="small">بدون سایه</span></div>'
         '<div style="box-shadow:var(--e1)">سطح ۱ — کارت<br><span class="small">۰ ۴px ۱۲px / ۵٪</span></div>'
         '<div style="box-shadow:var(--e2)">سطح ۲ — شناور<br><span class="small">۰ ۸px ۲۰px / ۸٪</span></div>'
         '<div style="box-shadow:var(--e3)">سطح ۳ — شیت/اسنک<br><span class="small">۰ ۱۴px ۳۲px / ۱۲٪</span></div>'
         '</div>')
h.append('<p class="small">هر سطح دو لایه سایه است (تماس نزدیک + هالهٔ پخش‌شده) تا «سایهٔ محیطی نرم» شود، نه لکهٔ تیره. '
 'ترتیب لایه‌ها: <code>Z.header 100 → Z.fab 150 → Z.overlay 900 → Z.sheet 1000 → Z.toast 1100 → Z.tooltip 1200</code>.</p>')

# ---------------- کنتراست
h.append('<h2>۶) کنتراست رنگ‌ها — نسبت‌های محاسبه‌شده</h2>')
for label, palette in [('تم روشن', LIGHT), ('تم تاریک', DARK)]:
    h.append(f'<h3>{label}</h3><table><thead><tr><th>جفت رنگ</th><th class="c">نسبت</th><th class="c">حد AA</th><th class="c">وضعیت</th><th>نمونه</th></tr></thead><tbody>')
    for title, fg, bg, need in PAIRS:
        r = ratio(palette[fg], palette[bg])
        ok = r >= need
        h.append(f'<tr><td>{title}</td><td class="c"><b>{r}:1</b></td><td class="c">{need}:1</td>'
                 f'<td class="c">{"✅" if ok else "❌"}</td>'
                 f'<td><span style="background:{palette[bg]};color:{palette[fg]};padding:6px 10px;border-radius:8px;'
                 f'display:inline-block;font-size:14px">نمونهٔ متن فارسی</span></td></tr>')
    h.append('</tbody></table>')
h.append('<div class="ok"><b>نتیجهٔ بازرسی خودکار:</b> ۱۲ مسیر × ۲ تم — <b>۰</b> متن زیر AA. '
 'پیش‌تر: رنگ‌های وضعیت دستی (<code>#16A34A</code> ۳٫۳:۱، <code>#E5A50A</code> ۲٫۲:۱، <code>#991B1B</code> ۲٫۰:۱ روی تم تیره) '
 'و دکمهٔ نصب با متن سفید روی <code>#2A9D96</code> (۳٫۳:۱) — همه با توکن و <code>inkOn()</code> رفع شدند.</div>')

# ---------------- کامپوننت‌ها
h.append('<h2>۷) کامپوننت‌های پایه — یک زبان مشترک</h2>')
h.append('<div class="card"><h3>دکمه‌ها (هدف لمسی ۴۴px، ریزتعامل فشار ۰٫۹۷۵)</h3>'
         '<div class="comp"><button class="btn">کنش اصلی</button>'
         '<button class="btn ghost">کنش ثانویه</button>'
         '<button class="btn danger">حذف</button>'
         '<button class="chip" aria-pressed="true">فیلتر فعال</button>'
         '<button class="chip">فیلتر</button></div>'
         '<div class="comp"><div class="field" style="flex:1">جست‌وجوی دانش‌آموز…</div>'
         '<span class="pill-lg">۷۱ الف</span><span class="pill-lg" style="background:#E9F7EE;color:#0F7A38">حاضر</span>'
         '<span class="pill-lg" style="background:#FDF4E5;color:#A85A05">تأخیر</span></div>'
         '<div class="stat" style="margin-top:14px"><div><b>۲۸</b><span>دانش‌آموز</span></div>'
         '<div><b>۲۴</b><span>حاضر امروز</span></div><div><b>۲</b><span>غایب</span></div></div>'
         '<div class="toast" style="margin-top:14px"><span>کلاس «۷۱ الف» حذف شد</span><button>بازگرداندن</button></div>'
         '<div class="sheet" style="margin-top:14px"><div class="small">شیت تأیید — سطح ۳</div>'
         '<div style="font-weight:800;font-size:18px;margin:6px 0">حذف کلاس</div>'
         '<div class="small">دانش‌آموزان و پروندهٔ همین کلاس از فهرست خارج می‌شوند. ۵ ثانیه فرصت بازگرداندن داری.</div>'
         '<div class="comp" style="margin-top:12px"><button class="btn">حذف کن</button><button class="btn ghost">انصراف</button></div></div>'
         '</div>')
h.append('<div class="card dark-demo"><h3 style="color:#BEE9E4">همان کامپوننت‌ها در تم تاریک</h3>'
         '<div class="comp"><button class="btn" style="background:#4FC3BD;color:#08181A">کنش اصلی</button>'
         '<button class="btn ghost" style="background:#122021;color:#EAF6F5;border-color:#1F3A3A">ثانویه</button>'
         '<span class="pill-lg" style="background:#143231;color:#7BD8D2">۷۱ الف</span></div>'
         '<div class="card" style="margin-top:12px"><div style="font-weight:800">کارت در تم تاریک</div>'
         '<div class="small" style="color:#A7C3C3">متن ثانویه با کنتراست ≥۴٫۵</div></div></div>')

# ---------------- قبل/بعد تصویری
h.append('<h2>۸) قبل ↔ بعد (تصویر واقعی اپ)</h2>')
before_after = [
    ('moallemyar-home.png', 'قبل — خانه', 'after-mobile-home.png', 'بعد — خانه', 220),
    ('moallemyar-home-dark.png', 'قبل — تم تاریک', 'after-mobile-home-dark.png', 'بعد — تم تاریک', 220),
    ('moallemyar-ai.png', 'قبل — دستیار', 'after-mobile-ai.png', 'بعد — دستیار', 220),
    ('moallemyar-attendance.png', 'قبل — حضور و غیاب', 'after-mobile-attendance.png', 'بعد — حضور و غیاب', 220),
]
h.append('<div class="grid g2">')
for b1, c1, b2, c2, w in before_after:
    p1, p2 = EV / b1, EV / b2
    imgs = ''
    for path, cap in [(p1, c1), (p2, c2)]:
        if path.exists():
            imgs += f'<figure><img src="{img64(path, w)}" style="width:{w}px"><figcaption>{cap}</figcaption></figure>'
    h.append(f'<div class="card"><div class="shots">{imgs}</div></div>')
h.append('</div>')

h.append('<h3>سه نقطهٔ شکست — همان خانه</h3><div class="shots">')
for f_, cap, w in [('after-mobile-home.png', 'موبایل ۴۱۲px', 200), ('after-tablet-home.png', 'تبلت ۸۲۰px', 330),
                   ('after-desktop-home.png', 'دسکتاپ ۱۲۸۰px', 480)]:
    p = EV / f_
    if p.exists():
        h.append(f'<figure><img src="{img64(p, w)}" style="width:{w}px"><figcaption>{cap}</figcaption></figure>')
h.append('</div>')

# ---------------- کد
h.append('<h2>۹) کجا زندگی می‌کند</h2>')
h.append('<table><thead><tr><th>فایل</th><th>مسئولیت</th></tr></thead><tbody>'
 '<tr><td><code>lib/design/tokens.ts</code></td><td>منبع واحد: SPACE، TYPE، RADII، Z، MOTION، BREAKPOINTS، GRID + تابع‌های snap و elevation و gridMetrics</td></tr>'
 '<tr><td><code>lib/theme.ts</code></td><td>R و SP از توکن‌ها ساخته می‌شوند؛ <code>cardShadow(theme, level)</code> و <code>overlayShadow(theme)</code> از مقیاس ارتفاع؛ رنگ‌های وضعیت AA</td></tr>'
 '<tr><td><code>components/kit/typography.tsx</code></td><td>کامپوننت T: چسباندن اندازه به مقیاس، کف ۱۲px، سطر از توکن</td></tr>'
 '<tr><td><code>components/kit/hooks.ts</code></td><td>useLayout: نقاط شکست و تقسیم ۱۲ ستونی</td></tr>'
 '<tr><td><code>test/run.ts</code></td><td>۵ تست نگهبان: صحت توکن‌ها، رفتار snap، استفادهٔ T، انضباط فونت/شعاع/فاصله، رنگ‌های وضعیت</td></tr>'
 '</tbody></table>')
h.append('<div class="note"><b>مصرف در کد:</b> <code>import { TYPE, SPACE, RADII, Z, elevation } from \'../lib/design/tokens\'</code> — '
 'و برای RN: <code>style={{ padding: SPACE.md, borderRadius: RADII.md, ...elevation(1, theme.dark) }}</code></div>')

h.append('<h2>۱۰) آنچه هنوز باز است (صادقانه)</h2>')
h.append('<div class="bad"><ol>'
 '<li><b>۲۳ هدف لمسی بین ۳۵ تا ۴۰px</b> (چیپ و دکمهٔ آیکونی). همه > ۲۴px هستند و WCAG 2.2 AA را پاس می‌کنند، ولی به ۴۴px توصیه‌شدهٔ HIG/M3 نمی‌رسند. '
 'رساندنشان به ۴۴px چگالی صفحه‌های فشرده را می‌شکند؛ پیشنهاد: فقط در مسیرهای پرکاربرد.</li>'
 '<li><b>ریزتعامل‌ها</b> روی <code>PressableScale</code> و spring فعلی مانده‌اند؛ توکن <code>MOTION</code> ساخته شد ولی همهٔ کامپوننت‌ها هنوز به آن وصل نشده‌اند.</li>'
 '<li><b>شبکهٔ ۱۲ ستونی</b> در <code>useLayout</code> پیاده شده و روی وب کار می‌کند؛ نوار کنار دسکتاپ هنوز عرض ثابت ۲۵۲px دارد و ستون‌بندی کارت‌ها را صفحه‌به‌صفحه باید وایر کرد.</li>'
 '<li><b>تم‌های ۱۲گانه</b>: رنگ‌های وضعیت AA شدند، ولی هر تم باید در آینده یک بار با اسکریپت کنتراست بازرسی شود (در گیت فعلی فقط تم فعال).</li>'
 '</ol></div>')

h.append('<footer>کار ۵۵ — سامانهٔ طراحی و بازطراحی بصری معلم‌یار · '
         'شواهد تصویری در <code>market/evidence/</code> · اندازه‌گیری: <code>tools/e2e/_visual-metrics.mjs</code> و '
         '<code>tools/e2e/_contrast-scan.mjs</code> · ۲۷۴ تست سبز · تهیه‌شده برای مهدی همتی علمدارلو</footer>')
h.append('</div></body></html>')

OUT.write_text('\n'.join(h), encoding='utf-8')
print('نوشته شد:', OUT, f'{OUT.stat().st_size/1024:.0f} KB')
for label, palette in [('روشن', LIGHT), ('تیره', DARK)]:
    bad = [(t, ratio(palette[f], palette[b])) for t, f, b, n in PAIRS if ratio(palette[f], palette[b]) < n]
    print('کنتراست', label, '— نقض:', bad if bad else 'ندارد ✅')

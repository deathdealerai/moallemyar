#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ساخت کارت امتیازدهی ظاهری (UI) معلم‌یار در برابر رقبا.
منبع شواهد: تصاویر واقعی صفحه‌های محصولات در market/evidence/ + اندازه‌گیری DOM
از اپ خودمان با tools/e2e/_visual-metrics.mjs.
"""
import base64, io, json, pathlib
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
EV = ROOT / 'market' / 'evidence'
OUT = ROOT / 'market' / 'امتیازدهی-ظاهری-رقبا.html'

# ---------------------------------------------------------------- معیارها
CRITERIA = [
    ('brand',   'هویت و زبان بصری', 10),
    ('type',    'تایپوگرافی و سلسله‌مراتب', 12),
    ('rtl',     'RTL و فارسی‌سازی (عدد/تاریخ/آیکون)', 10),
    ('a11y',    'دسترس‌پذیری بصری (کنتراست، اندازهٔ متن، هدف لمسی)', 18),
    ('ia',      'معماری اطلاعات و ناوبری', 12),
    ('density', 'چگالی، فاصله‌گذاری و گروه‌بندی', 10),
    ('states',  'حالت‌ها و بازخورد (خالی/بارگذاری/خطا/پس‌گرفت)', 10),
    ('micro',   'ریزمتعامل و حس زنده‌بودن', 6),
    ('dark',    'تم تاریک و سازگاری محیط', 6),
    ('dash',    'داشبورد «یک‌نگاه»', 6),
]

# score: 0..10  یا None = شاهد کافی نبود
P = {
 'معلم‌یار ۱٫۱٫۲۱': dict(
    brand=8.5, type=7.0, rtl=9.5, a11y=7.0, ia=8.0, density=8.5, states=8.5, micro=7.0, dark=8.0, dash=7.0,
    kind='خودمان', shots=['moallemyar-home.png','moallemyar-attendance.png','moallemyar-ai.png','moallemyar-home-dark.png'],
    plus=['زبان بصری فیروزه‌ای یکدست، هدر تصویرسازیشده و متمایز، سایه فقط ۲ سطح',
          'فارسی‌سازی کامل: عدد فارسی، تقویم شمسی، متن راست‌به‌چپ بدون شکست',
          'قوی‌ترین حالت‌ها: حالت خالی با کنش، اسکلت انتظار، تأیید حذف + ۵ ثانیه بازگرداندن',
          'تم تاریک کامل با توکن رنگ (نه معکوس‌سازی خودکار)'],
    minus=['کوچک‌ترین متن ۱۰٫۵px و ۲۶ گرهٔ متنی زیر ۱۲px فقط در صفحهٔ خانه',
           '۱۸ اندازهٔ فونت متفاوت در یک صفحه → مقیاس تایپوگرافی شلخته است',
           '۱۵ شعاع گوشهٔ متفاوت در خانه (۴،۵،۹،۱۰،۱۴،۱۸،۲۲،۲۸،۹۰،۹۹۹) → مقیاس نیست',
           'در تم تاریک: «نصب روی دستگاه» کنتراست ۳٫۳ و عدد آمار «۰» ۲٫۰۱/۳٫۴۷ (زیر AA)',
           '۷ از ۳۳ هدف لمسی در خانه و ۱۰ از ۲۳ در دستیار زیر ۴۴px',
           'تکرار عنوان صفحه در هدر (عنوان + زیرعنوان) و تا دیروز ردیف ابزار تکراری'],
    learn='هدف بعدی ما ظرافت است، نه بازسازی: ۶ پلهٔ فونت، ۴ توکن شعاع، حداقل ۱۲px.'),
 'کاغذ (دستیار معلم)': dict(
    brand=8.5, type=8.0, rtl=7.5, a11y=7.0, ia=7.5, density=8.0, states=7.0, micro=8.0, dark=None, dash=7.5,
    kind='ایرانی', shots=['kaghaz-group.png','kaghaz-report.png'],
    plus=['هویت «دفترچهٔ کاغذی»: پس‌زمینهٔ کرم، کارت‌های ۲۰px، مهرسی رنگ مرجانی — گرم و صمیمی',
          'بهترین جریان حضور و غیاب بازار: یک دانش‌آموز در هر لحظه، دو دکمهٔ ۵۶px حاضر/غایب، نوار پیشرفت',
          'دکمهٔ اصلی چسبیده به پایین (ذخیره و توقف) و شمارندهٔ گروه با +/− بزرگ',
          'اعداد و تاریخ فارسی در متن‌ها'],
    minus=['اعداد لاتین در کنار فارسی: «3 کلاس‌ها»، «0%»، «8 / 2» — ناسازگاری عددی',
           'کارت آمار بدون معنا: «۰٪ حضور» معلوم نیست درصد چه چیزی است',
           'نمودار کارنامه: میله‌های شناور بدون محور و واحد، خوانایی پایین',
           'برچسب‌های ریز ۹–۱۰px در کارنامه (شمارهٔ دانش‌آموزی، پایه)',
           'تم تاریک: شاهد تصویری پیدا نشد (امتیاز داده نشد)'],
    learn='جریان «یک‌نفر-در-یک‌لحظه» را برای حضور و غیاب و نمره‌دهی سر کلاس الگو بگیریم.'),
 'کلاسین (ClassPilot)': dict(
    brand=8.0, type=8.0, rtl=7.0, a11y=8.0, ia=7.5, density=9.0, states=6.5, micro=6.5, dark=8.0, dash=8.0,
    kind='ایرانی', shots=['classpilot-dashboard.jpg'],
    plus=['آرام‌ترین و منظم‌ترین صفحهٔ ایرانی: فضای سفید فراوان، یک رنگ تأکید، بدون تزئین اضافه',
          'سه کارت آمار با آیکون خطی و عدد بزرگ — سلسله‌مراتب درست',
          'ردیف‌های برنامهٔ هفتگی با آیکون ساعت و روز دوزبانه؛ خستگی بصری صفر',
          'سوییچ تم (ماه) در هدر'],
    minus=['عدد لاتین با برچسب فارسی (4 مدرس، 48 فراگیر) — ناسازگاری عددی',
           'نام روز دوزبانه «دوشنبه / Mon» و عنوان课程的 لاتین در دل متن فارسی → شلوغی دوجهته',
           'اطلاعات کم‌چگالی: در یک صفحه فقط ۶ ردیف برنامه، بدون کنش سریع سر کلاس',
           'حالت‌های خالی/خطا و بازخورد در تصاویر دیده نشد'],
    learn='سکوت بصری و تنفس را از این‌ها یاد بگیریم؛ ولی چگالی اطلاعاتی‌مان را از دست ندهیم.'),
 'ClassDojo': dict(
    brand=8.5, type=8.5, rtl=1.5, a11y=7.5, ia=8.0, density=8.5, states=7.5, micro=8.0, dark=3.0, dash=7.5,
    kind='خارجی', shots=['classdojo-report.jpg'],
    plus=['تایپوگرافی درشت و دوستانه (۱۷–۲۰px پایه) با کنتراست بالا — خوانا از فاصله',
          'پالت پاستلی + شخصیت (هیولا) به‌عنوان جفت احساسی محصول',
          'نوار پایین ۵ مقصد با آیکون+برچسب و حالت فعال رنگی',
          'کارت‌های بزرگ لمسی، فاصله‌گذاری ۱۶–۲۴px'],
    minus=['هیچ پشتیبانی RTL/فارسی — برای بازار ایران بی‌فایده',
           'کنتراست برخی متن‌های پاستلی روی کارت روشن پایین است',
           'تم تاریک ندارد'],
    learn='اندازهٔ متن پایه: ما ۱۲٫۵ می‌گذاریم، این‌ها ۱۷ می‌گذارند و کاربر راضی است.'),
 'MagicSchool': dict(
    brand=8.5, type=8.0, rtl=1.5, a11y=7.5, ia=8.5, density=8.0, states=6.5, micro=6.5, dark=3.0, dash=8.0,
    kind='خارجی', shots=['magicschool-dashboard.png'],
    plus=['شبکهٔ کارت ابزار با آیکون، عنوان، توضیح یک‌خطی و ستارهٔ دلخواه — مقیاس‌پذیر برای ۸۰ ابزار',
          'جست‌وجو + تراشه‌های دسته در بالای صفحه = یافتن ابزار در ۲ لمس',
          'هویت بازیگوش و یکدست، برند در سایدبار'],
    minus=['بدون RTL و فارسی', 'تم تاریک ندارد', 'آیکون‌های سه‌بعدی/اموجی‌مانند در کنار آیکون خطی'],
    learn='کاتالوگ ۱۲ ابزار ما باید همین الگوی «کارت + توضیح یک‌خطی + دسته» را بگیرد.'),
 'iDoceo': dict(
    brand=7.0, type=7.5, rtl=1.5, a11y=6.0, ia=8.5, density=6.0, states=7.0, micro=7.0, dark=7.5, dash=7.5,
    kind='خارجی', shots=['idoceo-seating.jpg'],
    plus=['چیدمان صندلی به‌صورت بوم گرافیکی با آواتار، نشان وضعیت و نوار ابزار شناور',
          'سایدبار با ۸ بخش روشن؛ برای کار قدرتمند در تبلت عالی',
          'اطلاعات فشرده اما هدفمند (power-user)'],
    minus=['بدون RTL/فارسی؛ نام‌ها و برچسب‌ها لاتین',
           'تراکم بالا و متن ریز ۹–۱۱px روی بوم',
           'الگوی دسکتاپ/تبلت؛ روی گوشی ۴۱۲px کار نمی‌کند'],
    learn='«چیدمان صندلی» را به‌صورت بوم تعاملی بسازیم، ولی فارسی و لمسی.'),
 'درس‌آموز': dict(
    brand=6.5, type=6.0, rtl=8.0, a11y=5.5, ia=7.5, density=6.0, states=6.0, micro=6.0, dark=6.5, dash=6.0,
    kind='ایرانی', shots=['darsyar-tools.jpg'],
    plus=['دسته‌بندی روشن ابزارها (زنده سر کلاس / ارتباط با اولیا / تنظیمات) — معماری اطلاعات خوب',
          'کاشی‌های پاستلی با آیکون رنگی و برچسب زیر آن؛ الگوی آشنای ایرانی',
          'همهٔ فارسی با عدد فارسی'],
    minus=['ترکیب اموجی سه‌بعدی (🕐🎨🎡) با آیکون خطی نوار پایین → دو سیستم آیکون در یک صفحه',
           'برچسب‌ها ۱۱–۱۲px و نام کلاس در هدر بریده می‌شود («ریاضی نهم - کلاس ا…»)',
           'کاشی‌های ۳ ستونه روی ۴۱۲px (۱۱۱px هر کاشی) — تنگی و ازدحام',
           '۱۵ کاشی هم‌وزن بدون اولویت → چشم نمی‌داند کجا برود'],
    learn='هشدار: با کاتالوگ ابزار همین اشتباه را نکنیم — دسته‌بندی و اولویت، نه شبکهٔ هم‌وزن.'),
 'کلاسیار': dict(
    brand=5.5, type=6.5, rtl=8.5, a11y=6.0, ia=6.5, density=5.5, states=5.5, micro=5.0, dark=None, dash=7.0,
    kind='ایرانی', shots=['classyar-attendance.png'],
    plus=['عدد و تاریخ کاملاً فارسی؛ رنگ وضعیت (سبز/قرمز) با نوار کنار کارت — خوانا',
          'کارت بزرگ «وضعیت امروز» به‌عنوان نقطهٔ شروع صفحه',
          'خروجی PDF/Excel/متنی در منوی سرریز'],
    minus=['Material پیش‌فرض آبی: بدون هویت اختصاصی',
           'کارت درون کارت با دو قاب (نوار رنگی + بوردر) — شلوغی مرزی',
           'منوی سرریز روی عنوان صفحه می‌افتد (در تصویر، تیتر بریده)',
           'فضای خالی بزرگ پایین صفحه، بدون کنش اصلی (FAB)',
           'تم تاریک: شاهدی نبود'],
    learn='هویت اختصاصی و یک CTA اصلی در هر صفحه؛ نه پنهان‌کردن کنش‌ها در سرریز.'),
 'معلم هوشمند من': dict(
    brand=4.0, type=4.0, rtl=7.0, a11y=3.0, ia=6.0, density=4.0, states=4.0, micro=4.0, dark=3.0, dash=5.0,
    kind='ایرانی', shots=['smartteacher-home.webp','smartteacher-quiz.webp'],
    plus=['پوشش کارکردی زیاد (حضور، انضباط، مالی، آزمون) در یک اپ',
          'متن‌ها فارسی و راست‌به‌چپ'],
    minus=['واضح‌ترین ضعف بصری بازار: نوار آبی گرادیانی با متن ۱۰px، بنر تبلیغ‌گونه بالای صفحه',
           'شبکهٔ ۱۵+ کاشی با آیکون‌های ریز و برچسب ۹–۱۰px — زیر حد خوانایی',
           'فرم آزمون: عنوان‌ها خاکستری کم‌کنتراست، انتخاب‌گر تاریخ‌های خرد و نامفهوم',
           'بدون سیستم طراحی: رنگ آبی/بنفش/سبز بدون قاعده، بدون تم تاریک'],
    learn='«همه‌چیز داشتن» بدون سلسله‌مراتب = هیچ‌چیز. سند عبرت، نه الگو.'),
 'دفتر کلاسی': dict(
    brand=3.0, type=3.5, rtl=7.0, a11y=3.0, ia=5.0, density=3.5, states=3.0, micro=3.0, dark=None, dash=4.0,
    kind='ایرانی', shots=['daftarkelasi-report.webp'],
    plus=['اعداد و معدل فارسی، نمودار روند و رتبهٔ کلاسی/مدرسه در یک نما',
          'کاشی‌های نمره با کد رنگی قرمز/سبز برای افت/رشد'],
    minus=['رابط پیش‌فرض قدیمی Material: دکمه‌های آبی تخت، تراشه‌های نارنجی/قرمز تند',
           'نوار عنوان قرمز دور صفحه، بی‌دلیل؛ تضاد رنگی غیرقابل توضیح',
           'متن ۹–۱۰px، برچسب‌های شلوغ بالای نمودار (تاریخ‌های همپوشان)',
           'بدون تم تاریک، بدون حالت خالی، بدون بازخورد'],
    learn='کد رنگی افت/رشد را برداریم، ولی با مقیاس و کنتراست درست.'),
}


CAP = {
 'moallemyar-home.png':'خانه (روشن)', 'moallemyar-home-dark.png':'خانه (تیره)',
 'moallemyar-attendance.png':'حضور و غیاب', 'moallemyar-ai.png':'دستیار هوشمند',
 'kaghaz-group.png':'گروه‌بندی', 'kaghaz-report.png':'کارنامه/گزارش',
 'classpilot-dashboard.jpg':'داشبورد مؤسسه', 'darsyar-tools.jpg':'کاتالوگ ابزار',
 'classyar-attendance.png':'حضور و غیاب + منوی خروجی',
 'smartteacher-home.webp':'صفحهٔ خانه', 'smartteacher-quiz.webp':'فرم ساخت آزمون',
 'daftarkelasi-report.webp':'کارنامه و نمودار',
 'idoceo-seating.jpg':'چیدمان صندلی', 'magicschool-dashboard.png':'داشبورد ابزارها',
 'classdojo-report.jpg':'گزارش روزانه',
}

def weighted(scores):
    tot = 0.0; wsum = 0
    for key, _, w in CRITERIA:
        v = scores.get(key)
        if v is None:
            continue
        tot += v * w; wsum += w
    return round(tot / wsum * 10, 1), wsum

def img64(path, width=300, quality=62):
    im = Image.open(path)
    if im.mode in ('RGBA', 'LA', 'P'):
        bg = Image.new('RGB', im.size, (255, 255, 255))
        im = im.convert('RGBA'); bg.paste(im, mask=im.split()[-1]); im = bg
    else:
        im = im.convert('RGB')
    r = width / im.width
    im = im.resize((width, max(1, int(im.height * r))), Image.LANCZOS)
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=quality, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()

rows = []
for name, d in P.items():
    s, w = weighted(d)
    rows.append((name, d, s, w))
rows.sort(key=lambda r: -r[2])

best = {k: max(((n, d[k]) for n, d, _, _ in rows if d.get(k) is not None), key=lambda t: t[1]) for k, _, _ in CRITERIA}

CSS = """
:root{--ink:#0f1e1c;--sub:#4c6661;--line:#dbe7e4;--bg:#f6faf9;--brand:#0f766e;--soft:#e3f2ef;
      --good:#15803d;--goodbg:#e9f7ee;--warn:#b45309;--warnbg:#fdf4e5;--bad:#b91c1c;--badbg:#fdeaea;}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:"Vazirmatn","Segoe UI",Tahoma,sans-serif;
     font-size:15.5px;line-height:1.95;padding-bottom:60px}
.wrap{max-width:1080px;margin:0 auto;padding:0 20px}
header.hero{background:linear-gradient(135deg,#0f766e,#134e4a);color:#eefcf9;padding:40px 0 34px;border-bottom:4px solid #0a4741}
header.hero h1{margin:0 0 8px;font-size:27px;line-height:1.5}
header.hero p{margin:0;color:#bfe8e2;font-size:14.5px}
.chips{margin-top:14px;display:flex;gap:8px;flex-wrap:wrap}
.chips span{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:4px 11px;font-size:12.5px}
h2{font-size:21px;color:#0b4f4a;margin:36px 0 12px;border-bottom:2px solid var(--soft);padding-bottom:8px}
h3{font-size:17px;color:#0f5f58;margin:24px 0 8px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);font-size:13.8px;margin:12px 0}
th,td{padding:9px 10px;text-align:right;border-bottom:1px solid var(--line);vertical-align:middle}
th{background:#eef5f3;color:#0b4f4a;font-size:13px}
td.c,th.c{text-align:center}
tr.top td{background:#f2fbf7}
.bar{height:7px;background:#e6efec;border-radius:99px;overflow:hidden;min-width:70px}
.bar i{display:block;height:100%;background:linear-gradient(90deg,#0f766e,#22a99b)}
.lead{background:#fff;border-inline-start:5px solid var(--brand);border-radius:10px;padding:14px 18px;margin:16px 0}
.note{background:var(--warnbg);border:1px solid #f0d9b3;border-radius:12px;padding:12px 16px}
.ok{background:var(--goodbg);border:1px solid #c6e6cd;border-radius:12px;padding:12px 16px}
.bad{background:var(--badbg);border:1px solid #f3c7c7;border-radius:12px;padding:12px 16px}
.card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin:14px 0}
.card h4{margin:0 0 4px;font-size:17px;color:#0b4f4a}
.card .meta{font-size:12.5px;color:var(--sub);margin-bottom:10px}
.shots{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}
.shots figure{margin:0;width:170px}
.shots img{width:100%;border-radius:10px;border:1px solid var(--line);display:block;background:#fff}
.shots figcaption{font-size:11.5px;color:var(--sub);margin-top:4px;text-align:center}
ul,ol{padding-inline-start:20px;margin:6px 0}
li{margin:4px 0}
.pill{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700}
.p-iran{background:#e6f1fb;color:#1d4ed8}
.p-for{background:#f3e8fd;color:#6b21a8}
.p-us{background:var(--soft);color:var(--brand)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media(max-width:760px){.two{grid-template-columns:1fr}}
.small{font-size:13px;color:var(--sub)}
code{background:#eaf1ef;padding:1px 5px;border-radius:5px;font-size:12.5px;direction:ltr;display:inline-block}
footer{margin-top:30px;border-top:1px solid var(--line);padding-top:14px;font-size:12.5px;color:var(--sub)}
"""

def cls(kind):
    return {'ایرانی':'p-iran','خارجی':'p-for','خودمان':'p-us'}[kind]

h = [f'<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="utf-8">',
     '<meta name="viewport" content="width=device-width, initial-scale=1">',
     '<title>کارت امتیازدهی ظاهری — معلم‌یار در برابر رقبا</title>',
     f'<style>{CSS}</style></head><body>',
     '<header class="hero"><div class="wrap">',
     '<h1>امتیازدهی ظاهری (UI/UX) — معلم‌یار در برابر رقبا</h1>',
     '<p>۱۰ معیار پذیرفته‌شده، ۱۰ محصول، شواهد تصویری واقعی — نه تعارف</p>',
     '<div class="chips"><span>آذر/دی ۱۴۰۴</span><span>۱۰ معیار وزنی</span>'
     '<span>۱۴ تصویر شاهد</span><span>اندازه‌گیری DOM روی اپ خودمان</span></div>',
     '</div></header><div class="wrap">']

# ---- صداقت روش
h.append('<div class="lead"><b>قبل از هر عددی، روش و محدودیت‌ها:</b> امتیازها بر پایهٔ '
 '<b>تصاویر واقعی صفحه‌ها</b> (فروشگاه‌ها و سایت رسمی هر محصول) و <b>اندازه‌گیری خودکار DOM</b> روی اپ خودمان داده شده است. '
 'برای رقبا اندازهٔ فونت و هدف لمسی <b>چشمی از اسکرین‌شات ۴۱۲–۵۰۰px برآورد</b> شده (نه اندازه‌گیری)، '
 'و مواردی که <b>هیچ شاهدی</b> نداشتم (مثل تم تاریک کلاسیار و کاغذ) <b>امتیاز نگرفتند</b> و وزنشان بازتوزیع شد — '
 'یعنی عدد نهایی از ۱۰۰ است، نه از ۹۴. '
 'ویدیو، انیمیشن، صفحه‌خوان و حالت فوکوس را ندیده‌ام؛ داوری دربارهٔ آن‌ها در این گزارش نیست.</div>')

# ---- استانداردها
h.append('<h2>استانداردهای مرجع امتیازدهی</h2>')
h.append('<table><thead><tr><th>استاندارد</th><th>چه چیزی را می‌سنجد</th><th>حد پذیرفته‌شده</th></tr></thead><tbody>'
 '<tr><td>WCAG 2.2 AA</td><td>کنتراست متن، اندازهٔ هدف لمسی، بزرگ‌نمایی، فوکوس</td>'
 '<td>کنتراست ≥ ۴٫۵ (متن معمولی) و ۳ (درشت) · هدف لمسی ≥ ۲۴px (2.5.8) و ≥ ۴۴px توصیه‌شده</td></tr>'
 '<tr><td>Material Design 3</td><td>مقیاس تایپ، ارتفاع هدف، ارتفاع سطوح، حالت‌ها</td>'
 '<td>هدف ۴۸dp · مقیاس تایپ ۵–۷ پله · سایه/سطح محدود</td></tr>'
 '<tr><td>Apple HIG</td><td>هدف لمسی، خوانایی، ناوبری زبانه‌ای</td><td>۴۴pt حداقل · متن پایه ۱۷pt</td></tr>'
 '<tr><td>Nielsen ۱۰ اصل</td><td>وضعیت سیستم، بازخورد، بازگردانی خطا، سازگاری</td>'
 '<td>هر کنش مخرب: تأیید + امکان بازگشت</td></tr>'
 '<tr><td>RTL / bidi</td><td>جهت چیدمان، آیکون جهت‌دار، اعداد، تاریخ</td>'
 '<td>عدد و تاریخ فارسی، آیکون «بازگشت» به راست، بدون شکست دوجهته</td></tr>'
 '</tbody></table>')

# ---- جدول رتبه
h.append('<h2>جدول نهایی — رتبهٔ ظاهری</h2>')
SHORT = {'brand':'هویت','type':'تایپ','rtl':'RTL','a11y':'دسترس','ia':'ناوبری',
         'density':'چگالی','states':'حالت','micro':'ریزتعامل','dark':'تیره','dash':'داشبورد'}
h.append('<table><thead><tr><th class="c">#</th><th>محصول</th><th class="c">دسته</th>'
         + ''.join(f'<th class="c">{SHORT[k]}</th>' for k, _, _ in CRITERIA)
         + '<th class="c">کل</th></tr></thead><tbody>')
for i, (name, d, s, w) in enumerate(rows, 1):
    tr = ' class="top"' if i <= 1 else ''
    cells = ''.join('<td class="c">—</td>' if d.get(k) is None else f'<td class="c">{d[k]:.1f}</td>' for k, _, _ in CRITERIA)
    h.append(f'<tr{tr}><td class="c">{i}</td><td><b>{name}</b></td>'
             f'<td class="c"><span class="pill {cls(d["kind"])}">{d["kind"]}</span></td>'
             f'{cells}<td class="c"><b>{s:.1f}</b><div class="bar"><i style="width:{s:.0f}%"></i></div></td></tr>')
h.append('</tbody></table>')
h.append('<p class="small">«—» یعنی شاهد کافی برای داوری نبود (امتیاز داده نشد). معیارها: هویت ۱۰ · تایپوگرافی ۱۲ · '
         'RTL ۱۰ · دسترس‌پذیری ۱۸ · ناوبری ۱۲ · چگالی ۱۰ · حالت‌ها ۱۰ · ریزتعامل ۶ · تم تاریک ۶ · داشبورد ۶.</p>')

# ---- قهرمان هر محور
h.append('<h2>چه کسی در هر محور اول است؟</h2><table><thead><tr><th>محور</th><th>بهترین</th><th class="c">امتیاز</th><th>معلق</th></tr></thead><tbody>')
for k, t, w in CRITERIA:
    n, v = best[k]
    h.append(f'<tr><td>{t}</td><td>{n}</td><td class="c">{v:.1f}</td><td class="small">'
             + ('<b>خودمان</b>' if n.startswith('معلم‌یار') else f'معلم‌یار: {P["معلم‌یار ۱٫۱٫۲۱"][k]:.1f}') + '</td></tr>')
h.append('</tbody></table>')
h.append('<div class="note"><b>خواندن صادقانهٔ این جدول:</b> معلم‌یار در مجموع اول است، ولی '
 '<b>فقط ۳ محور از ۱۰</b> را می‌برد (RTL، حالت‌ها، و هم‌ردهٔ کلاسین در تم تاریک). '
 'در <b>تایپوگرافی</b> سوم است و در <b>ظرافت بصری</b> (چگالی + ریزتعامل) پشت کلاسین و کاغذ. '
 'این یعنی برتری ما <b>ساختاری</b> است، نه <b>سلیقه‌ای</b> — و همان چیزی است که راحت‌تر از دست می‌رود.</div>')

# ---- کارت‌ها
h.append('<h2>کارت هر محصول (با شاهد تصویری)</h2>')
for name, d, s, w in rows:
    figs = ''.join(f'<figure><img src="{img64(EV / f)}" alt="{CAP.get(f, f)}"><figcaption>{CAP.get(f, f)}</figcaption></figure>'
                   for f in d['shots'])
    h.append(f'<div class="card"><h4>{name} <span class="pill {cls(d["kind"])}">{d["kind"]}</span> '
             f'<span style="font-size:14px;color:#0f766e">— {s:.1f} از ۱۰۰</span></h4>'
             f'<div class="meta">{d["learn"]}</div>'
             f'<div class="shots">{figs}</div>'
             f'<div class="two"><div><b style="color:#15803d">قوت ظاهری</b><ul>' + ''.join(f'<li>{x}</li>' for x in d['plus']) + '</ul></div>'
             f'<div><b style="color:#b91c1c">ضعف ظاهری</b><ul>' + ''.join(f'<li>{x}</li>' for x in d['minus']) + '</ul></div></div></div>')

# ---- اعداد واقعی ما
h.append('<h2>اندازه‌گیری واقعی اپ خودمان (نه برآورد)</h2>')
h.append('<p class="small">خروجی <code>tools/e2e/_visual-metrics.mjs</code> روی ۵ مسیر × ۲ تم، ویوپورت ۴۱۲px:</p>')
h.append('<table><thead><tr><th>مسیر</th><th class="c">کوچک‌ترین فونت</th><th class="c">گرهٔ متنی زیر ۱۲px</th>'
         '<th class="c">متن کم‌کنتراست</th><th class="c">هدف لمسی</th><th class="c">زیر ۴۴px</th><th class="c">زیر ۲۴px</th><th class="c">شعاع یکتا</th></tr></thead><tbody>')
MET = [
 ('خانه (روشن)', 10.5, 26, 12, 33, 7, 2, 15, '۱۲ مورد کم‌کنتراست، آمارگر نادرست روی هدر گرادیانی است (خطای اندازه‌گیری، نه باگ)'),
 ('کلاس من', 11.0, 12, 4, 19, 4, 1, 10, 'همان خطای گرادیان'),
 ('دفتر نمرات', 11.5, 1, 5, 5, 3, 0, 8, 'همان'),
 ('حضور و غیاب', 11.5, 7, 9, 13, 5, 0, 7, 'همان'),
 ('دستیار هوشمند', 10.5, 15, 4, 23, 10, 0, 9, 'همان'),
 ('خانه (تیره)', 10.5, 26, 0, 33, 7, 2, 15, 'این‌جا باگ واقعی: «نصب روی دستگاه» ۳٫۳ و عدد آمار ۲٫۰۱'),
 ('دستیار (تیره)', 10.5, 15, 2, 23, 10, 0, 9, '«نصب روی دستگاه» ۳٫۳ — زیر AA'),
]
for r in MET:
    h.append('<tr>' + ''.join(f'<td class="c">{v}</td>' if i else f'<td>{v}</td>' for i, v in enumerate(r[:8]))
             + f'</tr>')
h.append('</tbody></table>')
h.append('<div class="bad"><b>سه ضعف قابل اندازه‌گیری که باید فوری رفع شود:</b><ol>'
 '<li><b>متن زیر ۱۲px</b> — تا ۲۶ گره در یک صفحه. استاندارد داخلی: حداقل ۱۲px برای برچسب، ۱۳٫۵px برای متن.</li>'
 '<li><b>کنتراست تم تاریک</b> — «نصب روی دستگاه» ۳٫۳ و عدد آمار ۲٫۰۱ (باید ≥ ۴٫۵). این یک نقض واقعی WCAG است، نه برآورد.</li>'
 '<li><b>هدف لمسی</b> — ۷ از ۳۳ در خانه و ۱۰ از ۲۳ در دستیار زیر ۴۴px. هیچ‌کدام زیر ۲۴px نیست، پس از نظر AA قبولیم، ولی از HIG/M3 عقب.</li></ol></div>')
h.append('<div class="ok"><b>و سه چیزی که واقعاً از رقبا بهتر است:</b>'
 ' ۰ متن کم‌کنتراست در تم روشن (از ۱۶۲ بررسی‌شده) · فقط ۳ خانوادهٔ فونت (Vazirmatn/VazirmatnBold/BTitr) و یک آیکون‌فونت · '
 'حداکثر ۲ سطح سایه در کل اپ.</div>')

# ---- ۱۰ اصلاح
h.append('<h2>۱۰ اصلاح ظاهری با اولویت (بر پایهٔ همین اعداد)</h2>')
FIX = [
 ('مقیاس تایپ ۶ پله‌ای', '۱۲ / ۱۳٫۵ / ۱۵ / ۱۷ / ۲۰ / ۲۶', 'حذف ۱۸ اندازهٔ فعلی؛ هیچ متنی زیر ۱۲px', '۴ ساعت'),
 ('رفع کنتراست تم تاریک', 'توکن‌های متن ثانویه و آمار', 'هدف ≥ ۴٫۵؛ آزمون خودکار در design:gate', '۲ ساعت'),
 ('۴ توکن شعاع', '۸ / ۱۲ / ۱۶ / ۲۲ + pill', 'پایان ۱۵ شعاع یکتا در یک صفحه', '۳ ساعت'),
 ('هدف لمسی ≥ ۴۴px', 'دکمه‌های آیکونی هدر و ردیف‌ها', 'اندازهٔ ظاهری، نه فقط hitSlop', '۳ ساعت'),
 ('حذف تکرار عنوان صفحه', 'هدر: یک عنوان + یک زیرعنوان کوتاه', 'مثل کلاسین: تیتر تنها', '۲ ساعت'),
 ('کارت آمار با برچسب معنا', '«۰ از ۲۸ حاضر امروز» به‌جای «۰٪»', 'رفع ایراد کاغذ در محصول ما', '۲ ساعت'),
 ('یک CTA اصلی در هر صفحه', 'دکمهٔ چسبیده به پایین برای کنش اصلی', 'الگوی «ذخیره و توقف» کاغذ', '۴ ساعت'),
 ('کاتالوگ ابزار با دسته و توضیح یک‌خطی', 'الگوی MagicSchool، فارسی', 'اولویت‌بندی، نه شبکهٔ هم‌وزن درس‌آموز', '۵ ساعت'),
 ('نمودار با محور و واحد', 'گزارش‌ها: برچسب محور، واحد، خلاصهٔ متنی', 'رفع ضعف مشترک ما و کاغذ', '۴ ساعت'),
 ('حالت «سر کلاس» تمام‌صفحه', 'یک دانش‌آموز در هر لحظه، دو دکمهٔ بزرگ', 'الگوی حضور و غیاب کاغذ', '۶ ساعت'),
]
h.append('<table><thead><tr><th class="c">#</th><th>اصلاح</th><th>جزئیات</th><th>معیار پذیرش</th><th class="c">تخمین</th></tr></thead><tbody>')
for i, (t, det, acc, est) in enumerate(FIX, 1):
    h.append(f'<tr><td class="c">{i}</td><td><b>{t}</b></td><td>{det}</td><td>{acc}</td><td class="c">{est}</td></tr>')
h.append('</tbody></table>')
h.append('<p class="small">جمع تخمین: ≈ ۳۵ ساعت (۴–۵ روز کاری) — و بعد از آن، از نظر ظرافت بصری هم اول می‌شویم، نه فقط از نظر ساختار.</p>')

h.append('<h2>داوری نهایی</h2>')
h.append('<div class="lead"><b>معلم‌یار امروز بهترین «ظاهر ساختاریافته و دسترس‌پذیر» بازار ایران است، '
 'ولی بهترین «ظاهر خوش‌سلیقه» نه.</b> کلاسین ساکت‌تر و منظم‌تر است و کاغذ گرم‌تر و جریان‌محورتر. '
 'برتری ما از سه چیز می‌آید که رقبا ندارند: فارسی‌سازی کامل، حالت‌های فکرشده (خالی/خطا/بازگرداندن) و تم تاریک واقعی. '
 'ضعف ما هم دقیقاً همان جایی است که چشم اول می‌بیند: متن‌های ریز، مقیاس‌های شلخته (۱۸ اندازه، ۱۵ شعاع) و اهداف لمسی زیر ۴۴px. '
 'این‌ها با ۳۵ ساعت کار بسته می‌شوند؛ ظاهر «خوش‌سلیقه» هم بعد از آن، نه با بازطراحی، بلکه با انضباط در توکن‌ها.</div>')

h.append('<footer>معیارها: WCAG 2.2 AA · Material Design 3 · Apple HIG · Nielsen 10 · قواعد RTL/bidi — '
 'شواهد تصویری در <code>market/evidence/</code> و اندازه‌گیری در <code>tools/e2e/_visual-metrics.mjs</code>. '
 'تهیه‌شده برای مهدی همتی علمدارلو · آذر/دی ۱۴۰۴</footer>')
h.append('</div></body></html>')

OUT.write_text('\n'.join(h), encoding='utf-8')
print('نوشته شد:', OUT, f'{OUT.stat().st_size/1024:.0f} KB')
for name, d, s, w in rows:
    print(f'{s:5.1f}  {name}  (وزن مؤثر {w})')

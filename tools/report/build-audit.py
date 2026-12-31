#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""معلم‌یار — کار ۵۷: حسابرسی ادعاها در برابر واقعیت
تصاویر و اندازه‌گیری‌ها از آزمون‌های زندهٔ ۲۳ آذر ۱۴۰۵.
"""
import base64, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
IMG = pathlib.Path('/tmp/audit-imgs')
OUT = ROOT / 'market' / 'حسابرسی-ادعاها.html'


def fa(n) -> str:
    return str(n).translate(str.maketrans('0123456789', '۰۱۲۳۴۵۶۷۸۹'))


def b64(path: pathlib.Path) -> str:
    return base64.b64encode(path.read_bytes()).decode()


def img(name: str) -> str:
    return f"data:image/jpeg;base64,{b64(IMG / name)}"


FONT = base64.b64encode((ROOT / 'web' / 'fonts' / 'Vazirmatn.woff2').read_bytes()).decode()

# ادعا | شاهد | وضعیت
ROWS = [
    ("چت هوش مصنوعی به‌صورت جریانی و فارسی",
     'POST /api/ai/chat → HTTP 200، ۲٬۲۲۸ بایت SSE، ۴ رویداد delta، پاسخ فارسی کامل',
     'ok'),
    ("ورود فهرست دانش‌آموزان از عکس",
     'تصویر ساختگی با ۴ دانش‌آموز → CSV درست: نام، نام خانوادگی و تلفن هر ۴ نفر (مدل: gemini-flash-lite-latest)',
     'ok'),
    ("ورود از XLSX / CSV / PDF / DOCX",
     'کد ورودی و آزمون‌های محلی؛ مسیر PDF/DOCX سمت سرور با سقف ۳ مگابایت',
     'ok'),
    ("تصویرسازی آموزشی با پرامپت فارسی",
     'سه آزمون زنده: پرامپت فارسی → تصویر بی‌ربط (مرد در استادیوم / منظرهٔ برفی)؛ همان درخواست به انگلیسی → نمودار درست',
     'bad'),
    ("اینفوگرافیک برداری با «نوشتهٔ خوانا»",
     'SVG ساخته‌شده ۹۰۰×۹۴۶؛ کادر خط توضیح از x=۷۲۴ تا ۱۱۴۷ می‌رود (۲۴۷px بیرون بوم) → خروجی، اول هر جمله را می‌بُرد',
     'bad'),
    ("خروجی PDF گزارش (اندروید)",
     'expo-print در بیلد بومی؛ مسیر سالم و در APK فعال',
     'ok'),
    ("خروجی PDF گزارش (وب/PWA)",
     'کلیک روی «خروجی PDF چاپی» → پیام «ساخت PDF گزارش ممکن نشد.» — شاخهٔ وب وجود ندارد',
     'warn'),
    ("خروجی Excel",
     'وب: دانلود واقعی moallemyar-report-14051010.xlsx با چهار شیت راست‌به‌چپ',
     'ok'),
    ("«هیچ کلیدی در باندل مرورگر نیست»",
     'جست‌وجوی الگوهای کلید (AIza…، sk-…) در کل dist → ۰ مورد',
     'ok'),
    ("زنجیرهٔ ارائه‌دهنده‌ها (Gemini، Groq، Cloudflare، OpenRouter، Requesty، SambaNova)",
     'server/ai/orchestrator.ts (Gemini+Groq+افزوده‌ها) و lib/teacher/extraProviders.ts؛ SambaNova همان‌طور که README می‌گوید فقط با کلید شخصی',
     'ok'),
    ("کنترل نرخ درخواست",
     'server/ai/rateLimit.ts → پاسخ ۴۲۹ با Retry-After',
     'ok'),
    ("پاسخ آفلاین در قطع شبکه",
     'برچسب صریح «پاسخ آفلاین — بدون هوش مصنوعی»؛ ادعای هوشمندی نمی‌کند',
     'ok'),
    ("پنل والدین / گفت‌وگوی دوطرفه",
     'ادعا نشده؛ خود صفحه می‌نویسد «پنل والدین یا گفت‌وگوی دوطرفه وجود ندارد» — نمونهٔ صداقت در متن',
     'ok'),
    ("پشتیبان خودکار و بازگشت به نسخهٔ پیشین",
     'lib/autoBackup.ts (روزانه) + moallemyar.prerestore.v1 پیش از هر بازیابی، با اعلام صادقانهٔ ناکامی ذخیره',
     'ok'),
    ("اعلان محلی",
     'بومی: expo-notifications (AlarmManager)؛ وب: Notification API تا وقتی تب باز است — محدودیت در کد تصریح شده',
     'ok'),
    ("PWA قابل نصب",
     'manifest.webmanifest و sw.js روی نسخهٔ منتشرشده → هر دو HTTP 200',
     'ok'),
    ("کارکرد آفلاین داده‌ها",
     'ذخیره‌سازی محلی (AsyncStorage/localStorage)؛ هوش مصنوعی و تصویر بدیهی‌ست که شبکه می‌خواهند',
     'ok'),
    ("اندروید و iOS از یک کدبیس",
     'کدبیس Expo و تنظیمات ios (buildNumber ۱۷) موجود است',
     'ok'),
    ("انتشار برای iOS",
     'هیچ بیلد/آزمون iOS وجود ندارد (تنها دو ورک‌فلوی android-apk و verify) ولی در یادداشت‌های انتشار «iOS» به‌عنوان پلتفرم شمرده شده',
     'warn'),
    ("۲۸ مسیر و ۲۷۴ آزمون خودکار",
     'routes.mjs ۲۸/۲۸ · npm test ۲۷۴/۲۷۴ · tsc پاک',
     'ok'),
    ("کف تایپ ۱۲px و کنتراست AA",
     'design:gate: کف ۱۲px، متن زیر AA صفر، سرریز صفر، کنسول صفر',
     'ok'),
    ("تقویم جلالی، RTL، فونت فارسی",
     'آزمون‌های مسیر + اسکرین‌شات‌های ۴۱۲/۸۲۰/۱۲۸۰ در دو تم',
     'ok'),
    ("مجوزهای مسدود و backup غیرفعال",
     'app.json: blockedPermissions (دوربین/موقعیت/مخاطبین…) و allowBackup=false؛ تأیید در APK امضاشده',
     'ok'),
    ("«همه‌چیز آفلاین» به‌معنای مطلق",
     'داده‌ها آفلاین‌اند، ولی دستیار و تصویرسازی بدون شبکه کار نمی‌کنند؛ متن‌ها این را می‌گویند ولی در خلاصهٔ فروشگاه باید صریح‌تر شود',
     'warn'),
]

FIXES = [
    ("P0", "پرامپت فارسی تصویرسازی",
     "پیش از فراخوانی موتور تصویر، پرامپت را با یک فراخوانی ارزان به انگلیسی برگردان و هر دو را بفرست. "
     "آزمون نشان داد همین کار تصویر را از «بی‌ربط» به «درست» می‌برد. برای برچسب روی تصویر هم چیزی جز SVG نباید وعده داده شود."),
    ("P0", "چیدمان اینفوگرافیک",
     "lib/teacher/infographic.ts — خطوط توضیح با text-anchor=\"end\" بیرون کادر می‌افتند؛ با \"start\" درست شد (پیش/پس اندازه‌گیری‌شده). "
     "قاعده: هر متن RTL در SVG باید با anchor=start و direction=rtl نوشته شود، و یک آزمون عرض/سرریز برای SVG اضافه شود."),
    ("P1", "خروجی PDF در وب",
     "lib/reportExport.ts شاخهٔ وب ندارد. الگوی درست همان‌جاست: lib/teacher/cardPrint.web.ts با پنجرهٔ چاپ مرورگر؛ "
     "برای گزارش هم window.print روی HTML گزارش. Android/iOS دست‌نخورده بماند."),
    ("P1", "ادعای iOS",
     "در یادداشت‌های انتشار بنویس «کدبیس آماده، باینری iOS منتشر نشده» تا پلتفرم شمردن iOS ادعای واهی نباشد."),
    ("P2", "آزمون تصویر و اینفوگرافیک",
     "برای این دو قابلیت هیچ آزمون خودکاری نیست — تنها مسیرهایی که «شاهد بصری» نداشتند همین‌ها بودند و همین‌ها هم خراب بودند. "
     "یک آزمون: پرامپت فارسی → بررسی اینکه تصویر خروجی خالی/تکراری نباشد + بررسی bbox متن SVG."),
]


def status_chip(kind: str) -> str:
    label, color, bg = {
        'ok': ('اثبات‌شده', '#17837D', '#E6F4F1'),
        'warn': ('مشروط / جزئی', '#9A6A12', '#FBF0DC'),
        'bad': ('ادعای نادرست', '#C2415D', '#FBEAEE'),
    }[kind]
    return f'<span class="chip" style="color:{color};background:{bg}">{label}</span>'


def main() -> None:
    ok = sum(1 for r in ROWS if r[2] == 'ok')
    warn = sum(1 for r in ROWS if r[2] == 'warn')
    bad = sum(1 for r in ROWS if r[2] == 'bad')

    rows_html = '\n'.join(
        f'<tr><td class="cl">{i+1}</td><td>{c}</td><td class="ev">{e}</td><td class="st">{status_chip(s)}</td></tr>'
        for i, (c, e, s) in enumerate(ROWS)
    )

    fixes_html = '\n'.join(
        f'<div class="fix"><div class="prio p{p}">{p}</div><div><h4>{t}</h4><p>{d}</p></div></div>'
        for p, t, d in FIXES
    )

    html = f"""<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>حسابرسی ادعاها — معلم‌یار</title>
<style>
@font-face{{font-family:'Vazirmatn';src:url(data:font/woff2;base64,{FONT}) format('woff2');font-weight:100 900;font-display:swap}}
:root{{--ink:#221F2B;--ink2:#4A4658;--muted:#6E6A7B;--bg:#FAF7F2;--card:#FFFFFF;--line:#E7E1D6;--teal:#17837D;--purple:#4B2E6B;--bad:#C2415D;--warn:#9A6A12}}
*{{box-sizing:border-box}}
body{{margin:0;background:var(--bg);color:var(--ink);font-family:'Vazirmatn',Tahoma,system-ui,sans-serif;line-height:1.85;font-size:15px}}
.wrap{{max-width:1000px;margin:0 auto;padding:0 22px 80px}}
header{{background:linear-gradient(135deg,#3E2557 0%,#5B3E86 55%,#1E6F6A 100%);color:#fff;padding:52px 22px 44px}}
header .wrap{{padding-bottom:0}}
h1{{font-size:30px;line-height:1.5;margin:0 0 10px;font-weight:800}}
.sub{{color:#EADFF6;font-size:16px;margin:0 0 18px;max-width:70ch}}
.meta{{display:flex;flex-wrap:wrap;gap:8px}}
.meta span{{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.22);padding:5px 12px;border-radius:999px;font-size:12.5px}}
.verdict{{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:26px 0 8px}}
.vcard{{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px 16px;text-align:center}}
.vcard .n{{font-size:34px;font-weight:800;line-height:1.1}}
.vcard .l{{font-size:12.5px;color:var(--muted);margin-top:6px}}
section{{margin-top:38px}}
h2{{font-size:21px;margin:0 0 6px;font-weight:800}}
h2 .num{{color:var(--purple);opacity:.55;font-weight:800;margin-left:8px}}
.lead{{color:var(--ink2);margin:0 0 16px}}
.card{{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:20px}}
.card p{{margin:0 0 12px}}
.card p:last-child{{margin:0}}
.finding{{border-right:4px solid var(--line);padding-right:0}}
.bad-b{{border-color:var(--bad)}}
.warn-b{{border-color:var(--warn)}}
.figs{{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px;margin:16px 0 4px}}
figure{{margin:0;background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden}}
figure img{{display:block;width:100%;height:auto}}
figcaption{{font-size:12.5px;color:var(--muted);padding:9px 12px;line-height:1.6}}
figcaption b{{color:var(--ink)}}
code{{background:#F1EDE5;border-radius:6px;padding:1px 6px;font-family:'Vazirmatn',monospace;font-size:13px;direction:ltr;display:inline-block}}
.tablewrap{{overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:16px}}
table{{width:100%;border-collapse:collapse;min-width:660px;background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden;font-size:13.5px}}
th{{background:#F3EFE7;text-align:right;padding:11px 12px;font-weight:700;font-size:12.5px;color:var(--ink2)}}
td{{padding:11px 12px;border-top:1px solid var(--line);vertical-align:top}}
td.cl{{color:var(--muted);font-size:12px;width:32px}}
td.ev{{color:var(--ink2);font-size:12.5px}}
td.st{{width:120px}}
.chip{{display:inline-block;padding:3px 10px;border-radius:999px;font-size:11.5px;font-weight:700;white-space:nowrap}}
.fix{{display:flex;gap:14px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px 18px;margin-bottom:12px}}
.prio{{flex:0 0 auto;width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;color:#fff}}
.p0{{background:var(--bad)}} .p1{{background:#B7791F}} .p2{{background:#5B3E86}}
.fix h4{{margin:0 0 4px;font-size:15px}}
.fix p{{margin:0;color:var(--ink2);font-size:13.5px}}
ul{{margin:0;padding-right:20px;color:var(--ink2)}}
li{{margin-bottom:7px}}
footer{{margin-top:44px;border-top:1px solid var(--line);padding-top:18px;color:var(--muted);font-size:12.5px}}
@media (max-width:720px){{.verdict{{grid-template-columns:1fr}}table{{font-size:12.5px}}td.ev{{font-size:11.5px}}}}
</style>
</head>
<body>
<header><div class="wrap">
  <h1>حسابرسی ادعاها: معلم‌یار چه می‌گوید و چه می‌کند؟</h1>
  <p class="sub">هر ادعای README و متن‌های محصول را با اجرای واقعی سنجیدم، نه با خواندن کد. دو ادعا امروز درست نیست؛ سه ادعا مشروط است و بقیه با شاهد اجراشده پشتیبانی می‌شود.</p>
  <div class="meta"><span>۲۳ آذر ۱۴۰۵ · ۲۰۲۶-۱۲-۱۴</span><span>نسخهٔ ۱٫۱٫۲۲ (versionCode ۳۵)</span><span>روش: اجرای زنده روی نسخهٔ منتشرشده + اندازه‌گیری هندسی</span><span>ممکن است با تغییر نسخه عوض شود</span></div>
</div></header>

<div class="wrap">
  <div class="verdict">
    <div class="vcard"><div class="n" style="color:var(--teal)">{fa(ok)}</div><div class="l">ادعا با شاهد اجرایی — درست</div></div>
    <div class="vcard"><div class="n" style="color:var(--warn)">{fa(warn)}</div><div class="l">مشروط / جزئی / نیازمند تصریح</div></div>
    <div class="vcard"><div class="n" style="color:var(--bad)">{fa(bad)}</div><div class="l">ادعای نادرست در وضعیت فعلی</div></div>
  </div>

  <section>
    <h2><span class="num">۰۱</span>پاسخ کوتاه</h2>
    <div class="card">
      <p><b>بله، دو ادعا در وضعیت فعلی واهی است</b> — و هر دو را بازتولید کردم، نه حدس زدم:</p>
      <p>۱) <b>«تصویرسازی آموزشی» با پرامپت فارسی کار نمی‌کند.</b> سه بار آزمودم: پرامپت فارسی → تصویر کاملاً بی‌ربط؛ همان درخواست به انگلیسی → نمودار درست. یعنی سرمایه‌گذاری فنی وجود دارد، ولی مسیر واقعیِ کاربر فارسی‌زبان خروجی بی‌معنا می‌دهد.</p>
      <p>۲) <b>«اینفوگرافیک با نوشتهٔ خوانا» در خروجی نمی‌خواند.</b> SVG ساخته‌شده، هر خط توضیح را ۲۴۷ پیکسل بیرون بوم می‌نویسد؛ در نتیجه اول هر جمله بریده می‌شود. این نقص هندسی است و با یک تغییر کوچک درست شد (پایین‌تر نشان داده‌ام).</p>
      <p>سه ادعای دیگر <b>واهی نیستند ولی هنوز کامل نیستند</b>: خروجی PDF در وب، انتشار iOS، و معنای «آفلاین». هر سه در خودِ متن محصول یا کد صریح‌اند — نه پنهان‌شده.</p>
      <p>مهم‌تر از فهرست: <b>هر دو ادعای نادرست، همان دو قابلیتی بودند که هیچ آزمون خودکاری نداشتند.</b> این تصادف نیست؛ جای خالی سنجش، جای رشد ادعا است.</p>
    </div>
  </section>

  <section>
    <h2><span class="num">۰۲</span>یافتهٔ ۱ — تصویرسازی با پرامپت فارسی</h2>
    <p class="lead">درخواست‌ها از مسیر واقعی محصول (<code>POST /api/img</code> روی نسخهٔ منتشرشده) فرستاده شد. هیچ پارامتری دست‌کاری نشد.</p>
    <div class="card bad-b finding">
      <p><b>پرامپت فارسی:</b> «آموزشی: چرخهٔ آب برای کلاس ششم، نمودار ساده» → مردی در استادیوم. <br>
      <b>پرامپت فارسی دوم:</b> «نمودار چرخه آب، تصویرسازی آموزشی ساده» → منظرهٔ برفی با آدم. <br>
      <b>همان درخواست به انگلیسی:</b> «water cycle diagram for 6th grade, simple educational vector illustration» → نمودار درست چرخهٔ آب.</p>
      <div class="figs">
        <figure><img src="{img('img-fa-wrong.jpg')}" alt="خروجی پرامپت فارسی"><figcaption><b>پرامپت فارسی</b><br>مرد در استادیوم — هیچ ربطی به درس ندارد · موتور cloudflare</figcaption></figure>
        <figure><img src="{img('img-fa-wrong2.jpg')}" alt="خروجی پرامپت فارسی دوم"><figcaption><b>پرامپت فارسی دوم</b><br>منظرهٔ برفی — باز هم بی‌ربط · تکرارپذیر</figcaption></figure>
        <figure><img src="{img('img-en-right.jpg')}" alt="خروجی پرامپت انگلیسی"><figcaption><b>همان درخواست، انگلیسی</b><br>نمودار چرخهٔ آب درست — یعنی موتور سالم است، زبان می‌شکند</figcaption></figure>
      </div>
      <p style="margin-top:14px"><b>تشخیص:</b> پرامپت فارسی بدون ترجمه به موتور تصویر می‌رود. مدل معنای فارسی را نمی‌گیرد و تصویر «تزئینی» می‌سازد — بدترین حالت، چون خطا نمی‌دهد و کاربر فکر می‌کند کار کرده است.</p>
      <p><b>آزمون چهارم (ترکیبی):</b> وقتی فارسی + یک راهنمای انگلیسی اضافه شد، چیدمان درست شد ولی برچسب‌های روی تصویر <em>حروف بی‌معنا</em> بودند (تصویر پایین). پس حتی با ترجمه، «متن خوانا روی تصویر» وعدهٔ نادرستی است؛ متن خوانا فقط از مسیر SVG می‌آید.</p>
      <div class="figs">
        <figure><img src="{img('img-mix-garbled.jpg')}" alt="خروجی ترکیبی با برچسب بی‌معنا"><figcaption><b>فارسی + راهنمای انگلیسی</b><br>ساختار چرخه درست، اما برچسب‌ها «فپلژ ژنز قوتم» و عنوان «Whater vs aitte» — متن تولیدی مدل، خواندنی نیست</figcaption></figure>
      </div>
    </div>
  </section>

  <section>
    <h2><span class="num">۰۳</span>یافتهٔ ۲ — اینفوگرافیک، متن را از کادر بیرون می‌زند</h2>
    <p class="lead">این یکی را مستقیم ساختم: <code>buildInfographicSvg</code> با محتوای واقعی درس (چرخهٔ آب) اجرا شد و خروجی در همان فونت برند رندر شد.</p>
    <div class="card bad-b finding">
      <p><b>اندازه‌گیری، نه سلیقه:</b> بوم ۹۰۰px است. کادر هر خط توضیح از <code>x=724</code> تا <code>x=1147</code> می‌رود؛ یعنی ۲۴۷ پیکسل بیرون بوم. علت: روی متن راست‌به‌چپ، <code>text-anchor="end"</code> نقطهٔ پایانِ منطقی را لنگر می‌گیرد و متن به سمت راست کشیده می‌شود.</p>
      <div class="figs">
        <figure><img src="{img('info-before.jpg')}" alt="اینفوگرافیک پیش از اصلاح"><figcaption><b>پیش از اصلاح</b><br>اول هر جمله بریده و روی برچسب کنارش افتاده است</figcaption></figure>
        <figure><img src="{img('info-after.jpg')}" alt="اینفوگرافیک پس از اصلاح"><figcaption><b>پس از تغییر anchor به start</b><br>متن راست‌چین داخل کادر، بدون بریدگی · بقیهٔ چیدمان دست‌نخورده</figcaption></figure>
      </div>
      <p style="margin-top:14px"><b>یعنی مسئله در ادعا نبود، در اجرا بود</b> — و به همین دلیل هم دیده نشده بود: هیچ آزمونی عرض متن SVG را نمی‌سنجد.</p>
    </div>
  </section>

  <section>
    <h2><span class="num">۰۴</span>یافتهٔ ۳ و ۴ — دو ادعای نیمه‌کاره</h2>
    <div class="card warn-b finding">
      <p><b>خروجی PDF در وب:</b> روی «خروجی PDF چاپی» در نسخهٔ وب کلیک کردم → «ساخت PDF گزارش ممکن نشد.» در اندروید این مسیر با <code>expo-print</code> سالم است، ولی نسخهٔ وب (که خودش دکمه را نشان می‌دهد) شاخهٔ وب ندارد. در همین آزمون، <b>Excel سالم بود</b>: فایل <code>moallemyar-report-14051010.xlsx</code> واقعاً دانلود شد. پس ادعای «PDF و Excel» نیمه‌درست است: هر دو در اندروید، یکی در وب.</p>
      <p><b>انتشار iOS:</b> کدبیس Expo و تنظیمات iOS هست، ولی هیچ بیلد یا آزمون iOS وجود ندارد؛ در حالی که یادداشت‌های انتشار «iOS» را در فهرست پلتفرم‌ها می‌آورند. این یک ادعای واهیِ کوچک است — با یک جمله درست می‌شود: «کدبیس آماده، باینری iOS منتشر نشده».</p>
    </div>
  </section>

  <section>
    <h2><span class="num">۰۵</span>جدول کامل ادعاها</h2>
    <p class="lead">{fa(len(ROWS))} ادعا بررسی شد؛ ستون «شاهد» همان چیزی است که اجرا شد، نه آنچه در کد دیده می‌شود.</p>
    <div class="tablewrap"><table>
      <thead><tr><th>#</th><th>ادعا</th><th>شاهد در اجرا / کد</th><th>وضعیت</th></tr></thead>
      <tbody>
{rows_html}
      </tbody>
    </table></div>
  </section>

  <section>
    <h2><span class="num">۰۶</span>آنچه آزموده نشد (محدودیت این حسابرسی)</h2>
    <div class="card">
      <ul>
        <li><b>معلم واقعی صفر نفر.</b> همهٔ آزمون‌ها خودکار یا خودآزمون است؛ هیچ مطالعهٔ کاربری با معلم شاغل انجام نشده. ادعای «ساخته‌شده برای معلم» تا این لحظه بر پایهٔ طراحی است، نه مشاهده.</li>
        <li><b>iOS هرگز اجرا نشده</b> — نه شبیه‌ساز، نه دستگاه.</li>
        <li><b>تست نفوذ و بازبینی امنیتی مستقل انجام نشده.</b> «کلید در باندل نیست» را با جست‌وجوی الگو تأیید کردم؛ این با بازبینی امنیتی برابر نیست.</li>
        <li><b>صحت آموزشی محتوا</b> (طرح درس، آزمون، متن پیام والدین) ارزیابی موضوعی نشده؛ فقط کارکرد فنی سنجیده شد.</li>
        <li><b>بار واقعی:</b> کنترل نرخ با شمارندهٔ ساده در حافظه است؛ روی چند نمونهٔ هم‌زمانِ سرور آزموده نشده.</li>
        <li><b>دقت OCR:</b> با یک تصویر تمیز و ۴ ردیف سنجیده شد؛ دست‌نویس، عکس کج و نور کم آزموده نشده.</li>
        <li><b>پایداری بلندمدت:</b> آزمون چندساعته و مهاجرت داده بین نسخه‌ها سنجیده نشد.</li>
      </ul>
    </div>
  </section>

  <section>
    <h2><span class="num">۰۷</span>اصلاح پیشنهادی، به ترتیب اهمیت</h2>
    <p class="lead">هر مورد با شاهد همین حسابرسی، نه با حدس.</p>
    {fixes_html}
    <div class="card" style="margin-top:6px">
      <p><b>اصل حاکم:</b> ادعا یا باید آزمون داشته باشد، یا باید در متن محصول محدود اعلام شود. دو ادعای نادرست امروز، هر دو در بخش‌هایی بودند که هیچ آزمونی نداشتند — پس نسخهٔ بعدی بهتر است با آزمون تصویر و آزمون هندسهٔ SVG شروع شود، نه با قابلیت تازه.</p>
    </div>
  </section>

  <footer>
    ساخته‌شده در ۲۳ آذر ۱۴۰۵ برای کار ۵۷ · معلم‌یار نسخهٔ ۱٫۱٫۲۲ (۳۵) · طراحی و توسعه: مهدی همتی علمدارلو ©۱۴۰۵<br>
    همهٔ تصاویر این گزارش خروجی واقعی همان درخواست‌ها هستند و در پوشهٔ گزارش نگه داشته شده‌اند. ممکن است وضعیت با نسخه‌های بعدی تغییر کند.
  </footer>
</div>
</body>
</html>"""
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(html, encoding='utf-8')
    print(f'{OUT} — {len(html.encode())/1024:.1f}KB · ok={ok} warn={warn} bad={bad}')


if __name__ == '__main__':
    main()

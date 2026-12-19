#!/usr/bin/env python3
"""
معلم‌یار — آزمون سخت‌گیرانهٔ «کاربر واقعی» (E2E با مرورگر واقعی)

این فایل یک معلم واقعی را روی گوشی موبایل شبیه‌سازی می‌کند و مسیرهای اصلی را
از دید کاربر می‌سنجد: اولین اجرا، پیمایش همهٔ تب‌ها، اندازهٔ کارت‌ها (خانه در برابر
«قالب‌های آماده»)، ورود واقعی فهرست دانش‌آموزان از PDF مدرسه، حضور و غیاب،
ماندگاری داده پس از رفرش، واکنش‌گرایی سه عرض مختلف، PWA و سخت‌سازی API.

اجرا:
    pip install playwright            # یک‌بار
    python3 test/realUser.py          # پیش‌فرض: نسخهٔ تولید
    BASE_URL=http://127.0.0.1:4173 python3 test/realUser.py   # نسخهٔ محلی

متغیرهای محیطی:
    BASE_URL            نشانی اپ (پیش‌فرض: https://moallemyar-three.vercel.app)
    CHROMIUM_PATH       مسیر اجرایی کرومیوم (اگر Playwright خودش مرورگر ندارد)
    PDF_SAMPLE          فایل PDF آزمون ورود (پیش‌فرض: uploads/7a.pdf)
    EXPECT_ROWS         تعداد ردیف مورد انتظار همان فایل (پیش‌فرض: 22)
    SHOTS               پوشهٔ ذخیرهٔ اسکرین‌شات‌های خطا (پیش‌فرض: test-artifacts)
"""
from __future__ import annotations

import json
import os
import re
import sys
import time
import traceback
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

BASE_URL = os.environ.get("BASE_URL", "https://moallemyar-three.vercel.app").rstrip("/")
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
PDF_SAMPLE = Path(os.environ.get("PDF_SAMPLE", ROOT / "uploads" / "7a.pdf"))
if not PDF_SAMPLE.exists():
    PDF_SAMPLE = Path("/home/user/uploads/7a.pdf")
EXPECT_ROWS = int(os.environ.get("EXPECT_ROWS", "22"))
SHOTS = Path(os.environ.get("SHOTS", ROOT / "test-artifacts"))
CHROMIUM = os.environ.get("CHROMIUM_PATH") or "/home/user/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome"

FA_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789")

QUICK_LABELS = ["حضور و غیاب", "برنامهٔ امروز", "دستیار هوشمند", "کلاس‌های من", "دفتر نمرات"]
TEMPLATE_LABELS = ["طرح درس آماده", "آزمون آماده", "بازخورد توصیفی", "گزارش نیم‌سال"]
TABS = ["خانه", "کلاس‌های من", "ابزارهای آموزشی", "دستیار هوشمند", "بیشتر"]

results: list[tuple[bool, str, str]] = []


# ------------------------------- ابزارها -------------------------------

def check(name: str):
    """دکوراتور: اجرای یک سنجه و ثبت نتیجه بدون توقف کل سوئیت."""

    def wrap(fn):
        def run(*args, **kwargs):
            try:
                info = fn(*args, **kwargs) or ""
                results.append((True, name, str(info)))
                print(f"✅ {name}" + (f" — {info}" if info else ""))
                return True
            except Exception as exc:  # noqa: BLE001
                msg = f"{type(exc).__name__}: {exc}".strip()
                results.append((False, name, msg))
                print(f"❌ {name}\n   {msg}")
                if kwargs.get("page") is not None:
                    snapshot(kwargs["page"], name)
                return False

        return run

    return wrap


def snapshot(page: Page, name: str) -> None:
    try:
        SHOTS.mkdir(parents=True, exist_ok=True)
        safe = re.sub(r"[^\w\u0600-\u06FF]+", "-", name)[:60]
        page.screenshot(path=str(SHOTS / f"{int(time.time())}-{safe}.png"), full_page=True)
    except Exception:  # noqa: BLE001
        pass


def dismiss(page: Page, rounds: int = 3) -> None:
    """بستن هر پوشش مزاحم: تور آموزشی، شیت داده‌های نمونه، بنر نصب."""
    for _ in range(rounds):
        closed = False
        for label in ["بستن آموزش", "بعداً", "متوجه شدم", "رد شدن", "بستن تور"]:
            try:
                el = page.get_by_text(label, exact=False).first
                if el.count() and el.is_visible():
                    el.click(force=True, timeout=2000)
                    closed = True
                    time.sleep(0.35)
            except Exception:  # noqa: BLE001
                pass
        try:
            btn = page.get_by_label("بستن", exact=False).first
            if btn.count() and btn.is_visible():
                btn.click(force=True, timeout=1500)
                closed = True
                time.sleep(0.25)
        except Exception:  # noqa: BLE001
            pass
        if not closed:
            break


def gotoTab(page: Page, index: int) -> None:
    page.evaluate("(i) => { location.hash = '#/tab/' + i; }", index)
    time.sleep(1.6)
    dismiss(page)


def wait_text(page: Page, text: str, timeout: int = 20, exact: bool = False) -> None:
    page.get_by_text(text, exact=exact).first.wait_for(state="visible", timeout=timeout * 1000)


def card_metrics(page: Page, labels: list[str]) -> list[dict]:
    """اندازه و سبک کارت‌های لمس‌پذیر بر اساس متن دیده‌شده (نه aria-label)."""
    out = []
    for label in labels:
        loc = page.locator('[role="button"]', has=page.get_by_text(label, exact=True)).first
        if not loc.count():
            loc = page.locator(f'[aria-label="{label}"]').first
        if not loc.count():
            continue
        box = loc.bounding_box()
        style = loc.evaluate(
            """(el) => { const s = getComputedStyle(el);
                 return { radius: s.borderTopLeftRadius, minH: s.minHeight, padY: s.paddingTop,
                          dir: s.flexDirection, border: s.borderTopWidth, bg: s.backgroundColor }; }"""
        )
        if box:
            out.append({"label": label, "w": round(box["width"], 1), "h": round(box["height"], 1),
                        "x": round(box["x"], 1), "y": round(box["y"], 1), **style})
    return out


def spread(values: list[float]) -> float:
    return round(max(values) - min(values), 2) if values else 0.0


def class_student_count(page: Page) -> int:
    """تعداد دانش‌آموزان کلاس انتخاب‌شده از جعبهٔ آمار بالای فهرست."""
    raw = page.evaluate(
        r"""() => {
             const labs = [...document.querySelectorAll('div')]
               .filter((el) => el.textContent.trim() === 'دانش‌آموز' && el.children.length === 0);
             const first = labs[0]?.parentElement?.textContent || '';
             return first.replace(/[^۰-۹0-9]/g, ' ').trim().split(/\s+/)[0] || '';
           }"""
    )
    digits = str(raw).translate(FA_DIGITS)
    assert digits.isdigit(), f"تعداد دانش‌آموزان کلاس خوانده نشد (متن خام: «{raw}»)"
    return int(digits)


def fill_field(page: Page, label: str, value: str) -> None:
    field = page.get_by_label(label, exact=False).first
    field.wait_for(state="visible", timeout=10000)
    field.click(force=True)
    field.fill("")
    field.type(value, delay=15)


def click_button(page: Page, text: str | re.Pattern[str], timeout: int = 15000) -> None:
    loc = page.get_by_text(text, exact=False).last if isinstance(text, str) else page.get_by_text(text).last
    loc.wait_for(state="visible", timeout=timeout)
    loc.click(force=True)


# ------------------------------ سناریوها ------------------------------

@check("اولین اجرا: اپ بالا می‌آید، چیدمان راست‌به‌چپ است و تب‌ها برچسب دارند")
def test_first_run(page: Page):
    page.goto(BASE_URL + "/", wait_until="networkidle")
    time.sleep(2.5)
    dismiss(page)
    tab_labels = page.locator('[role="tab"]').count()
    assert tab_labels == 5, f"تعداد تب‌ها باید ۵ باشد، بود: {tab_labels}"
    wait_text(page, "شروع سریع")

    # راست‌به‌چپ واقعی: در کارت‌ها آیکون باید سمت راست متن بنشیند و متن rtl رندر شود
    layout = page.evaluate(
        """() => {
             const cards = [...document.querySelectorAll('[role="button"]')]
                .filter((el) => el.textContent.replace(/[\uE000-\uF8FF]/g, '').trim().startsWith('حضور و غیاب'));
             let card = null, icon = null;
             for (const c of cards) {
               const i = [...c.querySelectorAll('div')].find((el) => Math.round(el.getBoundingClientRect().width) === 41);
               if (i) { card = c; icon = i; break; }
             }
             if (!card) return null;
             const kids = [...card.querySelectorAll('div')];
             const text = kids.find((el) => el.textContent.trim() === 'حضور و غیاب');
             if (!icon || !text) return null;
             const ib = icon.getBoundingClientRect(), tb = text.getBoundingClientRect();
             return { iconX: Math.round(ib.x), textX: Math.round(tb.x),
                      writing: getComputedStyle(text).writingMode || '',
                      textAlign: getComputedStyle(text).textAlign };
           }"""
    )
    assert layout, "ساختار کارت شروع سریع برای بررسی جهت پیدا نشد"
    assert layout["iconX"] > layout["textX"], f"آیکون سمت راست متن نیست (iconX={layout['iconX']}, textX={layout['textX']})"
    return f"۵ تب، آیکون راستِ متن (rtl درست)، بخش «شروع سریع»"


@check("کارت‌های «شروع سریع» اندازهٔ یکسان و لمس‌پذیر دارند")
def test_quick_cards(page: Page):
    m = card_metrics(page, QUICK_LABELS)
    assert len(m) >= 4, f"کارت‌های شروع سریع پیدا نشدند: {len(m)}"
    assert spread([c["h"] for c in m]) <= 1, f"ارتفاع کارت‌ها یکسان نیست: {[c['h'] for c in m]}"
    assert spread([c["w"] for c in m]) <= 1, f"عرض کارت‌ها یکسان نیست: {[c['w'] for c in m]}"
    assert all(c["h"] >= 60 for c in m), f"کارتی کوچک‌تر از ۶۰ پیکسل است: {[c['h'] for c in m]}"
    assert len({c["radius"] for c in m}) == 1, f"شعاع گوشه‌ها یکسان نیست: {[c['radius'] for c in m]}"
    return f"{len(m)} کارت، ارتفاع {m[0]['h']}px، عرض {m[0]['w']}px"


@check("همهٔ تب‌ها بدون خطا باز می‌شوند و عنوان درست می‌دهند")
def test_tabs(page: Page):
    problems = []
    for index, title in enumerate(TABS):
        gotoTab(page, index)
        body = page.inner_text("body")[:4000]
        if title not in body:
            problems.append(f"تب {index} عنوان «{title}» را نشان نداد")
        if "مشکلی پیش آمد" in body or "خطای غیرمنتظره" in body:
            problems.append(f"تب {index} صفحهٔ خطا نشان داد")
    assert not problems, " · ".join(problems)
    return "۵ تب سالم"


@check("«قالب‌های آمادهٔ دورهٔ تحصیلی» هم‌اندازهٔ کارت‌های شروع سریع است")
def test_templates_match_quick(page: Page):
    gotoTab(page, 0)
    quick = card_metrics(page, QUICK_LABELS)
    gotoTab(page, 2)
    tpl = card_metrics(page, TEMPLATE_LABELS)
    assert len(tpl) == 4, f"چهار کارت قالب انتظار می‌رفت، بود: {len(tpl)}"
    assert spread([c["h"] for c in tpl]) <= 1, f"ارتفاع قالب‌ها یکسان نیست: {[c['h'] for c in tpl]}"
    assert spread([c["w"] for c in tpl]) <= 1, f"عرض قالب‌ها یکسان نیست: {[c['w'] for c in tpl]}"
    assert spread([c["h"] for c in quick]) <= 1
    assert abs(tpl[0]["h"] - quick[0]["h"]) <= 1, f"ارتفاع قالب ({tpl[0]['h']}) با کارت خانه ({quick[0]['h']}) یکی نیست"
    assert tpl[0]["radius"] == quick[0]["radius"], f"شعاع قالب {tpl[0]['radius']} با خانه {quick[0]['radius']} فرق دارد"
    assert tpl[0]["dir"] == quick[0]["dir"], f"چیدمان قالب {tpl[0]['dir']} با خانه {quick[0]['dir']} فرق دارد"
    assert tpl[0]["padY"] == quick[0]["padY"], "پدینگ عمودی قالب با کارت خانه یکی نیست"
    return f"قالب {tpl[0]['h']}px / خانه {quick[0]['h']}px، شعاع {tpl[0]['radius']}"


@check("بدون سرریز افقی در سه عرض ۳۶۰، ۳۹۰ و ۸۲۰ پیکسل")
def test_responsive(page: Page):
    details = []
    for w in (360, 390, 820):
        page.set_viewport_size({"width": w, "height": 844})
        for tab in (0, 1, 2):
            gotoTab(page, tab)
            over = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
            assert over <= 2, f"در عرض {w} و تب {tab} سرریز افقی {over}px است"
        gotoTab(page, 0)
        m = card_metrics(page, QUICK_LABELS)
        rows = len({c["y"] for c in m})
        # زیر ۵۶۰ پیکسل یک‌ستونه (هر کارت یک ردیف) و از آن به بعد دوستونه
        expected = len(m) if w < 560 else (len(m) + 1) // 2
        assert rows == expected, f"در عرض {w} تعداد ردیف کارت‌ها {rows} است، انتظار {expected}"
        details.append(f"{w}px→{rows} ردیف")
    page.set_viewport_size({"width": 390, "height": 844})
    return "، ".join(details)


@check("هر دکمهٔ صفحه نام دسترس‌پذیر دارد (خوانده‌شدن با صفحه‌خوان)")
def test_accessible_names(page: Page):
    bad = page.evaluate(
        """() => [...document.querySelectorAll('[role="button"],[role="tab"],button')]
             .filter((el) => {
               const label = (el.getAttribute('aria-label') || el.textContent || '').trim();
               const box = el.getBoundingClientRect();
               return box.width > 0 && box.height > 0 && label.length === 0;
             })
             .map((el) => el.outerHTML.slice(0, 80))"""
    )
    assert not bad, f"{len(bad)} دکمه بدون نام: {bad[:3]}"
    return "همهٔ دکمه‌های دیده‌شده نام دارند"


def open_people(page: Page) -> None:
    """مسیر واقعی معلم: تب «کلاس‌های من» ← «افزودن کلاس/دانش‌آموز» ← صفحهٔ کلاس‌ها."""
    gotoTab(page, 1)
    entry = page.get_by_text("افزودن کلاس/دانش‌آموز", exact=False).first
    entry.wait_for(state="visible", timeout=15000)
    entry.click(force=True)
    time.sleep(2)
    dismiss(page)
    page.get_by_text("مدیریت کلاس‌ها، دانش‌آموزان و پروندهٔ تحصیلی", exact=False).first.wait_for(
        state="visible", timeout=15000
    )


@check("ساخت کلاس تازه از مسیر واقعی و ماندگاری پس از رفرش")
def test_new_class(page: Page):
    open_people(page)
    name = f"آزمون {int(time.time()) % 10000}"
    page.get_by_text("کلاس جدید", exact=False).first.click(force=True)
    time.sleep(0.9)
    fill_field(page, "نام کلاس", name)
    click_button(page, "افزودن کلاس")
    time.sleep(1.5)
    assert name in page.inner_text("body"), "کلاس ساخته‌شده در فهرست کلاس‌ها نیست"

    page.reload(wait_until="networkidle")
    time.sleep(2.5)
    dismiss(page)
    open_people(page)
    assert name in page.inner_text("body"), "کلاس پس از رفرش از بین رفت"
    return f"کلاس «{name}» ساخته و پس از رفرش ماند"


@check(f"ورود واقعی فهرست از PDF مدرسه ({EXPECT_ROWS} دانش‌آموز) و پیش‌نمایش درست")
def test_pdf_import(page: Page):
    assert PDF_SAMPLE.exists(), f"فایل PDF آزمون نیست: {PDF_SAMPLE}"
    open_people(page)
    trigger = page.get_by_label("وارد کردن اطلاعات", exact=False).first
    trigger.wait_for(state="visible", timeout=15000)
    with page.expect_file_chooser(timeout=20000) as fc:
        trigger.click(force=True)
    before = class_student_count(page)
    fc.value.set_files(str(PDF_SAMPLE))

    # شیت پیش‌نمایش تا خواندن سند صبر می‌کنیم (مدل بینایی ~۲-۴ ثانیه)
    page.get_by_text("دانش‌آموز شناسایی شدند", exact=False).first.wait_for(state="visible", timeout=90000)
    text = page.inner_text("body")
    count_match = re.search(r"([۰-۹0-9]+)\s*دانش‌آموز شناسایی شدند", text)
    assert count_match, "تعداد دانش‌آموزان شناسایی‌شده اعلام نشد"
    found = int(count_match.group(1).translate(FA_DIGITS))
    assert found == EXPECT_ROWS, f"تعداد شناسایی‌شده {found} است، انتظار {EXPECT_ROWS}"

    # نام و نام پدر باید در پیش‌نمایش و با ترتیب درست («نام + نام خانوادگی») دیده شود
    assert "محمد احمدی دوقزلو" in text, "نام دانش‌آموز اول در پیش‌نمایش نیست یا ترتیب نام/فامیل جابه‌جاست"
    assert "پدر: هومان" in text, "نام پدر دانش‌آموز اول در پیش‌نمایش نیست"
    assert "۲۴۰۰۴۵۶۱۳۵".translate(FA_DIGITS) in text.translate(FA_DIGITS), "کد دانش‌آموزی اول در پیش‌نمایش نیست"

    # دکمهٔ تأیید در پاورقی چسبانِ شیت است و نباید نیاز به اسکرول داشته باشد
    add_btn = page.locator('[role="button"]', has_text=re.compile(r"افزودن\s*[۰-۹0-9]+\s*دانش‌آموز به کلاس")).last
    add_btn.wait_for(state="visible", timeout=15000)
    page.wait_for_timeout(600)  # فرصت برای پایان انیمیشن باز شدن شیت
    box = add_btn.bounding_box()
    vp = page.viewport_size or {"height": 844}
    assert box and 0 < box["y"] < vp["height"], f"دکمهٔ تأیید ورود از کادر صفحه بیرون است (y={box and box['y']})"
    add_btn.click()
    time.sleep(2)
    body = page.inner_text("body")
    assert "محمد احمدی دوقزلو" in body, "دانش‌آموزان پس از ثبت در فهرست کلاس نیامدند"

    # ماندگاری داده‌ها: پس از رفرش هم باید همان دانش‌آموزان بمانند
    page.reload(wait_until="networkidle")
    time.sleep(2.5)
    dismiss(page)
    open_people(page)
    body = page.inner_text("body")
    assert "محمد احمدی دوقزلو" in body, "فهرست دانش‌آموزان پس از رفرش از بین رفت"
    persisted = class_student_count(page)
    assert persisted == before + EXPECT_ROWS, (
        f"پس از رفرش {persisted} دانش‌آموز دیده شد؛ انتظار {before} + {EXPECT_ROWS}"
    )
    return f"{found} دانش‌آموز خوانده شد، کلاس {before}→{persisted}، ماندگار پس از رفرش"


@check("حضور و غیاب: «همه حاضر» ثبت می‌شود و پس از رفرش می‌ماند")
def test_attendance(page: Page):
    gotoTab(page, 0)
    if page.get_by_text("حضور و غیاب", exact=False).count():
        page.get_by_text("حضور و غیاب", exact=False).first.click(force=True)
    else:
        page.evaluate("() => { location.hash = '#/screen/Attendance'; }")
    time.sleep(2)
    dismiss(page)
    btn = page.get_by_label("همه حاضر", exact=False).first
    btn.wait_for(state="visible", timeout=15000)
    btn.click(force=True)
    time.sleep(1.5)
    page.reload(wait_until="networkidle")
    time.sleep(2.5)
    dismiss(page)
    page.evaluate("() => { location.hash = '#/screen/Attendance'; }")
    time.sleep(2)
    dismiss(page)
    body = page.inner_text("body")
    assert "حاضر" in body, "وضعیت حاضر پس از رفرش دیده نمی‌شود"
    return "ثبت گروهی حاضر + ماندگاری"


@check("PWA سالم است: مانیفست، سرویس‌ورکر و سیاست حریم خصوصی")
def test_pwa(page: Page):
    for path in ("/manifest.webmanifest", "/sw.js", "/privacy.html"):
        resp = page.request.get(BASE_URL + path)
        assert resp.status == 200, f"{path} پاسخ {resp.status} داد"
    manifest = page.request.get(BASE_URL + "/manifest.webmanifest").json()
    assert "معلم‌یار" in manifest.get("name", ""), "نام مانیفست درست نیست"
    assert manifest.get("theme_color", "").upper() == "#4F7B7E", f"رنگ تم مانیفست: {manifest.get('theme_color')}"
    assert manifest.get("display") in ("standalone", "fullscreen"), "حالت نمایش مانیفست standalone نیست"
    return "manifest+sw+privacy و رنگ تم"


@check("سخت‌سازی API: ورودی نامعتبر با پیام فارسی و کد درست رد می‌شود")
def test_api_hardening(page: Page):
    api = BASE_URL + "/api/ai/import"

    r = page.request.get(api)
    assert r.status == 405, f"GET باید 405 بدهد، داد {r.status}"

    def post_json(payload: dict):
        return page.request.post(api, data=json.dumps(payload), headers={"Content-Type": "application/json"})

    r = post_json({"fileName": "x.pdf"})
    assert r.status == 400, f"بدون data باید 400 بدهد، داد {r.status}"

    r = post_json({"fileName": "a.docx", "mime": "application/msword", "data": "AAAA"})
    assert r.status == 400, f"فایل Word باید 400 بدهد، داد {r.status}"
    assert "PDF" in (r.json().get("message") or ""), "پیام باید مسیر PDF/عکس را توضیح دهد"

    fake = post_json({"fileName": "x.pdf", "mime": "application/pdf", "data": "ZGVmaW5pdGVseS1ub3QtcGRm"})
    assert fake.status == 400, f"PDF جعلی باید 400 بدهد، داد {fake.status}"
    body = fake.json()
    assert body.get("ok") is False, "پاسخ PDF جعلی باید ok:false باشد"
    assert body.get("code") == "unsupported", f"کد خطای PDF جعلی باید unsupported باشد، بود {body.get('code')}"
    msg = body.get("message") or ""
    assert "PDF" in msg and "معتبر نیست" in msg, f"پیام PDF جعلی گویا نیست: «{msg}»"

    r = page.request.post(
        BASE_URL + "/api/ai/analyze", data=json.dumps({}), headers={"Content-Type": "application/json"}
    )
    assert r.status in (400, 405), f"analyze با بدنهٔ خالی باید 400/405 بدهد، داد {r.status}"
    return "405/400 و پیام‌های فارسی"


@check("بدون خطای کنسول در یک دور کامل استفاده")
def test_console_clean(page: Page):
    errors = page._collected_errors  # type: ignore[attr-defined]
    real = [e for e in errors if "favicon" not in e.lower()]
    assert not real, f"{len(real)} خطای کنسول: {real[:3]}"
    return f"{len(errors)} پیام خطا ثبت نشد" if not errors else "بدون خطا"


# ------------------------------- اجرا -------------------------------

def main() -> int:
    print(f"\n🧪 آزمون کاربر واقعی — {BASE_URL}\n" + "─" * 58)
    launch_kwargs = {"args": ["--no-sandbox", "--disable-dev-shm-usage"]}
    if Path(CHROMIUM).exists():
        launch_kwargs["executable_path"] = CHROMIUM

    with sync_playwright() as p:
        browser = p.chromium.launch(**launch_kwargs)
        context = browser.new_context(
            viewport={"width": 390, "height": 844},
            device_scale_factor=2,
            locale="fa-IR",
            timezone_id="Asia/Tehran",
        )
        page = context.new_page()
        errors: list[str] = []
        page._collected_errors = errors  # type: ignore[attr-defined]
        page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))

        page.goto(BASE_URL + "/", wait_until="networkidle")
        time.sleep(2)
        dismiss(page)

        test_first_run(page)
        test_quick_cards(page)
        test_tabs(page)
        test_templates_match_quick(page)
        test_responsive(page)
        test_accessible_names(page)
        test_new_class(page)
        test_pdf_import(page=page)
        test_attendance(page)
        test_pwa(page)
        test_api_hardening(page)
        test_console_clean(page)

        browser.close()

    passed = sum(1 for ok, _, _ in results if ok)
    total = len(results)
    print("─" * 58)
    if passed != total:
        print(f"❌ {passed}/{total} سنجه موفق — ناموفق‌ها:")
        for ok, name, info in results:
            if not ok:
                print(f"   • {name}\n     {info}")
    else:
        print(f"✅ همهٔ {total} سنجهٔ آزمون کاربر واقعی موفق بود")
    return 0 if passed == total else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception:  # noqa: BLE001
        traceback.print_exc()
        sys.exit(2)

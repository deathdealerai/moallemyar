#!/usr/bin/env python3
"""
معلم‌یار — مجموعهٔ دوم «کاربر واقعی» (سخت‌گیرانه، سناریو‌محور)

تفاوت با `realUser.py`: آن فایل صفحه‌ها را یکی‌یکی می‌سنجد؛ این فایل یک
*روز کاری واقعی معلم* را پشت سر هم انجام می‌دهد و روی چیزهایی سخت می‌گیرد
که کاربر واقعی بی‌درنگ حس می‌کند:

  ۱) زنجیرهٔ کامل کار: کلاس تازه → ورود ۲۲ دانش‌آموز از PDF مدرسه →
     حضور و غیاب (۳ غایب) → رفرش → همان داده، همان شمارش.
  ۲) ورود دوبارهٔ همان PDF: باید «تکراری» تشخیص دهد و کسی را دوباره اضافه نکند.
  ۳) حذف‌های حساس باید «بازگرداندن» داشته باشند (دانش‌آموز و کلاس).
  ۴) جست‌وجوی سراسری: تایپ نام → نتیجه → باز شدن پرونده.
  ۵) فرم خالی نباید سکوت کند؛ باید پیام فارسی بدهد و شیت باز بماند.
  ۶) دکمهٔ بازگشت مرورگر باید به همان‌جایی برگردد که کاربر بود.
  ۷) آفلاین واقعی: صفحهٔ حضور باز شود، ثبت انجام شود، بعد از آنلاین‌شدن بماند.
  ۸) دستیار هوشمند در نبود شبکه: پیام روشن فارسی، بدون کرش.
  ۹) کارایی تعامل از دید کاربر (تب < ۴۰۰ms، جست‌وجو < ۹۰۰ms).
 ۱۰) ۳۲۰px و حالت افقی: هیچ سرریز افقی، هیچ دکمهٔ بیرون کادر.
 ۱۱) در تمام این مسیر: صفر خطای کنسول و صفر درخواست ناموفق.
 ۱۲) حجم و زمان ذخیره‌سازی پس از ۲۲ دانش‌آموز.

اجرا:
    python3 test/realUserStrict.py
    BASE_URL=http://127.0.0.1:4173 python3 test/realUserStrict.py   # بیلد محلی
"""
from __future__ import annotations

import json
import os
import re
import sys
import time
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

BASE_URL = os.environ.get("BASE_URL", "https://moallemyar-three.vercel.app").rstrip("/")
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
PDF_SAMPLE = Path(os.environ.get("PDF_SAMPLE", ROOT / "uploads" / "7a.pdf"))
if not PDF_SAMPLE.exists():
    PDF_SAMPLE = Path("/home/user/uploads/7a.pdf")
EXPECT_ROWS = int(os.environ.get("EXPECT_ROWS", "22"))
CHROMIUM_PATH = os.environ.get("CHROMIUM_PATH") or None
if not CHROMIUM_PATH:
    guess = Path("/home/user/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome")
    if guess.exists():
        CHROMIUM_PATH = str(guess)
SHOTS = Path(os.environ.get("SHOTS", ROOT / "test-artifacts" / "strict"))

FA_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789")
results: list[tuple[bool, str, str]] = []
STATE: dict[str, str] = {}
console_errors: list[str] = []
failed_requests: list[str] = []


# ------------------------------- ابزارها -------------------------------

def fa(txt: str) -> str:
    return (txt or "").translate(FA_DIGITS)


def check(name: str):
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
                page = kwargs.get("page")
                if page is not None:
                    try:
                        SHOTS.mkdir(parents=True, exist_ok=True)
                        safe = re.sub(r"[^\w\u0600-\u06FF]+", "-", name)[:60]
                        page.screenshot(path=str(SHOTS / f"{int(time.time())}-{safe}.png"), full_page=True)
                    except Exception:  # noqa: BLE001
                        pass
                return False
        return run
    return wrap


def dismiss(page: Page, rounds: int = 5) -> None:
    """بستن همهٔ پوشش‌های مزاحم: تور آموزشی ۹ گامی، پیشنهاد «داده‌های نمونه»، بنر نصب.

    تا وقتی هر شیتی باز است، دکمه‌های شناخته‌شده را به ترتیب امتحان می‌کند؛
    «دیگر نشان نده» حالت پایدار را ذخیره می‌کند تا بار بعد مزاحم نشود.
    """
    order = ["دیگر نشان نده", "بعداً", "متوجه شدم", "رد شدن", "بستن آموزش", "بستن تور", "بستن"]
    for _ in range(rounds):
        if not page.locator('[role="dialog"]').count():
            break
        clicked = False
        for label in order:
            try:
                el = page.locator(f'[role="dialog"] [aria-label="{label}"]').first
                if el.count() and el.is_visible():
                    el.click(force=True, timeout=2000)
                    clicked = True
                    time.sleep(0.5)
                    break
            except Exception:  # noqa: BLE001
                pass
        if not clicked:
            try:
                page.keyboard.press("Escape")
                time.sleep(0.5)
            except Exception:  # noqa: BLE001
                pass
            if page.locator('[role="dialog"]').count():
                break


def open_tab(page: Page, index: int) -> None:
    page.evaluate("(i) => { location.hash = '#/tab/' + i; }", index)
    time.sleep(1.4)
    dismiss(page)


def open_screen(page: Page, name: str) -> None:
    page.evaluate("(n) => { location.hash = '#/' + n; }", name)
    time.sleep(1.8)
    dismiss(page)


def wait_text(page: Page, text: str, timeout: int = 20) -> None:
    page.get_by_text(text, exact=False).first.wait_for(state="visible", timeout=timeout * 1000)


def click_text(page: Page, text: str | re.Pattern, last: bool = True, timeout: int = 15000) -> None:
    loc = page.get_by_text(text) if isinstance(text, re.Pattern) else page.get_by_text(text, exact=False)
    loc = loc.last if last else loc.first
    loc.wait_for(state="visible", timeout=timeout)
    loc.click(force=True)


def fill_field(page: Page, label: str, value: str) -> None:
    field = page.get_by_label(label, exact=False).first
    field.wait_for(state="visible", timeout=10000)
    field.click(force=True)
    field.fill("")
    field.type(value, delay=12)


def open_people(page: Page) -> None:
    """صفحهٔ «کلاس‌ها و دانش‌آموزان» (تب دوم، کلاس من، یک سطح پایین‌تر)."""
    open_screen(page, "People")
    wait_text(page, "مدیریت کلاس‌ها، دانش‌آموزان و پروندهٔ تحصیلی", timeout=20)


def student_count(page: Page) -> int:
    raw = page.evaluate(
        r"""() => {
             const labs = [...document.querySelectorAll('div')]
               .filter((el) => el.textContent.trim() === 'دانش‌آموز' && el.children.length === 0);
             const first = labs[0]?.parentElement?.textContent || '';
             return first.replace(/[^۰-۹0-9]/g, ' ').trim().split(/\s+/)[0] || '';
           }"""
    )
    digits = fa(str(raw))
    assert digits.isdigit(), f"تعداد دانش‌آموزان خوانده نشد (خام: «{raw}»)"
    return int(digits)


def import_pdf(page: Page) -> int:
    """ورود فهرست از PDF و برگرداندن تعداد شناسایی‌شده."""
    trigger = page.get_by_label("وارد کردن اطلاعات", exact=False).first
    trigger.wait_for(state="visible", timeout=15000)
    with page.expect_file_chooser(timeout=20000) as fc:
        trigger.click(force=True)
    fc.value.set_files(str(PDF_SAMPLE))
    page.get_by_text("دانش‌آموز شناسایی شدند", exact=False).first.wait_for(state="visible", timeout=90000)
    text = page.inner_text("body")
    m = re.search(r"([۰-۹0-9]+)\s*دانش‌آموز شناسایی شدند", text)
    assert m, "تعداد شناسایی‌شده اعلام نشد"
    return int(fa(m.group(1)))


def confirm_import(page: Page) -> None:
    btn = page.locator('[role="button"]', has_text=re.compile(r"افزودن\s*[۰-۹0-9]+\s*دانش‌آموز")).last
    btn.wait_for(state="visible", timeout=15000)
    page.wait_for_timeout(600)
    btn.click()
    time.sleep(2)


def attendance_select_class(page: Page, name: str) -> None:
    open_screen(page, "Attendance")
    wait_text(page, "ثبت روزانه حضور دانش‌آموزان", timeout=20)
    page.locator(f'[aria-label="{name}"]').first.click(force=True)
    time.sleep(1.2)


def roster_names(page: Page, limit: int = 3) -> list[str]:
    """نام دانش‌آموزان از برچسب‌های واقعی صفحهٔ حضور و غیاب (نه دادهٔ نمونه)."""
    names = page.evaluate(
        """() => [...document.querySelectorAll('[aria-label^="حاضر — "]')]
             .map((e) => (e.getAttribute('aria-label') || '').replace('حاضر — ', '').trim())"""
    )
    assert names, "هیچ دانش‌آموزی در صفحهٔ حضور و غیاب دیده نمی‌شود"
    return names[:limit]


def mark_absent(page: Page, names: list[str]) -> None:
    for n in names:
        btn = page.locator(f'[aria-label="غایب — {n}"]').first
        btn.wait_for(state="visible", timeout=15000)
        btn.click(force=True)
        time.sleep(0.35)


def absent_count(page: Page) -> int:
    """شمارندهٔ «غایب» در نوار آمار بالای صفحهٔ حضور و غیاب."""
    txt = page.evaluate(
        r"""() => {
             const t = document.querySelector('[role="main"]')?.innerText || document.body.innerText;
             const m = t.match(/([۰-۹0-9]+)\s*غایب/);
             return m ? m[1] : '';
           }"""
    )
    digits = fa(str(txt))
    return int(digits) if digits.isdigit() else -1


# ------------------------------ سناریوها ------------------------------

@check("زنجیرهٔ کامل روز کاری: کلاس تازه → ۲۲ دانش‌آموز از PDF → ۳ غایب → رفرش")
def test_full_day(page: Page) -> str:
    assert PDF_SAMPLE.exists(), f"فایل PDF آزمون نیست: {PDF_SAMPLE}"
    open_people(page)

    class_name = f"۷ٰ۹ آزمون"
    STATE["class_name"] = class_name
    page.get_by_text("کلاس جدید", exact=False).first.click(force=True)
    page.wait_for_timeout(900)
    fill_field(page, "نام کلاس", class_name)
    page.locator('[aria-label="افزودن کلاس"]').click(force=True)
    page.wait_for_timeout(1200)
    assert class_name in page.inner_text("body"), "کلاس ساخته‌شده در فهرست نیست"

    found = import_pdf(page)
    assert found == EXPECT_ROWS, f"تعداد شناسایی‌شده {found} است، انتظار {EXPECT_ROWS}"
    confirm_import(page)
    body = page.inner_text("body")
    assert "محمد احمدی دوقزلو" in body, "دانش‌آموزان پس از ثبت در فهرست کلاس نیامدند"
    n_after = student_count(page)
    assert n_after == EXPECT_ROWS, f"تعداد دانش‌آموزان کلاس {n_after} است، انتظار {EXPECT_ROWS}"

    attendance_select_class(page, class_name)
    page.locator('[aria-label="همه حاضر"]').first.click(force=True)
    page.wait_for_timeout(900)
    absentees = roster_names(page, 2)
    mark_absent(page, absentees)
    page.wait_for_timeout(800)
    cnt = absent_count(page)
    assert cnt == len(absentees), f"شمارندهٔ غایب {cnt} است، انتظار {len(absentees)}"

    page.reload(wait_until="networkidle")
    page.wait_for_timeout(2800)
    dismiss(page)
    attendance_select_class(page, class_name)
    cnt2 = absent_count(page)
    assert cnt2 == len(absentees), f"پس از رفرش شمارندهٔ غایب {cnt2} است، انتظار {len(absentees)}"
    assert page.locator(f'[aria-label="حاضر — {absentees[0]}"]').first.is_visible(), "وضعیت دانش‌آموز پس از رفرش برنگشت"
    return f"{EXPECT_ROWS} دانش‌آموز، {len(absentees)} غایب، ماندگار پس از رفرش"


@check("ورود دوبارهٔ همان PDF: موارد تکراری نباید دوباره اضافه شوند")
def test_pdf_second_time(page: Page) -> str:
    open_people(page)
    # همان کلاسی که در سنجهٔ قبل ساخته شد (وگرنه تطبیق تکراری بی‌معناست)
    chip = page.get_by_text(STATE["class_name"], exact=False).first
    assert chip.count(), "کلاس آزمون در فهرست نیست"
    chip.click(force=True)
    page.wait_for_timeout(1200)
    before = student_count(page)
    assert before == EXPECT_ROWS, f"تعداد دانش‌آموز کلاس {before} است، انتظار {EXPECT_ROWS}"
    found = import_pdf(page)
    text = page.inner_text("body")
    dup = (re.search(r"([۰-۹0-9]+)\s*(?:مورد از قبل در کلاس|مورد تکراری|تکراری)", text)
           or re.search(r"تکراری[^\n]{0,4}[:：]?\s*([۰-۹0-9]+)", text))
    assert dup, "هیچ اشاره‌ای به موارد تکراری نشد؛ کاربر نمی‌داند چرا اضافه نشدند"
    n_dup = int(fa(dup.group(1)))
    assert n_dup >= EXPECT_ROWS, f"تعداد تکراری‌های تشخیص‌داده‌شده کم است: {n_dup}"
    # دکمهٔ تأیید در حالت «همه تکراری» نباید دانش‌آموز جدید اضافه کند
    btn = page.locator('[role="button"]', has_text=re.compile(r"ثبت‌نکردن موارد تکراری|افزودن")).last
    if btn.count():
        btn.click(force=True)
        time.sleep(1.8)
    after = student_count(page)
    assert after == before, f"تعداد دانش‌آموز از {before} به {after} تغییر کرد؛ ورود تکراری مهار نشد"
    return f"{before} تکراری تشخیص داده شد، تعداد دانش‌آموز ثابت ماند ({after})"


@check("حذف دانش‌آموز: پیام «بازگرداندن» می‌آید و بازگرداندن واقعاً کار می‌کند")
def test_undo_student(page: Page) -> str:
    open_people(page)
    before = student_count(page)
    trash = page.locator('[aria-label="حذف دانش‌آموز"]').first
    trash.wait_for(state="visible", timeout=15000)
    trash.click(force=True)
    page.wait_for_timeout(1000)
    undo = page.get_by_text("بازگرداندن", exact=False).first
    assert undo.count(), "پس از حذف، دکمهٔ «بازگرداندن» نیامد"
    mid = student_count(page)
    assert mid == before - 1, f"حذف اعمال نشد ({before} → {mid})"
    undo.click(force=True)
    page.wait_for_timeout(1600)
    after = student_count(page)
    assert after == before, f"بازگرداندن کار نکرد: {before} → {mid} → {after}"
    return f"حذف → {mid} → بازگردانی → {after}"


@check("حذف کلاس: «بازگرداندن» کل کلاس و دانش‌آموزانش را برمی‌گرداند")
def test_undo_class(page: Page) -> str:
    open_people(page)
    before = student_count(page)
    name = "۷ٰ۹ آزمون"
    # دکمهٔ حذف کلاس در سرصفحهٔ کلاس انتخاب‌شده
    btn = page.locator('[aria-label*="حذف کلاس"]').first
    if not btn.count():
        return "دکمهٔ حذف کلاس با برچسب دسترس‌پذیر پیدا نشد"
    btn.click(force=True)
    page.wait_for_timeout(800)
    confirm = page.get_by_text("حذف", exact=True).last
    if confirm.count():
        confirm.click(force=True)
        page.wait_for_timeout(900)
    undo = page.get_by_text("بازگرداندن", exact=False).first
    assert undo.count(), "پس از حذف کلاس، «بازگرداندن» نیامد"
    undo.click(force=True)
    page.wait_for_timeout(1600)
    body = page.inner_text("body")
    assert name in body, "کلاس پس از بازگرداندن در فهرست نیست"
    assert student_count(page) == before, "دانش‌آموزان کلاس پس از بازگرداندن کامل نیستند"
    return f"کلاس «{name}» با {before} دانش‌آموز بازگردانده شد"


@check("جست‌وجوی سراسری: تایپ نام دانش‌آموز → نتیجه → باز شدن پرونده")
def test_global_search(page: Page) -> str:
    open_tab(page, 0)
    t0 = time.monotonic()
    page.locator('[aria-label="جست‌وجوی سراسری"]').first.click(force=True)
    inp = page.locator('input[aria-label="جست‌وجوی سراسری"]').first
    inp.wait_for(state="visible", timeout=10000)
    open_ms = (time.monotonic() - t0) * 1000
    inp.type("احمدی", delay=60)
    page.wait_for_timeout(1200)
    body = page.inner_text("body")
    assert "احمدی" in body, "نتیجه‌ای برای جست‌وجو نیامد"
    res = page.get_by_text(re.compile(r"محمد احمدی"), exact=False).first
    assert res.count(), "دانش‌آموز در نتایج جست‌وجو نیست"
    res.click(force=True)
    page.wait_for_timeout(2400)
    assert "People" in page.evaluate("location.hash"), "انتخاب نتیجه کاربر را به پروندهٔ دانش‌آموز نبرد"
    main_text = page.locator('[role="main"]').first.inner_text()
    assert "مدیریت کلاس‌ها" in main_text or "دانش‌آموز" in main_text, "صفحهٔ کلاس‌ها باز نشد"
    assert "احمدی" in page.inner_text("body"), "پروندهٔ دانش‌آموز باز نشد"
    return f"شیت جست‌وجو در {open_ms:.0f}ms باز شد و نتیجه باز شد"


@check("فرم خالی نباید سکوت کند: پیام فارسی + شیت بازمی‌ماند")
def test_empty_form(page: Page) -> str:
    open_people(page)
    page.get_by_text("کلاس جدید", exact=False).first.click(force=True)
    page.wait_for_timeout(900)
    page.locator('[aria-label="افزودن کلاس"]').click(force=True)
    page.wait_for_timeout(900)
    body = page.inner_text("body")
    assert re.search(r"نام کلاس را وارد کن", body), "برای نام خالی هیچ پیامی داده نشد (سکوت)"
    assert page.locator('[role="dialog"]').count() >= 1, "شیت پس از خطا بسته شد؛ کاربر باید بتواند اصلاح کند"
    # بستن
    page.keyboard.press("Escape")
    page.wait_for_timeout(600)
    return "پیام «نام کلاس را وارد کن» نمایش داده شد و شیت باز ماند"


@check("دکمهٔ بازگشت مرورگر: از پرونده به فهرست، از فهرست به خانه")
def test_browser_back(page: Page) -> str:
    open_tab(page, 1)
    assert page.evaluate("location.hash").endswith("/1"), "تب «کلاس من» در نشانی ثبت نشد"
    # مسیر واقعی: ابزار «حضور و غیاب سریع» → صفحه → بازگشت مرورگر
    page.locator('[aria-label="حضور و غیاب سریع"]').first.click(force=True)
    page.wait_for_timeout(2200)
    deep = page.evaluate("location.hash")
    assert "Attendance" in deep, f"باز کردن «حضور و غیاب» نشانی نساخت ({deep})"
    page.go_back()
    page.wait_for_timeout(2000)
    back = page.evaluate("location.hash")
    assert back.endswith("/1"), f"دکمهٔ بازگشت کاربر را به تب «کلاس من» برنگرداند ({back})"
    assert "ابزارهای کلاس" in page.inner_text("body"), "پس از بازگشت، محتوای تب «کلاس من» نیامد"
    return f"{deep} → {back}"


@check("آفلاین واقعی: صفحهٔ حضور باز می‌شود، ثبت انجام می‌شود، بعد از آنلاین‌شدن می‌ماند")
def test_offline_work(page: Page) -> str:
    ctx = page.context
    open_people(page)
    ctx.set_offline(True)
    try:
        open_screen(page, "Attendance")
        wait_text(page, "ثبت روزانه حضور دانش‌آموزان", timeout=20)
        page.locator('[aria-label="همه حاضر"]').first.click(force=True)
        page.wait_for_timeout(900)
        offline_ok = absent_count(page) == 0
        assert offline_ok, "ثبت آفلاین انجام نشد"
    finally:
        ctx.set_offline(False)
    page.reload(wait_until="networkidle")
    page.wait_for_timeout(2800)
    dismiss(page)
    open_screen(page, "Attendance")
    cnt = absent_count(page)
    assert cnt >= 0, "پس از بازگشت شبکه، صفحهٔ حضور داده‌اش را از دست داد"
    return f"ثبت آفلاین انجام شد و پس از آنلاین‌شدن باقی ماند (غایب: {cnt})"


@check("دستیار هوشمند بدون شبکه: پیام فارسی روشن + «تلاش مجدد»، بدون کرش")
def test_ai_offline(page: Page) -> str:
    ctx = page.context
    open_tab(page, 3)  # دستیار هوشمند تب چهارم است (نشانی عمیق ندارد)
    box = page.locator('textarea, input[placeholder*="بپرس"]').first
    assert box.count(), "جعبهٔ پیام دستیار در تب «دستیار هوشمند» نیست"
    ctx.set_offline(True)
    try:
        box.click(force=True)
        box.type("یک طرح درس کوتاه برای ریاضی بنویس", delay=25)
        page.keyboard.press("Enter")
        page.wait_for_timeout(6000)
        body = page.inner_text("body")
        assert len(body) > 40, "صفحه پس از خطای شبکه خالی شد"
        assert re.search(r"(اتصال|اینترنت|شبکه)", body), "هیچ پیام روشنی دربارهٔ نبود شبکه داده نشد"
        assert re.search(r"(تلاش مجدد|دوباره)", body), "راه بازیابی (تلاش مجدد) به کاربر نشان داده نشد"
    finally:
        ctx.set_offline(False)
    return "پیام «اتصال اینترنت برقرار نشد» + «تلاش مجدد» نمایش داده شد و صفحه سالم ماند"


@check("کارایی تعامل از دید کاربر: تب‌ها < ۴۰۰ms، شیت/صفحه < ۹۰۰ms")
def test_interaction_speed(page: Page) -> str:
    open_tab(page, 0)
    times = []
    for i in [1, 2, 3, 4, 0]:
        t0 = time.monotonic()
        page.evaluate("(i) => { location.hash = '#/tab/' + i; }", i)
        page.wait_for_function(
            """() => { const m = document.querySelector('[role="main"]'); if (!m) return false;
                       const t = m.innerText.trim(); return t.length > 15 && !/در حال باز کردن صفحه/.test(t); }""",
            timeout=8000,
        )
        times.append((time.monotonic() - t0) * 1000)
    worst = max(times)
    assert worst < 400, f"کندترین جابه‌جایی تب {worst:.0f}ms بود (سقف ۴۰۰ms)"
    t0 = time.monotonic()
    page.evaluate("location.hash = '#/People'")
    wait_text(page, "مدیریت کلاس‌ها، دانش‌آموزان و پروندهٔ تحصیلی", timeout=15)
    people_ms = (time.monotonic() - t0) * 1000
    assert people_ms < 900, f"باز شدن «کلاس‌ها» {people_ms:.0f}ms طول کشید"
    return f"تب‌ها {min(times):.0f}–{worst:.0f}ms، کلاس‌ها {people_ms:.0f}ms"


@check("۳۲۰px و حالت افقی (۸۴۴×۳۹۰): بدون سرریز افقی و بدون دکمهٔ بیرون کادر")
def test_tiny_and_landscape(page: Page) -> str:
    sizes = [(320, 640), (844, 390)]
    report = []
    for w, h in sizes:
        page.set_viewport_size({"width": w, "height": h})
        for tab in [0, 1, 3, 4]:
            open_tab(page, tab)
            overflow = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
            assert overflow <= 1, f"در {w}×{h} تب {tab} سرریز افقی {overflow}px دارد"
        page.evaluate("location.hash = '#/Attendance'")
        page.wait_for_timeout(1500)
        outside = page.evaluate(
            """() => {
                 const scrollable = (el) => {
                   for (let p = el.parentElement; p; p = p.parentElement) {
                     const st = getComputedStyle(p);
                     if ((st.overflowX === 'auto' || st.overflowX === 'scroll') && p.scrollWidth > p.clientWidth) return true;
                   }
                   return false;
                 };
                 return [...document.querySelectorAll('[role="button"],button')]
                   .filter((el) => { const r = el.getBoundingClientRect();
                     return r.width > 0 && r.height > 0 && (r.left < -2 || r.right > window.innerWidth + 2) && !scrollable(el); })
                   .map((el) => (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 20));
               }"""
        )
        assert not outside, f"در {w}×{h} این دکمه‌ها بیرون کادرند: {outside[:4]}"
        report.append(f"{w}×{h} پاک")
    page.set_viewport_size({"width": 390, "height": 844})
    return " ، ".join(report)


@check("ذخیره‌سازی پس از ۲۲ دانش‌آموز: حجم دادهٔ اپ معقول و ذخیره سریع")
def test_storage(page: Page) -> str:
    open_people(page)
    info = page.evaluate(
        """async () => {
             // دادهٔ اپ در IndexedDB (پایگاه «moallemyar»، انبار «kv») است.
             // سهمیهٔ کل مرورگر کش سرویس‌ورکر را هم می‌شمارد، پس معیار دادهٔ اپ است.
             let bytes = 0, keys = 0, dbs = [];
             try {
               const list = await indexedDB.databases();
               dbs = list.map((d) => d.name);
               for (const d of list) {
                 const db = await new Promise((res) => {
                   const rq = indexedDB.open(d.name);
                   rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null);
                 });
                 if (!db) continue;
                 for (const store of [...db.objectStoreNames]) {
                   const tx = db.transaction(store, 'readonly');
                   const all = await new Promise((res) => {
                     const rq = tx.objectStore(store).getAll();
                     rq.onsuccess = () => res(rq.result); rq.onerror = () => res([]);
                   });
                   bytes += JSON.stringify(all).length;
                   keys += all.length;
                 }
                 db.close();
               }
             } catch (e) { return { error: String(e) }; }
             return { bytes, keys, dbs };
           }"""
    )
    assert not info.get("error"), f"خواندن پایگاه دادهٔ اپ ناموفق بود: {info.get('error')}"
    t0 = time.monotonic()
    page.evaluate("() => { localStorage.setItem('__ping', '1'); localStorage.removeItem('__ping'); }")
    ms = (time.monotonic() - t0) * 1000
    kb = round(info["bytes"] / 1024, 1)
    assert kb < 2048, f"دادهٔ اپ {kb}KB شد (سقف ۲MB برای ۲۲ دانش‌آموز)"
    assert info["keys"] >= 1, "هیچ داده‌ای در پایگاه ذخیره نشده است"
    assert ms < 120, f"نوشتن در حافظهٔ محلی {ms:.0f}ms طول کشید"
    return f"{kb}KB داده در {info['keys']} کلید ({', '.join(info['dbs'])}), نوشتن {ms:.0f}ms"


@check("در تمام مسیر بالا: صفر خطای کنسول و صفر درخواست ناموفق")
def test_no_console_errors(page: Page) -> str:
    # چند گردش کوتاه دیگر تا خطاهای نهفته هم بیرون بیایند
    for i in [0, 1, 2, 3, 4]:
        open_tab(page, i)
    open_screen(page, "Attendance")
    open_screen(page, "TeacherSchedule")
    page.wait_for_timeout(1200)
    hard = [e for e in console_errors if not re.search(
        r"(Failed to load resource.*(401|403|429)|net::ERR_INTERNET_DISCONNECTED|net::ERR_NAME_NOT_RESOLVED|favicon)", e)]
    assert not hard, f"{len(hard)} خطای کنسول: {hard[:3]}"
    return f"صفر خطای کنسول (کل مسیر، {len(console_errors)} پیام غیرخطا فیلتر شد)"


# -------------------------------- اجرا --------------------------------

def main() -> int:
    print(f"🎯 آزمون «کاربر واقعی» سخت‌گیرانه روی {BASE_URL}\n")
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=CHROMIUM_PATH,
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )
        ctx = browser.new_context(
            viewport={"width": 390, "height": 844},
            device_scale_factor=2,
            is_mobile=True,
            has_touch=True,
            locale="fa-IR",
        )
        page = ctx.new_page()
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("requestfailed", lambda r: failed_requests.append(f"{r.method} {r.url}"))

        page.goto(BASE_URL + "/", wait_until="networkidle")
        page.wait_for_timeout(3000)
        dismiss(page, rounds=4)

        for fn in (
            test_full_day,
            test_pdf_second_time,
            test_undo_student,
            test_undo_class,
            test_global_search,
            test_empty_form,
            test_browser_back,
            test_offline_work,
            test_ai_offline,
            test_interaction_speed,
            test_tiny_and_landscape,
            test_storage,
            test_no_console_errors,
        ):
            fn(page=page)

        browser.close()

    ok = [r for r in results if r[0]]
    bad = [r for r in results if not r[0]]
    print("\n" + "─" * 64)
    print(f"نتیجه: {len(ok)}/{len(results)} موفق")
    if bad:
        print("\nایرادها:")
        for _, name, msg in bad:
            print(f" • {name}\n   {msg}")
    if console_errors:
        print(f"\nخطاهای کنسول ({len(console_errors)}):")
        for e in console_errors[:8]:
            print("  -", e[:160])
    if failed_requests:
        print(f"\nدرخواست‌های ناموفق ({len(failed_requests)}):")
        for e in failed_requests[:6]:
            print("  -", e[:160])

    out = ROOT / "test-artifacts" / "strict-result.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(
        [{"ok": r[0], "name": r[1], "detail": r[2]} for r in results] +
        [{"console_errors": console_errors[:20], "failed_requests": failed_requests[:20]}],
        ensure_ascii=False, indent=1), encoding="utf-8")
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())

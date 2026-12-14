#!/usr/bin/env python3
"""
دود‌تست مرورگری معلم‌یار — همان چیزی که در CI اجرا می‌شود.

پیش‌نیاز: خروجی وب ساخته شده باشد (npm run build:web) و یک سرور ساده
روی پورت داده‌شده سرویس بدهد. اجرا:  python3 test/smoke.py [BASE_URL]
"""
import json
import sys
import requests
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8101'
fails = []


def check(name, cond, extra=''):
    print(('✅ ' if cond else '❌ ') + name + (f' — {extra}' if extra and not cond else ''))
    if not cond:
        fails.append(name)


with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width': 430, 'height': 940}, device_scale_factor=2)
    page.add_init_script(
        "try{localStorage.setItem('moallemyar.install.dismissed','1');"
        "localStorage.setItem('moallemyar.update.dismissed.v1','1');"
        "localStorage.setItem('moallemyar.tour.v1', JSON.stringify({done:true}));}catch(e){}"
    )
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    # ۱) داشبورد
    page.goto(BASE + '/', wait_until='networkidle')
    page.wait_for_timeout(2500)
    check('داشبورد باز شد', page.get_by_text('ثبت حضور امروز').count() > 0)

    # ۲) deep-link به صفحهٔ افراد (hash-routing)
    page.goto(BASE + '/#/People', wait_until='networkidle')
    page.wait_for_timeout(2500)
    check('deep-link #/People کار می‌کند', page.get_by_text('دانش‌آموزان', exact=False).count() > 0)

    # ۳) دکمهٔ بازگشت مرورگر داخل برنامه برمی‌گردد (نه خروج از سایت)
    page.get_by_label('جست‌وجوی سراسری').count()  # فقط برای گرم‌کردن
    page.go_back()
    page.wait_for_timeout(1800)
    check('دکمهٔ بازگشت مرورگر به داشبورد برگشت', page.get_by_text('ثبت حضور امروز').count() > 0)

    # ۴) تب مالی از راه نشانی
    page.goto(BASE + '/#/tab/3', wait_until='networkidle')
    page.wait_for_timeout(2000)
    check('عوض‌شدن تب با نشانی', page.url.endswith('#/tab/3'))

    # ۵) جست‌وجوی سراسری با میان‌بر
    page.goto(BASE + '/', wait_until='networkidle')
    page.wait_for_timeout(2200)
    page.keyboard.press('Control+k')
    page.wait_for_timeout(700)
    box = page.locator('input[placeholder*="بخش"]')
    check('کادر جست‌وجو با Ctrl+K باز شد', box.count() > 0)
    if box.count():
        box.first.fill('احمدی')
        page.wait_for_timeout(600)
        check('جست‌وجو نتیجه داد', page.get_by_text('دانش‌آموز', exact=False).count() > 0)
        box.first.fill('امتحان')
        page.wait_for_timeout(700)
        check('«امتحان» بخش امتحانات را پیدا می‌کند', page.get_by_text('رفتن به بخش', exact=False).count() > 0 and page.get_by_text('امتحانات', exact=False).count() > 0)
        page.keyboard.press('Escape')
        page.wait_for_timeout(400)

    # ۶) پشتیبان خودکار: کلید در IndexedDB ساخته شده است
    page.wait_for_timeout(5000)
    has_backup = page.evaluate(
        """() => new Promise((resolve) => {
            const req = indexedDB.open('moallemyar', 1);
            req.onerror = () => resolve(false);
            req.onsuccess = () => {
              const db = req.result;
              try {
                const tx = db.transaction('kv', 'readonly');
                const g = tx.objectStore('kv').get('moallemyar.autobackup.v1');
                g.onsuccess = () => resolve(typeof g.result === 'string' && g.result.length > 100);
                g.onerror = () => resolve(false);
              } catch (e) { resolve(false); }
            };
        })"""
    )
    check('پشتیبان خودکار در IndexedDB ساخته شد', bool(has_backup))
    backup_meta = page.evaluate(
        """() => new Promise((resolve) => {
            const req = indexedDB.open('moallemyar', 1);
            req.onsuccess = () => {
              const db = req.result;
              const tx = db.transaction('kv', 'readonly');
              const g = tx.objectStore('kv').get('moallemyar.autobackup.meta.v1');
              g.onsuccess = () => resolve(g.result || null);
              g.onerror = () => resolve(null);
            };
            req.onerror = () => resolve(null);
        })"""
    )
    check('متادیتای پشتیبان (تاریخ/شمارنده) ثبت شد', bool(backup_meta), str(backup_meta)[:80])

    # ۷) راهنمای اولین اجرا: با پاک‌کردن نشانهٔ آموزش، باید خودکار باز شود
    fresh = browser.new_context(viewport={'width': 430, 'height': 940})
    fp = fresh.new_page()
    fp.goto(BASE + '/', wait_until='networkidle')
    fp.wait_for_timeout(3200)
    check('راهنمای اولین اجرا خودکار باز می‌شود', fp.get_by_text('به معلم‌یار خوش آمدی').count() > 0)
    try:
        fp.get_by_label('گام بعدی').click()
        fp.wait_for_timeout(1100)
        check('دکمهٔ «بعدی» گام را جلو می‌برد', fp.get_by_text('همهٔ بخش‌ها از این منو').count() > 0)
        fp.get_by_label('گام قبلی').click()
        fp.wait_for_timeout(900)
        check('دکمهٔ «قبلی» به گام قبل برمی‌گردد', fp.get_by_text('به معلم‌یار خوش آمدی').count() > 0)
        fp.get_by_label('بستن آموزش').click()
        fp.wait_for_timeout(900)
        check('پس از بستن آموزش، پیشنهاد حذف دادهٔ نمونه می‌آید', fp.get_by_text('پاک کردن داده‌های نمونه').count() > 0)
    except Exception as e:
        check('دکمه‌های آموزش', False, str(e)[:120])
    fresh.close()

    # ۷٫۵) چک‌لیست روزبه‌روز + گزارش روز در تقویم + سابقهٔ دانش‌آموز
    dp = browser.new_context(viewport={'width': 430, 'height': 940})
    dp.add_init_script(
        "try{localStorage.setItem('moallemyar.install.dismissed','1');"
        "localStorage.setItem('moallemyar.update.dismissed.v1','1');"
        "localStorage.setItem('moallemyar.tour.v1', JSON.stringify({done:true}));}catch(e){}"
    )
    dpage = dp.new_page()
    dpage.on('pageerror', lambda e: errors.append(str(e)))
    dpage.goto(BASE + '/', wait_until='networkidle')
    dpage.wait_for_timeout(2600)
    try:
        # یک آیتم چک‌لیست را تیک بزنیم
        dpage.get_by_text('بهداشت و فضا', exact=False).first.click()
        dpage.wait_for_timeout(1600)
        check('صفحهٔ چک‌لیست باز شد', dpage.get_by_text('وضعیت هر روز جداست', exact=False).count() > 0)
        toggle = dpage.get_by_label('تغییر وضعیت نظافت کلاس‌ها، راهرو و حیاط مدرسه')
        toggle.first.click()
        dpage.wait_for_timeout(1200)
        dpage.get_by_label('بازگشت').first.click()
        dpage.wait_for_timeout(1600)
        check('تیک امروز در داشبورد شمرده می‌شود', dpage.get_by_text('۱ از ۸ انجام‌شده', exact=False).count() > 0)
        # پایدار ماندن پس از بارگذاری دوباره (ذخیره در بخش جدای checklistDays)
        dpage.reload(wait_until='networkidle')
        dpage.wait_for_timeout(2600)
        check('تیک امروز پس از بازخوانی هم مانده است', dpage.get_by_text('۱ از ۸ انجام‌شده', exact=False).count() > 0)
        keys = dpage.evaluate(
            "async () => { const r = await new Promise(res => { const q = indexedDB.open('moallemyar');"
            "q.onsuccess = () => { const db = q.result; if (!db.objectStoreNames.contains('kv')) return res(null);"
            "const tx = db.transaction('kv','readonly'); const g = tx.objectStore('kv').get('moallemyar.v3.checklistDays');"
            "g.onsuccess = () => res(g.result || null); g.onerror = () => res(null); }; q.onerror = () => res(null); });"
            "let v = r; if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { v = null; } }"
            "if (v && v.value !== undefined) v = v.value;"
            "return v && typeof v === 'object' ? Object.keys(v) : []; }"
        )
        check('وضعیت چک‌لیست فقط برای همان روز ذخیره می‌شود', isinstance(keys, list) and len(keys) == 1, str(keys))

        # تقویم: ضربه روی یک روز ⇒ پاپ‌آپ گزارش روز
        dpage.goto(BASE + '/#/tab/4', wait_until='networkidle')
        dpage.wait_for_timeout(2600)
        day_label = dpage.locator('[aria-label^="گزارش روز"]').first
        check('روزهای تقویم قابل ضربه برای گزارش‌اند', day_label.count() > 0)
        day_label.click()
        dpage.wait_for_timeout(1200)
        check('پاپ‌آپ گزارش روز باز شد', dpage.get_by_text('گزارش', exact=False).count() > 0 and dpage.get_by_text('حضور و غیاب', exact=False).count() > 0)
        check('گزارش روز شامل چک‌لیست‌های همان روز است', dpage.get_by_text('چک‌لیست‌های این روز', exact=False).count() > 0)
        check('گزارش روز شامل کارهای برنامه‌ریزی است', dpage.get_by_text('کارهای برنامه‌ریزی این روز', exact=False).count() > 0)
        dpage.get_by_text('بستن', exact=True).last.click()
        dpage.wait_for_timeout(800)

        # حضور و غیاب: ثبت غایب/تأخیر برای امروز، سپس سابقهٔ تاریخ‌دار در پروندهٔ دانش‌آموز
        dpage.goto(BASE + '/#/tab/1', wait_until='networkidle')
        dpage.wait_for_timeout(2600)
        dpage.get_by_label('همه حاضر', exact=True).click()
        dpage.wait_for_timeout(800)
        absent_rows = dpage.locator('[aria-label^="غایب — "]')
        check('دکمهٔ غایب هر دانش‌آموز در دسترس است', absent_rows.count() > 0, str(absent_rows.count()))
        absent_rows.first.click()
        dpage.wait_for_timeout(900)

        # رفع باگ: حضور و غیاب باید پس از بازخوانی کامل برنامه باقی بماند
        dpage.goto(BASE + '/?reload=1', wait_until='networkidle')
        dpage.wait_for_timeout(2800)
        check(
            'حضور و غیاب پس از بازخوانی برنامه پاک نمی‌شود',
            dpage.get_by_text('ثبت نشده', exact=True).count() == 0 and dpage.get_by_text('غایب', exact=False).count() > 0,
        )
        dpage.goto(BASE + '/#/People', wait_until='networkidle')
        dpage.wait_for_timeout(2400)
        first_student = dpage.locator('[aria-label^="پرونده"], [aria-label^="مشاهدهٔ"], div').filter(has_text='امیر').first
        # ساده‌ترین راه: کلیک روی نخستین نام دانش‌آموز فهرست
        names = dpage.get_by_text('امیر حسینی', exact=False)
        if names.count():
            names.first.click()
            dpage.wait_for_timeout(1200)
            check('پروندهٔ دانش‌آموز شامل «سابقهٔ حضور و غیاب (با تاریخ)» است', dpage.get_by_text('سابقهٔ حضور و غیاب (با تاریخ)', exact=False).count() > 0)
    except Exception as e:
        check('مسیر چک‌لیست/تقویم/سوابق', False, str(e)[:160])
    dp.close()

    # ۸) دکمهٔ راهنما در نوار بالا: پاپ‌آپ شش‌گزینه‌ای و آموزش هر بخش
    hp = browser.new_context(viewport={'width': 430, 'height': 940})
    hp.add_init_script(
        "try{localStorage.setItem('moallemyar.install.dismissed','1');"
        "localStorage.setItem('moallemyar.update.dismissed.v1','1');"
        "localStorage.setItem('moallemyar.tour.v1', JSON.stringify({done:true}));}catch(e){}"
    )
    hpage = hp.new_page()
    hpage.on('pageerror', lambda e: errors.append(str(e)))
    hpage.goto(BASE + '/', wait_until='networkidle')
    hpage.wait_for_timeout(2600)
    check('دکمهٔ راهنما جای آیکون زنگ را گرفته', hpage.get_by_label('راهنما و آموزش بخش‌ها').count() > 0)
    try:
        hpage.get_by_label('راهنما و آموزش بخش‌ها').click()
        hpage.wait_for_timeout(700)
        check('پاپ‌آپ «آموزش کدام قسمت رو می‌خوای؟» باز شد', hpage.get_by_text('آموزش کدام قسمت رو می‌خوای؟').count() > 0)
        labels = ['منو (همبرگری)', 'داشبورد', 'امور آموزشی', 'برنامه‌ریزی', 'امور مالی', 'تقویم']
        missing = [l for l in labels if hpage.get_by_label(f'آموزش {l}').count() == 0]
        check('شش گزینهٔ خواسته‌شده در پاپ‌آپ هست', not missing, str(missing))
        hpage.get_by_label('آموزش امور مالی').click()
        hpage.wait_for_timeout(1800)
        check('انتخاب «امور مالی» آموزش مالی را شروع می‌کند', hpage.get_by_text('تب امور مالی').count() > 0)
        check('شمارندهٔ گام آموزش بخشی', hpage.get_by_text('آموزش بخش · گام ۱ از ۵', exact=False).count() > 0)
        hpage.get_by_label('گام بعدی').click()
        hpage.wait_for_timeout(1400)
        check('گام دوم آموزش مالی روی «خلاصهٔ مالی» می‌رود', hpage.get_by_text('آموزش بخش · گام ۲ از ۵', exact=False).count() > 0)
        check('تب مالی باز شد (نورافکن روی محتوای همان تب)', '/tab/3' in hpage.url)
        for _ in range(3):
            hpage.get_by_label('گام بعدی').click(); hpage.wait_for_timeout(1000)
        check('آخرین گام آموزش مالی', hpage.get_by_text('آموزش بخش · گام ۵ از ۵', exact=False).count() > 0)
        hpage.get_by_label('بستن آموزش').click()
        hpage.wait_for_timeout(800)
        check('آموزش بخشی، پیشنهاد حذف دادهٔ نمونه نمی‌آورد', hpage.get_by_text('پاک کردن داده‌های نمونه').count() == 0)

        # آموزش «منو»: گام دوم باید منوی همبرگری را باز کند و روی محتوایش نورافکن بگذارد
        hpage.goto(BASE + '/', wait_until='networkidle')
        hpage.wait_for_timeout(2400)
        hpage.get_by_label('راهنما و آموزش بخش‌ها').click()
        hpage.wait_for_timeout(700)
        hpage.get_by_label('آموزش منو (همبرگری)').click()
        hpage.wait_for_timeout(1700)
        hpage.get_by_label('گام بعدی').click()
        hpage.wait_for_timeout(1500)
        check('آموزش منو، منو را باز و محتوایش را نشان می‌دهد', hpage.get_by_text('منوی اصلی', exact=False).count() > 1)
        hpage.get_by_label('گام بعدی').click()
        hpage.wait_for_timeout(1300)
        check('گام سوم آموزش منو (سایر امکانات)', hpage.get_by_text('آموزش بخش · گام ۳ از ۴', exact=False).count() > 0)
        hpage.get_by_label('بستن آموزش').click()
        hpage.wait_for_timeout(900)

        # آموزش «امور آموزشی»: گام دوم روی نوار بخش‌ها، گام‌های بعد داخل همان تب
        hpage.goto(BASE + '/', wait_until='networkidle')
        hpage.wait_for_timeout(2400)
        hpage.get_by_label('راهنما و آموزش بخش‌ها').click()
        hpage.wait_for_timeout(700)
        hpage.get_by_label('آموزش امور آموزشی').click()
        hpage.wait_for_timeout(1700)
        hpage.get_by_label('گام بعدی').click()
        hpage.wait_for_timeout(1600)
        check('آموزش آموزشی، تب آموزشی را باز می‌کند', '/tab/1' in hpage.url and hpage.get_by_text('برنامه امتحانی').count() > 0)
        hpage.get_by_label('گام بعدی').click()
        hpage.wait_for_timeout(1300)
        hpage.get_by_label('گام بعدی').click()
        hpage.wait_for_timeout(1300)
        check('آموزش آموزشی به دکمهٔ «همه حاضر» می‌رسد', hpage.get_by_text('همه حاضر', exact=False).count() > 1)
        hpage.get_by_label('بستن آموزش').click()
        hpage.wait_for_timeout(900)

        # آموزش کامل هم از همان پاپ‌آپ شروع می‌شود (دکمهٔ راهنما در داشبورد است)
        hpage.goto(BASE + '/', wait_until='networkidle')
        hpage.wait_for_timeout(2400)
        hpage.get_by_label('راهنما و آموزش بخش‌ها').click()
        hpage.wait_for_timeout(600)
        hpage.get_by_label('آموزش کامل از ابتدا').click()
        hpage.wait_for_timeout(1600)
        check('«آموزش کامل از ابتدا» تور ۱۳ گامی را اجرا می‌کند', hpage.get_by_text('به معلم‌یار خوش آمدی').count() > 0 and hpage.get_by_text('گام ۱ از ۱۳', exact=False).count() > 0)
    except Exception as e:
        check('مسیر دکمهٔ راهنما', False, str(e)[:140])
    hp.close()


    # ── وارد کردن اطلاعات (CSV): تکرار، اسکرول و دکمهٔ تأیید ──────────────
    try:
        import tempfile, os
        ipage = browser.new_page(viewport={'width': 430, 'height': 940}, device_scale_factor=2)
        ipage.add_init_script(
            "try{localStorage.setItem('moallemyar.install.dismissed','1');"
            "localStorage.setItem('moallemyar.update.dismissed.v1','1');"
            "localStorage.setItem('moallemyar.tour.v1', JSON.stringify({done:true}));}catch(e){}"
        )
        csv = 'ردیف,نام و نام خانوادگی,نام پدر,تلفن همراه,تاریخ تولد\n'
        csv += '1,علی رضایی,حسین,09120000001,1394/01/01\n'      # از قبل در کلاس است
        csv += '2,دانش‌آموز آزمون,اکبر,09121234567,1394/02/02\n'   # تازه
        f = os.path.join(tempfile.gettempdir(), 'moallemyar-smoke-import.csv')
        with open(f, 'w', encoding='utf-8') as fh:
            fh.write(csv)
        ipage.goto(BASE + '/#/People', wait_until='networkidle')
        ipage.wait_for_timeout(2500)
        before = ipage.locator('[aria-label^="پروندهٔ"]').count()
        with ipage.expect_file_chooser() as fc:
            ipage.get_by_label('وارد کردن اطلاعات').click()
        fc.value.set_files(f)
        ipage.wait_for_timeout(3000)
        body = ipage.locator('body').inner_text()
        check('ورود اطلاعات: دانش‌آموز تکراری شناسایی شد', 'تکراری' in body)
        # تا انتهای شیت اسکرول می‌کنیم؛ دکمهٔ تأیید باید در دسترس شود
        for _ in range(6):
            ipage.mouse.move(215, 600)
            ipage.mouse.wheel(0, 800)
            ipage.wait_for_timeout(220)
        confirm = ipage.get_by_text('دانش‌آموز به کلاس', exact=False).first
        visible = confirm.count() > 0 and confirm.is_visible()
        check('ورود اطلاعات: شیت اسکرول می‌شود و دکمهٔ تأیید در دسترس است', visible)
        if visible:
            confirm.click()
            ipage.wait_for_timeout(1600)
            after = ipage.locator('[aria-label^="پروندهٔ"]').count()
            check('ورود اطلاعات: فقط دانش‌آموز تازه افزوده شد (بدون تکرار)', after == before + 1, f'{before}→{after}')
            check('ورود اطلاعات: پیام خلاصه نمایش داده شد', 'افزوده شد' in ipage.locator('body').inner_text())
        ipage.close()
    except Exception as e:
        check('مسیر وارد کردن اطلاعات', False, str(e)[:140])


    # ── اصلاح‌های تست کامل ۱٫۰٫۱۷ ────────────────────────────────────────
    try:
        fctx = browser.new_context(viewport={'width': 430, 'height': 940}, permissions=['clipboard-read', 'clipboard-write'])
        fpage = fctx.new_page()
        fpage.add_init_script(
            "try{localStorage.setItem('moallemyar.install.dismissed','1');"
            "localStorage.setItem('moallemyar.update.dismissed.v1','1');"
            "localStorage.setItem('moallemyar.tour.v1', JSON.stringify({done:true}));}catch(e){}"
        )
        fpage.on('pageerror', lambda e: errors.append(str(e)))

        # ۱) نسخهٔ تنظیمات باید همان نسخهٔ برنامه باشد
        fpage.goto(BASE + '/#/Settings', wait_until='networkidle')
        fpage.wait_for_timeout(2200)
        for _ in range(8):
            fpage.mouse.wheel(0, 900)
            fpage.wait_for_timeout(120)
        stext = fpage.locator('body').inner_text()
        from_ver = _app_version() if callable(globals().get('_app_version')) else None
        check('تنظیمات نسخهٔ جاری را نشان می‌دهد', ('نسخهٔ نصب‌شده:' in stext) and ('۱٫۰٫۹' not in stext), stext[-120:])

        # ۲) شیت تماس/پیامک برای پرسنل (قبلاً در وب بی‌صدا بود)
        fpage.goto(BASE + '/#/People', wait_until='networkidle')
        fpage.wait_for_timeout(2200)
        fpage.get_by_text('پرسنل', exact=True).first.click()
        fpage.wait_for_timeout(900)
        fpage.get_by_label('پیامک به آقای صادقی').first.click()
        fpage.wait_for_timeout(900)
        ctext = fpage.locator('body').inner_text()
        check('شیت «تماس و پیامک» برای پرسنل باز می‌شود', ('تماس و پیامک' in ctext) and ('تماس تلفنی' in ctext) and ('کپی شماره' in ctext))
        fpage.get_by_label('کپی شماره').first.click()
        fpage.wait_for_timeout(900)
        check('کپی شماره پیام تأیید می‌دهد', 'کپی شد' in fpage.locator('body').inner_text())

        # ۳) حذف دادهٔ نمونه نباید شوراها را پاک کند
        fpage.goto(BASE + '/', wait_until='networkidle')
        fpage.wait_for_timeout(2000)
        if fpage.get_by_label('بستن آموزش').count():
            fpage.get_by_label('بستن آموزش').click()
            fpage.wait_for_timeout(800)
            if fpage.get_by_text('پاک کردن داده‌های نمونه').count():
                fpage.get_by_text('پاک کردن داده‌های نمونه').click()
                fpage.wait_for_timeout(1400)
        fpage.goto(BASE + '/#/Councils', wait_until='networkidle')
        fpage.wait_for_timeout(1600)
        cpage_text = fpage.locator('body').inner_text()
        check('پس از حذف دادهٔ نمونه، پنج شورا می‌مانند', cpage_text.count('صورت') >= 5 and 'شورای مدرسه' in cpage_text and 'شورای مالی' in cpage_text, cpage_text[:160])

        # ۴) خروجی CSV سیدا دکمهٔ کپی دارد
        fpage.goto(BASE + '/#/Sida', wait_until='networkidle')
        fpage.wait_for_timeout(1600)
        fpage.get_by_label('خروجی متنی (CSV) برای سیدا').click()
        fpage.wait_for_timeout(1000)
        check('خروجی سیدا دکمهٔ «کپی متن CSV» دارد', fpage.get_by_label('کپی متن CSV').count() > 0)
        fpage.close()
    except Exception as e:
        check('مسیر اصلاح‌های ۱٫۰٫۱۷', False, str(e)[:140])


    # ── اصلاح‌های ۱٫۰٫۱۹: پاک‌کردن دادهٔ نمونه و آیکون تازه ────────────────
    try:
        cctx = browser.new_context(viewport={'width': 430, 'height': 940})
        cpage = cctx.new_page()
        cpage.add_init_script(
            "try{localStorage.setItem('moallemyar.install.dismissed','1');"
            "localStorage.setItem('moallemyar.update.dismissed.v1','1');"
            "localStorage.setItem('moallemyar.tour.v1', JSON.stringify({done:true}));}catch(e){}"
        )
        cpage.on('pageerror', lambda e: errors.append(str(e)))
        cpage.goto(BASE + '/#/People', wait_until='networkidle')
        cpage.wait_for_timeout(2400)
        sample_before = cpage.locator('[aria-label^="پروندهٔ"]').count()

        # پرونده‌های تب: آیکون و پیش‌کش باید نسخهٔ تازه (v4) باشند
        html = requests.get(BASE + '/', timeout=20).text
        check('صفحه از آیکون تازهٔ v4 استفاده می‌کند', '/icons/v4/icon-192.png' in html and '/icons/v3/' not in html)
        check('پردهٔ شروع وب لوگوی تازه را نشان می‌دهد', 'moallemyar-boot' in html and '/icons/v4/icon-192.png' in html)
        manifest = requests.get(BASE + '/manifest.webmanifest', timeout=20).json()
        icons = ' '.join(i.get('src', '') for i in manifest.get('icons', []))
        check('manifest فقط آیکون‌های v4 را معرفی می‌کند', '/icons/v4/' in icons and '/icons/v3/' not in icons)
        sw = requests.get(BASE + '/sw.js', timeout=20).text
        check('سرویس‌ورکر آیکون‌های تازه را پیش‌کش می‌کند', '/icons/v4/icon-192.png' in sw and '/icons/v3/' not in sw)
        check('آیکون ۱۹۲ و maskable در دسترس‌اند',
              requests.get(BASE + '/icons/v4/icon-192.png', timeout=20).status_code == 200
              and requests.get(BASE + '/icons/v4/maskable-512.png', timeout=20).status_code == 200)

        # افزودن یک دانش‌آموز واقعی، سپس «پاک کردن داده‌های نمونه»
        with cpage.expect_file_chooser() as fc:
            cpage.get_by_label('وارد کردن اطلاعات').click()
        import tempfile, os
        f = os.path.join(tempfile.mkdtemp(), 'real.csv')
        with open(f, 'w', encoding='utf-8') as fh:
            fh.write('نام,تلفن اولیا\nسارا محمدی,09121234567\nنیما کریمی,09351112233\n')
        fc.value.set_files(f)
        cpage.wait_for_timeout(3200)
        for _ in range(6):
            cpage.mouse.move(215, 600)
            cpage.mouse.wheel(0, 800)
            cpage.wait_for_timeout(200)
        cpage.get_by_text('دانش‌آموز به کلاس', exact=False).first.click()
        cpage.wait_for_timeout(2200)
        after_import = cpage.locator('[aria-label^="پروندهٔ"]').count()
        check('دانش‌آموز واردشده ثبت شد', after_import == sample_before + 2, f'{sample_before}→{after_import}')

        cpage.goto(BASE + '/#/Settings', wait_until='networkidle')
        cpage.wait_for_timeout(1800)
        for _ in range(10):
            cpage.mouse.wheel(0, 900)
            cpage.wait_for_timeout(90)
        cpage.get_by_label('پاک کردن داده‌های نمونه').first.click()
        cpage.wait_for_timeout(900)
        hint = cpage.locator('body').inner_text()
        check('شیت تأیید توضیح می‌دهد که اطلاعات کاربر می‌ماند', 'هر چیزی که خودت اضافه کرده' in hint or 'اطلاعات خودت' in hint)
        cpage.get_by_label('پاک کردن داده‌های نمونه').last.click()
        cpage.wait_for_timeout(2400)
        cpage.goto(BASE + '/#/People', wait_until='networkidle')
        cpage.wait_for_timeout(2200)
        left = cpage.locator('[aria-label^="پروندهٔ"]').count()
        names = cpage.locator('body').inner_text()
        check('پس از پاک‌کردن داده‌های نمونه، دانش‌آموزان خودِ کاربر می‌مانند', left == 2, f'{left} نفر مانده')
        check('دانش‌آموزان نمونه پاک شده‌اند', 'علی رضایی' not in names and 'سارا محمدی' in names)

        cpage.goto(BASE + '/#/Councils', wait_until='networkidle')
        cpage.wait_for_timeout(1400)
        c_text = cpage.locator('body').inner_text()
        check('پس از پاک‌کردن، پنج شورا می‌مانند', all(x in c_text for x in ['شورای مدرسه', 'شورای دبیران', 'شورای دانش', 'انجمن اولیا', 'شورای مالی']))
        cpage.goto(BASE + '/#/Checklist/cl1', wait_until='networkidle')
        cpage.wait_for_timeout(1400)
        check('چک‌لیست‌های راهنما دست‌نخورده می‌مانند', cpage.locator('[aria-label^="تغییر وضعیت"]').count() >= 5)
        cpage.close()
    except Exception as e:
        check('مسیر اصلاح‌های ۱٫۰٫۱۹', False, str(e)[:140])

    check('هیچ خطای اجرایی در صفحه رخ نداد', len(errors) == 0, '؛ '.join(errors[:2]))
    browser.close()

print()
if fails:
    print(f'شکست: {len(fails)} مورد — ' + ' · '.join(fails))
    sys.exit(1)
print('همهٔ سنجه‌های دود موفق بودند.')

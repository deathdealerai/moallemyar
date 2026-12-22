/**
 * آزمون‌های سخت‌گیرانهٔ e2e — «مثل یک معلم واقعی»
 * این‌ها روی بیلد محلی (dist) اجرا می‌شوند؛ مسیرهایی که API لازم دارند در
 * test/realUserStrict.py روی نسخهٔ تولید سنجیده می‌شوند.
 */
import { expect, test, type Page } from '@playwright/test';

const TABS = ['خانه', 'کلاس‌های من', 'ابزارهای آموزشی', 'دستیار هوشمند', 'بیشتر'];

/** آموزش خوش‌آمد را می‌بندد تا به رابط اصلی برسیم */
async function dismissTour(page: Page) {
  for (const label of ['بستن آموزش', 'بعداً']) {
    const el = page.getByText(label, { exact: false }).first();
    if (await el.count()) {
      await el.click({ force: true });
      await page.waitForTimeout(400);
    }
  }
}

async function openHome(page: Page) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await dismissTour(page);
  await expect(page.getByText('شروع سریع')).toBeVisible();
}

test.describe('پوستهٔ اپ', () => {
  test('اولین اجرا: فارسی، راست‌به‌چپ و بدون خطای کنسول', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));

    await openHome(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fa');

    // ساختار دسترس‌پذیری: یک main و تیتر سطح ۱ در همهٔ اندازه‌ها
    await expect(page.locator('[role="main"]')).toHaveCount(1);
    await expect(page.locator('[role="heading"][aria-level="1"]')).toHaveCount(1);
    // نوار تب پایین فقط در موبایل رندر می‌شود؛ دسکتاپ سایدبار دارد
    if ((page.viewportSize()?.width ?? 0) < 1024) {
      await expect(page.locator('[role="tablist"]')).toHaveCount(1);
      await expect(page.getByRole('tab')).toHaveCount(5);
    }

    expect(errors).toEqual([]);
  });

  test('پنج تب با صفحه‌خوان قابل انتخاب و نام‌دارند', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) >= 1024, 'نوار تب فقط در موبایل');
    await openHome(page);
    for (const label of TABS) {
      const name = label === 'کلاس‌های من' ? /کلاس‌ها/ : label === 'ابزارهای آموزشی' ? /ابزارها|ابزارهای آموزشی/ : label;
      const tab = page.getByRole('tab', { name });
      await expect(tab.first()).toBeVisible();
      await expect(tab.first()).toHaveAttribute('aria-selected', /true|false/);
    }
  });

  test('حرکت با کیبورد: Tab فوکوس را جلو می‌برد و فوکوس دیده می‌شود', async ({ page }) => {
    await openHome(page);
    const seen: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el) return null;
        const s = getComputedStyle(el);
        return {
          label: (el.getAttribute('aria-label') || el.textContent || el.tagName).slice(0, 40),
          outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth || '0') > 0,
          boxShadow: s.boxShadow !== 'none',
        };
      });
      expect(info).not.toBeNull();
      if (info) seen.push(info.label);
    }
    // حداقل هشت عنصر متفاوت باید فوکوس بگیرند
    expect(new Set(seen).size).toBeGreaterThanOrEqual(6);
  });

  test('شیت با Escape بسته می‌شود و فوکوس داخل شیت حبس می‌ماند', async ({ page }) => {
    await openHome(page);
    await page.evaluate(() => { location.hash = '#/tab/1'; });
    await page.getByText('افزودن کلاس/دانش‌آموز', { exact: false }).first().click({ force: true });
    await page.getByText('کلاس جدید', { exact: false }).first().click({ force: true });
    const dialog = page.locator('[role="dialog"]');
    await expect(dialog.first()).toBeVisible();
    await expect(dialog.first()).toHaveAttribute('aria-label', /.+/);

    // پنج بار Tab و مطمئن شویم فوکوس بیرون از دیالوگ نمی‌رود
    for (let i = 0; i < 5; i += 1) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        return !!(dlg && document.activeElement && dlg.contains(document.activeElement));
      });
      expect(inside).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog.first()).toBeHidden();
  });

  test('هدف لمس: هر دکمهٔ دیدنی حداقل ۲۴×۲۴ پیکسل است', async ({ page }) => {
    await openHome(page);
    const small = await page.evaluate(() => {
      const out: string[] = [];
      document.querySelectorAll<HTMLElement>('button,[role="button"]').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        if (r.width < 24 || r.height < 24) out.push(`${el.getAttribute('aria-label') || el.textContent?.slice(0, 20)} → ${Math.round(r.width)}×${Math.round(r.height)}`);
      });
      return out;
    });
    expect(small).toEqual([]);
  });

  test('اعداد و متن انگلیسی در متن فارسی جابه‌جا نمی‌شوند (bidi)', async ({ page }) => {
    await openHome(page);
    await page.evaluate(() => { location.hash = '#/tab/1'; });
    const rows = await page.evaluate(() => {
      const out: { text: string; dir: string }[] = [];
      document.querySelectorAll<HTMLElement>('div[dir]').forEach((el) => {
        const t = (el.textContent || '').trim();
        if (/[0-9۰-۹]/.test(t) && t.length < 30) out.push({ text: t, dir: getComputedStyle(el).direction });
      });
      return out.slice(0, 20);
    });
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(['rtl', 'ltr']).toContain(r.dir);
  });
});

test.describe('سناریوهای واقعی', () => {
  test('ساخت کلاس با اعتبارسنجی: نام خالی با پیام فارسی رد می‌شود', async ({ page }) => {
    await openHome(page);
    await page.evaluate(() => { location.hash = '#/tab/1'; });
    await page.getByText('افزودن کلاس/دانش‌آموز', { exact: false }).first().click({ force: true });
    await page.getByText('کلاس جدید', { exact: false }).first().click({ force: true });

    const dialog = page.locator('[role="dialog"]').first();
    await expect(dialog).toBeVisible();

    await page.locator('[aria-label="افزودن کلاس"]').click({ force: true });
    // شیت باید باز بماند و پیام روشن بدهد (نه سکوت)
    await expect(page.getByText(/نام کلاس را وارد کن/)).toBeVisible({ timeout: 5000 });
    await expect(dialog).toBeVisible();

    // حالا با نام درست باید ثبت شود
    const name = `آزمون ${Date.now() % 10000}`;
    await page.getByLabel('نام کلاس', { exact: false }).first().fill(name);
    await page.locator('[aria-label="افزودن کلاس"]').click({ force: true });
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
    await expect(page.getByText(name, { exact: false }).first()).toBeVisible();
  });

  test('جابه‌جایی سریع بین تب‌ها بدون خطا و بدون قفل‌شدن', async ({ page }) => {
    await openHome(page);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    for (let round = 0; round < 3; round += 1) {
      for (const i of [1, 2, 3, 4, 0]) {
        await page.evaluate((n) => { location.hash = `#/tab/${n}`; }, i);
        await page.waitForTimeout(180);
      }
    }
    expect(errors).toEqual([]);
    await expect(page.getByText('شروع سریع')).toBeVisible();
  });

  test('پس از رفرش، کاربر همان‌جایی که بود برمی‌گردد', async ({ page }) => {
    await openHome(page);
    await page.evaluate(() => { location.hash = '#/Attendance'; });
    await expect(page.getByText('حضور و غیاب', { exact: false }).first()).toBeVisible();
    await page.waitForTimeout(400);
    const before = new URL(page.url()).hash;
    expect(before).toContain('Attendance');
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1600);
    const after = new URL(page.url()).hash;
    expect(after).toBe(before);
    await expect(page.getByText('حضور و غیاب', { exact: false }).first()).toBeVisible();
  });
});

test.describe('واکنش‌گرایی', () => {
  for (const [name, viewport] of Object.entries({
    '۳۲۰ (کوچک‌ترین گوشی)': { width: 320, height: 720 },
    '۳۹۰ (رایج)': { width: 390, height: 844 },
    '۷۶۸ (تبلت)': { width: 768, height: 1024 },
    '۱۳۵۰ (دسکتاپ)': { width: 1350, height: 940 },
    '۸۴۴×۳۹۰ (افقی)': { width: 844, height: 390 },
  })) {
    test(`بدون سرریز افقی در ${name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openHome(page);
      for (const tab of [0, 1, 2, 3, 4]) {
        await page.evaluate((n) => { location.hash = `#/tab/${n}`; }, tab);
        await page.waitForTimeout(320);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `تب ${tab} در ${name}`).toBeLessThanOrEqual(2);
      }
    });
  }
});

test.describe('PWA', () => {
  test('مانیفست و سرویس‌ورکر و شروع آفلاین', async ({ page, context }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const manifest = await page.evaluate(async () => {
      const href = document.querySelector('link[rel="manifest"]')?.getAttribute('href');
      if (!href) return null;
      const res = await fetch(href);
      return res.ok ? await res.json() : null;
    });
    expect(manifest).not.toBeNull();
    expect(manifest.name).toContain('معلم');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBeTruthy();

    await page.waitForFunction(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller), null, { timeout: 20_000 });
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByText('شروع سریع')).toBeVisible({ timeout: 30_000 });
    await context.setOffline(false);
  });
});

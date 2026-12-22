/**
 * تنظیمات Playwright برای آزمون‌های e2e وب (معلم‌یار)
 * اجرا:  npx playwright test            (سرور محلی روی 4173)
 *        BASE_URL=https://moallemyar-three.vercel.app npx playwright test   (نسخهٔ تولید)
 *
 * در این محیط، مرورگر از پیش نصب‌شدهٔ ms-playwright استفاده می‌شود؛ اگر مسیر دیگری داری
 * با CHROMIUM_PATH آن را بده.
 */
import { defineConfig, devices } from '@playwright/test';

const CHROMIUM = process.env.CHROMIUM_PATH || '/home/user/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173';

export default defineConfig({
  testDir: './test/e2e',
  fullyParallel: true,
  reporter: 'list',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: BASE,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: {
      executablePath: CHROMIUM,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    },
  },
  projects: [
    {
      name: 'mobile',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // وقتی خودمان سرور محلی را بالا آورده‌ایم (یا BASE_URL روی تولید است) دوباره بیلد نمی‌کنیم
  webServer: BASE.startsWith('http://127.0.0.1')
    ? {
        command: 'node test/serveDist.mjs',
        url: 'http://127.0.0.1:4173',
        reuseExistingServer: true,
        timeout: 60_000,
      }
    : undefined,
});

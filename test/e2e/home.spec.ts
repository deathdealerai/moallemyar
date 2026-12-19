import { expect, test } from '@playwright/test';

test('production web app renders in Persian', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
  await expect(page.locator('body')).not.toBeEmpty();
  await expect(page.getByText('شروع روز معلم')).toBeVisible();
});

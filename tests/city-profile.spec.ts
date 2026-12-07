import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

test('world profile selection generates a city and configures small-town settings', async ({ page }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  await page.route(/https?:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, (route) => route.abort());
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#objectCounter')).toContainText('OBJECTS', { timeout: 60_000 });
  await expect(page.locator('#objectCounter')).not.toHaveText('0 OBJECTS', { timeout: 60_000 });
  await expect(page.locator('#natureSettings')).toBeVisible();
  await page.locator('#worldProfileSelect').selectOption('city');
  await expect(page.locator('#profileDescription')).toContainText('metropolitan skyline');
  await expect(page.locator('#citySettings')).toBeVisible();
  await expect(page.locator('#natureSettings')).toBeHidden();
  const woodlandObjectCount = await page.locator('#objectCounter').innerText();
  await page.locator('#generateButton').click();
  await expect(page.locator('#objectCounter')).not.toHaveText(woodlandObjectCount, { timeout: 120_000 });
  await expect(page.locator('#buildStatus')).toHaveText('WORLD READY', { timeout: 120_000 });
  const cityCount = Number((await page.locator('#objectCounter').innerText()).split(' ')[0]);
  expect(cityCount).toBeGreaterThan(50);
  expect(pageErrors).toEqual([]);

  const rewriteBuilders = new Set(process.env.WORLDGEN_REWRITE_BUILDERS?.split(',').filter(Boolean) ?? []);
  if (
    process.env.WORLDGEN_REWRITE_SCREENSHOTS === '1' &&
    (rewriteBuilders.size === 0 || rewriteBuilders.has('world.city-profile'))
  ) {
    const screenshotPath = resolve('src/world/screenshots/city-profile.png');
    await mkdir(dirname(screenshotPath), { recursive: true });
    await page.screenshot({
      path: screenshotPath,
      fullPage: false,
      animations: 'disabled',
    });
  }

  await page.locator('#worldProfileSelect').selectOption('small-town');
  await expect(page.locator('#cityFootprint')).toHaveValue('240');
  await expect(page.locator('#profileDescription')).toContainText('low-rise town');
  expect(pageErrors).toEqual([]);
});

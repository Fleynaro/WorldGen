import { expect, test } from '@playwright/test';

test('render distance changes the resident chunk window without regeneration', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#buildStatus')).toHaveText('WORLD READY', { timeout: 60_000 });
  await page.locator('#worldProfileSelect').selectOption('open-meadow');
  await page.locator('#renderDistance').fill('0');
  await page.locator('#generateButton').click();
  await expect(page.locator('#chunkCounter')).toContainText('1 / 1 chunks', { timeout: 60_000 });
  await page.locator('#renderDistance').fill('1');
  await expect(page.locator('#renderDistanceValue')).toHaveText('1');
  await expect(page.locator('#chunkCounter')).toContainText('9 / 9 chunks', { timeout: 120_000 });
  await page.locator('#renderDistance').fill('0');
  await expect(page.locator('#chunkCounter')).toContainText('1 / 1 chunks');
  expect(errors).toEqual([]);
});

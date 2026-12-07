import { expect, test } from '@playwright/test';

test('orbital profile regenerates and switches back to a terrestrial scene', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#buildStatus')).toHaveText('WORLD READY', { timeout: 60_000 });
  await page.locator('#worldProfileSelect').selectOption('star-wars-space');
  await expect(page.locator('#spaceSettings')).toBeVisible();
  await expect(page.locator('#natureSettings')).toBeHidden();
  await expect(page.locator('#citySettings')).toBeHidden();
  await expect(page.locator('#seasonSelect')).toBeDisabled();
  await page.locator('#generateButton').click();
  await expect(page.locator('#objectCounter')).toHaveText('5 OBJECTS', { timeout: 60_000 });
  await expect(page.locator('#buildStatus')).toHaveText('WORLD READY');
  await page.locator('#worldProfileSelect').selectOption('open-meadow');
  await expect(page.locator('#spaceSettings')).toBeHidden();
  await expect(page.locator('#seasonSelect')).toBeEnabled();
  await page.locator('#generateButton').click();
  await expect(page.locator('#objectCounter')).not.toHaveText('5 OBJECTS', { timeout: 60_000 });
  await expect(page.locator('#buildStatus')).toHaveText('WORLD READY');
  expect(errors).toEqual([]);
});

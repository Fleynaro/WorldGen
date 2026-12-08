import { expect, test } from '@playwright/test';

test('model library discovers registered builders and edits schema controls live', async ({ page }) => {
  const pageErrors: string[] = [];
  await page.route(/https?:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, (route) => route.abort());
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#buildStatus')).toContainText('WORLD READY', { timeout: 30_000 });
  await page.locator('#showModelsButton').click();
  await expect(page.locator('#modelsDialog')).toBeVisible();
  await expect(page.locator('#modelsCount')).toHaveText(/^\d+ \/ \d+ MODELS$/);

  const catalogCount = await page.locator('#modelsCards .model-card').count();
  expect(catalogCount).toBeGreaterThan(0);
  const countText = await page.locator('#modelsCount').textContent();
  expect(Number.parseInt(countText?.split('/')[0] ?? '0', 10)).toBe(catalogCount);
  await page.locator('#modelsSearch').fill('Roadside city building placement');
  const cityBuildingsCard = page.locator('#modelsCards .model-card');
  await expect(cityBuildingsCard).toHaveAttribute('data-preview-state', 'ready', { timeout: 30_000 });

  await page.locator('#modelsSearch').fill('Wooden rowboat');

  await page.locator('#modelsSearch').fill('Wooden rowboat');
  await expect(page.locator('#modelsCards .model-card')).toHaveCount(1);
  await page.locator('#modelsCards .model-card-content').click();
  await expect(page.locator('#modelDetailTitle')).toHaveText('Wooden rowboat');
  await expect(page.locator('#modelParameters .model-control')).not.toHaveCount(0);
  const lengthControl = page
    .locator('#modelParameters .model-control')
    .filter({ hasText: 'Length' })
    .locator('input[type="range"]');
  await lengthControl.evaluate((element) => {
    const slider = element as HTMLInputElement;
    slider.value = '5';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#modelBuildStatus')).toHaveText('MODEL UPDATED', { timeout: 10_000 });
  await page.locator('#modelDetailViewport').hover();
  await page.locator('#modelDetailViewport').evaluate((element) => {
    element.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
  });
  await page.locator('[data-model-light="night"]').click();
  await expect(page.locator('[data-model-light="night"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#backToModelsButton')).toBeVisible();
  await page.locator('#backToModelsButton').click();
  await page.locator('#modelsSearch').fill('Landscape house placement');
  await page.locator('#modelsCards .model-card-content').click();
  await expect(page.locator('#modelDetailTitle')).toHaveText('Landscape house placement');
  const houseBuilderControl = page
    .locator('#modelParameters .model-control')
    .filter({ hasText: 'House builder' })
    .locator('select');
  await expect(houseBuilderControl).toHaveValue('house.cabin');
  expect(pageErrors).toEqual([]);
});

test('vector chair high profile locks low controls and updates their effective values', async ({ page }) => {
  await page.route(/https?:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, (route) => route.abort());
  await page.goto('/');
  await expect(page.locator('#buildStatus')).toContainText('WORLD READY', { timeout: 30_000 });
  await page.locator('#showModelsButton').click();
  await page.locator('#modelsSearch').fill('Vector chair');
  await page.locator('[data-builder-id="furniture.chair.vector"] .model-card-content').click();
  const controls = page.locator('#modelParameters');
  const toggle = controls.locator('[data-field-path="useHighProfile"] input');
  const sciFi = controls.locator('[data-field-path="highProfile.sciFi"] input');
  await controls.locator('details[data-field-path="profile"] summary').click();
  const detail = controls.locator('[data-field-path="profile.panelDetail"] input');
  await expect(toggle).not.toBeChecked();
  await expect(sciFi).toBeDisabled();
  await expect(detail).toBeEnabled();
  await toggle.check();
  await expect(sciFi).toBeEnabled();
  await expect(detail).toBeDisabled();
  await sciFi.evaluate((element) => {
    const slider = element as HTMLInputElement;
    slider.value = '1';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(detail).toHaveValue('0.95');
  await expect(page.locator('#modelBuildStatus')).toHaveText('MODEL UPDATED', { timeout: 10_000 });
  await toggle.uncheck();
  await expect(detail).toBeEnabled();
  await expect(detail).toHaveValue('0.95');
  await expect(sciFi).toBeDisabled();
});

test('vector starship supports semantic controls and a manual derived profile', async ({ page }) => {
  await page.route(/https?:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, (route) => route.abort());
  await page.goto('/');
  await expect(page.locator('#buildStatus')).toContainText('WORLD READY', { timeout: 30_000 });
  await page.locator('#showModelsButton').click();
  await page.locator('#modelsSearch').fill('Vector starship');
  await page.locator('[data-builder-id="space.ship.vector"] .model-card-content').click();
  const controls = page.locator('#modelParameters');
  const toggle = controls.locator('[data-field-path="useHighProfile"] input');
  const power = controls.locator('[data-field-path="highProfile.enginePower"] input');
  await controls.locator('details[data-field-path="profile"] summary').click();
  const engine = controls.locator('[data-field-path="profile.engineSize"] input');
  await expect(toggle).toBeChecked();
  await expect(power).toBeEnabled();
  await expect(engine).toBeDisabled();
  await power.evaluate((element) => {
    const slider = element as HTMLInputElement;
    slider.value = '1';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(engine).toHaveValue('1');
  await expect(page.locator('#modelBuildStatus')).toHaveText('MODEL UPDATED', { timeout: 10_000 });
  await toggle.uncheck();
  await expect(power).toBeDisabled();
  await expect(engine).toBeEnabled();
  await expect(engine).toHaveValue('1');
});

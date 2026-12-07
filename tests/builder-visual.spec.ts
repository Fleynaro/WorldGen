import { expect, test } from '@playwright/test';

test('every registered builder generates a visible four-angle preview', async ({ page }) => {
  const pageErrors: string[] = [];
  await page.route(/https?:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, (route) => route.abort());
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/builder-lab.html');
  await expect(page.locator('#builderSelect option')).not.toHaveCount(0);
  await expect(page.locator('#buildStatus')).toContainText('Built ', { timeout: 30_000 });

  const builderIds = await page
    .locator('#builderSelect option')
    .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
  const failures: string[] = [];

  for (const builderId of builderIds) {
    await test.step(`render ${builderId}`, async () => {
      await page.locator('#builderSelect').selectOption(builderId);
      try {
        await expect(page.locator('#buildStatus')).toContainText('Built ', { timeout: 30_000 });
        await expect(page.locator('#buildStatus')).not.toHaveAttribute('data-state', 'error');
        await expect(page.locator('#buildStats dd').nth(1)).not.toHaveText('0');

        const rewriteBuilders = new Set(
          process.env.WORLDGEN_REWRITE_BUILDERS?.split(',').filter(Boolean) ?? [],
        );
        if (
          process.env.WORLDGEN_REWRITE_SCREENSHOTS === '1' &&
          (rewriteBuilders.size === 0 || rewriteBuilders.has(builderId))
        ) {
          const screenshotDirectory = await page
            .locator(`#builderSelect option[value="${builderId}"]`)
            .getAttribute('data-screenshot-directory');
          expect(screenshotDirectory, `${builderId} must map to its builder source folder`).toBeTruthy();
          const { mkdir } = await import('node:fs/promises');
          const { dirname, resolve } = await import('node:path');
          const imagePath = resolve(
            process.cwd(),
            screenshotDirectory ?? 'src/builders',
            'screenshots',
            `${builderId.replaceAll('.', '-')}.png`,
          );
          await mkdir(dirname(imagePath), { recursive: true });
          await page.evaluate(
            () =>
              new Promise<void>((resolveFrame) =>
                requestAnimationFrame(() => requestAnimationFrame(() => resolveFrame())),
              ),
          );
          await page
            .locator('#captureCard')
            .screenshot({ path: imagePath, animations: 'disabled', timeout: 30_000 });
        }
      } catch (error) {
        failures.push(`${builderId}: ${error instanceof Error ? error.message : String(error)}`);
      }
    });
  }

  expect(pageErrors, 'Builder lab must not produce uncaught browser errors').toEqual([]);
  expect(failures, `Builder preview failures:\n${failures.join('\n')}`).toEqual([]);
});

test('builder parameters can be edited and rebuilt', async ({ page }) => {
  await page.route(/https?:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, (route) => route.abort());
  await page.goto('/builder-lab.html');
  await expect(page.locator('#buildStatus')).toContainText('Built ', { timeout: 30_000 });
  await page.locator('#builderSelect').selectOption('tree.conifer.procedural');
  const editor = page.locator('#parametersInput');
  const input = JSON.parse((await editor.inputValue()) as string) as Record<string, unknown>;
  input.height = 15;
  input.branchDensity = 7;
  await editor.fill(JSON.stringify(input, null, 2));
  await page.locator('#buildButton').click();
  await expect(page.locator('#buildStatus')).toContainText('Built Pine Tree');
  await expect(page.locator('#parameterCaption')).toContainText('height=15');
  await expect(page.locator('#parameterCaption')).toContainText('branchDensity=7');
});

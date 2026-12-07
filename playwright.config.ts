import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testIgnore: ['tests/unit/**/*.test.ts'],
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  outputDir: 'test-results',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:5197',
    viewport: { width: 1640, height: 1120 },
    deviceScaleFactor: 1,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: { args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader'] },
  },
  webServer: {
    command: 'pnpm dev --host 127.0.0.1 --port 5197 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:5197/builder-lab.html',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

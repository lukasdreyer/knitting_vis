import { defineConfig, devices } from '@playwright/test';

// E2E_PORT lets two checkouts run their tests at the same time without sharing a server.
const PORT = Number(process.env['E2E_PORT'] ?? 4173);

// Runs against the production build. `npm run e2e` builds first, with VITE_E2E=1 so that the
// build contains the renderer's test page (e2e/fixtures/render.html; see vite.config.ts).
// WebGL uses software rendering so screenshots do not depend on the GPU.
const SOFTWARE_WEBGL = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['html', { open: 'never' }], ['github']] : 'list',
  // Software WebGL draws only a few frames per second, fewer with several workers.
  timeout: 90_000,
  expect: {
    timeout: 20_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' },
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // Specs named *.mobile.spec.ts are for the phone project only.
      testIgnore: /\.mobile\.spec\.ts$/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 1,
        launchOptions: { args: SOFTWARE_WEBGL },
      },
    },
    {
      // A phone held next to the knitting: 390 × 844 with touch. Runs the smoke, stepping and
      // accessibility tests of the app again, and the phone-only specs.
      name: 'mobile',
      testMatch: [
        /(smoke|stepping|a11y)\.spec\.ts$/,
        /visual\/app\.spec\.ts$/,
        /\.mobile\.spec\.ts$/,
      ],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        hasTouch: true,
        isMobile: true,
        launchOptions: { args: SOFTWARE_WEBGL },
      },
    },
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env['CI'],
  },
});

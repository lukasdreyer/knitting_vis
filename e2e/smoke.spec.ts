import { expect, test } from '@playwright/test';

import { expectDrawn, openApp, panel, statusOf } from './support/app';

// Runs on the desktop and on the phone project.

test('the app loads, draws the knitting and the browser has nothing to complain about', async ({
  page,
}) => {
  const problems = await openApp(page);

  await expect(page.getByRole('heading', { level: 1, name: 'Knitting in 3D' })).toBeVisible();
  await expect(statusOf(panel(page))).toContainText('Row 3, stitch 3: knit');
  await expectDrawn(page, panel(page));
  await expect(page.getByRole('img', { name: /^Cross-section: Western mount/ })).toBeVisible();
  expect(problems).toEqual([]);
});

test('software WebGL is available', async ({ page }) => {
  await page.goto('/');
  const hasWebGL = await page.evaluate(
    () => document.createElement('canvas').getContext('webgl2') !== null,
  );
  expect(hasWebGL).toBe(true);
});

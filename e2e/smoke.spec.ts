import { expect, test } from '@playwright/test';

test('app loads without console errors', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') problems.push(msg.text());
  });
  page.on('pageerror', (err) => problems.push(err.message));

  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Knitting visualiser' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('software WebGL is available', async ({ page }) => {
  await page.goto('/');
  const hasWebGL = await page.evaluate(
    () => document.createElement('canvas').getContext('webgl2') !== null,
  );
  expect(hasWebGL).toBe(true);
});

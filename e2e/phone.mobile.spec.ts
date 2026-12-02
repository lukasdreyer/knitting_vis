import { expect, test } from '@playwright/test';

import { canvasOf, expectDrawn, openApp, panel, statusOf } from './support/app';

// Phone project only (390 × 844 with touch).

test('the settings sheet opens over the lower part of the screen and works by touch', async ({
  page,
}) => {
  await openApp(page);
  const style = page.getByRole('combobox', { name: 'Style', exact: true });
  await expect(style).toBeHidden();

  const settings = page.getByRole('button', { name: 'Settings', exact: true });
  await settings.tap();
  await expect(settings).toHaveAttribute('aria-expanded', 'true');
  await expect(style).toBeVisible();

  // The sheet leaves the upper part of the page in view.
  const sheet = (await page.getByRole('heading', { name: 'Settings' }).boundingBox())!;
  expect(sheet.y).toBeGreaterThan(844 * 0.35);

  await style.selectOption({ label: 'Eastern (uncrossed)' });
  await expect(statusOf(panel(page))).toContainText(
    'wrap clockwise → new loop: leading leg behind',
  );
  await page.getByRole('radio', { name: 'In the round' }).check();
  await expect(statusOf(panel(page))).toContainText('Round 3, stitch 3');

  await page.getByRole('button', { name: 'Close settings' }).tap();
  await expect(style).toBeHidden();
  await expect(settings).toHaveAttribute('aria-expanded', 'false');
});

test('status, 3D view and stepper fit on the first screen', async ({ page }) => {
  await openApp(page);
  await expectDrawn(page, panel(page));
  const canvas = (await canvasOf(panel(page)).boundingBox())!;
  const stepper = (await page
    .getByRole('region', { name: 'Step through the knitting' })
    .boundingBox())!;
  expect(canvas.y + canvas.height).toBeLessThanOrEqual(stepper.y);
  expect(stepper.y + stepper.height).toBeLessThanOrEqual(844);
  await expect(statusOf(panel(page))).toBeInViewport();
});

for (const width of [390, 360]) {
  test(`nothing sticks out sideways at ${String(width)} px, also in German and compare`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 780 });
    await openApp(page);
    const overflow = (): Promise<number> =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(await overflow()).toBeLessThanOrEqual(0);

    await page.getByRole('combobox', { name: 'Language' }).selectOption({ label: 'Deutsch' });
    await page.getByRole('button', { name: 'Strickweisen vergleichen' }).tap();
    await expect(panel(page, 2)).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(0);

    await page.getByRole('button', { name: 'Einstellungen', exact: true }).tap();
    await page.getByRole('combobox', { name: 'Strickweise' }).first().selectOption('custom');
    await expect(page.getByRole('radio', { name: 'Im Uhrzeigersinn' }).first()).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
}

test('everything to tap is at least 44 px high and wide', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Compare styles' }).tap();
  await page.getByRole('button', { name: 'Settings', exact: true }).tap();
  await page.getByRole('combobox', { name: 'Style' }).first().selectOption('custom');
  await expect(page.getByRole('radio', { name: 'Clockwise' }).first()).toBeVisible();

  const tooSmall = await page.evaluate(() => {
    const found: string[] = [];
    const targets = document.querySelectorAll<HTMLElement>(
      'button, select, input[type=range], label:has(input[type=radio]), label:has(input[type=checkbox])',
    );
    for (const target of targets) {
      const box = target.getBoundingClientRect();
      if (box.width === 0 && box.height === 0) continue;
      if (box.height < 44 || box.width < 44) {
        const name = target.getAttribute('aria-label') ?? target.textContent;
        const size = `${String(Math.round(box.width))} × ${String(Math.round(box.height))}`;
        found.push(`${name.trim().slice(0, 30)}: ${size}`);
      }
    }
    return found;
  });
  expect(tooSmall).toEqual([]);
});

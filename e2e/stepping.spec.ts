import { expect, test } from '@playwright/test';

import { activate, openApp, panel, statusOf } from './support/app';

// Runs on the desktop and on the phone project (there with taps).

test('the buttons step forward and back, to the cast-on and to the end', async ({ page }) => {
  await openApp(page);
  const status = statusOf(panel(page));
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await expect(status).toContainText('Row 3, stitch 3: knit');

  await activate(page, button('One stitch forward'));
  await expect(status).toContainText('Row 3, stitch 4: knit');
  await activate(page, button('One stitch back'));
  await activate(page, button('One stitch back'));
  await expect(status).toContainText('Row 3, stitch 2: knit');
  await expect(page.getByText('Row 3, stitch 2 of 8')).toBeVisible();

  await activate(page, button('Back to the cast-on'));
  await expect(status).toContainText('Cast-on: 8 loops on the left needle');
  await expect(button('One stitch back')).toBeDisabled();

  await activate(page, button('To the end'));
  await expect(status).toContainText('Row 10, stitch 8: purl');
  await expect(status).toContainText('That is as far as this demonstration goes.');
  await expect(button('One stitch forward')).toBeDisabled();
});

test('the keyboard steps and plays', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone has no keyboard');
  await openApp(page);
  const status = statusOf(panel(page));

  await page.keyboard.press('ArrowRight');
  await expect(status).toContainText('Row 3, stitch 4: knit');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(status).toContainText('Row 3, stitch 2: knit');
  await page.keyboard.press('Home');
  await expect(status).toContainText('Cast-on');
  await page.keyboard.press('End');
  await expect(status).toContainText('Row 10, stitch 8');

  // Space plays, from the cast-on again when at the end, and pauses.
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(status).toContainText(/Row 1, stitch [2-8]/);
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();

  // The slider under the views is operated with the same keys, without stepping twice.
  const scrubber = page.getByRole('slider', { name: 'Position in the knitting' });
  await scrubber.focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await expect(status).toContainText('Row 1, stitch 1: knit');
});

test('the place in the knitting survives a reload', async ({ page }) => {
  await openApp(page);
  const forward = page.getByRole('button', { name: 'One stitch forward' });
  await activate(page, forward);
  await activate(page, forward);
  await expect(statusOf(panel(page))).toContainText('Row 3, stitch 5: knit');
  await expect(page).toHaveURL(/#v1=.*_i21_/);

  await page.reload();
  await expect(statusOf(panel(page))).toContainText('Row 3, stitch 5: knit');
  await expect(page.getByRole('slider', { name: 'Position in the knitting' })).toHaveValue('21');
});

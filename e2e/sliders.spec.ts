import { expect, test } from '@playwright/test';

import {
  canvasOf,
  expectDrawn,
  openApp,
  panel,
  settledPixels,
  waitForNewPixels,
} from './support/app';

const SLIDERS = [
  { name: 'Yarn thickness', key: 'End', from: '0.9 mm', to: '3 mm', readout: '3 mm' },
  { name: 'Needle size', key: 'End', from: '4 mm, US 6', to: '12 mm, US 17', readout: '12 mm' },
  { name: 'Tension', key: 'Home', from: '50 %', to: '0 %', readout: '0 %' },
] as const;

for (const { name, key, from, to, readout } of SLIDERS) {
  test(`${name}: the slider changes the read-out and the picture`, async ({ page }) => {
    await openApp(page);
    const view = panel(page);
    await expectDrawn(page, view);
    const before = await settledPixels(canvasOf(view));

    const slider = page.getByRole('slider', { name });
    await expect(slider).toHaveAttribute('aria-valuetext', from);
    await slider.focus();
    await page.keyboard.press(key);

    await expect(slider).toHaveAttribute('aria-valuetext', to);
    await expect(page.getByRole('status').getByText(readout, { exact: true })).toBeVisible();
    await waitForNewPixels(canvasOf(view), before);
  });
}

test('yarn too thick for the needle shows the note, and a fitting needle removes it', async ({
  page,
}) => {
  await openApp(page);
  const note = page.getByText(/^Yarn, needle and tension do not fit together here/);
  await expect(note).toBeHidden();

  await page.getByRole('slider', { name: 'Yarn thickness' }).focus();
  await page.keyboard.press('End');
  await page.getByRole('slider', { name: 'Needle size' }).focus();
  await page.keyboard.press('Home');
  await page.getByRole('slider', { name: 'Tension' }).focus();
  await page.keyboard.press('End');
  await expect(note).toBeVisible();

  await page.getByRole('combobox', { name: 'Yarn weight' }).selectOption('dk');
  await page.getByRole('button', { name: 'Use the usual needle (4 mm)' }).click();
  await expect(note).toBeHidden();
});

test('a yarn weight brings its usual needle until the needle slider is moved', async ({ page }) => {
  await openApp(page);
  const weight = page.getByRole('combobox', { name: 'Yarn weight' });
  const yarn = page.getByRole('slider', { name: 'Yarn thickness' });
  const needle = page.getByRole('slider', { name: 'Needle size' });

  await weight.selectOption('bulky');
  await expect(yarn).toHaveAttribute('aria-valuetext', '1.3 mm');
  await expect(needle).toHaveAttribute('aria-valuetext', '6.5 mm, US 10½');

  await needle.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(needle).toHaveAttribute('aria-valuetext', '6.25 mm, US 10');
  await weight.selectOption('fingering');
  await expect(yarn).toHaveAttribute('aria-valuetext', '0.65 mm');
  await expect(needle).toHaveAttribute('aria-valuetext', '6.25 mm, US 10');
});

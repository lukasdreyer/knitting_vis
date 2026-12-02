import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import {
  canvasOf,
  expectDrawn,
  expectState,
  openApp,
  panel,
  settledPixels,
  stateOf,
  statusOf,
  waitForNewPixels,
} from './support/app';

/** Drags across the middle of an element, as when turning the 3D view. */
async function drag(page: Page, target: Locator, dx: number, dy: number): Promise<void> {
  const box = (await target.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 6 });
  await page.mouse.up();
}

const sameCameras = (page: Page): boolean => {
  const [first, second] = stateOf(page).view.freeCameras;
  return first !== undefined && JSON.stringify(first) === JSON.stringify(second);
};

test('compare shows a second view with another style', async ({ page }) => {
  await openApp(page);
  const compare = page.getByRole('button', { name: 'Compare styles' });
  await expect(compare).toHaveAttribute('aria-pressed', 'false');
  await compare.click();

  await expect(compare).toHaveAttribute('aria-pressed', 'true');
  await expect(panel(page, 1)).toHaveAccessibleName('View 1: Western');
  await expect(panel(page, 2)).toHaveAccessibleName('View 2: Combination');
  await expectDrawn(page, panel(page, 1));
  await expectDrawn(page, panel(page, 2));

  // One step moves both; on the purl row the two styles wrap differently.
  await page.getByRole('slider', { name: 'Position in the knitting' }).fill('11');
  await expect(statusOf(panel(page, 1))).toContainText('purl, wrap counter-clockwise');
  await expect(statusOf(panel(page, 2))).toContainText('purl, wrap clockwise');

  await compare.click();
  await expect(panel(page, 2)).toHaveCount(0);
  await expect(panel(page)).toHaveAccessibleName('View: Western');
});

test('linked cameras move together, unlinked ones do not', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Compare styles' }).click();
  const first = canvasOf(panel(page, 1));
  const second = canvasOf(panel(page, 2));
  await expectDrawn(page, panel(page, 1));
  await expectDrawn(page, panel(page, 2));
  const firstBefore = await settledPixels(first);
  const secondBefore = await settledPixels(second);

  await drag(page, first, 90, 30);
  await waitForNewPixels(first, firstBefore);
  await waitForNewPixels(second, secondBefore);
  await expectState(page, (state) => state.view.camera, 'free');
  await expect.poll(() => sameCameras(page)).toBe(true);

  await page.getByRole('checkbox', { name: 'Move both cameras together' }).uncheck();
  await expectState(page, (state) => state.view.linkCameras, false);
  const firstLinked = await settledPixels(first);
  const secondLinked = await settledPixels(second);

  await drag(page, first, -60, 50);
  await waitForNewPixels(first, firstLinked);
  await expect.poll(() => sameCameras(page)).toBe(false);
  expect(await settledPixels(second)).toBe(secondLinked);
});

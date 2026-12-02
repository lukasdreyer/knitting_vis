import { expect, test } from '@playwright/test';

import { diagramOf, openApp, panel, statusOf } from './support/app';

test('another style changes status and cross-section for the same stitch', async ({ page }) => {
  await openApp(page);
  const view = panel(page);
  const style = page.getByRole('combobox', { name: 'Style', exact: true });
  await expect(statusOf(view)).toContainText(
    'Row 3, stitch 3: knit, wrap counter-clockwise → new loop: leading leg in front',
  );
  await expect(diagramOf(view)).toHaveAccessibleName(
    /Western mount: the leading leg is in front of the needle\./,
  );

  await style.selectOption({ label: 'Eastern (uncrossed)' });
  await expect(view).toHaveAccessibleName('View: Eastern (uncrossed)');
  await expect(statusOf(view)).toContainText(
    'Row 3, stitch 3: knit, wrap clockwise → new loop: leading leg behind',
  );
  await expect(diagramOf(view)).toHaveAccessibleName(
    /Eastern mount: the leading leg is behind the needle\./,
  );
});

test('a custom style: a clockwise purl with a front entry twists the next row', async ({
  page,
}) => {
  await openApp(page);
  const view = panel(page);
  await page
    .getByRole('combobox', { name: 'Style', exact: true })
    .selectOption({ label: 'Custom…' });
  await page
    .getByRole('group', { name: /^Purl: how the yarn goes round/ })
    .getByRole('radio', { name: 'Clockwise', exact: true })
    .check();

  // Row 3 knits through the front of loops that the purl row wrapped clockwise.
  await expect(view).toHaveAccessibleName('View: Custom…');
  await expect(statusOf(view)).toContainText('its trailing leg: the old loop is twisted');
  await expect(view.getByText(/^Twisted: 3 of 19 worked loops/)).toBeVisible();
  await expect(page).toHaveURL(/#v1=pufafc-w_/);
});

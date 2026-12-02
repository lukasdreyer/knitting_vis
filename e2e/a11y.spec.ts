import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { activate, expectDrawn, openApp, panel } from './support/app';

// Runs on the desktop and on the phone project.

/** Rule ids and targets of everything axe-core finds on the page. */
async function violations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations.flatMap((violation) =>
    violation.nodes.map((node) => `${violation.id}: ${node.target.join(' ')}`),
  );
}

for (const theme of ['light', 'dark'] as const) {
  test(`default view, ${theme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await openApp(page);
    await expectDrawn(page, panel(page));
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    expect(await violations(page)).toEqual([]);
  });
}

test('compare view with a custom style and a note', async ({ page }) => {
  // Two panels, the custom toggles, the "usual needle" button and a warning note.
  await openApp(page, '#v1=pufafc-w_pwx-w_fr1_mf_n8_i27_y1.1_d2_t1_a0_ht_ea_g0_l1_cq');
  await expectDrawn(page, panel(page, 2));
  await expect(page.getByText(/drawn overlapping|do not fit together/).first()).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

for (const theme of ['light', 'dark'] as const) {
  test(`lesson open, ${theme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    // A step with two views and a part of the page pointed out.
    await openApp(page, '#lesson=mount&step=3');
    await expect(page.getByRole('region', { name: /^Lesson 1 of 6/ })).toBeVisible();
    await expectDrawn(page, panel(page, 2));
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    expect(await violations(page)).toEqual([]);
  });
}

test('lesson with a note and the settings pointed out', async ({ page, isMobile }) => {
  await openApp(page, '#lesson=yarn&step=3');
  await expect(page.getByText(/do not fit together/)).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await activate(page, page.getByRole('button', { name: 'Next step' }));
  await expect(page.getByText('Look at the settings.')).toBeVisible();
  if (isMobile) {
    await activate(page, page.getByRole('button', { name: 'Settings', exact: true }));
    await expect(page.getByRole('slider', { name: 'Tension' })).toBeVisible();
  }
  expect(await violations(page)).toEqual([]);
});

test('settings sheet open on the phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the sheet exists only on narrow screens');
  await openApp(page);
  await activate(page, page.getByRole('button', { name: 'Settings', exact: true }));
  await expect(page.getByRole('combobox', { name: 'Style', exact: true })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

import { expect, test } from '@playwright/test';

import { canvasOf, expectDrawn, openApp, panel } from '../support/app';

// Visual regression of the 3D view inside the app: default and compare on the desktop
// project, default on the phone project. Rules in docs/plans/07-testing.md: the canvas, not
// the page, so that fonts do not matter. Like the renderer baselines, these were made with
// software WebGL (SwiftShader), which the Playwright configuration always uses.

test('default view', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop baseline');
  await openApp(page, '#v1=pw-w_fst_mf_n8_i19_y0.9_d4_t0.5_a1_hl_el_g0_l1_cq');
  await expectDrawn(page, panel(page));
  await expect(canvasOf(panel(page))).toHaveScreenshot('app-default.png');
});

test('compare view: Combination beside Western, mounts coloured', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop baseline');
  await openApp(page, '#v1=pw-w_pc-w_fst_mf_n8_i19_y0.9_d4_t0.5_a1_hm_el_g0_l1_cq');
  await expectDrawn(page, panel(page, 1));
  await expectDrawn(page, panel(page, 2));
  await expect(canvasOf(panel(page, 2))).toHaveScreenshot('app-compare.png');
});

test('phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone baseline');
  await openApp(page, '#v1=pw-w_fst_mf_n8_i19_y0.9_d4_t0.5_a1_hl_el_g0_l1_cq');
  await expectDrawn(page, panel(page));
  await expect(canvasOf(panel(page))).toHaveScreenshot('app-mobile.png');
});

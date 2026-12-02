import { expect, test } from '@playwright/test';

// Visual regression of the renderer: each camera preset × two teaching scenarios with the
// leading legs highlighted, light theme. Rules in docs/plans/07-testing.md.
// The baselines were made with software WebGL (SwiftShader), which is what the Playwright
// configuration always uses, so they do not depend on a GPU.

const PRESETS = ['front', 'top', 'needleAxis', 'threeQuarter'] as const;
const SCENARIOS = [
  // Western stocking stitch in the middle of a purl row: nothing twisted.
  { name: 'western', query: 'scenario=westernFlatStockinette&steps=28' },
  // Eastern purl with a Western knit, in the middle of a knit row: every other row twisted.
  { name: 'twisted', query: 'scenario=easternPurlWesternKnitFlatStockinette&steps=36' },
] as const;

for (const scenario of SCENARIOS) {
  for (const preset of PRESETS) {
    test(`${scenario.name}, ${preset}`, async ({ page }) => {
      await page.goto(
        `/e2e/fixtures/render.html?${scenario.query}&preset=${preset}&highlight=leadingLeg`,
      );
      await page.waitForFunction(() => window.renderFixture !== undefined);
      await page.evaluate(() => window.renderFixture!.settled());
      await expect(page.locator('#view canvas')).toHaveScreenshot(`${scenario.name}-${preset}.png`);
    });
  }
}

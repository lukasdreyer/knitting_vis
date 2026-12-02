import { expect, test } from '@playwright/test';

import { DEFAULT_STATE } from '../src/app/state';
import { decodeState } from '../src/app/url';
import { canvasOf, diagramOf, expectDrawn, openApp, panel, stateOf, statusOf } from './support/app';

// The acceptance walk of docs/plans/06-ui-app.md: from a cold load pick Combination, step
// through two rows, watch the mount change on the purl row, compare with Western, and copy
// a link that shows exactly this view in a new tab.
test('Combination, two rows, compare with Western, share the link', async ({
  page,
  context,
  browser,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openApp(page);
  const forward = page.getByRole('button', { name: 'One stitch forward' });

  await page
    .getByRole('combobox', { name: 'Style', exact: true })
    .selectOption({ label: 'Combination' });
  await page.getByRole('button', { name: 'Back to the cast-on' }).click();
  const view = panel(page);
  await expect(statusOf(view)).toContainText('Cast-on: 8 loops');

  // Row 1, knit: counter-clockwise wraps, leading legs in front.
  for (let stitch = 1; stitch <= 8; stitch++) {
    await forward.click();
    await expect(statusOf(view)).toContainText(
      `Row 1, stitch ${String(stitch)}: knit, wrap counter-clockwise → new loop: leading leg in front`,
    );
  }
  await expect(diagramOf(view)).toHaveAccessibleName(/Western mount: the leading leg is in front/);

  // Row 2, purl: clockwise wraps, leading legs behind. The loop that is worked next still
  // comes from the knit row, so the cross-section changes when row 3 begins.
  for (let stitch = 1; stitch <= 8; stitch++) {
    await forward.click();
    await expect(statusOf(view)).toContainText(
      `Row 2, stitch ${String(stitch)}: purl, wrap clockwise → new loop: leading leg behind`,
    );
  }
  await expect(diagramOf(view)).toHaveAccessibleName(/Eastern mount: the leading leg is behind/);
  await expect(statusOf(view)).toContainText(
    'It will be knitted through the back leg and stay open.',
  );

  await page.getByRole('button', { name: 'Compare styles' }).click();
  await expect(panel(page, 2)).toHaveAccessibleName('View 2: Western');
  await expect(statusOf(panel(page, 2))).toContainText(
    'Row 2, stitch 8: purl, wrap counter-clockwise → new loop: leading leg in front',
  );
  await expectDrawn(page, panel(page, 2));

  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByText(/^Link copied/)).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(page.url());
  expect(link).toMatch(/#v1=pc-w_pw-w_fst_mf_n8_i16_/);

  // A friend opens the link: a new browser context, nothing shared with this one.
  const other = await browser.newContext({ viewport: page.viewportSize() });
  const friend = await other.newPage();
  await friend.goto(link);
  for (const n of [1, 2]) {
    const mine = panel(page, n);
    const theirs = panel(friend, n);
    await expect(theirs).toHaveAccessibleName((await mine.getAttribute('aria-label'))!);
    await expect(statusOf(theirs)).toHaveText(await statusOf(mine).innerText(), {
      useInnerText: true,
    });
    await expect(diagramOf(theirs).locator('desc')).toHaveText(
      (await diagramOf(mine).locator('desc').textContent())!,
    );
    await expectDrawn(friend, theirs);
  }
  expect(stateOf(friend)).toEqual(stateOf(page));
  expect(stateOf(friend)).toEqual(decodeState(new URL(link).hash, DEFAULT_STATE));
  expect(stateOf(friend)).toMatchObject({ stepIndex: 16, panels: [{}, {}] });
  await other.close();
});

test('a link with a turned camera restores the camera', async ({ page, browser }) => {
  await openApp(page);
  const canvas = canvasOf(panel(page));
  await expectDrawn(page, panel(page));
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2 + 20, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => stateOf(page).view.camera).toBe('free');
  await expect.poll(() => stateOf(page).view.freeCameras.length).toBe(1);
  // No camera button is pressed any more.
  await expect(page.getByRole('button', { name: 'Angled' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );

  const other = await browser.newContext({ viewport: page.viewportSize() });
  const friend = await other.newPage();
  await friend.goto(page.url());
  await expectDrawn(friend, panel(friend));
  // Opening the link does not change it: the camera is taken over as it is.
  expect(stateOf(friend).view).toEqual(stateOf(page).view);
  await expect(friend.getByRole('button', { name: 'Angled' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await other.close();
});

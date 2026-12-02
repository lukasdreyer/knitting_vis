import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { DICTIONARIES } from '../src/app/i18n';
import { LESSONS, lessonState } from '../src/app/lessons';
import { DEFAULT_STATE } from '../src/app/state';
import { expectDrawn, expectState, openApp, panel, stateOf, statusOf } from './support/app';

const { en } = DICTIONARIES;

/** The card of the lesson that is open. */
const card = (page: Page): Locator => page.getByRole('region', { name: /^Lesson \d of \d:/ });
const lessonList = (page: Page): Locator => page.getByRole('combobox', { name: 'Lesson' });

test('every lesson can be clicked through from its first to its last step', async ({ page }) => {
  // 22 steps, each with one or two 3D views drawn by software WebGL.
  test.slow();
  const problems = await openApp(page);
  await expect(card(page)).toBeHidden();
  await lessonList(page).selectOption({ label: '1. What is a mount?' });

  for (const [n, lesson] of LESSONS.entries()) {
    for (const [index, step] of lesson.steps.entries()) {
      const heading = `Lesson ${String(n + 1)} of ${String(LESSONS.length)}: ${en[lesson.titleKey]}`;
      await expect(card(page).getByRole('heading', { level: 2 })).toHaveText(heading);
      await expect(card(page)).toContainText(
        `Step ${String(index + 1)} of ${String(lesson.steps.length)}`,
      );
      await expect(card(page)).toContainText(en[step.textKey]);
      // The page shows the state of the step: the address, and as many views as the step has.
      const expected = lessonState({ id: lesson.id, step: index }, DEFAULT_STATE);
      await expect(page).toHaveURL(new RegExp(`#lesson=${lesson.id}&step=${String(index + 1)}$`));
      expect(stateOf(page)).toEqual(expected);
      await expect(page.getByRole('region', { name: /^View( \d)?:/ })).toHaveCount(
        expected.panels.length,
      );
      await expect(lessonList(page)).toHaveValue(lesson.id);

      const last = index === lesson.steps.length - 1;
      const next = page.getByRole('button', { name: last ? 'Next lesson' : 'Next step' });
      if (last && n === LESSONS.length - 1) {
        await expect(page.getByRole('button', { name: 'Next step' })).toBeDisabled();
      } else {
        await next.click();
      }
    }
    // The picture of the last step of each lesson is really drawn.
    if (n < LESSONS.length - 1) await expectDrawn(page, panel(page));
  }
  await expectDrawn(page, panel(page));
  expect(problems).toEqual([]);
});

test('a link to a middle step opens that step', async ({ page }) => {
  const problems = await openApp(page, '#lesson=twist&step=3');
  await expect(card(page).getByRole('heading')).toHaveText(
    'Lesson 3 of 6: Why did my stitches twist?',
  );
  await expect(card(page)).toContainText('Step 3 of 4');
  await expect(card(page)).toContainText(en['lesson.twist.s3']);
  // What the text says is what the view shows: rows 2 and 4 of 8 stitches are twisted.
  await expect(panel(page)).toContainText('Twisted: 16 of 40 worked loops');
  await expect(statusOf(panel(page))).toContainText('Row 5, stitch 8: knit');
  await expectDrawn(page, panel(page));
  expect(stateOf(page)).toEqual(lessonState({ id: 'twist', step: 2 }, DEFAULT_STATE));

  // The link survives a reload, and the steps around it are one click away.
  await page.reload();
  await expect(card(page)).toContainText('Step 3 of 4');
  await page.getByRole('button', { name: 'Previous step' }).click();
  await expect(card(page)).toContainText(en['lesson.twist.s2']);
  await expect(page).toHaveURL(/#lesson=twist&step=2$/);
  expect(problems).toEqual([]);
});

test('lesson links that do not exist open the app without a fuss', async ({ page }) => {
  const problems = await openApp(page, '#lesson=nonsense&step=2');
  await expect(card(page)).toBeHidden();
  await expect(statusOf(panel(page))).toContainText('Row 3, stitch 3: knit');

  // A step beyond the lesson gives its last step.
  await page.goto('/#lesson=wrap&step=77');
  await page.reload();
  await expect(card(page)).toContainText('Step 3 of 3');
  await expect(card(page)).toContainText(en['lesson.wrap.s3']);
  await page.getByRole('button', { name: 'Previous step' }).click();
  await expect(page).toHaveURL(/#lesson=wrap&step=2$/);
  expect(problems).toEqual([]);
});

test('a view changed inside a lesson is shared with the lesson, and can be reset', async ({
  page,
  context,
  browser,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openApp(page, '#lesson=twist&step=2');
  const reset = page.getByRole('button', { name: 'Show this step again' });
  await expect(reset).toBeDisabled();

  // The text of this step asks the user to step on.
  const forward = page.getByRole('button', { name: 'One stitch forward' });
  await forward.click();
  await forward.click();
  await expect(panel(page)).toContainText('Twisted: 3 of 19 worked loops');
  await expectState(page, (state) => [state.lesson, state.stepIndex], [
    { id: 'twist', step: 1 },
    19,
  ]);
  await expect(page).toHaveURL(/#lesson=twist&step=2&v1=.*_i19_/);

  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByText(/^Link copied/)).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(page.url());

  const other = await browser.newContext({ viewport: page.viewportSize() });
  const friend = await other.newPage();
  await friend.goto(link);
  await expect(card(friend)).toContainText(en['lesson.twist.s2']);
  await expect(panel(friend)).toContainText('Twisted: 3 of 19 worked loops');
  expect(stateOf(friend)).toEqual(stateOf(page));
  await other.close();

  await expect(reset).toBeEnabled();
  await reset.click();
  await expect(panel(page)).toContainText('Twisted: 1 of 17 worked loops');
  await expect(page).toHaveURL(/#lesson=twist&step=2$/);
});

test('leaving a lesson keeps the view as a sandbox', async ({ page }) => {
  await openApp(page, '#lesson=round&step=3');
  const summary = await panel(page).locator('.panel__summary').innerText();
  expect(summary).toContain('Twisted: 13 of 35 worked loops');

  await page.getByRole('button', { name: 'Leave lesson' }).click();
  await expect(card(page)).toBeHidden();
  await expect(lessonList(page)).toBeFocused();
  await expect(lessonList(page)).toHaveValue('');
  await expect(panel(page)).toContainText(summary);
  await expect(page).toHaveURL(/#v1=pulafc-w_fr1_mr_n8_i35_/);
  expect(stateOf(page)).toEqual({
    ...lessonState({ id: 'round', step: 2 }, DEFAULT_STATE),
    lesson: null,
  });

  // The stepper and the settings work on from there.
  await page.getByRole('button', { name: 'One stitch forward' }).click();
  await expect(statusOf(panel(page))).toContainText('Round 5, stitch 4');
});

test('the lessons can be used with the keyboard alone', async ({ page }) => {
  await openApp(page);
  await lessonList(page).focus();
  await lessonList(page).selectOption('wrap');
  await expect(card(page)).toContainText('Step 1 of 3');

  const next = page.getByRole('button', { name: 'Next step' });
  await next.focus();
  await page.keyboard.press('Enter');
  await expect(card(page)).toContainText('Step 2 of 3');
  // The focus stays on the button, so the next step is one more key press away,
  await expect(next).toBeFocused();
  // and the space bar presses the button instead of starting the playback.
  await page.keyboard.press('Space');
  await expect(card(page)).toContainText('Step 3 of 3');
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  // The step text is announced by screen readers.
  await expect(card(page).locator('[aria-live=polite]')).toContainText(en['lesson.wrap.s3']);
});

test('the lessons are in German too', async ({ page }) => {
  await openApp(page, '#lesson=fabric&step=1');
  await page.getByRole('combobox', { name: 'Language' }).selectOption({ label: 'Deutsch' });
  const german = page.getByRole('region', {
    name: 'Lektion 4 von 6: Drei Wege zum selben Gestrick',
  });
  await expect(german).toContainText('Schritt 1 von 3');
  await expect(german).toContainText(DICTIONARIES.de['lesson.fabric.s1']);
  await page.getByRole('button', { name: 'Nächster Schritt' }).click();
  await expect(german).toContainText(DICTIONARIES.de['lesson.fabric.s2']);
  await expect(page.getByRole('combobox', { name: 'Lektion' })).toHaveValue('fabric');
  for (const text of await page
    .getByRole('combobox', { name: 'Lektion' })
    .locator('option')
    .allInnerTexts()) {
    expect(text).not.toMatch(/^[a-z]+\.[a-zA-Z.]+$/);
  }
});

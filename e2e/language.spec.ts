import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { openApp, panel, statusOf } from './support/app';

/** Every text, label and tooltip of the page that looks like a translation key. */
function untranslated(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const texts: string[] = [document.title];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) texts.push(walker.currentNode.textContent ?? '');
    for (const element of document.querySelectorAll('[aria-label], [title], [aria-valuetext]')) {
      for (const name of ['aria-label', 'title', 'aria-valuetext']) {
        texts.push(element.getAttribute(name) ?? '');
      }
    }
    const key = /^[a-z]+\.[a-zA-Z.]+$/;
    return texts
      .flatMap((text) => [text.trim(), ...text.split(/\s+/)])
      .filter((text) => key.test(text));
  });
}

test('German and back: everything is translated', async ({ page }) => {
  await openApp(page);
  expect(await untranslated(page)).toEqual([]);

  await page.getByRole('combobox', { name: 'Language' }).selectOption({ label: 'Deutsch' });
  await expect(page.getByRole('heading', { level: 1, name: 'Stricken in 3D' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(statusOf(panel(page))).toContainText(
    'Reihe 3, Masche 3: rechts gestrickt, Faden gegen den Uhrzeigersinn gewickelt',
  );
  await expect(
    page.getByRole('img', { name: /^Querschnitt: westliche Maschenlage/ }),
  ).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Garnstärke' })).toHaveAttribute(
    'aria-valuetext',
    '0,9 mm',
  );
  // All the settings, including the ones a custom style reveals, and the second view.
  await page.getByRole('combobox', { name: 'Strickweise', exact: true }).selectOption('custom');
  await page.getByRole('button', { name: 'Strickweisen vergleichen' }).click();
  await expect(panel(page, 2)).toBeVisible();
  expect(await untranslated(page)).toEqual([]);

  await page.getByRole('combobox', { name: 'Sprache' }).selectOption({ label: 'English' });
  await expect(page.getByRole('heading', { level: 1, name: 'Knitting in 3D' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(await untranslated(page)).toEqual([]);
});

test('the chosen language is remembered; a German browser starts in German', async ({
  page,
  browser,
}) => {
  await openApp(page);
  await page.getByRole('combobox', { name: 'Language' }).selectOption({ label: 'Deutsch' });
  await expect(page.getByRole('heading', { level: 1, name: 'Stricken in 3D' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Stricken in 3D' })).toBeVisible();

  const german = await browser.newContext({ locale: 'de-DE' });
  const fresh = await german.newPage();
  await fresh.goto(page.url().split('#')[0]!);
  await expect(fresh.getByRole('heading', { level: 1, name: 'Stricken in 3D' })).toBeVisible();
  await german.close();
});

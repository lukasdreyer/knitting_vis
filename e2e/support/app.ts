// Helpers for the end-to-end tests of the app. Selectors go by role and accessible name.
// Nothing here waits for a fixed time: software WebGL may take seconds per frame.

import { createHash } from 'node:crypto';

import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { DEFAULT_STATE } from '../../src/app/state';
import type { AppState } from '../../src/app/state';
import { decodeState } from '../../src/app/url';

/** Opens the app and collects everything the browser complains about. */
export async function openApp(page: Page, hash = ''): Promise<string[]> {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(`/${hash}`);
  await expect(statusOf(panel(page)).first()).toContainText(/\S/);
  return problems;
}

/** A view: the only one, or number `n` of the compare view. */
export function panel(page: Page, n?: number): Locator {
  return page.getByRole('region', {
    name: n === undefined ? /^(View|Ansicht)( 1)?:/ : new RegExp(`^(View|Ansicht) ${String(n)}:`),
  });
}

/** The status lines of a view (the live region). */
export function statusOf(view: Locator): Locator {
  return view.getByRole('status');
}

/** The 3D view of a panel. */
export function canvasOf(view: Locator): Locator {
  return view.getByRole('img', { name: /^(3D view|3D-Ansicht)/ });
}

/** The cross-section diagram of a panel; its accessible name is title plus description. */
export function diagramOf(view: Locator): Locator {
  return view.getByRole('img', { name: /^(Cross-section|Querschnitt)/ });
}

/** Clicks, or taps on a touch device. */
export async function activate(page: Page, target: Locator): Promise<void> {
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  if (touch) await target.tap();
  else await target.click();
}

/** A fingerprint of what an element looks like right now. */
export async function pixelHash(target: Locator): Promise<string> {
  return createHash('sha1')
    .update(await target.screenshot())
    .digest('hex');
}

/** Waits until the element looks different from `before` and returns the new fingerprint. */
export async function waitForNewPixels(target: Locator, before: string): Promise<string> {
  let current = before;
  await expect
    .poll(
      async () => {
        current = await pixelHash(target);
        return current;
      },
      { message: 'the picture should change' },
    )
    .not.toBe(before);
  return current;
}

/** Waits until two screenshots in a row are the same (drawing has caught up). */
export async function settledPixels(target: Locator): Promise<string> {
  let previous = '';
  let current = await pixelHash(target);
  await expect
    .poll(
      async () => {
        previous = current;
        current = await pixelHash(target);
        return current === previous;
      },
      { message: 'the picture should come to rest', intervals: [300, 500, 1000] },
    )
    .toBe(true);
  return current;
}

/** Number of distinct colours in a screenshot of the element, sampled on a coarse grid. */
export async function distinctColours(page: Page, target: Locator): Promise<number> {
  const png = (await target.screenshot()).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const copy = document.createElement('canvas');
    copy.width = 80;
    copy.height = 60;
    const context = copy.getContext('2d')!;
    context.drawImage(image, 0, 0, copy.width, copy.height);
    const pixels = context.getImageData(0, 0, copy.width, copy.height).data;
    const colours = new Set<number>();
    for (let i = 0; i < pixels.length; i += 4) {
      colours.add((pixels[i]! << 16) | (pixels[i + 1]! << 8) | pixels[i + 2]!);
    }
    return colours.size;
  }, png);
}

/** Waits until the 3D view of a panel shows shaded yarn and needles, not a flat colour. */
export async function expectDrawn(page: Page, view: Locator): Promise<void> {
  await expect
    .poll(() => distinctColours(page, canvasOf(view)), { message: 'the 3D view should be drawn' })
    .toBeGreaterThan(50);
}

/** The state the address bar stands for. */
export function stateOf(page: Page): AppState {
  return decodeState(new URL(page.url()).hash, DEFAULT_STATE);
}

/** Waits until the address bar has caught up with a condition on the state. */
export async function expectState(
  page: Page,
  check: (state: AppState) => unknown,
  expected: unknown,
): Promise<void> {
  await expect.poll(() => check(stateOf(page))).toEqual(expected);
}

// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { initialState, mountApp } from './app';
import type { App } from './app';
import { lessonState } from './lessons';
import { DEFAULT_STATE } from './state';
import { button, choose, control, press, texts } from './testing/dom';
import { createFakeRenderers } from './testing/fakeRenderer';
import { decodeState, encodeState } from './url';

let app: App | null = null;
const frames: (() => void)[] = [];
const flush = (): void => {
  while (frames.length > 0) frames.shift()!();
};

function start(hash = ''): { app: App; root: HTMLElement } {
  window.location.hash = hash;
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  app = mountApp(root, {
    createRenderer: createFakeRenderers().create,
    urlDelayMs: 100,
    requestFrame: (callback) => void frames.push(callback),
  });
  return { app, root };
}

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  frames.length = 0;
});

afterEach(() => {
  app?.dispose();
  app = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('mountApp', () => {
  it('builds the page: header, views, stepper, settings', () => {
    const { root } = start();
    expect(texts(root, 'h1')).toEqual(['Knitting in 3D']);
    expect(root.querySelector('main .panel')).not.toBeNull();
    expect(root.querySelector('main #stepper')).not.toBeNull();
    expect(root.querySelector('aside')).not.toBeNull();
    expect(root.querySelector<HTMLAnchorElement>('a.skip-link')!.getAttribute('href')).toBe(
      '#stepper',
    );
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(document.title).toMatch(/^Knitting in 3D/);
  });

  it('starts from the link in the address bar', () => {
    const { app: started, root } = start('#v1=pc-w_fga_mr_n6_i7_hm');
    expect(started.store.get()).toMatchObject({
      pattern: 'garter',
      mode: 'round',
      stitches: 6,
      stepIndex: 7,
    });
    expect(texts(root, '.panel__title')).toEqual(['Combination']);
    expect(texts(root, '.status__main')[0]).toMatch(/^Round 2, stitch 1: purl/);
  });

  it('starts with the defaults when the link is garbage', () => {
    const { app: started } = start('#v1=%%%_p_??');
    expect(started.store.get()).toEqual(DEFAULT_STATE);
  });

  it('writes changes to the address bar after a moment, without adding history entries', () => {
    const { app: started, root } = start();
    const entries = window.history.length;
    button(root, 'One stitch forward').click();
    button(root, 'One stitch forward').click();
    expect(window.location.hash).toBe('');
    vi.advanceTimersByTime(100);
    expect(window.location.hash).toBe(`#${encodeState(started.store.get())}`);
    expect(window.location.hash).toContain('_i21_');
    expect(window.history.length).toBe(entries);
  });

  it('does not write the address for language or playback', () => {
    const { root } = start();
    choose(control(root, 'Language'), 'de');
    vi.advanceTimersByTime(1000);
    expect(window.location.hash).toBe('');
  });

  it('follows a link pasted into the address bar, keeping the language', () => {
    const { app: started, root } = start();
    choose(control(root, 'Language'), 'de');
    window.location.hash = '#v1=pe-e_i3';
    window.dispatchEvent(new Event('hashchange'));
    flush();
    expect(started.store.get()).toMatchObject({ stepIndex: 3, locale: 'de' });
    expect(texts(root, '.panel__title')).toEqual(['Östlich (unverkreuzt)']);
    // The app then writes the full address; its own address does not make it decode again.
    vi.advanceTimersByTime(100);
    expect(window.location.hash).toBe(`#${encodeState(started.store.get())}`);
    const state = started.store.get();
    window.dispatchEvent(new Event('hashchange'));
    expect(started.store.get()).toBe(state);
  });

  it('copy link writes the address first and then puts it on the clipboard', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.spyOn(window.navigator, 'clipboard', 'get').mockReturnValue({
      writeText,
    } as unknown as Clipboard);
    const { app: started, root } = start();
    button(root, 'One stitch back').click();
    button(root, 'Copy link').click();
    await vi.advanceTimersByTimeAsync(0);
    expect(writeText).toHaveBeenCalledExactlyOnceWith(window.location.href);
    expect(decodeState(window.location.hash, DEFAULT_STATE)).toEqual(started.store.get());
    expect(texts(root, '[role=status]').join(' ')).toMatch(/Link copied/);
  });

  it('says so when there is no clipboard', async () => {
    vi.spyOn(window.navigator, 'clipboard', 'get').mockReturnValue(
      undefined as unknown as Clipboard,
    );
    const { root } = start();
    button(root, 'Copy link').click();
    await vi.advanceTimersByTimeAsync(0);
    expect(texts(root, '[role=status]').join(' ')).toMatch(/Could not copy/);
  });

  it('remembers the language and uses it on the next visit', () => {
    const { root } = start();
    choose(control(root, 'Language'), 'de');
    expect(document.documentElement.lang).toBe('de');
    expect(document.title).toMatch(/^Stricken in 3D/);
    app?.dispose();
    const second = start();
    expect(second.app.store.get().locale).toBe('de');
    expect(texts(second.root, 'h1')).toEqual(['Stricken in 3D']);
  });

  it('takes the language from the browser on the first visit', () => {
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('de-CH');
    expect(initialState(window).locale).toBe('de');
  });

  it('applies the chosen theme to the page', () => {
    const { root } = start();
    choose(control(root, 'Theme'), 'dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  it('follows the system theme while the choice is "as the system"', () => {
    const listeners: (() => void)[] = [];
    const query = {
      matches: true,
      addEventListener: (_type: string, listener: () => void) => void listeners.push(listener),
      removeEventListener: (_type: string, listener: () => void) =>
        void listeners.splice(listeners.indexOf(listener), 1),
    };
    vi.spyOn(window, 'matchMedia').mockReturnValue(query as unknown as MediaQueryList);
    const { root } = start();
    expect(document.documentElement.dataset['theme']).toBe('dark');
    query.matches = false;
    listeners[0]!();
    flush();
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(root.querySelector('svg rect')!.getAttribute('fill')).toBe('#f7f5f0');
    app?.dispose();
    app = null;
    expect(listeners).toHaveLength(0);
  });

  it('keys and playing work on the whole page', () => {
    const { app: started } = start();
    press('ArrowRight');
    expect(started.store.get().stepIndex).toBe(20);
    press(' ');
    vi.advanceTimersByTime(1000);
    expect(started.store.get()).toMatchObject({ stepIndex: 21, playing: true });
  });

  it('a lesson link opens that step of the lesson', () => {
    const { app: started, root } = start('#lesson=twist&step=3');
    expect(started.store.get()).toEqual(lessonState({ id: 'twist', step: 2 }, DEFAULT_STATE));
    expect(texts(root, '.lesson h2')).toEqual(['Lesson 3 of 6: Why did my stitches twist?']);
    expect(texts(root, '.lesson__count')).toEqual(['Step 3 of 4']);
    expect(texts(root, '.panel__summary')[0]).toMatch(/^Twisted: 16 of 40 worked loops/);
    // The card comes before the views it talks about.
    const main = root.querySelector('main')!;
    expect([...main.children].map((child) => child.className)).toEqual([
      'lesson',
      'views',
      'stepper',
    ]);
  });

  it('a lesson link that does not exist opens the app as usual', () => {
    const { app: started, root } = start('#lesson=nope&step=3');
    expect(started.store.get()).toEqual(DEFAULT_STATE);
    expect(texts(root, '.lesson h2')).toEqual([]);
  });

  it('the address follows the lesson: short for a step, with the view once it is changed', () => {
    const { app: started, root } = start();
    choose(control(root, 'Lesson'), 'wrap');
    button(root, 'Next step').click();
    vi.advanceTimersByTime(100);
    expect(window.location.hash).toBe('#lesson=wrap&step=2');

    button(root, 'One stitch forward').click();
    vi.advanceTimersByTime(100);
    expect(window.location.hash).toMatch(/^#lesson=wrap&step=2&v1=pw-w_pufafc-w_.*_i10_/);
    expect(decodeState(window.location.hash, DEFAULT_STATE)).toEqual(started.store.get());

    button(root, 'Leave lesson').click();
    vi.advanceTimersByTime(100);
    expect(window.location.hash).toMatch(/^#v1=pw-w_pufafc-w_.*_i10_/);
    expect(started.store.get().stepIndex).toBe(10);
  });

  it('a pasted lesson link opens the lesson, a pasted view link closes it', () => {
    const { app: started, root } = start();
    window.location.hash = '#lesson=round&step=2';
    window.dispatchEvent(new Event('hashchange'));
    flush();
    expect(started.store.get().lesson).toEqual({ id: 'round', step: 1 });
    expect(texts(root, '.lesson__count')).toEqual(['Step 2 of 4']);
    expect(root.querySelector('.app')!.hasAttribute('data-lesson-focus')).toBe(false);

    window.location.hash = '#v1=pe-e_i3';
    window.dispatchEvent(new Event('hashchange'));
    flush();
    expect(started.store.get()).toMatchObject({ lesson: null, stepIndex: 3 });
    expect(texts(root, '.lesson h2')).toEqual([]);
  });

  it('dispose removes the page and stops everything', () => {
    const { app: started, root } = start();
    button(root, 'One stitch forward').click();
    started.dispose();
    app = null;
    expect(root.children).toHaveLength(0);
    vi.advanceTimersByTime(1000);
    expect(window.location.hash).toBe('');
    press('ArrowRight');
    expect(started.store.get().stepIndex).toBe(20);
    expect(vi.getTimerCount()).toBe(0);
  });
});

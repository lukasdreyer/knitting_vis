// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { STYLES } from '../../core';
import { DEFAULT_STATE } from '../state';
import type { AppState } from '../state';
import { button, choose, control, setup, texts } from '../testing/dom';
import { POSE } from '../testing/fakeRenderer';
import { mountHeader, toggleCompare } from './header';

function mount(state: Partial<AppState> = {}, copyLink = () => Promise.resolve(true)) {
  const context = setup(state);
  const dispose = mountHeader(context.container, context, { copyLink, noticeMs: 1000 });
  return { ...context, dispose, root: context.container };
}

afterEach(() => vi.useRealTimers());

describe('header', () => {
  it('shows the title', () => {
    const { root } = mount();
    expect(texts(root, 'h1')).toEqual(['Knitting in 3D']);
  });

  it('compare adds a second view with another style, and removes it again', () => {
    const { root, store } = mount();
    const compare = button(root, 'Compare styles');
    expect(compare.getAttribute('aria-pressed')).toBe('false');
    compare.click();
    expect(store.get().panels).toEqual([
      { style: STYLES.western, castOnMount: 'western' },
      { style: STYLES.combination, castOnMount: 'western' },
    ]);
    expect(compare.getAttribute('aria-pressed')).toBe('true');
    compare.click();
    expect(store.get().panels).toEqual([{ style: STYLES.western, castOnMount: 'western' }]);
  });

  it('a free camera is shared with the new view and dropped with it', () => {
    const { store } = setup({
      view: { ...DEFAULT_STATE.view, camera: 'free', freeCameras: [POSE] },
    });
    toggleCompare(store);
    expect(store.get().view.freeCameras).toEqual([POSE, POSE]);
    toggleCompare(store);
    expect(store.get().view.freeCameras).toEqual([POSE]);
  });

  it('copy link says that the link was copied, for a while', async () => {
    vi.useFakeTimers();
    const copyLink = vi.fn(() => Promise.resolve(true));
    const { root } = mount({}, copyLink);
    button(root, 'Copy link').click();
    await vi.advanceTimersByTimeAsync(0);
    expect(copyLink).toHaveBeenCalledOnce();
    expect(texts(root, '[role=status]')[0]).toMatch(/^Link copied/);
    await vi.advanceTimersByTimeAsync(1000);
    expect(texts(root, '[role=status]')).toEqual(['']);
  });

  it('says so when copying is not possible', async () => {
    const { root, store } = mount({}, () => Promise.resolve(false));
    button(root, 'Copy link').click();
    await Promise.resolve();
    expect(texts(root, '[role=status]')[0]).toMatch(/^Could not copy/);
    // The note follows the language.
    store.set({ locale: 'de' });
    expect(texts(root, '[role=status]')[0]).toMatch(/^Kopieren nicht möglich/);
  });

  it('says so when copying fails', async () => {
    const { root } = mount({}, () => Promise.reject(new Error('denied')));
    button(root, 'Copy link').click();
    await Promise.resolve();
    await Promise.resolve();
    expect(texts(root, '[role=status]')[0]).toMatch(/^Could not copy/);
  });

  it('switches the language', () => {
    const { root, store } = mount();
    const language = control<HTMLSelectElement>(root, 'Language');
    expect(language.value).toBe('en');
    choose(language, 'de');
    expect(store.get().locale).toBe('de');
    expect(texts(root, 'h1')).toEqual(['Stricken in 3D']);
    expect(button(root, 'Link kopieren')).toBeTruthy();
    expect(control<HTMLSelectElement>(root, 'Sprache').value).toBe('de');
  });

  it('removes itself and stops listening when disposed', async () => {
    vi.useFakeTimers();
    const { root, store, dispose } = mount();
    const compare = button(root, 'Compare styles');
    button(root, 'Copy link').click();
    await vi.advanceTimersByTimeAsync(0);
    dispose();
    expect(root.children).toHaveLength(0);
    compare.click();
    expect(store.get().panels).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});

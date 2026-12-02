// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mountKeyboard, startPlayer } from '../player';
import type { Timers } from '../player';
import { maxSteps } from '../state';
import type { AppState } from '../state';
import { button, choose, control, press, setup, slide, texts } from '../testing/dom';
import { mountStepper, stepTo, togglePlaying } from './stepper';

function mount(state: Partial<AppState> = {}) {
  const context = setup(state);
  const dispose = mountStepper(context.container, context);
  return { ...context, dispose, root: context.container };
}

describe('stepper', () => {
  it('shows where the knitting is', () => {
    const { root } = mount({ stepIndex: 19 });
    const scrubber = control<HTMLInputElement>(root, 'Position in the knitting');
    expect(scrubber.value).toBe('19');
    expect(scrubber.max).toBe('80');
    expect(scrubber.getAttribute('aria-valuetext')).toBe('Row 3, stitch 3 of 8');
    expect(texts(root, '.stepper__position')).toEqual(['Row 3, stitch 3 of 8']);
  });

  it('forward, back, first and last move by one stitch or to the ends', () => {
    const { root, store } = mount({ stepIndex: 19 });
    button(root, 'One stitch forward').click();
    expect(store.get().stepIndex).toBe(20);
    button(root, 'One stitch back').click();
    button(root, 'One stitch back').click();
    expect(store.get().stepIndex).toBe(18);
    button(root, 'To the end').click();
    expect(store.get().stepIndex).toBe(80);
    expect(button(root, 'To the end').disabled).toBe(true);
    expect(button(root, 'One stitch forward').disabled).toBe(true);
    button(root, 'Back to the cast-on').click();
    expect(store.get().stepIndex).toBe(0);
    expect(button(root, 'Back to the cast-on').disabled).toBe(true);
    expect(button(root, 'One stitch back').disabled).toBe(true);
    expect(texts(root, '.stepper__position')).toEqual(['Cast-on, nothing knitted yet']);
  });

  it('the scrubber jumps to a stitch', () => {
    const { root, store } = mount();
    slide(control(root, 'Position in the knitting'), 42);
    expect(store.get().stepIndex).toBe(42);
  });

  it('play becomes pause while playing; stepping by hand stops playing', () => {
    const { root, store } = mount({ stepIndex: 5 });
    button(root, 'Play').click();
    expect(store.get().playing).toBe(true);
    expect(button(root, 'Pause').getAttribute('aria-label')).toBe('Pause');
    button(root, 'One stitch forward').click();
    expect(store.get()).toMatchObject({ playing: false, stepIndex: 6 });
    button(root, 'Play').click();
    button(root, 'Pause').click();
    expect(store.get().playing).toBe(false);
  });

  it('play at the end starts again from the cast-on', () => {
    const { root, store } = mount({ stepIndex: 80 });
    button(root, 'Play').click();
    expect(store.get()).toMatchObject({ playing: true, stepIndex: 0 });
  });

  it('sets the speed', () => {
    const { root, store } = mount();
    const speed = control<HTMLSelectElement>(root, 'Stitches per second');
    expect(speed.value).toBe('1');
    choose(speed, '4');
    expect(store.get().speed).toBe(4);
  });

  it('follows the stitch count and the language', () => {
    const { root, store } = mount({ stepIndex: 19 });
    store.set({ stitches: 10, locale: 'de' });
    expect(control<HTMLInputElement>(root, 'Position im Gestrick').max).toBe('100');
    expect(texts(root, '.stepper__position')).toEqual(['Reihe 2, Masche 9 von 10']);
    expect(button(root, 'Eine Masche weiter')).toBeTruthy();
    expect(texts(root, 'option')).toContain('0,5');
  });

  it('removes itself and stops listening when disposed', () => {
    const { root, store, dispose } = mount();
    const forward = button(root, 'One stitch forward');
    dispose();
    expect(root.children).toHaveLength(0);
    forward.click();
    expect(store.get().stepIndex).toBe(19);
  });
});

describe('stepTo and togglePlaying', () => {
  it('stepTo stays within the knitting', () => {
    const { store } = setup();
    stepTo(store, -5);
    expect(store.get().stepIndex).toBe(0);
    stepTo(store, 1000);
    expect(store.get().stepIndex).toBe(maxSteps(8));
  });

  it('togglePlaying switches', () => {
    const { store } = setup();
    togglePlaying(store);
    togglePlaying(store);
    expect(store.get().playing).toBe(false);
  });
});

describe('keyboard', () => {
  it('arrow keys step, Home and End jump, space plays', () => {
    const { store } = setup({ stepIndex: 19 });
    const off = mountKeyboard(document, store);
    expect(press('ArrowRight').defaultPrevented).toBe(true);
    expect(store.get().stepIndex).toBe(20);
    press('ArrowLeft');
    press('ArrowLeft');
    expect(store.get().stepIndex).toBe(18);
    press('End');
    expect(store.get().stepIndex).toBe(80);
    press('Home');
    expect(store.get().stepIndex).toBe(0);
    press(' ');
    expect(store.get().playing).toBe(true);
    press(' ');
    expect(store.get().playing).toBe(false);
    expect(press('a').defaultPrevented).toBe(false);
    off();
    press('ArrowRight');
    expect(store.get().stepIndex).toBe(0);
  });

  it('leaves keys to the control that has the focus', () => {
    const { store, container } = setup({ stepIndex: 19 });
    const off = mountKeyboard(document, store);
    const slider = document.createElement('input');
    const select = document.createElement('select');
    const pushButton = document.createElement('button');
    container.append(slider, select, pushButton);
    expect(press('ArrowRight', slider).defaultPrevented).toBe(false);
    press('ArrowLeft', select);
    press(' ', pushButton);
    expect(store.get()).toMatchObject({ stepIndex: 19, playing: false });
    // Arrow keys do nothing on a button, so there they step.
    press('ArrowRight', pushButton);
    expect(store.get().stepIndex).toBe(20);
    off();
  });

  it('ignores keys pressed together with Ctrl, Alt or Meta', () => {
    const { store } = setup({ stepIndex: 19 });
    const off = mountKeyboard(document, store);
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true }),
    );
    expect(store.get().stepIndex).toBe(19);
    off();
  });
});

describe('player', () => {
  afterEach(() => vi.useRealTimers());

  it('works one stitch per interval while playing and stops at the end', () => {
    vi.useFakeTimers();
    const { store } = setup({ stepIndex: 77, speed: 2 });
    const stop = startPlayer(store);
    vi.advanceTimersByTime(5000);
    expect(store.get().stepIndex).toBe(77);
    store.set({ playing: true });
    vi.advanceTimersByTime(500);
    expect(store.get().stepIndex).toBe(78);
    vi.advanceTimersByTime(1000);
    expect(store.get()).toMatchObject({ stepIndex: 80, playing: false });
    vi.advanceTimersByTime(5000);
    expect(store.get().stepIndex).toBe(80);
    stop();
  });

  it('follows the speed, pauses, and stops for good when disposed', () => {
    const callbacks = new Map<number, { callback: () => void; ms: number }>();
    let next = 0;
    const timers: Timers = {
      setInterval(callback, ms) {
        callbacks.set(++next, { callback, ms });
        return next;
      },
      clearInterval: (handle) => void callbacks.delete(handle as number),
    };
    const { store } = setup({ stepIndex: 0, playing: true, speed: 1 });
    const stop = startPlayer(store, timers);
    expect([...callbacks.values()].map((timer) => timer.ms)).toEqual([1000]);
    store.set({ speed: 4 });
    expect([...callbacks.values()].map((timer) => timer.ms)).toEqual([250]);
    [...callbacks.values()][0]!.callback();
    expect(store.get().stepIndex).toBe(1);
    store.set({ playing: false });
    expect(callbacks.size).toBe(0);
    store.set({ playing: true });
    stop();
    expect(callbacks.size).toBe(0);
  });
});

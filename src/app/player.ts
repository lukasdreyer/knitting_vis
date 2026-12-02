// Playback and the global keys. Both only change `stepIndex` and `playing` in the store.

import { stepTo, togglePlaying } from './components/stepper';
import { maxSteps } from './state';
import type { AppState } from './state';
import type { Store } from './store';

export interface Timers {
  setInterval(callback: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
}

const DEFAULT_TIMERS: Timers = {
  setInterval: (callback, ms) => setInterval(callback, ms),
  clearInterval: (handle) => clearInterval(handle as ReturnType<typeof setInterval>),
};

/**
 * While `playing` is set, works one stitch every `1 / speed` seconds and stops at the end.
 * Playing never starts by itself, so nothing moves unless the user asks for it.
 */
export function startPlayer(store: Store<AppState>, timers: Timers = DEFAULT_TIMERS): () => void {
  let handle: unknown = null;

  const tick = (): void => {
    store.set((state) => {
      const last = maxSteps(state.stitches);
      const stepIndex = Math.min(last, state.stepIndex + 1);
      return { stepIndex, playing: stepIndex < last };
    });
  };
  const sync = (): void => {
    if (handle !== null) timers.clearInterval(handle);
    const { playing, speed } = store.get();
    handle = playing ? timers.setInterval(tick, 1000 / speed) : null;
  };
  sync();
  const unsubscribe = store.subscribe(
    (state) => `${String(state.playing)}|${String(state.speed)}`,
    sync,
  );
  return () => {
    unsubscribe();
    if (handle !== null) timers.clearInterval(handle);
  };
}

/** True when the key belongs to the focused control and must not also step the knitting. */
function usedByControl(target: EventTarget | null, key: string): boolean {
  if (!(target instanceof Element)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return true;
  // Space presses the focused button or link.
  return key === ' ' && (tag === 'BUTTON' || tag === 'A');
}

/** Arrow keys step, Home and End jump, space plays or pauses. */
export function mountKeyboard(target: EventTarget, store: Store<AppState>): () => void {
  const onKeyDown = (event: Event): void => {
    const key = event as KeyboardEvent;
    if (key.altKey || key.ctrlKey || key.metaKey || usedByControl(key.target, key.key)) return;
    const { stepIndex, stitches } = store.get();
    switch (key.key) {
      case 'ArrowRight':
        stepTo(store, stepIndex + 1);
        break;
      case 'ArrowLeft':
        stepTo(store, stepIndex - 1);
        break;
      case 'Home':
        stepTo(store, 0);
        break;
      case 'End':
        stepTo(store, maxSteps(stitches));
        break;
      case ' ':
        togglePlaying(store);
        break;
      default:
        return;
    }
    key.preventDefault();
  };
  target.addEventListener('keydown', onKeyDown);
  return () => target.removeEventListener('keydown', onKeyDown);
}

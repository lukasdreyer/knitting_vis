// Step-through controls: first, back, play/pause, forward, last, a scrubber over all
// stitches and the playback speed. The stepping itself is `stepIndex` in the store; playing
// is driven by `startPlayer` in ../player.ts.

import { h, on, setAttr, setText, setValue, uid } from '../dom';
import { describePosition } from '../describe';
import { formatNumber } from '../i18n';
import { SPEEDS, maxSteps } from '../state';
import type { AppState } from '../state';
import type { Store } from '../store';
import type { Context, Dispose } from './context';
import { buttonField, fieldSet } from './fields';

const ICONS = {
  first: 'M6 5h2v14H6zM20 5v14L9 12z',
  back: 'M17 5v14L6 12z',
  play: 'M7 4v16l13-8z',
  pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  forward: 'M7 5v14l11-7z',
  last: 'M16 5h2v14h-2zM4 5v14l11-7z',
} as const;

/** Moves to another stitch; stepping by hand stops the playback. */
export function stepTo(store: Store<AppState>, index: number): void {
  store.set((state) => ({
    stepIndex: Math.min(maxSteps(state.stitches), Math.max(0, index)),
    playing: false,
  }));
}

/** Starts or stops playing; at the end, playing starts again from the cast-on. */
export function togglePlaying(store: Store<AppState>): void {
  store.set((state) => {
    if (state.playing) return { playing: false };
    const atEnd = state.stepIndex >= maxSteps(state.stitches);
    return atEnd ? { playing: true, stepIndex: 0 } : { playing: true };
  });
}

export function mountStepper(container: HTMLElement, { store, t }: Context): Dispose {
  const atStart = (): boolean => store.get().stepIndex === 0;
  const atEnd = (): boolean => store.get().stepIndex >= maxSteps(store.get().stitches);

  const buttons = [
    buttonField({
      label: () => t('stepper.first'),
      icon: () => ICONS.first,
      class: 'button button--icon',
      disabled: atStart,
      onClick: () => stepTo(store, 0),
    }),
    buttonField({
      label: () => t('stepper.back'),
      icon: () => ICONS.back,
      class: 'button button--icon',
      disabled: atStart,
      onClick: () => stepTo(store, store.get().stepIndex - 1),
    }),
    buttonField({
      label: () => (store.get().playing ? t('stepper.pause') : t('stepper.play')),
      icon: () => (store.get().playing ? ICONS.pause : ICONS.play),
      class: 'button button--icon button--primary',
      onClick: () => togglePlaying(store),
    }),
    buttonField({
      label: () => t('stepper.forward'),
      icon: () => ICONS.forward,
      class: 'button button--icon',
      disabled: atEnd,
      onClick: () => stepTo(store, store.get().stepIndex + 1),
    }),
    buttonField({
      label: () => t('stepper.last'),
      icon: () => ICONS.last,
      class: 'button button--icon',
      disabled: atEnd,
      onClick: () => stepTo(store, maxSteps(store.get().stitches)),
    }),
  ];
  const buttonSet = fieldSet(buttons);

  const scrubberId = uid('scrubber');
  const scrubberLabel = h('label', { class: 'visually-hidden', for: scrubberId });
  const scrubber = h('input', {
    class: 'field__range stepper__scrubber',
    type: 'range',
    id: scrubberId,
    min: 0,
    step: 1,
  });
  const position = h('p', { class: 'stepper__position' });

  const speedId = uid('speed');
  const speedLabel = h('label', { class: 'field__label', for: speedId });
  const speed = h('select', { class: 'field__select', id: speedId });
  const speedOptions = SPEEDS.map((value) => {
    const option = h('option', { value });
    speed.append(option);
    return { option, value };
  });
  const keys = h('p', { class: 'stepper__keys' });

  const root = h(
    'section',
    { class: 'stepper', id: 'stepper' },
    h('div', { class: 'stepper__buttons' }, ...buttons.map((button) => button.element)),
    h(
      'div',
      { class: 'stepper__track' },
      scrubberLabel,
      scrubber,
      h('div', { class: 'stepper__info' }, position, keys),
    ),
    h('div', { class: 'stepper__speed' }, speedLabel, speed),
  );
  container.append(root);

  const offs = [
    on(scrubber, 'input', () => stepTo(store, Number(scrubber.value))),
    on(speed, 'change', () => store.set({ speed: Number(speed.value) })),
  ];

  const render = (): void => {
    const state = store.get();
    setAttr(root, 'aria-label', t('stepper.title'));
    buttonSet.render();
    setText(scrubberLabel, t('stepper.scrubber'));
    setAttr(scrubber, 'max', String(maxSteps(state.stitches)));
    setValue(scrubber, String(state.stepIndex));
    const where = describePosition(state, t);
    setAttr(scrubber, 'aria-valuetext', where);
    setText(position, where);
    setText(speedLabel, t('stepper.speed'));
    for (const { option, value } of speedOptions) {
      setText(option, formatNumber(state.locale, value));
    }
    setValue(speed, String(state.speed));
    setText(keys, t('stepper.keys'));
  };
  render();
  const unsubscribe = store.subscribe((state) => state, render);

  return () => {
    unsubscribe();
    buttonSet.dispose();
    for (const off of offs) off();
    root.remove();
  };
}

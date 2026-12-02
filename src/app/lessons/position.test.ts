import { describe, expect, it } from 'vitest';

import { DEFAULT_STATE } from '../state';
import type { AppState } from '../state';
import { createStore } from '../store';
import {
  LESSONS,
  currentStep,
  leaveLesson,
  lessonById,
  lessonState,
  positionAfter,
  positionBefore,
  showStep,
} from './index';
import type { LessonPosition } from './index';

const first = LESSONS[0]!;
const last = LESSONS.at(-1)!;
const mine: AppState = {
  ...DEFAULT_STATE,
  locale: 'de',
  speed: 4,
  playing: true,
  stepIndex: 3,
  view: { ...DEFAULT_STATE.view, theme: 'dark', seeThroughNeedles: true },
};

describe('lessonState', () => {
  it('is the defaults with the patch of the step, whatever was shown before', () => {
    const state = lessonState({ id: 'wrap', step: 1 }, mine);
    expect(state).toMatchObject({
      lesson: { id: 'wrap', step: 1 },
      stepIndex: 9,
      stitches: 8,
      pattern: 'stockinette',
      mode: 'flat',
    });
    expect(state.panels).toHaveLength(2);
    expect(state.view).toMatchObject({ highlight: 'mount', seeThroughNeedles: false });
  });

  it('keeps what belongs to the user: language, speed, playback and theme', () => {
    const state = lessonState({ id: 'wrap', step: 1 }, mine);
    expect(state).toMatchObject({ locale: 'de', speed: 4, playing: true });
    expect(state.view.theme).toBe('dark');
  });

  it('gives the nearest step when the step is outside the lesson', () => {
    expect(lessonState({ id: 'wrap', step: 99 }, mine).lesson).toEqual({ id: 'wrap', step: 2 });
    expect(lessonState({ id: 'wrap', step: -1 }, mine).lesson).toEqual({ id: 'wrap', step: 0 });
  });

  it('leaves everything as it is, without a lesson, when the lesson does not exist', () => {
    expect(lessonState({ id: 'nope', step: 0 }, mine)).toEqual(mine);
    expect(
      lessonState({ id: 'nope', step: 0 }, { ...mine, lesson: { id: 'wrap', step: 1 } }),
    ).toEqual(mine);
  });
});

describe('moving through the lessons', () => {
  it('next and previous go through every step of every lesson, in order, and back', () => {
    const forwards: LessonPosition[] = [];
    for (let at: LessonPosition | null = { id: first.id, step: 0 }; at; at = positionAfter(at)) {
      forwards.push(at);
    }
    const all = LESSONS.flatMap((lesson) =>
      lesson.steps.map((_, step) => ({ id: lesson.id, step })),
    );
    expect(forwards).toEqual(all);

    const backwards: LessonPosition[] = [];
    for (let at: LessonPosition | null = forwards.at(-1)!; at; at = positionBefore(at)) {
      backwards.push(at);
    }
    expect(backwards).toEqual(all.toReversed());
  });

  it('there is nothing before the first step and after the last', () => {
    expect(positionBefore({ id: first.id, step: 0 })).toBeNull();
    expect(positionAfter({ id: last.id, step: last.steps.length - 1 })).toBeNull();
  });

  it('an unknown lesson has no neighbours', () => {
    expect(positionAfter({ id: 'nope', step: 0 })).toBeNull();
    expect(positionBefore({ id: 'nope', step: 3 })).toBeNull();
  });

  it('showStep shows the step and stops the playback', () => {
    const store = createStore(mine);
    showStep(store, { id: 'twist', step: 2 });
    expect(store.get()).toEqual({ ...lessonState({ id: 'twist', step: 2 }, mine), playing: false });
    expect(store.get().stepIndex).toBe(40);
  });

  it('leaving a lesson keeps everything else: the view becomes a sandbox', () => {
    const store = createStore(mine);
    showStep(store, { id: 'twist', step: 2 });
    store.set({ stepIndex: 41 });
    const before = store.get();
    leaveLesson(store);
    expect(store.get()).toEqual({ ...before, lesson: null });
  });
});

describe('currentStep', () => {
  it('is null outside the lessons and for a lesson that does not exist', () => {
    expect(currentStep(DEFAULT_STATE)).toBeNull();
    expect(currentStep({ lesson: { id: 'nope', step: 0 } })).toBeNull();
    expect(currentStep({ lesson: { id: 'wrap', step: 17 } })).toBeNull();
  });

  it('gives the lesson, its number and the step', () => {
    const wrap = lessonById('wrap')!;
    expect(currentStep({ lesson: { id: 'wrap', step: 2 } })).toEqual({
      lesson: wrap,
      number: 2,
      index: 2,
      step: wrap.steps[2],
    });
  });
});

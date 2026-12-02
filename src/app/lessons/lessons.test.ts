import { describe, expect, it } from 'vitest';

import { STYLES } from '../../core';
import { DICTIONARIES } from '../i18n';
import type { TextKey } from '../i18n';
import { DEFAULT_STATE, normalize, styleId } from '../state';
import type { PanelConfig } from '../state';
import { decodeState, encodeState } from '../url';
import { checkClaims } from './claims';
import { LESSONS, lessonState, stepState } from './index';
import type { Lesson, LessonPatch, StepClaims } from './index';

const { de, en } = DICTIONARIES;
const steps = LESSONS.flatMap((lesson) =>
  lesson.steps.map((step, index) => ({
    lesson,
    index,
    step,
    name: `${lesson.id}, step ${String(index + 1)}`,
  })),
);

describe('lessons', () => {
  it('there are the six lessons of the plan, each with a few steps', () => {
    expect(LESSONS.map((lesson) => lesson.id)).toEqual([
      'mount',
      'wrap',
      'twist',
      'fabric',
      'round',
      'yarn',
    ]);
    for (const lesson of LESSONS) {
      expect(lesson.steps.length, lesson.id).toBeGreaterThanOrEqual(3);
      expect(lesson.steps.length, lesson.id).toBeLessThanOrEqual(5);
    }
  });

  it('ids are unique and safe in a link', () => {
    const ids = LESSONS.map((lesson) => lesson.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it('every title and step text exists in both languages, and is used once', () => {
    const used = LESSONS.flatMap((lesson) => [
      lesson.titleKey,
      ...lesson.steps.map((step) => step.textKey),
    ]);
    expect(new Set(used).size).toBe(used.length);
    for (const key of used) {
      expect(en[key], key).toBeTruthy();
      expect(de[key], key).toBeTruthy();
      expect(de[key], key).not.toBe(en[key]);
    }
    const lessonKeys = (Object.keys(en) as TextKey[]).filter((key) => key.startsWith('lesson.'));
    expect(lessonKeys.toSorted()).toEqual(used.toSorted());
  });

  it('a step text is a few sentences, not an essay', () => {
    for (const { step, name } of steps) {
      for (const dictionary of [en, de]) {
        expect(dictionary[step.textKey].length, name).toBeLessThanOrEqual(480);
      }
    }
  });

  it.each(steps)('$name: the patch gives a valid state that keeps what it sets', (item) => {
    const state = stepState(item.lesson, item.index, DEFAULT_STATE);
    expect(normalize(state)).toEqual(state);
    expect(state.lesson).toEqual({ id: item.lesson.id, step: item.index });
    const { params, view, ...rest }: LessonPatch = item.step.state;
    expect(state).toMatchObject(rest);
    expect(state.params).toMatchObject(params ?? {});
    expect(state.view).toMatchObject(view ?? {});
    // The app knows built-in styles and `custom`; anything else would be replaced.
    for (const panel of state.panels as readonly PanelConfig[]) {
      const id = styleId(panel.style);
      if (id !== 'custom') expect(panel.style).toBe(STYLES[id]);
    }
    expect(state.playing).toBe(false);
  });

  it.each(steps)('$name: has the short link, and the link opens it', (item) => {
    const state = lessonState({ id: item.lesson.id, step: item.index }, DEFAULT_STATE);
    const hash = encodeState(state);
    expect(hash).toBe(`lesson=${item.lesson.id}&step=${String(item.index + 1)}`);
    expect(decodeState(`#${hash}`, DEFAULT_STATE)).toEqual(state);
  });

  it('no two steps of a lesson show the same state', () => {
    for (const lesson of LESSONS) {
      const shown = lesson.steps.map((_, index) =>
        JSON.stringify({ ...stepState(lesson, index, DEFAULT_STATE), lesson: null }),
      );
      expect(new Set(shown).size, lesson.id).toBe(shown.length);
    }
  });
});

describe('what the lesson texts say is true of the model', () => {
  it.each(steps)('$name', ({ lesson, index, step }) => {
    // A step without claims would be a text nobody checks.
    expect(step.expect).toBeDefined();
    expect(checkClaims(lesson, index)).toEqual([]);
  });
});

describe('checkClaims', () => {
  const western: PanelConfig = { style: STYLES.western, castOnMount: 'western' };
  const crossed: PanelConfig = { style: STYLES.westernCrossed, castOnMount: 'western' };
  const base: LessonPatch = { panels: [western], stepIndex: 19 };

  /** A one-step lesson (or more steps) that makes the given claims about the given states. */
  const lesson = (...list: { state?: LessonPatch; expect?: StepClaims }[]): Lesson => ({
    id: 'test',
    titleKey: 'lesson.mount.title',
    steps: list.map((item) => ({
      textKey: 'lesson.mount.s1',
      state: item.state ?? base,
      ...(item.expect ? { expect: item.expect } : {}),
    })),
  });
  const failures = (expected: StepClaims, state: LessonPatch = base): string[] =>
    checkClaims(lesson({ state, expect: expected }), 0);

  it('a step without claims passes', () => {
    expect(checkClaims(lesson({}), 0)).toEqual([]);
    expect(checkClaims(lesson({}), 7)).toEqual([]);
  });

  it('true claims pass', () => {
    expect(
      failures({
        panels: [
          {
            mountsOnNeedles: 'western',
            next: { mount: 'western', kind: 'knit', entry: 'front', twists: false },
            last: {
              kind: 'knit',
              entry: 'front',
              wrap: 'ccw',
              mount: 'western',
              twistedOld: false,
            },
            twisted: 0,
            twistedInRow: { 0: 'none', 1: 0 },
            mountInRow: { 0: 'western', 2: 'western' },
            entryInRow: { 1: 'front' },
            scenario: 'westernFlatStockinette',
          },
        ],
        yarnWeight: 'dk',
        params: DEFAULT_STATE.params,
      }),
    ).toEqual([]);
  });

  it.each<[string, StepClaims, LessonPatch?]>([
    ['mounts on the needles', { panels: [{ mountsOnNeedles: 'eastern' }] }],
    ['mounts that do not alternate', { panels: [{ mountsOnNeedles: 'alternating' }] }],
    ['next mount', { panels: [{ next: { mount: 'eastern' } }] }],
    ['next kind', { panels: [{ next: { kind: 'purl' } }] }],
    ['next entry', { panels: [{ next: { entry: 'back' } }] }],
    ['next twists', { panels: [{ next: { twists: true } }] }],
    ['last kind', { panels: [{ last: { kind: 'purl' } }] }],
    ['last wrap', { panels: [{ last: { wrap: 'cw' } }] }],
    ['last mount', { panels: [{ last: { mount: 'eastern' } }] }],
    ['last twisted the old loop', { panels: [{ last: { twistedOld: true } }] }],
    ['last stitch at the cast-on', { panels: [{ last: { kind: 'knit' } }] }, { stepIndex: 0 }],
    ['twisted in all', { panels: [{ twisted: 1 }] }],
    ['twisted in a row: all', { panels: [{ twistedInRow: { 1: 'all' } }] }],
    ['twisted in a row: a number', { panels: [{ twistedInRow: { 1: 2 } }] }],
    [
      'twisted in a row: none',
      { panels: [{ twistedInRow: { 1: 'none' } }] },
      { panels: [crossed] },
    ],
    ['twisted in a row that does not exist', { panels: [{ twistedInRow: { 9: 'none' } }] }],
    ['mount in a row', { panels: [{ mountInRow: { 1: 'eastern' } }] }],
    ['mount in a row that does not exist', { panels: [{ mountInRow: { 9: 'western' } }] }],
    ['entry in a row', { panels: [{ entryInRow: { 1: 'back' } }] }],
    ['entry in the cast-on row', { panels: [{ entryInRow: { 0: 'front' } }] }],
    ['only purl', { panels: [{ onlyKind: 'purl' }] }],
    ['only knit', { panels: [{ onlyKind: 'knit' }] }],
    ['mount by kind', { panels: [{ mountByKind: { knit: 'western', purl: 'eastern' } }] }],
    [
      'mount by kind where only knit occurs',
      { panels: [{ mountByKind: { knit: 'western', purl: 'eastern' } }] },
      { mode: 'round' },
    ],
    ['another scenario', { panels: [{ scenario: 'combinationFlatStockinette' }] }],
    [
      'a scenario whose expectation fails',
      { panels: [{ scenario: 'westernFlatStockinette' }] },
      { panels: [crossed], stepIndex: 19 },
    ],
    [
      'twisted without purl on purl',
      { panels: [{ twistedIffPurlOnPurl: true }] },
      { panels: [crossed], stepIndex: 19 },
    ],
    [
      'purl on purl before anything is worked',
      { panels: [{ twistedIffPurlOnPurl: true }] },
      { stepIndex: 0 },
    ],
    ['more views claimed than shown', { panels: [{}, {}] }],
    ['fewer views claimed than shown', { panels: [{}] }, { panels: [western, western] }],
    ['same fabric with one view', { sameFabric: true }],
    ['same fabric', { sameFabric: true }, { panels: [western, crossed], stepIndex: 19 }],
    ['a note that is not shown', { warnings: ['clamped'] }],
    ['a note that is not claimed', {}, { params: { needleDiameter: 2 } }],
    ['params', { params: { yarnDiameter: 0.9, needleDiameter: 4, tension: 0.4 } }],
    ['yarn weight', { yarnWeight: 'bulky' }],
    ['yarn weight on another needle', { yarnWeight: 'dk' }, { params: { needleDiameter: 5 } }],
    ['no yarn weight', { yarnWeight: 'dk' }, { params: { yarnDiameter: 1 } }],
    ['not the narrowest', { narrowestForYarn: true }],
  ])('a false claim fails: %s', (_name, expected, state) => {
    const found = failures(expected, { ...base, ...state });
    expect(found.length).toBeGreaterThan(0);
    for (const failure of found) expect(failure).toMatch(/^test, step 1.*: .+ is .+, claimed .+$/);
  });

  it('compares sizes with another step', () => {
    const thick: LessonPatch = { ...base, params: { needleDiameter: 8 }, needleAuto: false };
    const check = (size: NonNullable<StepClaims['size']>, state = thick): string[] =>
      checkClaims(lesson({ state, expect: { size } }, { state: base }), 0);
    expect(check({ than: 1, width: 'larger', height: 'larger', widthRatio: [1.5, 1.7] })).toEqual(
      [],
    );
    expect(check({ than: 1, width: 'smaller' })).toHaveLength(1);
    expect(check({ than: 1, height: 'smaller' })).toHaveLength(1);
    expect(check({ than: 1, widthRatio: [1, 1.2] })).toHaveLength(1);
    expect(check({ than: 1, widthRatio: [2, 3] })).toHaveLength(1);
    expect(check({ than: 1, width: 'larger' }, base)).toEqual([
      'test, step 1: the stitch width is "equal", claimed "larger"',
    ]);
    // Nothing to measure at the cast-on: no row above the foundation.
    expect(check({ than: 1, height: 'larger' }, { ...thick, stepIndex: 0 })).toEqual([
      'test, step 1: the row height is "unknown", claimed "larger"',
    ]);
  });

  it('the size it measures is the stitch width and row height of the geometry', () => {
    // Measured in the scene; DK on 4 mm is 4.57 × 3.67 mm in the domain document.
    const state: LessonPatch = { ...base, params: { needleDiameter: 2 }, needleAuto: false };
    expect(failures({ warnings: ['clamped'], narrowestForYarn: true }, state)).toEqual([]);
    const wide = lesson(
      { expect: { size: { than: 1, widthRatio: [4.57 / 4.05 - 0.01, 4.57 / 4.05 + 0.01] } } },
      { state },
    );
    expect(checkClaims(wide, 0)).toEqual([]);
  });
});

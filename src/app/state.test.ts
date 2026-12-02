import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { STYLES } from '../core';
import { YARN_WEIGHTS } from '../geometry';
import {
  DEFAULT_STATE,
  MAX_ROWS,
  SLIDER_RANGES,
  STITCH_RANGE,
  comparePartner,
  maxSteps,
  normalize,
  stepIndexForStitches,
  styleFor,
  styleId,
  yarnWeightOf,
} from './state';
import { appState } from './testing/appArbitraries';
import { POSE } from './testing/fakeRenderer';

describe('normalize', () => {
  it('leaves the default state as it is', () => {
    expect(normalize(DEFAULT_STATE)).toEqual(DEFAULT_STATE);
  });

  it('leaves every valid state as it is', () => {
    fc.assert(
      fc.property(appState(), (state) => {
        expect(normalize(state)).toEqual(state);
      }),
    );
  });

  it.each([undefined, null, 42, 'text', [], {}, { panels: 'x', params: 3, view: [] }])(
    'gives the defaults for %j',
    (input) => {
      expect(normalize(input)).toEqual(DEFAULT_STATE);
    },
  );

  it('brings numbers into range and rounds counts', () => {
    const state = normalize({
      stitches: 99.4,
      stepIndex: 1e9,
      params: { yarnDiameter: 8, needleDiameter: -1, tension: NaN },
    });
    expect(state.stitches).toBe(STITCH_RANGE.max);
    expect(state.stepIndex).toBe(STITCH_RANGE.max * MAX_ROWS);
    expect(state.params.yarnDiameter).toBe(SLIDER_RANGES.yarnDiameter.max);
    expect(state.params.needleDiameter).toBe(SLIDER_RANGES.needleDiameter.min);
    expect(state.params.tension).toBe(DEFAULT_STATE.params.tension);
    expect(normalize({ stepIndex: -3 }).stepIndex).toBe(0);
    expect(normalize({ stepIndex: 2.6 }).stepIndex).toBe(3);
  });

  it('a built-in style id always means the built-in halves', () => {
    const state = normalize({
      panels: [{ style: { id: 'western', knit: { entry: 'back', wrap: 'cw' } } }],
    });
    expect(state.panels[0].style).toBe(STYLES.western);
  });

  it('fills missing halves of a custom style from the fallback', () => {
    const state = normalize({
      panels: [{ style: { id: 'custom', purl: { entry: 'leading', wrap: 'nonsense' } } }],
    });
    expect(state.panels[0].style).toEqual({
      id: 'custom',
      knit: STYLES.western.knit,
      purl: { entry: 'leading', wrap: 'ccw' },
    });
  });

  it('keeps at most two panels and gives an invalid second one a partner style', () => {
    const state = normalize({ panels: [{}, 7, {}] });
    expect(state.panels).toHaveLength(2);
    expect(state.panels[1]).toEqual(comparePartner(state.panels[0]));
  });

  it('falls back to the default preset when a free camera has no pose for every panel', () => {
    const view = { camera: 'free', freeCameras: [POSE] };
    expect(normalize({ view }).view).toMatchObject({ camera: 'free', freeCameras: [POSE] });
    expect(normalize({ panels: [{}, {}], view }).view).toMatchObject({
      camera: 'threeQuarter',
      freeCameras: [],
    });
    const broken = { camera: 'free', freeCameras: [{ ...POSE, viewHeight: 0 }] };
    expect(normalize({ view: broken }).view.camera).toBe('threeQuarter');
    const short = { camera: 'free', freeCameras: [{ ...POSE, position: [1, 2] }] };
    expect(normalize({ view: short }).view.camera).toBe('threeQuarter');
    const text = { camera: 'free', freeCameras: [{ ...POSE, target: [1, 'a', 3] }, 'x'] };
    expect(normalize({ view: text }).view.camera).toBe('threeQuarter');
  });

  it('keeps a lesson that exists and brings its step into the lesson', () => {
    expect(normalize({ lesson: { id: 'wrap', step: 1 } }).lesson).toEqual({ id: 'wrap', step: 1 });
    expect(normalize({ lesson: { id: 'wrap', step: 99 } }).lesson).toEqual({ id: 'wrap', step: 2 });
    expect(normalize({ lesson: { id: 'wrap', step: -1 } }).lesson).toEqual({ id: 'wrap', step: 0 });
    expect(normalize({ lesson: { id: 'wrap', step: 1.4 } }).lesson).toEqual({
      id: 'wrap',
      step: 1,
    });
    expect(normalize({ lesson: { id: 'wrap' } }).lesson).toEqual({ id: 'wrap', step: 0 });
    expect(normalize({ lesson: { id: 'wrap', step: 'x' } }).lesson).toEqual({
      id: 'wrap',
      step: 0,
    });
  });

  it('an unknown lesson gives the default, and no lesson stays no lesson', () => {
    const inLesson = { ...DEFAULT_STATE, lesson: { id: 'twist', step: 2 } };
    expect(normalize({ lesson: { id: 'nope', step: 1 } }).lesson).toBeNull();
    expect(normalize({ lesson: 'wrap' }).lesson).toBeNull();
    expect(normalize({ lesson: { id: 'nope' } }, inLesson).lesson).toEqual(inLesson.lesson);
    expect(normalize({}, inLesson).lesson).toEqual(inLesson.lesson);
    expect(normalize({ lesson: null }, inLesson).lesson).toBeNull();
  });

  it('drops stored poses while a preset is chosen', () => {
    expect(normalize({ view: { camera: 'top', freeCameras: [POSE] } }).view.freeCameras).toEqual(
      [],
    );
  });
});

describe('helpers', () => {
  it('styleId tells built-in styles from custom ones', () => {
    expect(styleId(STYLES.combination)).toBe('combination');
    expect(styleId({ ...STYLES.combination, id: 'custom' })).toBe('custom');
    expect(styleId({ ...STYLES.combination, id: 'somethingElse' })).toBe('custom');
  });

  it('styleFor starts a custom style from the halves of the current one', () => {
    expect(styleFor('eastern', STYLES.western)).toBe(STYLES.eastern);
    expect(styleFor('custom', STYLES.combination)).toEqual({
      ...STYLES.combination,
      id: 'custom',
    });
  });

  it('yarnWeightOf finds the preset with that diameter', () => {
    for (const weight of YARN_WEIGHTS) expect(yarnWeightOf(weight.yarnDiameter)).toBe(weight);
    expect(yarnWeightOf(1)).toBeUndefined();
  });

  it('comparePartner picks another style than the first panel', () => {
    expect(comparePartner({ style: STYLES.western, castOnMount: 'eastern' })).toEqual({
      style: STYLES.combination,
      castOnMount: 'eastern',
    });
    expect(comparePartner({ style: STYLES.eastern, castOnMount: 'western' }).style).toBe(
      STYLES.western,
    );
  });

  it('stepIndexForStitches keeps rows done and the place in the row', () => {
    // Two rows and three stitches of 8 → two rows and three stitches of 12.
    expect(stepIndexForStitches(19, 8, 12)).toBe(27);
    // The place in the row cannot exceed the new row.
    expect(stepIndexForStitches(2 * 12 + 9, 12, 4)).toBe(2 * 4 + 3);
    expect(stepIndexForStitches(maxSteps(8), 8, 5)).toBe(maxSteps(5));
    expect(stepIndexForStitches(0, 8, 30)).toBe(0);
  });
});

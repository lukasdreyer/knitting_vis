import { describe, expect, it } from 'vitest';

import { STYLES } from '../core';
import { DEFAULT_STATE } from './state';
import type { AppState } from './state';
import { POSE } from './testing/fakeRenderer';
import { lessonState } from './lessons';
import { atLessonStep, decodeState, encodeState } from './url';

describe('lesson links', () => {
  const german: AppState = { ...DEFAULT_STATE, locale: 'de', speed: 2 };
  const step = lessonState({ id: 'twist', step: 1 }, german);

  it('a lesson step as the lesson shows it has a link of its own', () => {
    expect(encodeState(step)).toBe('lesson=twist&step=2');
    expect(decodeState('#lesson=twist&step=2', german)).toEqual(step);
  });

  it('a changed view inside a lesson is written out after the lesson step', () => {
    const changed: AppState = {
      ...step,
      stepIndex: 20,
      params: { ...step.params, tension: 0.8 },
    };
    const hash = encodeState(changed);
    expect(hash).toBe(
      'lesson=twist&step=2&v1=pufafc-w_fst_mf_n8_i20_y0.9_d4_t0.8_a1_ht_ea_g0_l1_cq',
    );
    expect(decodeState(hash, german)).toEqual(changed);
  });

  it('a theme chosen by the user counts as a change of the view', () => {
    const dark: AppState = { ...step, view: { ...step.view, theme: 'dark' } };
    expect(encodeState(dark)).toMatch(/^lesson=twist&step=2&v1=.*_ed_/);
    expect(decodeState(encodeState(dark), german)).toEqual(dark);
  });

  it('with a lesson and a view, the view wins and missing tokens come from the lesson step', () => {
    const state = decodeState('#lesson=twist&step=2&v1=i30_hm', german);
    expect(state).toEqual({ ...step, stepIndex: 30, view: { ...step.view, highlight: 'mount' } });
    // The order of the parts does not matter.
    expect(decodeState('#v1=i30_hm&step=2&lesson=twist', german)).toEqual(state);
  });

  it('a link without a lesson closes the lesson', () => {
    const inLesson: AppState = { ...german, lesson: { id: 'twist', step: 1 } };
    expect(decodeState('#v1=i5', inLesson)).toEqual({ ...german, stepIndex: 5 });
    expect(decodeState('', inLesson)).toEqual(german);
  });

  it.each([
    ['#lesson=nope&step=2', german],
    ['#lesson=&step=1', german],
    ['#lesson', german],
    ['#lesson=nope&step=2&v1=i5', { ...german, stepIndex: 5 }],
    ['#step=2', german],
    ['#step=2&v1=i5', { ...german, stepIndex: 5 }],
  ])('an unknown lesson is ignored: %s', (hash, expected) => {
    expect(decodeState(hash, german)).toEqual(expected);
  });

  it.each([
    ['#lesson=twist', 0],
    ['#lesson=twist&step=', 0],
    ['#lesson=twist&step=abc', 0],
    ['#lesson=twist&step=-3', 0],
    ['#lesson=twist&step=1.5', 0],
    ['#lesson=twist&step=0', 0],
    ['#lesson=twist&step=1', 0],
    ['#lesson=twist&step=4', 3],
    ['#lesson=twist&step=5', 3],
    ['#lesson=twist&step=99999999999999999999', 3],
    ['#lesson%3Dtwist%26step%3D3', 2],
  ])('an invalid step falls back to a step that exists: %s', (hash, index) => {
    expect(decodeState(hash, german)).toEqual(lessonState({ id: 'twist', step: index }, german));
  });

  it('atLessonStep tells whether the view is still the one of the step', () => {
    expect(atLessonStep(DEFAULT_STATE)).toBe(false);
    expect(atLessonStep(step)).toBe(true);
    expect(atLessonStep({ ...step, stepIndex: step.stepIndex + 1 })).toBe(false);
    // Language, speed, playback and theme are the user's.
    expect(
      atLessonStep({
        ...step,
        locale: 'en',
        speed: 4,
        playing: true,
        view: { ...step.view, theme: 'dark' },
      }),
    ).toBe(true);
  });
});

describe('encodeState', () => {
  it('writes the default state as a short, readable hash', () => {
    expect(encodeState(DEFAULT_STATE)).toBe('v1=pw-w_fst_mf_n8_i19_y0.9_d4_t0.5_a1_hl_ea_g0_l1_cq');
  });

  it('writes two panels, a custom style and free cameras', () => {
    const state: AppState = {
      ...DEFAULT_STATE,
      panels: [
        { style: STYLES.easternCrossed, castOnMount: 'eastern' },
        {
          style: {
            id: 'custom',
            knit: { entry: 'leading', wrap: 'ccw' },
            purl: { entry: 'front', wrap: 'cw' },
          },
          castOnMount: 'western',
        },
      ],
      view: {
        ...DEFAULT_STATE.view,
        camera: 'free',
        freeCameras: [POSE, { ...POSE, projection: 'orthographic', cutAtLeftTip: true }],
      },
    };
    expect(encodeState(state)).toBe(
      'v1=pex-e_pulafc-w_fst_mf_n8_i19_y0.9_d4_t0.5_a1_hl_ea_g0_l1_cx' +
        '_vp0,10,20,30,1,2,3,40_vo1,10,20,30,1,2,3,40',
    );
  });

  it('rounds numbers to three decimals', () => {
    const state = { ...DEFAULT_STATE, params: { ...DEFAULT_STATE.params, tension: 1 / 3 } };
    expect(encodeState(state)).toContain('_t0.333_');
  });
});

describe('decodeState', () => {
  const german: AppState = { ...DEFAULT_STATE, locale: 'de', speed: 2 };

  it.each(['', '#', 'v2=pw-w', '#v0=', 'hello', '#v1', '%E0%A4%A'])(
    'gives the defaults for %j',
    (hash) => {
      expect(decodeState(hash, german)).toEqual(german);
    },
  );

  it('reads what is there and takes the rest from the defaults', () => {
    const state = decodeState('#v1=pc-e_i5_hm', german);
    expect(state).toEqual({
      ...german,
      panels: [{ style: STYLES.combination, castOnMount: 'eastern' }],
      stepIndex: 5,
      view: { ...german.view, highlight: 'mount' },
    });
  });

  it('ignores unknown tokens, empty tokens and invalid values', () => {
    const state = decodeState('#v1=pzz-q__z9_nabc_i_y_dx_tNaN_a2_hq_eq_g7_l_cz_fxx_mq', german);
    expect(state).toEqual(german);
  });

  it('brings numbers into range', () => {
    const state = decodeState('#v1=n4_i9999_y8_d1_t-2', DEFAULT_STATE);
    expect(state.stitches).toBe(4);
    expect(state.stepIndex).toBe(40);
    expect(state.params).toEqual({ yarnDiameter: 3, needleDiameter: 2, tension: 0 });
  });

  it('reads a link whose commas were percent-encoded', () => {
    const hash = '#v1=pw-w_cx_vp0%2C10%2C20%2C30%2C1%2C2%2C3%2C40';
    expect(decodeState(hash, DEFAULT_STATE).view).toMatchObject({
      camera: 'free',
      freeCameras: [POSE],
    });
  });

  it('a free camera without usable poses falls back to the default preset', () => {
    for (const hash of ['#v1=cx', '#v1=cx_vp0,1,2', '#v1=cx_vp0,1,2,3,4,5,6,', '#v1=cx_v']) {
      expect(decodeState(hash, DEFAULT_STATE).view).toEqual(DEFAULT_STATE.view);
    }
  });

  it('reads a third panel token as nothing', () => {
    expect(decodeState('#v1=pw-w_pe-w_pc-w', DEFAULT_STATE).panels).toEqual([
      { style: STYLES.western, castOnMount: 'western' },
      { style: STYLES.eastern, castOnMount: 'western' },
    ]);
  });
});

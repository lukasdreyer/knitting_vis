import { describe, expect, it } from 'vitest';

import { STYLES } from '../core';
import { DEFAULT_STATE } from './state';
import type { AppState } from './state';
import { POSE } from './testing/fakeRenderer';
import { decodeState, encodeState } from './url';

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

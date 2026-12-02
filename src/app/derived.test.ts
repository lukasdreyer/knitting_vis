import { describe, expect, it } from 'vitest';

import { PATTERNS, STYLES, createState, run } from '../core';
import { buildScene } from '../geometry';
import { createDerived } from './derived';
import { DEFAULT_STATE } from './state';
import type { AppState } from './state';

const compare: AppState = {
  ...DEFAULT_STATE,
  panels: [
    { style: STYLES.western, castOnMount: 'western' },
    { style: STYLES.combination, castOnMount: 'western' },
  ],
};

describe('createDerived', () => {
  it('knits the configured stitches and builds the scene from them', () => {
    const data = createDerived().panel(DEFAULT_STATE, 0);
    const pattern = PATTERNS.stockinette('flat', 8);
    const knit = run(
      createState({ stitches: 8, castOnMount: 'western', mode: 'flat' }),
      STYLES.western,
      pattern,
      DEFAULT_STATE.stepIndex,
    );
    expect(data.knit).toEqual(knit);
    expect(data.scene).toEqual(buildScene(knit, DEFAULT_STATE.params));
  });

  it('gives the same objects for the same inputs, also for an equal copy of the state', () => {
    const derived = createDerived();
    const first = derived.panel(DEFAULT_STATE, 0);
    const again = derived.panel({ ...DEFAULT_STATE, params: { ...DEFAULT_STATE.params } }, 0);
    expect(again.knit).toBe(first.knit);
    expect(again.scene).toBe(first.scene);
  });

  it('does not knit again when only the physical parameters change', () => {
    const derived = createDerived();
    const first = derived.panel(DEFAULT_STATE, 0);
    const thicker = derived.panel(
      { ...DEFAULT_STATE, params: { ...DEFAULT_STATE.params, yarnDiameter: 1.3 } },
      0,
    );
    expect(thicker.knit).toBe(first.knit);
    expect(thicker.scene).not.toBe(first.scene);
    expect(thicker.scene.yarn.radius).toBeCloseTo(0.65);
  });

  it('does not rebuild anything when only view, language or playback change', () => {
    const derived = createDerived();
    const first = derived.panel(DEFAULT_STATE, 0);
    const other = derived.panel(
      {
        ...DEFAULT_STATE,
        locale: 'de',
        playing: true,
        view: { ...DEFAULT_STATE.view, highlight: 'twist' },
      },
      0,
    );
    expect(other.knit).toBe(first.knit);
    expect(other.scene).toBe(first.scene);
  });

  it('stepping forwards and backwards gives the same knitting as starting over', () => {
    const derived = createDerived();
    for (const stepIndex of [3, 4, 20, 19, 0, 80]) {
      const stepped = derived.panel({ ...DEFAULT_STATE, stepIndex }, 0);
      const fresh = createDerived().panel({ ...DEFAULT_STATE, stepIndex }, 0);
      expect(stepped.knit).toEqual(fresh.knit);
      expect(stepped.scene).toEqual(fresh.scene);
    }
  });

  it('knits again when style, cast-on, pattern, mode or stitch count change', () => {
    const derived = createDerived();
    const base = derived.panel(DEFAULT_STATE, 0);
    const changes: Partial<AppState>[] = [
      { panels: [{ style: STYLES.eastern, castOnMount: 'western' }] },
      { panels: [{ style: STYLES.western, castOnMount: 'eastern' }] },
      { pattern: 'garter' },
      { mode: 'round' },
      { stitches: 9 },
    ];
    for (const change of changes) {
      expect(derived.panel({ ...DEFAULT_STATE, ...change }, 0).knit).not.toEqual(base.knit);
    }
  });

  it('a custom style with the halves of a built-in one knits the same without re-knitting', () => {
    const derived = createDerived();
    const base = derived.panel(DEFAULT_STATE, 0);
    const custom = derived.panel(
      {
        ...DEFAULT_STATE,
        panels: [{ style: { ...STYLES.western, id: 'custom' }, castOnMount: 'western' }],
      },
      0,
    );
    expect(custom.knit).toBe(base.knit);
  });

  it('keeps the panels apart', () => {
    const derived = createDerived();
    const western = derived.panel(compare, 0);
    const combination = derived.panel(compare, 1);
    expect(combination.knit).not.toEqual(western.knit);
    // Changing the second panel leaves the first one's objects alone.
    const changed: AppState = {
      ...compare,
      panels: [compare.panels[0], { style: STYLES.eastern, castOnMount: 'western' }],
    };
    expect(derived.panel(changed, 0).knit).toBe(western.knit);
    expect(derived.panel(changed, 0).scene).toBe(western.scene);
    expect(derived.panel(changed, 1).knit).not.toBe(combination.knit);
  });

  it('throws for a panel that does not exist', () => {
    expect(() => createDerived().panel(DEFAULT_STATE, 1)).toThrow(RangeError);
  });
});

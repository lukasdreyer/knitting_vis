import { describe, expect, it } from 'vitest';

import {
  JAM_HEIGHT,
  JAM_WIDTH,
  K_COURSE,
  K_WALE,
  MIN_LEG,
  NEIGHBOUR_FACTOR,
  S_MAX,
} from './constants';
import { clampParams, DEFAULT_PARAMS, PARAM_RANGES, stitchMetrics, YARN_WEIGHTS } from './metrics';
import type { PhysicalParams } from './types';

const KEYS = ['yarnDiameter', 'needleDiameter', 'tension'] as const;

describe('DEFAULT_PARAMS and PARAM_RANGES', () => {
  it('the defaults lie inside the ranges', () => {
    for (const key of KEYS) {
      expect(DEFAULT_PARAMS[key]).toBeGreaterThanOrEqual(PARAM_RANGES[key].min);
      expect(DEFAULT_PARAMS[key]).toBeLessThanOrEqual(PARAM_RANGES[key].max);
    }
  });

  it('the ranges are the initial UI ranges of the domain document', () => {
    expect(PARAM_RANGES).toEqual({
      yarnDiameter: { min: 0.5, max: 8 },
      needleDiameter: { min: 2, max: 12 },
      tension: { min: 0, max: 1 },
    });
  });
});

describe('YARN_WEIGHTS', () => {
  it('lists fingering, DK, worsted and bulky, from thin to thick, inside the ranges', () => {
    expect(YARN_WEIGHTS.map((y) => y.name)).toEqual(['fingering', 'dk', 'worsted', 'bulky']);
    for (const [k, y] of YARN_WEIGHTS.entries()) {
      expect(y.yarnDiameter).toBeGreaterThanOrEqual(PARAM_RANGES.yarnDiameter.min);
      expect(y.yarnDiameter).toBeLessThanOrEqual(PARAM_RANGES.yarnDiameter.max);
      expect(y.needleDiameter).toBeGreaterThanOrEqual(PARAM_RANGES.needleDiameter.min);
      expect(y.needleDiameter).toBeLessThanOrEqual(PARAM_RANGES.needleDiameter.max);
      if (k > 0) {
        expect(y.yarnDiameter).toBeGreaterThan(YARN_WEIGHTS[k - 1]!.yarnDiameter);
        expect(y.needleDiameter).toBeGreaterThan(YARN_WEIGHTS[k - 1]!.needleDiameter);
      }
    }
  });

  it('the defaults are DK yarn on its usual needle at medium tension', () => {
    const dk = YARN_WEIGHTS.find((y) => y.name === 'dk')!;
    expect(DEFAULT_PARAMS).toEqual({
      yarnDiameter: dk.yarnDiameter,
      needleDiameter: dk.needleDiameter,
      tension: 0.5,
    });
  });

  // Gauge of hand knitting as printed on ball bands: stitches × rows per 10 cm.
  it.each<[string, number, number]>([
    ['fingering', 28, 36],
    ['dk', 22, 30],
    ['worsted', 18, 24],
    ['bulky', 14, 20],
  ])(
    '%s on its usual needle at tension 0.5 knits to about %d stitches and %d rows per 10 cm',
    (name, stitches, rows) => {
      const { yarnDiameter, needleDiameter } = YARN_WEIGHTS.find((y) => y.name === name)!;
      const m = stitchMetrics({ yarnDiameter, needleDiameter, tension: 0.5 });
      const width = 100 / stitches;
      const height = 100 / rows;
      expect(Math.abs(m.stitchWidth - width) / width).toBeLessThan(0.1);
      expect(Math.abs(m.rowHeight - height) / height).toBeLessThan(0.2);
      // Not jammed: both come from the stitch length.
      expect(m.stitchWidth).toBeCloseTo(m.stitchLength / K_WALE, 12);
      expect(m.rowHeight).toBeCloseTo(m.stitchLength / K_COURSE, 12);
      // Peirce: a stitch is at least four yarn diameters wide.
      expect(m.stitchWidth).toBeGreaterThan(4 * yarnDiameter);
    },
  );
});

describe('clampParams', () => {
  it('leaves parameters in range untouched', () => {
    expect(clampParams(DEFAULT_PARAMS)).toEqual({ params: DEFAULT_PARAMS, clamped: false });
  });

  it.each<[string, PhysicalParams, PhysicalParams]>([
    [
      'too small',
      { yarnDiameter: 0, needleDiameter: -1, tension: -0.5 },
      { yarnDiameter: 0.5, needleDiameter: 2, tension: 0 },
    ],
    [
      'too large',
      { yarnDiameter: 99, needleDiameter: 99, tension: 2 },
      { yarnDiameter: 8, needleDiameter: 12, tension: 1 },
    ],
    [
      'infinite',
      { yarnDiameter: Infinity, needleDiameter: -Infinity, tension: Infinity },
      DEFAULT_PARAMS,
    ],
    ['not a number', { yarnDiameter: NaN, needleDiameter: 4, tension: 0.5 }, DEFAULT_PARAMS],
  ])('brings %s values into range and says so', (_name, input, expected) => {
    expect(clampParams(input)).toEqual({ params: expected, clamped: true });
  });
});

describe('stitchMetrics', () => {
  const at = (change: Partial<PhysicalParams>) => stitchMetrics({ ...DEFAULT_PARAMS, ...change });

  it('implements ℓ = ℓ_min·(1 + s) with s = s_max·(1 − t)', () => {
    const { yarnDiameter: dy, needleDiameter: dn } = DEFAULT_PARAMS;
    const minLength = NEIGHBOUR_FACTOR * (Math.PI * (dn + dy) + 2 * MIN_LEG * dy);
    expect(at({ tension: 1 })).toMatchObject({ stitchLength: minLength, slack: 0 });
    expect(at({ tension: 0 }).slack).toBe(S_MAX);
    expect(at({ tension: 0 }).stitchLength).toBeCloseTo(minLength * (1 + S_MAX), 12);
    expect(at({ tension: 0.25 }).slack).toBeCloseTo(S_MAX * 0.75, 12);
  });

  it('tighter tension gives a strictly shorter stitch', () => {
    const lengths = [0, 0.1, 0.5, 0.9, 1].map((tension) => at({ tension }).stitchLength);
    for (let i = 1; i < lengths.length; i++) expect(lengths[i]).toBeLessThan(lengths[i - 1]!);
  });

  it('a larger needle gives a longer stitch', () => {
    const lengths = [2, 3, 4, 8, 12].map((needleDiameter) => at({ needleDiameter }).stitchLength);
    for (let i = 1; i < lengths.length; i++) expect(lengths[i]).toBeGreaterThan(lengths[i - 1]!);
  });

  it('a thicker yarn gives a longer stitch', () => {
    const lengths = [0.5, 1, 2, 4, 8].map((yarnDiameter) => at({ yarnDiameter }).stitchLength);
    for (let i = 1; i < lengths.length; i++) expect(lengths[i]).toBeGreaterThan(lengths[i - 1]!);
  });

  it('derives stitch width and row height from the stitch length when the yarn is thin enough', () => {
    const m = at({ yarnDiameter: 1, needleDiameter: 6 });
    expect(m.stitchWidth).toBeCloseTo(m.stitchLength / K_WALE, 12);
    expect(m.rowHeight).toBeCloseTo(m.stitchLength / K_COURSE, 12);
  });

  it('clamps stitch width and row height at the jamming limits for thick yarn', () => {
    const m = at({ yarnDiameter: 8, needleDiameter: 2, tension: 1 });
    expect(m.stitchLength / K_WALE).toBeLessThan(JAM_WIDTH * 8);
    expect(m.stitchWidth).toBe(JAM_WIDTH * 8);
    expect(m.rowHeight).toBe(JAM_HEIGHT * 8);
  });

  it('never goes below the jamming limits anywhere in the parameter ranges', () => {
    for (const yarnDiameter of [0.5, 1, 2, 4, 8]) {
      for (const needleDiameter of [2, 4, 8, 12]) {
        for (const tension of [0, 0.5, 1]) {
          const m = stitchMetrics({ yarnDiameter, needleDiameter, tension });
          expect(m.stitchWidth).toBeGreaterThanOrEqual(JAM_WIDTH * yarnDiameter);
          expect(m.rowHeight).toBeGreaterThanOrEqual(JAM_HEIGHT * yarnDiameter);
        }
      }
    }
  });

  it('clamps parameters outside the ranges before use', () => {
    expect(stitchMetrics({ yarnDiameter: 100, needleDiameter: 0, tension: 7 })).toEqual(
      stitchMetrics({ yarnDiameter: 8, needleDiameter: 2, tension: 1 }),
    );
  });
});

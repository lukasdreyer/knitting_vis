// Physical parameters and the stitch metrics derived from them.
// Implements the tension definition in docs/domain/knitting-model.md.

import {
  JAM_HEIGHT,
  JAM_WIDTH,
  K_COURSE,
  K_WALE,
  MIN_LEG,
  NEIGHBOUR_FACTOR,
  S_MAX,
} from './constants';
import type { PhysicalParams, StitchMetrics } from './types';

export const DEFAULT_PARAMS: PhysicalParams = {
  yarnDiameter: 2,
  needleDiameter: 4,
  tension: 0.5,
};

export const PARAM_RANGES: Record<keyof PhysicalParams, { min: number; max: number }> = {
  yarnDiameter: { min: 0.5, max: 8 },
  needleDiameter: { min: 2, max: 12 },
  tension: { min: 0, max: 1 },
};

const KEYS = ['yarnDiameter', 'needleDiameter', 'tension'] as const;

/**
 * Brings every parameter into its range. A value that is not a finite number is replaced by
 * the default. `clamped` says whether anything changed.
 */
export function clampParams(params: PhysicalParams): { params: PhysicalParams; clamped: boolean } {
  const out = { ...DEFAULT_PARAMS };
  let clamped = false;
  for (const key of KEYS) {
    const value = params[key];
    const { min, max } = PARAM_RANGES[key];
    const fixed = Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : out[key];
    if (fixed !== value) clamped = true;
    out[key] = fixed;
  }
  return { params: out, clamped };
}

/**
 * Stitch length from needle, yarn and tension; stitch width and row height from stitch length,
 * not smaller than the jamming limits. Parameters outside PARAM_RANGES are clamped first.
 */
export function stitchMetrics(params: PhysicalParams): StitchMetrics {
  const { yarnDiameter: dy, needleDiameter: dn, tension } = clampParams(params).params;
  const minLength = NEIGHBOUR_FACTOR * (Math.PI * (dn + dy) + 2 * MIN_LEG * dy);
  const slack = S_MAX * (1 - tension);
  const stitchLength = minLength * (1 + slack);
  return {
    stitchLength,
    stitchWidth: Math.max(stitchLength / K_WALE, JAM_WIDTH * dy),
    rowHeight: Math.max(stitchLength / K_COURSE, JAM_HEIGHT * dy),
    slack,
  };
}

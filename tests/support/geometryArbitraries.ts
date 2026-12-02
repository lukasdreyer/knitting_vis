// fast-check generators for the geometry tests, independent of src/core.

import fc from 'fast-check';

import type { KnitState, Mount, Twist } from '../../src/core/types';
import type { PhysicalParams } from '../../src/geometry';
import { PARAM_RANGES } from '../../src/geometry';
import { handState } from './geometryStates';

const within = (key: keyof PhysicalParams): fc.Arbitrary<number> =>
  fc.double({ ...PARAM_RANGES[key], noNaN: true });

/** Physical parameters anywhere inside PARAM_RANGES. */
export const physicalParams = (): fc.Arbitrary<PhysicalParams> =>
  fc.record({
    yarnDiameter: within('yarnDiameter'),
    needleDiameter: within('needleDiameter'),
    tension: within('tension'),
  });

const MAX_STITCHES = 6;
const MAX_ROWS = 4;
const CELLS = (MAX_ROWS + 1) * MAX_STITCHES;

const perLoop = <T>(values: readonly T[]): fc.Arbitrary<T[]> =>
  fc.array(fc.constantFrom(...values), { minLength: CELLS, maxLength: CELLS });

/**
 * States built by hand rather than by running src/core: flat or round, mid-row or at a row
 * start, either side facing, with an independent random mount, twist and face for every
 * loop. Most of these are combinations no knitting style produces.
 */
export const handBuiltState = (): fc.Arbitrary<KnitState> =>
  fc
    .record({
      mode: fc.constantFrom('flat' as const, 'round' as const),
      stitches: fc.integer({ min: 1, max: MAX_STITCHES }),
      rows: fc.integer({ min: 1, max: MAX_ROWS }),
      doneFraction: fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }),
      workingYarn: fc.constantFrom('front' as const, 'back' as const),
      mounts: perLoop<Mount>(['western', 'eastern']),
      twists: perLoop<Twist>(['none', 'none', 'left', 'right']),
      faces: perLoop(['knit', 'purl'] as const),
    })
    .map(({ mode, stitches, rows, doneFraction, workingYarn, mounts, twists, faces }) => {
      const at = (row: number, col: number) => row * MAX_STITCHES + col;
      return handState({
        mode,
        stitches,
        rows,
        done: Math.floor(doneFraction * stitches),
        workingYarn,
        mount: (row, col) => mounts[at(row, col)]!,
        twist: (row, col) => twists[at(row, col)]!,
        face: (row, col) => faces[at(row, col)]!,
      });
    });

import { faceFor } from './rules';
import type { Kind, Mode, Pattern } from './types';

export type PatternName = 'stockinette' | 'garter' | 'rib1x1' | 'rib2x2' | 'seed';

/**
 * A pattern for a fabric of `stitches` columns. The stitch count is needed because on a WS
 * row the stitches are met from the other edge of the fabric.
 */
export type PatternFactory = (mode: Mode, stitches: number) => Pattern;

/**
 * The face a stitch worked in `row` shows on the RS. `rsIndex` counts the stitches of the
 * row from the fabric's right edge as seen on the RS, which is the order in which an RS row
 * or a round is worked.
 */
type Fabric = (row: number, rsIndex: number) => Kind;

/** Turns a fabric description into the stitches to work, so flat and round give the same fabric. */
function fromFabric(fabric: Fabric): PatternFactory {
  return (mode, stitches) => (row, indexInRow, facing) => {
    // In the round the RS always faces the knitter.
    const side = mode === 'round' ? 'RS' : facing;
    const face = fabric(row, side === 'RS' ? indexInRow : stitches - 1 - indexInRow);
    // Rule 3 is its own inverse: the kind to work is the wanted face seen from the facing side.
    return faceFor(face, side);
  };
}

const alternate = (n: number): Kind => (n % 2 === 0 ? 'knit' : 'purl');

/** The built-in patterns. Rows count from 1, as `KnitState.row` does. */
export const PATTERNS: Readonly<Record<PatternName, PatternFactory>> = {
  /** Knit face everywhere: flat = knit on RS, purl on WS; round = knit every stitch. */
  stockinette: fromFabric(() => 'knit'),
  /** Faces alternate row by row: flat = knit every row; round = knit one round, purl the next. */
  garter: fromFabric((row) => alternate(row + 1)),
  rib1x1: fromFabric((_row, rsIndex) => alternate(rsIndex)),
  rib2x2: fromFabric((_row, rsIndex) => alternate(Math.floor(rsIndex / 2))),
  seed: fromFabric((row, rsIndex) => alternate(row + 1 + rsIndex)),
};

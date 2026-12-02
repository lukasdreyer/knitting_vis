// Test-only construction of KnitState values by hand, without src/core.
// Follows the conventions of the core contract: `Loop.col` counts on the right side, the
// foundation row runs from column 0 upwards, flat rows alternate direction starting with a
// right-side row worked from the highest column down, rounds are always worked that way.
// Mount, twist and face are free per loop, so states that no knitting style produces can be
// built as well. (No fast-check import here: scripts/geometry-dump.ts loads this file in Node.)

import type { KnitState, Loop, LoopId, Mode, Mount, Twist } from '../../src/core/types';

type Face = 'knit' | 'purl';

export interface HandStateSpec {
  readonly mode: Mode;
  /** Loops per row, at least 1. */
  readonly stitches: number;
  /** Row being worked, at least 1; rows 0 … rows−1 are complete. */
  readonly rows: number;
  /** Loops already made in the row being worked: 0 … stitches−1. */
  readonly done: number;
  readonly workingYarn?: 'front' | 'back';
  /** Mount of the loop at (row, col); default Western. */
  readonly mount?: (row: number, col: number) => Mount;
  /** Twist of the loop at (row, col) once it is worked; default none. */
  readonly twist?: (row: number, col: number) => Twist;
  /** Face of the loop at (row, col) once it is worked; default knit. */
  readonly face?: (row: number, col: number) => Face;
}

/** Whether the right side faces the knitter while `row` is worked. */
export const facingOfRow = (mode: Mode, row: number): 'RS' | 'WS' =>
  mode === 'round' || row % 2 === 1 ? 'RS' : 'WS';

/** Columns of a row in the order in which its loops are made. */
function columnsInYarnOrder(mode: Mode, row: number, stitches: number): number[] {
  const ascending = Array.from({ length: stitches }, (_, i) => i);
  if (row === 0) return ascending;
  return facingOfRow(mode, row) === 'RS' ? ascending.reverse() : ascending;
}

export function handState(spec: HandStateSpec): KnitState {
  const { mode, stitches, rows, done } = spec;
  const loops = new Map<LoopId, Loop>();
  const yarnOrder: LoopId[] = [];
  const idAt = (row: number, col: number): LoopId => row * stitches + col;
  const current = columnsInYarnOrder(mode, rows, stitches);
  const made = new Set(current.slice(0, done));

  for (let row = 0; row <= rows; row++) {
    for (const col of columnsInYarnOrder(mode, row, stitches)) {
      if (row === rows && !made.has(col)) continue;
      const worked = row < rows - 1 || (row === rows - 1 && made.has(col));
      const id = idAt(row, col);
      loops.set(id, {
        id,
        row,
        col,
        mount: spec.mount?.(row, col) ?? 'western',
        parent: row === 0 ? null : idAt(row - 1, col),
        twist: worked ? (spec.twist?.(row, col) ?? 'none') : 'none',
        face: worked ? (spec.face?.(row, col) ?? 'knit') : null,
        madeBy: null,
      });
      yarnOrder.push(id);
    }
  }

  return {
    mode,
    loops,
    left: current.slice(done).map((col) => idAt(rows - 1, col)),
    right: current.slice(0, done).map((col) => idAt(rows, col)),
    yarnOrder,
    facing: facingOfRow(mode, rows),
    row: rows,
    workingYarn: spec.workingYarn ?? 'back',
  };
}

/** A single live loop on the left needle. */
export const singleLoop = (mount: Mount): KnitState =>
  handState({ mode: 'flat', stitches: 1, rows: 1, done: 0, mount: () => mount });

type Shape = Pick<HandStateSpec, 'stitches' | 'rows' | 'done'> & { mode?: Mode };

// The three teaching scenarios used for the golden files, as flat stocking stitch.
// Loops of odd rows are made by knit rows, loops of even rows (from 2) by purl rows.

/** Western style: every loop Western-mounted and open. */
export const westernStocking = (shape: Shape): KnitState => handState({ mode: 'flat', ...shape });

/** Combination style: loops made by purl rows are Eastern-mounted; nothing twists. */
export const combinationStocking = (shape: Shape): KnitState =>
  handState({
    mode: 'flat',
    ...shape,
    mount: (row) => (row >= 2 && row % 2 === 0 ? 'eastern' : 'western'),
  });

/**
 * Purl wrapped clockwise, next row knitted through the front: the Eastern-mounted loops made
 * by purl rows twist when they are worked. Which leg ends up on top is `TWIST_CHIRALITY` in
 * src/core (accepted decision 1 of the domain document); this hand-built state uses 'left'.
 */
export const twistedRowsStocking = (shape: Shape): KnitState =>
  handState({
    mode: 'flat',
    ...shape,
    mount: (row) => (row >= 2 && row % 2 === 0 ? 'eastern' : 'western'),
    twist: (row) => (row >= 2 && row % 2 === 0 ? 'left' : 'none'),
  });

/** Garter stitch: the face alternates by row. */
export const garter = (shape: Shape): KnitState =>
  handState({ mode: 'flat', ...shape, face: (row) => (row % 2 === 0 ? 'knit' : 'purl') });

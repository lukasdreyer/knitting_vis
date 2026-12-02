import { KnitError } from './errors';
import { faceFor, mountFor, twistFor } from './rules';
import type { KnitState, Loop, LoopId, StateConfig, StitchOp } from './types';

/**
 * A foundation row of `stitches` loops on the left needle, RS facing, about to work row 1.
 *
 * Columns are counted on the RS from left to right. A right-handed knitter works an RS row
 * from the fabric's right edge to its left, so `left[0]` has the highest column.
 *
 * Loop ids are handed out along the yarn, so `yarnOrder[i] === i` always holds. In flat mode
 * the yarn leaves the foundation row at the loop that is worked first, so it runs through the
 * foundation row in the opposite direction to row 1. In round mode the cast-on is joined: the
 * yarn runs through the foundation row in the same direction as through every round.
 */
export function createState(cfg: StateConfig): KnitState {
  const { stitches, castOnMount, mode } = cfg;
  if (!Number.isInteger(stitches) || stitches < 1) {
    throw new KnitError(
      'invalid-stitch-count',
      `stitches must be a positive integer, got ${String(stitches)}`,
    );
  }
  const foundation = Array.from({ length: stitches }, (_, i): Loop => {
    const col = stitches - 1 - i;
    return {
      id: mode === 'flat' ? col : i,
      row: 0,
      col,
      mount: castOnMount,
      parent: null,
      twist: 'none',
      face: null,
      madeBy: null,
    };
  });
  const left = foundation.map((loop) => loop.id);
  return {
    mode,
    loops: new Map(foundation.map((loop) => [loop.id, loop])),
    left,
    right: [],
    yarnOrder: left.toSorted((a, b) => a - b),
    facing: 'RS',
    row: 1,
    workingYarn: 'back',
  };
}

/** The loop that the next operation will work: `left[0]`. Throws a `KnitError` if there is none. */
export function nextLoop(state: KnitState): Loop {
  const id = state.left[0];
  if (id === undefined) {
    throw new KnitError('no-loop-to-work', 'there is no loop on the left needle');
  }
  const loop = state.loops.get(id);
  if (loop === undefined) {
    throw new KnitError('unknown-loop', `loop ${String(id)} is on the left needle but unknown`);
  }
  return loop;
}

/**
 * Works `left[0]` with `op` and returns the next state; the input is not modified.
 * When the left needle runs empty the row ends: in flat mode the work is turned,
 * in round mode the next round starts at the same loop as the last one.
 */
export function applyOp(state: KnitState, op: StitchOp): KnitState {
  const old = nextLoop(state);
  const worked: Loop = {
    ...old,
    twist: twistFor(old.mount, op.entry),
    face: faceFor(op.kind, state.facing),
  };
  const made: Loop = {
    id: state.loops.size,
    row: state.row,
    col: old.col,
    mount: mountFor(op.wrap),
    parent: old.id,
    twist: 'none',
    face: null,
    madeBy: { kind: op.kind, entry: op.entry, wrap: op.wrap },
  };
  const loops = new Map(state.loops).set(worked.id, worked).set(made.id, made);
  const left = state.left.slice(1);
  const right: readonly LoopId[] = [...state.right, made.id];
  const base = {
    mode: state.mode,
    loops,
    yarnOrder: [...state.yarnOrder, made.id],
    workingYarn: op.kind === 'knit' ? 'back' : 'front',
  } as const;

  if (left.length > 0) {
    return { ...base, left, right, facing: state.facing, row: state.row };
  }
  if (state.mode === 'flat') {
    return {
      ...base,
      left: right.toReversed(),
      right: [],
      facing: state.facing === 'RS' ? 'WS' : 'RS',
      row: state.row + 1,
    };
  }
  return { ...base, left: right, right: [], facing: 'RS', row: state.row + 1 };
}

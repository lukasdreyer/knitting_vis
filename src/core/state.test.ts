import { describe, expect, it } from 'vitest';
import { KnitError, applyOp, createState, nextLoop } from './index';
import type { KnitState, Loop, StitchOp } from './index';

const KNIT: StitchOp = { kind: 'knit', entry: 'front', wrap: 'ccw' };
const PURL: StitchOp = { kind: 'purl', entry: 'front', wrap: 'ccw' };

const cols = (state: KnitState, ids: readonly number[]): number[] =>
  ids.map((id) => (state.loops.get(id) as Loop).col);

function errorCode(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    if (error instanceof KnitError) return `${error.name}:${error.code}`;
  }
  return 'no KnitError';
}

describe('createState', () => {
  it('makes a foundation row on the left needle, RS facing, yarn in back, about to work row 1', () => {
    const state = createState({ stitches: 3, castOnMount: 'eastern', mode: 'flat' });
    expect(state).toMatchObject({
      mode: 'flat',
      right: [],
      facing: 'RS',
      row: 1,
      workingYarn: 'back',
    });
    expect(state.left).toHaveLength(3);
    expect(state.loops.size).toBe(3);
    for (const loop of state.loops.values()) {
      expect(loop).toMatchObject({
        row: 0,
        mount: 'eastern',
        parent: null,
        twist: 'none',
        face: null,
        madeBy: null,
      });
    }
  });

  it.each(['flat', 'round'] as const)(
    'puts the highest column next to the tip of the left needle (%s)',
    (mode) => {
      const state = createState({ stitches: 4, castOnMount: 'western', mode });
      expect(cols(state, state.left)).toEqual([3, 2, 1, 0]);
    },
  );

  it('flat: the yarn ends at the loop that is worked first', () => {
    const state = createState({ stitches: 4, castOnMount: 'western', mode: 'flat' });
    expect(state.yarnOrder).toEqual([0, 1, 2, 3]);
    expect(cols(state, state.yarnOrder)).toEqual([0, 1, 2, 3]);
    expect(state.left).toEqual([3, 2, 1, 0]);
  });

  it('round: the yarn runs through the foundation row in working direction', () => {
    const state = createState({ stitches: 4, castOnMount: 'western', mode: 'round' });
    expect(state.yarnOrder).toEqual([0, 1, 2, 3]);
    expect(cols(state, state.yarnOrder)).toEqual([3, 2, 1, 0]);
    expect(state.left).toEqual([0, 1, 2, 3]);
  });

  it.each([0, -1, 2.5, Number.NaN])('rejects a stitch count of %s', (stitches) => {
    expect(errorCode(() => createState({ stitches, castOnMount: 'western', mode: 'flat' }))).toBe(
      'KnitError:invalid-stitch-count',
    );
  });
});

describe('applyOp', () => {
  const start = createState({ stitches: 2, castOnMount: 'western', mode: 'flat' });

  it('works left[0]: sets twist and face on the old loop and pulls a new loop through it', () => {
    const op: StitchOp = { kind: 'purl', entry: 'back', wrap: 'cw' };
    const next = applyOp(start, op);
    expect(next.loops.get(1)).toEqual({
      id: 1,
      row: 0,
      col: 1,
      mount: 'western',
      parent: null,
      twist: 'left',
      face: 'purl',
      madeBy: null,
    });
    expect(next.loops.get(2)).toEqual({
      id: 2,
      row: 1,
      col: 1,
      mount: 'eastern',
      parent: 1,
      twist: 'none',
      face: null,
      madeBy: op,
    });
    expect(next).toMatchObject({
      left: [0],
      right: [2],
      yarnOrder: [0, 1, 2],
      row: 1,
      facing: 'RS',
    });
  });

  it('leaves the working yarn in back after a knit and in front after a purl', () => {
    expect(applyOp(start, KNIT).workingYarn).toBe('back');
    expect(applyOp(start, PURL).workingYarn).toBe('front');
    expect(applyOp(applyOp(start, PURL), KNIT).workingYarn).toBe('back');
  });

  it('flat: turns the work at the end of a row and flips the facing side each time', () => {
    const row1 = applyOp(applyOp(start, KNIT), KNIT);
    expect(row1).toMatchObject({ left: [3, 2], right: [], facing: 'WS', row: 2 });
    expect(cols(row1, row1.left)).toEqual([0, 1]);
    const row2 = applyOp(applyOp(row1, PURL), PURL);
    expect(row2).toMatchObject({ left: [5, 4], right: [], facing: 'RS', row: 3 });
    expect(cols(row2, row2.left)).toEqual([1, 0]);
  });

  it('round: starts the next round at the same column and keeps the RS facing', () => {
    const round = createState({ stitches: 2, castOnMount: 'western', mode: 'round' });
    const row1 = applyOp(applyOp(round, KNIT), KNIT);
    expect(row1).toMatchObject({ left: [2, 3], right: [], facing: 'RS', row: 2 });
    expect(cols(row1, row1.left)).toEqual([1, 0]);
  });

  it('turning the work does not change the mount of any loop', () => {
    const op: StitchOp = { kind: 'knit', entry: 'front', wrap: 'cw' };
    const beforeTurn = applyOp(start, op);
    const afterTurn = applyOp(beforeTurn, op);
    expect(afterTurn.facing).toBe('WS');
    expect(afterTurn.loops.get(2)).toEqual(beforeTurn.loops.get(2));
    expect(afterTurn.loops.get(3)?.mount).toBe('eastern');
  });

  it('throws a KnitError when there is no loop on the left needle', () => {
    const empty: KnitState = { ...start, left: [] };
    expect(errorCode(() => applyOp(empty, KNIT))).toBe('KnitError:no-loop-to-work');
    expect(errorCode(() => nextLoop(empty))).toBe('KnitError:no-loop-to-work');
  });

  it('throws a KnitError when the left needle holds a loop that does not exist', () => {
    const broken: KnitState = { ...start, left: [99] };
    expect(errorCode(() => applyOp(broken, KNIT))).toBe('KnitError:unknown-loop');
  });
});

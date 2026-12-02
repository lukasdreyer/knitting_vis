import { describe, expect, it } from 'vitest';
import { KnitError, STYLES, applyOp, createState, run, step, summarize } from './index';
import type { KnitState, Pattern } from './index';

const start = createState({ stitches: 3, castOnMount: 'eastern', mode: 'flat' });
const allKnit: Pattern = () => 'knit';

describe('step', () => {
  it('asks the pattern with row, index in the row and facing side', () => {
    const calls: unknown[][] = [];
    const spy: Pattern = (...args) => {
      calls.push(args);
      return 'purl';
    };
    run(start, STYLES.western, spy, 5);
    expect(calls).toEqual([
      [1, 0, 'RS'],
      [1, 1, 'RS'],
      [1, 2, 'RS'],
      [2, 0, 'WS'],
      [2, 1, 'WS'],
    ]);
  });

  it('resolves the style against the mount of the loop about to be worked', () => {
    const next = step(start, STYLES.combination, allKnit);
    expect(next).toEqual(applyOp(start, { kind: 'knit', entry: 'back', wrap: 'ccw' }));
  });

  it('throws a KnitError when there is no loop on the left needle', () => {
    const empty: KnitState = { ...start, left: [] };
    expect(() => step(empty, STYLES.western, allKnit)).toThrow(KnitError);
  });
});

describe('run', () => {
  it('returns the given state for zero steps', () => {
    expect(run(start, STYLES.western, allKnit, 0)).toBe(start);
  });

  it('applies step the given number of times', () => {
    const twice = step(step(start, STYLES.western, allKnit), STYLES.western, allKnit);
    expect(run(start, STYLES.western, allKnit, 2)).toEqual(twice);
  });

  it.each([-1, 1.5, Number.NaN])('rejects a step count of %s', (steps) => {
    expect(() => run(start, STYLES.western, allKnit, steps)).toThrow(
      expect.objectContaining({ name: 'KnitError', code: 'invalid-step-count' }),
    );
  });
});

describe('summarize', () => {
  it('counts only live loops in a fresh state', () => {
    expect(summarize(start)).toEqual({
      twisted: 0,
      open: 0,
      live: 3,
      byRow: [{ row: 0, western: 0, eastern: 3, twisted: 0, open: 0, live: 3 }],
    });
  });

  it('counts twisted, open and live loops and mounts per row', () => {
    // Western knitting on an Eastern cast-on: the foundation row twists, row 1 stays open.
    const end = run(start, STYLES.western, allKnit, 5);
    expect(summarize(end)).toEqual({
      twisted: 3,
      open: 2,
      live: 3,
      byRow: [
        { row: 0, western: 0, eastern: 3, twisted: 3, open: 0, live: 0 },
        { row: 1, western: 3, eastern: 0, twisted: 0, open: 2, live: 1 },
        { row: 2, western: 2, eastern: 0, twisted: 0, open: 0, live: 2 },
      ],
    });
  });
});

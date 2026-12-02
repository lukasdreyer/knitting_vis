import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  PATTERN_NAMES,
  builtInPatternFactory,
  knitCase,
  knitState,
  leadingStyle,
  mount,
  patternFactory,
  stateConfig,
  stitchOp,
  style,
} from '../../tests/support/arbitraries';
import { PATTERNS, STYLES, applyOp, createState, mountFor, run, step, summarize } from './index';
import type { KnitState, Loop, StitchOp } from './index';

const ops = (): fc.Arbitrary<StitchOp[]> => fc.array(stitchOp(), { maxLength: 120 });

/** A state reached by an arbitrary sequence of operations, not bound to any style. */
const opState = (): fc.Arbitrary<KnitState> =>
  fc
    .tuple(stateConfig(), ops())
    .map(([config, sequence]) => sequence.reduce(applyOp, createState(config)));

/** Reachable states of both kinds: worked by a style and pattern, or by arbitrary operations. */
const anyState = (): fc.Arbitrary<KnitState> => fc.oneof(knitState(), opState());

const loopsOf = (state: KnitState): Loop[] => [...state.loops.values()];

function deepFreeze(state: KnitState): KnitState {
  for (const loop of state.loops.values()) {
    Object.freeze(loop.madeBy);
    Object.freeze(loop);
  }
  Object.freeze(state.left);
  Object.freeze(state.right);
  Object.freeze(state.yarnOrder);
  return Object.freeze(state);
}

/** Face on the RS of every worked loop, keyed by "row,col". */
function faceGrid(state: KnitState): Map<string, string> {
  const grid = new Map<string, string>();
  for (const loop of state.loops.values()) {
    if (loop.face !== null) grid.set(`${loop.row},${loop.col}`, loop.face);
  }
  return grid;
}

describe('core invariants', () => {
  it('the number of loops on the needles stays the cast-on count after every operation', () => {
    fc.assert(
      fc.property(stateConfig(), ops(), (config, sequence) => {
        let state = createState(config);
        for (const op of sequence) {
          state = applyOp(state, op);
          expect(state.left.length + state.right.length).toBe(config.stitches);
          expect(state.left.length).toBeGreaterThan(0);
        }
      }),
    );
  });

  it('every loop above the foundation row has its parent in the row below, in the same column', () => {
    fc.assert(
      fc.property(anyState(), (state) => {
        for (const loop of loopsOf(state)) {
          if (loop.row === 0) {
            expect(loop.parent).toBeNull();
          } else {
            const parent = state.loops.get(loop.parent as number);
            expect(parent).toMatchObject({ row: loop.row - 1, col: loop.col });
          }
        }
      }),
    );
  });

  it('the yarn runs through every loop exactly once, row after row, foundation row first', () => {
    fc.assert(
      fc.property(anyState(), (state) => {
        expect(new Set(state.yarnOrder).size).toBe(state.yarnOrder.length);
        expect(new Set(state.yarnOrder)).toEqual(new Set(state.loops.keys()));
        const rows = state.yarnOrder.map((id) => (state.loops.get(id) as Loop).row);
        expect(rows).toEqual(rows.toSorted((a, b) => a - b));
        // Ids are handed out along the yarn.
        expect(state.yarnOrder).toEqual(state.yarnOrder.map((_, i) => i));
      }),
    );
  });

  it('along the yarn the column direction alternates per row when flat and never changes in the round', () => {
    fc.assert(
      fc.property(anyState(), (state) => {
        const stitches = state.left.length + state.right.length;
        state.yarnOrder.forEach((id, position) => {
          const loop = state.loops.get(id) as Loop;
          const indexInRow = position - loop.row * stitches;
          // RS rows and rounds run from the highest column down; in flat knitting the even
          // rows are worked on the WS and so is the direction of the yarn in the foundation row.
          const descending = state.mode === 'round' || loop.row % 2 === 1;
          expect(loop.col).toBe(descending ? stitches - 1 - indexInRow : indexInRow);
        });
      }),
    );
  });

  it("a new loop's mount depends only on the wrap of the operation that made it", () => {
    fc.assert(
      fc.property(anyState(), stitchOp(), stitchOp(), (state, a, b) => {
        const sameWrap = { ...b, wrap: a.wrap };
        const madeA = applyOp(state, a).loops.get(state.loops.size);
        const madeB = applyOp(state, sameWrap).loops.get(state.loops.size);
        expect(madeA?.mount).toBe(mountFor(a.wrap));
        expect(madeB?.mount).toBe(madeA?.mount);
      }),
    );
  });

  it('a style that always works the leading leg never twists a stitch, for any pattern and mode', () => {
    fc.assert(
      fc.property(
        stateConfig(),
        leadingStyle(),
        patternFactory(),
        fc.nat({ max: 160 }),
        (config, leading, factory, steps) => {
          const pattern = factory(config.mode, config.stitches);
          const end = run(createState(config), leading, pattern, steps);
          expect(summarize(end).twisted).toBe(0);
          expect(loopsOf(end).every((loop) => loop.twist === 'none')).toBe(true);
        },
      ),
    );
  });

  it.each([
    ['western', 'western'],
    ['eastern', 'eastern'],
  ] as const)(
    'in %s style every live loop is %s-mounted after the first row, for any pattern',
    (name, expected) => {
      fc.assert(
        fc.property(
          stateConfig(),
          patternFactory(),
          fc.nat({ max: 160 }),
          (config, factory, extra) => {
            const pattern = factory(config.mode, config.stitches);
            const end = run(createState(config), STYLES[name], pattern, config.stitches + extra);
            for (const id of [...end.left, ...end.right]) {
              expect(end.loops.get(id)?.mount).toBe(expected);
            }
          },
        ),
      );
    },
  );

  it('applyOp does not modify the state it is given', () => {
    fc.assert(
      fc.property(anyState(), stitchOp(), (state, op) => {
        const before = structuredClone(state);
        deepFreeze(state);
        const next = applyOp(state, Object.freeze({ ...op }));
        expect(state).toEqual(before);
        expect(next).not.toBe(state);
        expect(next.loops).not.toBe(state.loops);
      }),
    );
  });

  it('running a + b steps equals running a steps and then b steps', () => {
    fc.assert(
      fc.property(
        stateConfig(),
        style(),
        patternFactory(),
        fc.nat({ max: 80 }),
        fc.nat({ max: 80 }),
        (config, knitStyle, factory, a, b) => {
          const pattern = factory(config.mode, config.stitches);
          const start = createState(config);
          const atOnce = run(start, knitStyle, pattern, a + b);
          expect(run(run(start, knitStyle, pattern, a), knitStyle, pattern, b)).toEqual(atOnce);
        },
      ),
    );
  });

  it('flat and round knitting give the same faces on the RS for every built-in pattern', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...PATTERN_NAMES),
        fc.integer({ min: 1, max: 40 }),
        mount(),
        style(),
        fc.nat({ max: 8 }),
        (name, stitches, castOnMount, knitStyle, rows) => {
          // Whole rows only: a partly worked WS row starts at the other edge than a round.
          const steps = rows * stitches;
          const [flat, round] = (['flat', 'round'] as const).map((mode) =>
            run(
              createState({ stitches, castOnMount, mode }),
              knitStyle,
              PATTERNS[name](mode, stitches),
              steps,
            ),
          ) as [KnitState, KnitState];
          expect(faceGrid(flat)).toEqual(faceGrid(round));
          expect(faceGrid(flat).size).toBe(steps);
        },
      ),
    );
  });

  it('the summary accounts for every loop: twisted + open + live = all, live = cast-on count', () => {
    fc.assert(
      fc.property(knitCase(), ({ config, state }) => {
        const summary = summarize(state);
        expect(summary.twisted + summary.open + summary.live).toBe(state.loops.size);
        expect(summary.live).toBe(config.stitches);
        expect(summary.byRow.map((row) => row.row)).toEqual(summary.byRow.map((_, i) => i));
        for (const row of summary.byRow) {
          expect(row.western + row.eastern).toBe(row.twisted + row.open + row.live);
        }
      }),
    );
  });

  it('a loop is twisted exactly when it was entered through its trailing leg', () => {
    fc.assert(
      fc.property(knitCase(), builtInPatternFactory(), ({ config, style: knitStyle }, factory) => {
        const pattern = factory(config.mode, config.stitches);
        let state = createState(config);
        for (let i = 0; i < config.stitches * 2; i += 1) {
          const old = state.loops.get(state.left[0] as number) as Loop;
          state = step(state, knitStyle, pattern);
          const made = state.loops.get(state.loops.size - 1) as Loop;
          const leading = old.mount === 'western' ? 'front' : 'back';
          const worked = state.loops.get(old.id) as Loop;
          expect(worked.twist !== 'none').toBe(made.madeBy?.entry !== leading);
        }
      }),
    );
  });
});

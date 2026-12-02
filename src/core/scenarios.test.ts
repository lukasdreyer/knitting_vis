// The teaching scenarios of docs/domain/knitting-model.md, run through the three rules.
import { describe, expect, it } from 'vitest';
import {
  SCENARIOS,
  SCENARIO_ROWS as ROWS,
  SCENARIO_STITCHES as STITCHES,
} from '../../tests/support/fixtures';
import type { Scenario } from '../../tests/support/fixtures';
import { createState, run, summarize } from './index';
import type { KnitState } from './index';

const knit = (scenario: Scenario): KnitState =>
  run(createState(scenario.config), scenario.style, scenario.pattern, scenario.steps);

/** Twisted loops per row, foundation row first. */
const twistedByRow = (state: KnitState): number[] =>
  summarize(state).byRow.map((row) => row.twisted);

/** Mount of each row, foundation row first; fails if a row has both mounts. */
const mountByRow = (state: KnitState): string[] =>
  summarize(state).byRow.map((row) => {
    expect([row.western, row.eastern]).toContain(0);
    return row.western > 0 ? 'W' : 'E';
  });

describe('teaching scenarios', () => {
  it('Western, flat stocking stitch: nothing twists', () => {
    const end = knit(SCENARIOS.westernFlatStockinette);
    expect(summarize(end)).toMatchObject({ twisted: 0, open: STITCHES * ROWS, live: STITCHES });
    expect(mountByRow(end)).toEqual(['W', 'W', 'W', 'W', 'W', 'W', 'W']);
  });

  it('Combination, flat stocking stitch: nothing twists, mounts alternate by row', () => {
    const end = knit(SCENARIOS.combinationFlatStockinette);
    expect(summarize(end)).toMatchObject({ twisted: 0, open: STITCHES * ROWS, live: STITCHES });
    // Row 0 is the cast-on; knit rows (odd) make Western loops, purl rows (even) Eastern ones.
    expect(mountByRow(end)).toEqual(['W', 'W', 'E', 'W', 'E', 'W', 'E']);
  });

  it('cw purl, then knit through the front: every loop made by a purl row twists, no other', () => {
    const end = knit(SCENARIOS.easternPurlWesternKnitFlatStockinette);
    // Rows 2 and 4 were made by purl rows and worked by the knit rows 3 and 5.
    // Row 6 was made by a purl row too but is still live. The foundation row is worked
    // by a knit row and stays open, because the cast-on is Western-mounted.
    expect(twistedByRow(end)).toEqual([0, 0, STITCHES, 0, STITCHES, 0, 0]);
    expect(mountByRow(end)).toEqual(['W', 'W', 'E', 'W', 'E', 'W', 'E']);
    for (const loop of end.loops.values()) {
      if (loop.twist !== 'none') expect(loop.madeBy?.kind).toBe('purl');
    }
  });

  it('Combination in the round, stocking stitch: only knit stitches occur, nothing twists', () => {
    const end = knit(SCENARIOS.combinationRoundStockinette);
    expect(summarize(end)).toMatchObject({ twisted: 0, open: STITCHES * ROWS, live: STITCHES });
    for (const loop of end.loops.values()) {
      expect(loop.madeBy?.kind ?? 'knit').toBe('knit');
    }
  });

  it('Combination in the round, ribbing, fixed front purl entry: the purl columns twist', () => {
    const end = knit(SCENARIOS.combinationFrontPurlRoundRib);
    // The first purl round works the Western cast-on through the front: open. From then on
    // each purl works a loop made by a cw purl through the front: twisted.
    expect(twistedByRow(end)).toEqual([0, 4, 4, 4, 4, 4, 0]);
    for (const loop of end.loops.values()) {
      if (loop.twist !== 'none') expect(loop).toMatchObject({ face: 'purl', mount: 'eastern' });
    }
  });

  // The domain document used to claim that purl loops twist in garter stitch as well.
  // They do not: in garter every purl round works loops that a knit round made (Western).
  it('Combination in the round, garter, fixed front purl entry: nothing twists', () => {
    const end = knit(SCENARIOS.combinationFrontPurlRoundGarter);
    expect(summarize(end)).toMatchObject({ twisted: 0, open: STITCHES * ROWS, live: STITCHES });
    expect(mountByRow(end)).toEqual(['W', 'W', 'E', 'W', 'E', 'W', 'E']);
  });

  it.each(Object.values(SCENARIOS))('$name: fixture expectation holds for every loop', (s) => {
    const end = knit(s);
    expect(s.steps).toBe(STITCHES * ROWS);
    for (const loop of end.loops.values()) {
      const expected = loop.face !== null && s.expectTwisted(loop);
      expect(loop.twist !== 'none', `row ${loop.row}, col ${loop.col}`).toBe(expected);
    }
  });
});

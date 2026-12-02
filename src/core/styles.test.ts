import { describe, expect, it } from 'vitest';
import { PATTERNS, STYLES, createState, resolveOp, run, summarize } from './index';
import type { Entry, Mount, StyleName, Wrap } from './index';

describe('STYLES', () => {
  // The table "Knitting styles" of the domain document.
  it.each<[StyleName, Entry | 'leading', Wrap, Entry | 'leading', Wrap]>([
    ['western', 'front', 'ccw', 'front', 'ccw'],
    ['eastern', 'back', 'cw', 'back', 'cw'],
    ['combination', 'leading', 'ccw', 'leading', 'cw'],
    ['westernCrossed', 'back', 'ccw', 'back', 'ccw'],
    ['easternCrossed', 'front', 'cw', 'front', 'cw'],
  ])('%s: knit %s/%s, purl %s/%s', (name, knitEntry, knitWrap, purlEntry, purlWrap) => {
    expect(STYLES[name]).toEqual({
      id: name,
      knit: { entry: knitEntry, wrap: knitWrap },
      purl: { entry: purlEntry, wrap: purlWrap },
    });
  });
});

describe('resolveOp', () => {
  it('uses the entry and wrap of the matching half of the style', () => {
    expect(resolveOp(STYLES.eastern, 'knit', 'western')).toEqual({
      kind: 'knit',
      entry: 'back',
      wrap: 'cw',
    });
    expect(resolveOp(STYLES.western, 'purl', 'eastern')).toEqual({
      kind: 'purl',
      entry: 'front',
      wrap: 'ccw',
    });
  });

  it.each<[Mount, Entry]>([
    ['western', 'front'],
    ['eastern', 'back'],
  ])("replaces 'leading' for a %s-mounted loop by %s", (incoming, entry) => {
    expect(resolveOp(STYLES.combination, 'knit', incoming)).toEqual({
      kind: 'knit',
      entry,
      wrap: 'ccw',
    });
    expect(resolveOp(STYLES.combination, 'purl', incoming)).toEqual({
      kind: 'purl',
      entry,
      wrap: 'cw',
    });
  });
});

describe('built-in styles in flat stocking stitch, 6 rows of 8 stitches', () => {
  const STITCHES = 8;
  const ROWS = 6;
  const W = 'western';
  const E = 'eastern';

  // Cast-on mount is the one the style produces itself, so the foundation row behaves like
  // every other row. Mounts are listed for rows 1 to 6; odd rows are knit, even rows purled.
  it.each<[StyleName, Mount, Mount[], number]>([
    ['western', W, [W, W, W, W, W, W], 0],
    ['eastern', E, [E, E, E, E, E, E], 0],
    ['combination', W, [W, E, W, E, W, E], 0],
    ['combination', E, [W, E, W, E, W, E], 0],
    ['westernCrossed', W, [W, W, W, W, W, W], STITCHES * ROWS],
    ['easternCrossed', E, [E, E, E, E, E, E], STITCHES * ROWS],
  ])('%s on a %s cast-on: mounts %j, %i twisted', (name, castOnMount, mounts, twisted) => {
    const start = createState({ stitches: STITCHES, castOnMount, mode: 'flat' });
    const end = run(start, STYLES[name], PATTERNS.stockinette('flat', STITCHES), STITCHES * ROWS);
    const summary = summarize(end);

    expect(summary.twisted).toBe(twisted);
    expect(summary.open).toBe(STITCHES * ROWS - twisted);
    expect(summary.live).toBe(STITCHES);
    expect(summary.byRow.slice(1).map((row) => (row.western === STITCHES ? W : E))).toEqual(mounts);
    for (const row of summary.byRow) {
      expect([row.western, row.eastern].toSorted()).toEqual([0, STITCHES]);
    }
    for (const loop of end.loops.values()) {
      expect(loop.face).toBe(loop.row === ROWS ? null : 'knit');
    }
  });

  it('a style meeting a cast-on of the other mount twists the foundation row only', () => {
    const start = createState({ stitches: STITCHES, castOnMount: 'eastern', mode: 'flat' });
    const end = run(start, STYLES.western, PATTERNS.stockinette('flat', STITCHES), STITCHES * ROWS);
    expect(summarize(end).byRow.map((row) => row.twisted)).toEqual([STITCHES, 0, 0, 0, 0, 0, 0]);
  });
});

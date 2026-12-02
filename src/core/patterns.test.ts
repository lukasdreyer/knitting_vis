import { describe, expect, it } from 'vitest';
import { PATTERNS, STYLES, createState, run } from './index';
import type { Facing, Mode, PatternName } from './index';

const STITCHES = 4;

/** The stitches a knitter works, row by row in working order, as "k"/"p" strings. */
function worked(name: PatternName, mode: Mode, rows: number): string[] {
  const pattern = PATTERNS[name](mode, STITCHES);
  return Array.from({ length: rows }, (_, r) => {
    const facing: Facing = mode === 'flat' && r % 2 === 1 ? 'WS' : 'RS';
    return Array.from({ length: STITCHES }, (_, i) => pattern(r + 1, i, facing)[0]).join('');
  });
}

/** The RS faces of the first `rows` rows, top row first, columns left to right, as "k"/"p". */
function fabric(name: PatternName, mode: Mode, rows: number): string[] {
  const start = createState({ stitches: STITCHES, castOnMount: 'western', mode });
  const end = run(start, STYLES.western, PATTERNS[name](mode, STITCHES), rows * STITCHES);
  const grid = Array.from({ length: rows }, () => Array<string>(STITCHES).fill('?'));
  for (const loop of end.loops.values()) {
    const cells = grid[rows - 1 - loop.row];
    if (cells && loop.face) cells[loop.col] = loop.face[0] as string;
  }
  return grid.map((cells) => cells.join(''));
}

describe('PATTERNS: stitches to work', () => {
  it.each<[PatternName, Mode, string[]]>([
    ['stockinette', 'flat', ['kkkk', 'pppp', 'kkkk', 'pppp']],
    ['stockinette', 'round', ['kkkk', 'kkkk', 'kkkk', 'kkkk']],
    ['garter', 'flat', ['kkkk', 'kkkk', 'kkkk', 'kkkk']],
    ['garter', 'round', ['kkkk', 'pppp', 'kkkk', 'pppp']],
    ['rib1x1', 'flat', ['kpkp', 'kpkp', 'kpkp', 'kpkp']],
    ['rib1x1', 'round', ['kpkp', 'kpkp', 'kpkp', 'kpkp']],
    ['rib2x2', 'flat', ['kkpp', 'kkpp', 'kkpp', 'kkpp']],
    ['rib2x2', 'round', ['kkpp', 'kkpp', 'kkpp', 'kkpp']],
    ['seed', 'flat', ['kpkp', 'pkpk', 'kpkp', 'pkpk']],
    ['seed', 'round', ['kpkp', 'pkpk', 'kpkp', 'pkpk']],
  ])('%s, %s', (name, mode, expected) => {
    expect(worked(name, mode, 4)).toEqual(expected);
  });

  it('flat ribbing over an odd stitch count starts WS rows with the other stitch', () => {
    const rib = PATTERNS.rib1x1('flat', 3);
    expect([0, 1, 2].map((i) => rib(1, i, 'RS'))).toEqual(['knit', 'purl', 'knit']);
    expect([0, 1, 2].map((i) => rib(2, i, 'WS'))).toEqual(['purl', 'knit', 'purl']);
  });

  it('in the round the RS always faces, whatever the caller passes', () => {
    const garter = PATTERNS.garter('round', STITCHES);
    expect(garter(2, 0, 'WS')).toBe(garter(2, 0, 'RS'));
    expect(garter(2, 0, 'WS')).toBe('purl');
  });
});

describe('PATTERNS: resulting fabric on the RS (top row first)', () => {
  // Shrunk counter-example of an earlier version of the property "flat and round knitting
  // give the same faces": it compared partly worked rows, which cannot agree.
  it('a partly worked WS row starts at the other edge of the fabric than a round', () => {
    const partial = (mode: Mode): number[] => {
      const start = createState({ stitches: 3, castOnMount: 'western', mode });
      const end = run(start, STYLES.western, PATTERNS.stockinette(mode, 3), 4);
      return [...end.loops.values()].filter((l) => l.row === 1 && l.face).map((l) => l.col);
    };
    expect(partial('flat')).toEqual([0]);
    expect(partial('round')).toEqual([2]);
  });

  it.each<[PatternName, string[]]>([
    ['stockinette', ['kkkk', 'kkkk', 'kkkk', 'kkkk']],
    ['garter', ['pppp', 'kkkk', 'pppp', 'kkkk']],
    ['rib1x1', ['pkpk', 'pkpk', 'pkpk', 'pkpk']],
    ['rib2x2', ['ppkk', 'ppkk', 'ppkk', 'ppkk']],
    ['seed', ['kpkp', 'pkpk', 'kpkp', 'pkpk']],
  ])('%s is the same flat and in the round', (name, expected) => {
    expect(fabric(name, 'flat', 4)).toEqual(expected);
    expect(fabric(name, 'round', 4)).toEqual(expected);
  });
});

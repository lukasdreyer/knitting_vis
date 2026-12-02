import { describe, expect, it } from 'vitest';
import { TWIST_CHIRALITY, faceFor, leadingSide, mountFor, twistFor } from './index';
import type { Entry, Facing, Kind, Mount, Wrap } from './index';

describe('definition of mount', () => {
  it.each<[Mount, Entry]>([
    ['western', 'front'],
    ['eastern', 'back'],
  ])('the leading leg of a %s-mounted loop is at the %s', (mount, side) => {
    expect(leadingSide(mount)).toBe(side);
  });
});

describe('rule 1: wrap decides the mount of the new loop', () => {
  it.each<[Wrap, Mount]>([
    ['ccw', 'western'],
    ['cw', 'eastern'],
  ])('%s wrap makes a %s-mounted loop', (wrap, mount) => {
    expect(mountFor(wrap)).toBe(mount);
  });
});

describe('rule 2: entry versus mount decides twist of the old loop', () => {
  it.each<[Mount, Entry, boolean]>([
    ['western', 'front', false],
    ['western', 'back', true],
    ['eastern', 'back', false],
    ['eastern', 'front', true],
  ])('%s mount entered through the %s: twisted = %s', (mount, entry, twisted) => {
    expect(twistFor(mount, entry) !== 'none').toBe(twisted);
  });
});

// CONFIRM WITH SWATCH: unconfirmed default, open question 1 of the domain document.
// To flip the chirality, swap 'left' and 'right' here and in TWIST_CHIRALITY (rules.ts).
describe('twist chirality', () => {
  it('Western mount entered through the back crosses left, Eastern through the front right', () => {
    expect(twistFor('western', 'back')).toBe('left');
    expect(twistFor('eastern', 'front')).toBe('right');
    expect(TWIST_CHIRALITY).toEqual({ western: 'left', eastern: 'right' });
  });
});

describe('rule 3: stitch kind and facing side decide the face', () => {
  it.each<[Kind, Facing, Kind]>([
    ['knit', 'RS', 'knit'],
    ['purl', 'WS', 'knit'],
    ['purl', 'RS', 'purl'],
    ['knit', 'WS', 'purl'],
  ])('%s with the %s facing shows a %s face on the RS', (kind, facing, face) => {
    expect(faceFor(kind, facing)).toBe(face);
  });
});

// The three rules of docs/domain/knitting-model.md, one function each,
// plus the twist chirality table (accepted decision 1 of that document).
import type { Entry, Facing, Kind, Mount, Twist, Wrap } from './types';

/** The side of the needle on which the leading leg sits (definition of mount). */
export function leadingSide(mount: Mount): Entry {
  return mount === 'western' ? 'front' : 'back';
}

/** Rule 1: the wrap decides the mount of the new loop, for knit and for purl alike. */
export function mountFor(wrap: Wrap): Mount {
  return wrap === 'ccw' ? 'western' : 'eastern';
}

// Which leg lies on top in a twisted loop, keyed by the mount the loop had when it was
// worked through its trailing leg (Western: entered through the back; Eastern: entered
// through the front). This assignment was accepted by the user on 2026-12-02, see "Decisions
// accepted by the user" (item 1) in docs/domain/knitting-model.md. To flip it, swap the two
// values here and in the table test "twist chirality" in rules.test.ts.
export const TWIST_CHIRALITY: Readonly<Record<Mount, Exclude<Twist, 'none'>>> = {
  western: 'left',
  eastern: 'right',
};

/** Rule 2: entry through the leading leg leaves the old loop open, through the trailing leg twists it. */
export function twistFor(mount: Mount, entry: Entry): Twist {
  return entry === leadingSide(mount) ? 'none' : TWIST_CHIRALITY[mount];
}

/** Rule 3: knit with the RS facing, or purl with the WS facing, shows a knit face on the RS. */
export function faceFor(kind: Kind, facing: Facing): Kind {
  const other: Kind = kind === 'knit' ? 'purl' : 'knit';
  return facing === 'RS' ? kind : other;
}

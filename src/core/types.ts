// Contract types of the core knitting model.
// Mirrors docs/plans/00-overview.md; change both in the same commit.
// Terms are defined in docs/domain/knitting-model.md.

/** Western: leading leg in front of the needle. Eastern: leading leg behind. */
export type Mount = 'western' | 'eastern';
/** Wrap direction seen looking at the right needle's tip pointing at the viewer. */
export type Wrap = 'ccw' | 'cw';
/** Which leg the right needle enters through: front loop or back loop. */
export type Entry = 'front' | 'back';
export type Kind = 'knit' | 'purl';
/** Which leg lies on top where the legs cross, seen from the right side. */
export type Twist = 'none' | 'left' | 'right';
export type LoopId = number;
export type Facing = 'RS' | 'WS';
export type Mode = 'flat' | 'round';

export interface StitchOp {
  readonly kind: Kind;
  readonly entry: Entry;
  readonly wrap: Wrap;
}

export interface Loop {
  readonly id: LoopId;
  /** 0 is the foundation row. */
  readonly row: number;
  /** Column in the fabric, counted on the right side from left to right. */
  readonly col: number;
  /** Mount while live; kept after the loop is worked. */
  readonly mount: Mount;
  /** Loop this one was pulled through; null in the foundation row. */
  readonly parent: LoopId | null;
  /** Set when the loop is worked; 'none' while live. */
  readonly twist: Twist;
  /** Appearance on the right side; set when the loop is worked, null while live. */
  readonly face: Kind | null;
  /** Operation that made this loop; null in the foundation row. */
  readonly madeBy: StitchOp | null;
}

export interface KnitState {
  readonly mode: Mode;
  readonly loops: ReadonlyMap<LoopId, Loop>;
  /** Loops still to work this row; [0] is next to the left needle's tip. */
  readonly left: readonly LoopId[];
  /** Loops made this row; the last one is next to the right needle's tip. */
  readonly right: readonly LoopId[];
  /** All loops in the order the yarn runs through them, foundation row first. */
  readonly yarnOrder: readonly LoopId[];
  /** Side of the fabric facing the knitter. */
  readonly facing: Facing;
  /** Row currently being worked; 1 is the first row above the foundation. */
  readonly row: number;
  readonly workingYarn: 'front' | 'back';
}

export interface StyleHalf {
  /** 'leading' means: enter through whichever leg is leading. */
  readonly entry: Entry | 'leading';
  readonly wrap: Wrap;
}

export interface Style {
  readonly id: string;
  readonly knit: StyleHalf;
  readonly purl: StyleHalf;
}

export type Pattern = (row: number, indexInRow: number, facing: Facing) => Kind;

export interface StateConfig {
  readonly stitches: number;
  readonly castOnMount: Mount;
  readonly mode: Mode;
}

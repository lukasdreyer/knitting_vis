// Contract types of the yarn geometry.
// Mirrors docs/plans/00-overview.md; change both in the same commit.
// Coordinate system and units are defined in docs/domain/knitting-model.md:
// millimetres, +x to the knitter's right, +y up, +z towards the knitter.

import type { LoopId } from '../core/types';

export type Vec3 = readonly [number, number, number];

export interface PhysicalParams {
  /** Yarn diameter in mm. */
  readonly yarnDiameter: number;
  /** Needle diameter in mm. */
  readonly needleDiameter: number;
  /** 0 (loose) to 1 (tight); slack in stitch length, see the domain document. */
  readonly tension: number;
}

/**
 * What a stretch of yarn is.
 * - `leadingLeg` / `trailingLeg`: the two legs of a loop. The leading leg is the one on the
 *   knitter's right (+x) where it meets the head, on either needle and in the fabric, so
 *   "leading leg in front of the needle" is equivalent to Western mount everywhere in a scene.
 * - `head`: for a live loop the half turn over the top of the needle, from where the yarn is
 *   level with the needle axis in front to where it is level with it behind; otherwise the
 *   top arc. The legs of a live loop therefore include the yarn that lies against the lower
 *   half of the needle.
 * - `sinker`: the half of the connection to the neighbouring loop that belongs to this loop
 *   (also the yarn tail of the first loop and the selvedge turn at the end of a flat row).
 * - `working`: the working yarn leaving the last made loop.
 * - `roundJump`: in round mode the fabric is drawn as a flat strip; this is the artificial
 *   run from the end of one round back to the start of the next, to be faded by renderers.
 */
export type YarnPart = 'leadingLeg' | 'trailingLeg' | 'head' | 'sinker' | 'working' | 'roundJump';

/**
 * A labelled stretch of the yarn centre-line: `points[start] … points[end]`, both inclusive.
 * Spans are listed in yarn order and tile the points: the first starts at 0, each next span
 * starts at the previous span's `end`, the last ends at `points.length - 1`.
 */
export interface YarnSpan {
  readonly loopId: LoopId | null;
  readonly part: YarnPart;
  readonly start: number;
  readonly end: number;
}

export type WarningCode =
  /** Yarn centre-lines come closer than one yarn diameter (minus tolerance). */
  | 'overlap'
  /** A parameter was outside PARAM_RANGES, or the stitch length is too short for the layout. */
  | 'clamped';

export interface SceneWarning {
  readonly code: WarningCode;
  readonly loopId?: LoopId;
}

export interface NeedlePlacement {
  readonly id: 'left' | 'right';
  /** Position of the tip end of the axis. */
  readonly tip: Vec3;
  /** Unit vector along the axis, pointing from the blunt end towards the tip. */
  readonly direction: Vec3;
  readonly diameter: number;
  /** The needle occupies `tip - s * direction` for `s` in `[0, length]`. */
  readonly length: number;
}

export interface LoopPlacement {
  /**
   * Live loop: the point on the needle axis the loop is wrapped around.
   * Worked loop: the middle of the loop in the fabric plane.
   */
  readonly center: Vec3;
  readonly onNeedle: 'left' | 'right' | null;
}

export interface YarnScene {
  readonly yarn: {
    readonly points: readonly Vec3[];
    readonly radius: number;
    readonly spans: readonly YarnSpan[];
  };
  readonly needles: readonly NeedlePlacement[];
  readonly loops: ReadonlyMap<LoopId, LoopPlacement>;
  /** Encloses the yarn tube and the needle cylinders. */
  readonly bounds: { readonly min: Vec3; readonly max: Vec3 };
  readonly warnings: readonly SceneWarning[];
}

export interface StitchMetrics {
  /** Yarn length of one stitch, in mm. */
  readonly stitchLength: number;
  /** Column spacing of the fabric, in mm. */
  readonly stitchWidth: number;
  /** Row spacing of the fabric, in mm. */
  readonly rowHeight: number;
  /** Relative slack `s` in `ℓ = ℓ_min · (1 + s)`. */
  readonly slack: number;
}

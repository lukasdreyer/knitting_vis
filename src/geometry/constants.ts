// Every tunable constant of the yarn geometry lives here.
// Lengths marked "yarn diameters" are multiplied by the yarn diameter; the whole layout is
// computed in yarn diameters and scaled to millimetres at the end.
// The values are tuned by eye on the `npm run geometry:dump` projections and frozen by the
// golden files in tests/golden/geometry.

// ── Stitch length and tension ───────────────────────────────────────────

/** Largest relative slack in stitch length, reached at tension 0 (`s_max` in the domain document). */
export const S_MAX = 0.4;

/**
 * Length of each of the "two legs" in `ℓ_min ≈ π·(d_n + d_y) + two legs`, in yarn diameters.
 * It is the way from where a loop passes through its parent up to where its legs part to go
 * round the needle (INTERLOCK + PART_RISE), plus what the lowest needle position (NEEDLE_REST)
 * adds to the way round the needle compared with its circumference.
 */
export const MIN_LEG = 2.85;

/**
 * Factor on the bracket above that accounts for the yarn running on to the neighbouring loop.
 * Live loops are spaced one stitch width apart, so about a quarter of the stitch length is
 * spent between loops; without this factor the tightest loop would not reach round the needle.
 */
export const NEIGHBOUR_FACTOR = 1.4;

// ── Fabric proportions (Munden: spacing proportional to stitch length) ──

/** Stitch width = stitch length / K_WALE. */
export const K_WALE = 4;
/** Row height = stitch length / K_COURSE. */
export const K_COURSE = 5.3;

// ── Jamming limits (Peirce: multiples of the yarn diameter) ─────────────

/** Smallest stitch width, in yarn diameters. Peirce's limit is 4; the rest is margin. */
export const JAM_WIDTH = 4.5;
/** Smallest row height, in yarn diameters. Peirce's limit is 2·√3 ≈ 3.46. */
export const JAM_HEIGHT = 3.6;

// ── Shape of a loop in the fabric ───────────────────────────────────────

/** Distance of heads, sinkers and legs from the fabric's middle plane, in yarn diameters. */
export const Z_AMPLITUDE = 0.55;
/** Smallest half-distance between the two legs where they pass through the parent loop, in yarn diameters. */
export const NECK_MIN = 0.52;
/** The same half-distance as a fraction of the stitch width, used when that is larger. */
export const NECK_FRACTION = 0.14;
/** Height of a head (or sinker) arc as a fraction of its half-width. */
export const HEAD_ASPECT = 0.72;
/** How far the top of a loop's head lies above the necks of the loop pulled through it, in yarn diameters. */
export const INTERLOCK = 1.5;
/** cos 45°: where the intermediate control point of a head or sinker arc sits. */
export const ARC_MID = Math.SQRT1_2;

// ── Twisted loops ───────────────────────────────────────────────────────

/** Height of the leg crossing above the top of the parent's head, in yarn diameters. */
export const TWIST_RISE = 1;
/** z distance between the two legs where they cross, in yarn diameters. */
export const TWIST_SEPARATION = 1;
/**
 * With equal faces of loop and parent: how much further than Z_AMPLITUDE the nearer leg is
 * from the fabric's middle plane at the crossing, in yarn diameters. It keeps that leg clear
 * of the child's sinker, which passes on the other side. The other leg is TWIST_SEPARATION
 * further out still.
 */
export const TWIST_NEAR = 0.15;
/**
 * With opposite faces: middle of the crossing in z, in yarn diameters towards the side away
 * from the parent's head.
 */
export const TWIST_MIXED_OFFSET = 0.15;
/**
 * Share of its z offset at the crossing that a leg already has where it leaves the parent
 * loop and still has at the control point after the crossing.
 */
export const TWIST_LEAD = 0.5;
/** Smallest height of the control point between crossing and shoulder above the crossing, in yarn diameters. */
export const TWIST_SPREAD_RISE = 0.6;

// ── Live loops and needles ──────────────────────────────────────────────

/**
 * How far above the top of the parent's head the two legs of a live loop part to go round
 * the needle, in yarn diameters. One diameter keeps the leg that passes behind the needle
 * clear of the parent's head however low the needle sits.
 */
export const PART_RISE = 1;
/**
 * Lowest position of a needle: how far its wrap circle stays above the parting point, in yarn
 * diameters. At zero the legs would meet the needle head-on and kink.
 */
export const NEEDLE_REST = 0.5;
/** Largest angle between two control points on the arc around a needle, in radians. */
export const ARC_STEP = Math.PI / 8;
/** A leg from the parent loop to the needle gets a middle control point when longer than this, in yarn diameters. */
export const LEG_SPLIT = 2;
/** Gap between the two needle tips, in yarn diameters. */
export const TIP_GAP = 1.5;
/** Needle length beyond the width of the fabric, in stitch widths. */
export const NEEDLE_EXTRA_STITCHES = 6;

// ── Selvedge, round jump, working yarn ──────────────────────────────────

/** How far the turn at the end of a flat row bulges out, as a fraction of the row height. */
export const EDGE_BULGE = 0.4;
/** Distance of the round jump behind the fabric, in yarn diameters. */
export const ROUND_JUMP_DEPTH = 3.5;
/** How far beyond the edge of the fabric the round jump starts to turn back, in yarn diameters. */
export const ROUND_JUMP_MARGIN = 0.5;
/** Distances of the working yarn's three control points from the needle surface, in yarn diameters. */
export const WORKING_CLEARANCE = [1.5, 3, 5] as const;
/** How far the working yarn runs to the knitter's right, in stitch widths. */
export const WORKING_REACH = 3;

// ── Sampling ────────────────────────────────────────────────────────────

/** Largest distance between the sampled polyline and the spline, as a fraction of the yarn radius. */
export const CHORD_TOLERANCE = 0.02;
/** Largest distance between consecutive sampled points, in yarn diameters. */
export const MAX_STEP = 0.35;

// ── Clearance ───────────────────────────────────────────────────────────

/**
 * Two points of the yarn are "adjacent" (not checked against each other) when no more than
 * this many yarn diameters of yarn lie between them. π/2 is half a turn of the tightest bend
 * a yarn can make without overlapping itself (centre-line radius of half a yarn diameter).
 */
export const ADJACENT_ARC = Math.PI / 2;
/** ε in "overlap if clearance < d_y·(1 − ε)". Yarn is soft; a tenth of squeeze is not reported. */
export const OVERLAP_TOLERANCE = 0.1;
/** Edge length of the search grid for the clearance, in yarn diameters. */
export const CLEARANCE_CELL = 1.5;

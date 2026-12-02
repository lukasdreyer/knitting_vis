// Every tunable constant of the yarn geometry lives here.
// Lengths marked "yarn diameters" are multiplied by the yarn diameter; the whole layout is
// computed in yarn diameters and scaled to millimetres at the end.
// The values are tuned by eye on the `npm run geometry:dump` projections and frozen by the
// golden files in tests/golden/geometry.

// ── Stitch length and tension ───────────────────────────────────────────

/** Largest relative slack in stitch length, reached at tension 0 (`s_max` in the domain document). */
export const S_MAX = 0.2;

// ── Fabric proportions (Munden: spacing proportional to stitch length) ──

/**
 * Stitch width = stitch length / K_WALE. Munden's value for real fabric is about 3.8. It is
 * larger here because a rigid tube needs more length on the needle than real yarn does: the
 * loop cannot be shorter than the circle round the needle, and on top of that come the way
 * through the parent loop and the link to the next loop one stitch width away. See the
 * domain document, "Physical parameters".
 */
export const K_WALE = 5.95;
/** Row height = stitch length / K_COURSE. Munden: about 5.0; larger here for the same reason. */
export const K_COURSE = 7.4;

/**
 * Yarn between two neighbouring live loops (the two sinker halves), in stitch widths: two
 * quarter turns of half-width `b1` and height HEAD_ASPECT·`b1`.
 */
export const LINK_LENGTH = 0.985;
/**
 * Length of each of the "two legs" in `ℓ_min = factor · (π·(d_n + d_y) + two legs)`, in yarn
 * diameters: the way from the neck up through the parent loop to where the legs part
 * (INTERLOCK + PART_RISE), plus what the lowest needle position (NEEDLE_REST) and the lean of
 * the legs add to the way round the needle compared with its circumference. Measured on the
 * layout (4.5 … 5.6 for both legs together, most in ribbing with its longer sinkers) and rounded up, so
 * that at tension 1 the needle sits a little above its lowest position.
 */
export const MIN_LEG = 2.9;
/**
 * Factor on the bracket above that accounts for the link to the neighbouring loop. Live loops
 * are one stitch width `w = ℓ / K_WALE` apart, so the link takes the share LINK_LENGTH / K_WALE
 * of the stitch length: ℓ_min = bracket + LINK_LENGTH · ℓ_min / K_WALE.
 */
export const NEIGHBOUR_FACTOR = K_WALE / (K_WALE - LINK_LENGTH);

// ── Jamming limits (Peirce: multiples of the yarn diameter) ─────────────

/** Smallest stitch width, in yarn diameters. Peirce's limit is 4; the rest is margin. */
export const JAM_WIDTH = 4.5;
/** Smallest row height, in yarn diameters. Peirce's limit is 2·√3 ≈ 3.46. */
export const JAM_HEIGHT = 3.7;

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
export const PART_RISE = 0.4;
/**
 * Lowest position of a needle: how far its wrap circle stays above the parting point, in yarn
 * diameters. At zero the legs would meet the needle head-on and kink.
 */
export const NEEDLE_REST = 0.6;
/**
 * Half-distance along the needle between the legs of a live loop, as a fraction of the stitch
 * width; at least what it is where the legs pass the head of the parent loop. The legs lean
 * outwards on their way up, which keeps them from looking like two rigid posts.
 */
export const LIVE_SPREAD = 0.25;
/** Largest half-distance between the legs on the needle, as a fraction of the wrap radius (needles thinner than the yarn). */
export const HELIX_MAX = 0.9;
/** Smallest half-distance between the legs on the needle, in yarn diameters. */
export const LIVE_SPREAD_MIN = 0.5;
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
/** How far the jump that is still to be finished rises on its way across, in row heights. */
export const PENDING_JUMP_RISE = 0.3;
/** Distance of the round jump behind the fabric, in yarn diameters. */
export const ROUND_JUMP_DEPTH = 3.5;
/** How far beyond the edge of the fabric the round jump starts to turn back, in yarn diameters. */
export const ROUND_JUMP_MARGIN = 0.5;
// The working yarn leaves the last loop in a few control points before it runs off to the
// knitter's right. Each row below is [along, dx, dy, depth]: `along` in the direction the yarn
// was travelling and `dx` to the knitter's right, both from the starting point; `dy` upwards
// from it; `depth` the distance from the fabric's middle plane on the side the yarn is held
// (null: still where the sinker is). All in yarn diameters.

/** Held on the side its sinker is on (the usual case): peel off the fabric and turn. */
export const WORKING_OUT: readonly (readonly [number, number, number, number | null])[] = [
  [0.6, 0, -0.35, 1.25],
  [0.6, 0.3, -0.3, 2.45],
  [0.6, 1.8, 0.2, 3.55],
];
/**
 * Held on the other side, at an edge of the fabric: out past the edge, then across. Here
 * `along` counts from the edge of the fabric.
 */
export const WORKING_EDGE: readonly (readonly [number, number, number, number | null])[] = [
  [0, 0, -0.55, null],
  [1.1, 0, -0.7, 0.5],
  [1.6, 0.6, -0.4, 2.4],
];
/**
 * Held on the other side, with fabric ahead: through the gap between two columns. Here
 * `along` is a fraction of the way from the end of the sinker to the middle of the gap.
 */
export const WORKING_THROUGH: readonly (readonly [number, number, number, number])[] = [
  [1, 0, 0.3, 0.9],
  [0.7, 0, 0.5, 2.4],
  [0, 0.9, 0.6, 4.2],
];
/**
 * After a finished round, held in front: round the edge of the strip from behind, as
 * [distance beyond the edge, dy, depth].
 */
export const WORKING_ROUND_EDGE: readonly (readonly [number, number, number])[] = [
  [2.0, 0, -1.2],
  [2.6, 0.3, 1.5],
  [3.6, 0.6, 4.2],
];
/** How far below the shoulder of the loop underneath the yarn passes on its way out past an edge, in yarn diameters. */
export const WORKING_EDGE_CLEARANCE = 1.1;
/** Distances of the last two control points of the working yarn from the wrap circle of the needles, in yarn diameters. */
export const WORKING_FAR = [2.5, 4.5] as const;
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

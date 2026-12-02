// Centripetal Catmull-Rom spline through control points, sampled to a polyline.

import type { Vec3 } from './types';

export interface SampleOptions {
  /** Largest allowed distance between the polyline and the spline. */
  readonly chordTolerance: number;
  /** Largest allowed distance between consecutive sampled points. */
  readonly maxStep: number;
}

export interface SampledCurve {
  readonly points: Vec3[];
  /** `points[controlIndex[i - from]]` is control point `i`, for `i` in `[from, to]`. */
  readonly controlIndex: number[];
}

interface Segment {
  readonly p1: Vec3;
  readonly p2: Vec3;
  /** Hermite tangents for the parameter range [0, 1]. */
  readonly m1: Vec3;
  readonly m2: Vec3;
}

const knot = (a: Vec3, b: Vec3): number =>
  Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));

/**
 * Hermite form of the segment from `control[i]` to `control[i + 1]`.
 * At the ends of the list the missing neighbour is the mirror image of the inner one.
 * Coincident control points are not allowed.
 */
function segment(control: readonly Vec3[], i: number): Segment {
  const p1 = control[i]!;
  const p2 = control[i + 1]!;
  const p0 = control[i - 1];
  const p3 = control[i + 2];
  const dt1 = knot(p1, p2);
  const dt0 = p0 ? knot(p0, p1) : dt1;
  const dt2 = p3 ? knot(p2, p3) : dt1;
  const m1: [number, number, number] = [0, 0, 0];
  const m2: [number, number, number] = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const a = p1[k]!;
    const b = p2[k]!;
    const before = p0 ? p0[k]! : 2 * a - b;
    const after = p3 ? p3[k]! : 2 * b - a;
    m1[k] = ((a - before) / dt0 - (b - before) / (dt0 + dt1) + (b - a) / dt1) * dt1;
    m2[k] = ((b - a) / dt1 - (after - a) / (dt1 + dt2) + (after - b) / dt2) * dt1;
  }
  return { p1, p2, m1, m2 };
}

/**
 * Number of equal parameter steps for a segment so that both bounds of `options` hold.
 * Chord error of a piece is at most max|p''|·Δu²/8, and p'' is linear in u, so its maximum
 * is at an end. Step length is at most max|p'|·Δu, and |p'| is at most three times the
 * longest leg of the Bézier control polygon.
 */
function subdivisions(s: Segment, options: SampleOptions): number {
  let acc0 = 0;
  let acc1 = 0;
  let leg0 = 0;
  let leg1 = 0;
  let leg2 = 0;
  for (let k = 0; k < 3; k++) {
    const chord = s.p2[k]! - s.p1[k]!;
    const a = s.m1[k]!;
    const b = s.m2[k]!;
    acc0 += (6 * chord - 4 * a - 2 * b) ** 2;
    acc1 += (-6 * chord + 2 * a + 4 * b) ** 2;
    leg0 += (a / 3) ** 2;
    leg1 += (chord - (a + b) / 3) ** 2;
    leg2 += (b / 3) ** 2;
  }
  const maxAcc = Math.sqrt(Math.max(acc0, acc1));
  const maxSpeed = 3 * Math.sqrt(Math.max(leg0, leg1, leg2));
  return Math.max(
    1,
    Math.ceil(Math.sqrt(maxAcc / (8 * options.chordTolerance))),
    Math.ceil(maxSpeed / options.maxStep),
  );
}

function evaluate(s: Segment, u: number): Vec3 {
  const u2 = u * u;
  const u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;
  return [
    h00 * s.p1[0] + h10 * s.m1[0] + h01 * s.p2[0] + h11 * s.m2[0],
    h00 * s.p1[1] + h10 * s.m1[1] + h01 * s.p2[1] + h11 * s.m2[1],
    h00 * s.p1[2] + h10 * s.m1[2] + h01 * s.p2[2] + h11 * s.m2[2],
  ];
}

/**
 * Samples the spline through `control` from control point `from` to control point `to`
 * (default: all of it). The polyline passes exactly through every control point in range.
 * The shape of a segment depends only on its four nearest control points, so a sub-range
 * gives the same points as the same stretch of the whole curve.
 */
export function sampleCatmullRom(
  control: readonly Vec3[],
  options: SampleOptions,
  from = 0,
  to = control.length - 1,
): SampledCurve {
  const points: Vec3[] = [];
  const controlIndex: number[] = [];
  if (to < from || control.length === 0) return { points, controlIndex };
  points.push(control[from]!);
  controlIndex.push(0);
  for (let i = from; i < to; i++) {
    const s = segment(control, i);
    const n = subdivisions(s, options);
    for (let j = 1; j < n; j++) points.push(evaluate(s, j / n));
    points.push(s.p2);
    controlIndex.push(points.length - 1);
  }
  return { points, controlIndex };
}

/** Length of the polyline `points[start] … points[end]`. */
export function polylineLength(
  points: readonly Vec3[],
  start = 0,
  end = points.length - 1,
): number {
  let sum = 0;
  for (let i = start + 1; i <= end; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    sum += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }
  return sum;
}

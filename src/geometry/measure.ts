// Measurements taken from a YarnScene alone. Nothing here may look at a KnitState: the tests
// compare these results with what src/core says, so the two layers check each other.

import type { LoopId, Mount } from '../core/types';
import { ADJACENT_ARC, CLEARANCE_CELL } from './constants';
import { polylineLength } from './spline';
import type { Vec3, YarnScene } from './types';
import { cross, dot, perpendicular, sub } from './vec3';

/**
 * Which helix handedness is Western. Derivation from docs/domain/knitting-model.md:
 *
 * Western = the leading leg is in front of the needle. The leading leg of a loop on the left
 * needle is the leg nearer the tip, the knitter's right leg (+x); front is +z. Follow the yarn
 * from the trailing leg to the leading leg: it rises behind the needle (−z), passes over the
 * top (+y) and comes down in front (+z), while moving towards +x. Seen from the +x end that
 * is a counter-clockwise rotation, so the rotation vector points along +x, the same way the
 * yarn advances: a right-handed helix. Walking the yarn the other way reverses both rotation
 * and advance, so the handedness is the same.
 *
 * `windingAroundNeedle` is positive for a right-handed helix, hence +1 here.
 * Guarded by src/geometry/measure.test.ts.
 */
export const WESTERN_HANDEDNESS = 1;

/** Length of the yarn centre-line: all of it, or only the spans that belong to one loop. */
export function yarnLength(scene: YarnScene, loopId?: LoopId): number {
  const { points, spans } = scene.yarn;
  if (loopId === undefined) return polylineLength(points);
  let sum = 0;
  for (const span of spans) {
    if (span.loopId === loopId) sum += polylineLength(points, span.start, span.end);
  }
  return sum;
}

/**
 * Signed number of turns the legs and head of a live loop make around the axis of their
 * needle. The sign is the handedness of that piece of helix: positive when the yarn turns
 * like a right-handed screw while it advances along the axis, negative for a left-handed one.
 * It does not depend on the direction in which the yarn is walked or on the direction of the
 * needle. Throws a RangeError for a loop that is not on a needle of the scene.
 */
export function windingAroundNeedle(scene: YarnScene, loopId: LoopId): number {
  const onNeedle = scene.loops.get(loopId)?.onNeedle;
  const needle = scene.needles.find((n) => n.id === onNeedle);
  let start = Infinity;
  let end = -Infinity;
  for (const span of scene.yarn.spans) {
    if (span.loopId === loopId && span.part !== 'sinker') {
      start = Math.min(start, span.start);
      end = Math.max(end, span.end);
    }
  }
  if (!needle || end < start) {
    throw new RangeError(`Loop ${loopId} is not on a needle in this scene.`);
  }
  const axis = needle.direction;
  const e1 = perpendicular(axis);
  const e2 = cross(axis, e1);
  const points = scene.yarn.points;
  const local = (p: Vec3) => {
    const r = sub(p, needle.tip);
    return { u: dot(r, e1), v: dot(r, e2), along: dot(r, axis) };
  };
  let previous = local(points[start]!);
  const first = previous.along;
  let angle = 0;
  for (let i = start + 1; i <= end; i++) {
    const current = local(points[i]!);
    angle += Math.atan2(
      previous.u * current.v - previous.v * current.u,
      previous.u * current.u + previous.v * current.v,
    );
    previous = current;
  }
  const turns = angle / (2 * Math.PI);
  return previous.along >= first ? turns : -turns;
}

/**
 * Mount of a live loop, measured as the handedness of its helix around the needle.
 * Throws a RangeError for a loop that is not on a needle of the scene.
 */
export function measureMount(scene: YarnScene, loopId: LoopId): Mount {
  return windingAroundNeedle(scene, loopId) * WESTERN_HANDEDNESS > 0 ? 'western' : 'eastern';
}

/** The closest approach of two non-adjacent stretches of a polyline. */
export interface Approach {
  /** Infinity when there are no two non-adjacent points. */
  readonly distance: number;
  /** Indices of the two points involved, `i < j`; -1 when there are none. */
  readonly i: number;
  readonly j: number;
}

const MAX_CELLS = 1 << 22;

/**
 * Smallest distance between two stretches of the polyline that are more than ADJACENT_ARC
 * yarn diameters apart along the yarn. Measured from each point to the two segments at the
 * other point, so with the sampling density of buildScene it is within about 2 % of the
 * distance between the polylines.
 *
 * With a `limit`, only approaches closer than the limit are looked for (the result is
 * `distance: Infinity` when there is none), which needs a single pass over a fine grid.
 */
export function closestApproach(
  points: readonly Vec3[],
  yarnDiameter: number,
  limit = Infinity,
): Approach {
  const n = points.length;
  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  const zs = new Float64Array(n);
  const arc = new Float64Array(n);
  let loX = Infinity;
  let loY = Infinity;
  let loZ = Infinity;
  let hiX = -Infinity;
  let hiY = -Infinity;
  let hiZ = -Infinity;
  let maxSegment = 0;
  for (let i = 0; i < n; i++) {
    const p = points[i]!;
    const x = (xs[i] = p[0]);
    const y = (ys[i] = p[1]);
    const z = (zs[i] = p[2]);
    if (x < loX) loX = x;
    if (x > hiX) hiX = x;
    if (y < loY) loY = y;
    if (y > hiY) hiY = y;
    if (z < loZ) loZ = z;
    if (z > hiZ) hiZ = z;
    if (i > 0) {
      const step = Math.hypot(x - xs[i - 1]!, y - ys[i - 1]!, z - zs[i - 1]!);
      arc[i] = arc[i - 1]! + step;
      if (step > maxSegment) maxSegment = step;
    }
  }
  const adjacent = ADJACENT_ARC * yarnDiameter;
  let bestDistance = limit;
  let bestI = -1;
  let bestJ = -1;
  const result = (): Approach =>
    bestI < 0
      ? { distance: Infinity, i: -1, j: -1 }
      : { distance: bestDistance, i: Math.min(bestI, bestJ), j: Math.max(bestI, bestJ) };
  if (n < 2 || arc[n - 1]! <= adjacent) return result();

  const extentX = hiX - loX;
  const extentY = hiY - loY;
  const extentZ = hiZ - loZ;
  const diagonal = Math.hypot(extentX, extentY, extentZ);

  /** Distance from point p to the segment q → q+1 (or to q alone at the end of the yarn). */
  const toSegment = (p: number, q: number): number => {
    const ax = xs[q]!;
    const ay = ys[q]!;
    const az = zs[q]!;
    const px = xs[p]! - ax;
    const py = ys[p]! - ay;
    const pz = zs[p]! - az;
    if (q + 1 >= n) return Math.hypot(px, py, pz);
    const bx = xs[q + 1]! - ax;
    const by = ys[q + 1]! - ay;
    const bz = zs[q + 1]! - az;
    const t = Math.min(
      1,
      Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)),
    );
    return Math.hypot(px - t * bx, py - t * by, pz - t * bz);
  };

  const search = (cell: number): void => {
    const nx = Math.floor(extentX / cell) + 1;
    const ny = Math.floor(extentY / cell) + 1;
    const nz = Math.floor(extentZ / cell) + 1;
    const cellOf = new Int32Array(n);
    const starts = new Int32Array(nx * ny * nz + 1);
    for (let i = 0; i < n; i++) {
      const cx = Math.floor((xs[i]! - loX) / cell);
      const cy = Math.floor((ys[i]! - loY) / cell);
      const cz = Math.floor((zs[i]! - loZ) / cell);
      const c = cx + nx * (cy + ny * cz);
      cellOf[i] = c;
      starts[c + 1]!++;
    }
    for (let c = 0; c < starts.length - 1; c++) starts[c + 1]! += starts[c]!;
    // Points sorted by cell, with their coordinates copied alongside for the inner loop.
    const order = new Int32Array(n);
    const sx = new Float64Array(n);
    const sy = new Float64Array(n);
    const sz = new Float64Array(n);
    const sArc = new Float64Array(n);
    const fill = starts.slice(0, -1);
    for (let i = 0; i < n; i++) {
      const at = fill[cellOf[i]!]!++;
      order[at] = i;
      sx[at] = xs[i]!;
      sy[at] = ys[i]!;
      sz[at] = zs[i]!;
      sArc[at] = arc[i]!;
    }
    let reach2 = (bestDistance + maxSegment) ** 2;

    /** All pairs of sorted positions [from, to) × [oFrom, oTo); the same range twice means its inner pairs. */
    const block = (from: number, to: number, oFrom: number, oTo: number): void => {
      for (let a = from; a < to; a++) {
        const ax = sx[a]!;
        const ay = sy[a]!;
        const az = sz[a]!;
        const aArc = sArc[a]!;
        for (let b = oFrom === from ? a + 1 : oFrom; b < oTo; b++) {
          const dx = ax - sx[b]!;
          const dy = ay - sy[b]!;
          const dz = az - sz[b]!;
          if (dx * dx + dy * dy + dz * dz >= reach2) continue;
          const along = aArc - sArc[b]!;
          if (along <= adjacent && along >= -adjacent) continue;
          const p = order[a]!;
          const q = order[b]!;
          // Neighbouring points share a segment; only their own distance means anything.
          const distance =
            p - q === 1 || q - p === 1
              ? Math.sqrt(dx * dx + dy * dy + dz * dz)
              : Math.min(
                  toSegment(p, q),
                  q > 0 ? toSegment(p, q - 1) : Infinity,
                  toSegment(q, p),
                  p > 0 ? toSegment(q, p - 1) : Infinity,
                );
          if (distance < bestDistance) {
            bestDistance = distance;
            bestI = p;
            bestJ = q;
            reach2 = (bestDistance + maxSegment) ** 2;
          }
        }
      }
    };

    for (let cz = 0; cz < nz; cz++) {
      for (let cy = 0; cy < ny; cy++) {
        for (let cx = 0; cx < nx; cx++) {
          const c = cx + nx * (cy + ny * cz);
          const from = starts[c]!;
          const to = starts[c + 1]!;
          if (from === to) continue;
          // Own cell, then the 13 neighbours that come later in scan order.
          block(from, to, from, to);
          for (let k = 14; k < 27; k++) {
            const ox = cx + (k % 3) - 1;
            const oy = cy + (Math.floor(k / 3) % 3) - 1;
            const oz = cz + Math.floor(k / 9) - 1;
            if (ox < 0 || ox >= nx || oy < 0 || oy >= ny || oz >= nz) continue;
            const o = ox + nx * (oy + ny * oz);
            if (starts[o] !== starts[o + 1]) block(from, to, starts[o]!, starts[o + 1]!);
          }
        }
      }
    }
  };

  // A grid finds every pair of points closer than its cell size, and a pair of points
  // further apart than the result plus one segment cannot improve it. Without a limit, grow
  // the cells until the result is that far below the cell size, or one cell holds everything.
  let cell = Number.isFinite(limit) ? limit + maxSegment : CLEARANCE_CELL * yarnDiameter;
  for (;;) {
    while (
      (Math.floor(extentX / cell) + 1) *
        (Math.floor(extentY / cell) + 1) *
        (Math.floor(extentZ / cell) + 1) >
      MAX_CELLS
    ) {
      cell *= 2;
    }
    search(cell);
    if (bestDistance + maxSegment <= cell || cell > diagonal) return result();
    cell *= 2;
  }
}

/**
 * Smallest centre-line distance between non-adjacent yarn (see `closestApproach`).
 * Two yarns touch at one yarn diameter; anything smaller means the tubes intersect.
 * Infinity for a scene with too little yarn to have non-adjacent parts.
 */
export function minClearance(scene: YarnScene): number {
  return closestApproach(scene.yarn.points, 2 * scene.yarn.radius).distance;
}

// Control points of the yarn, in yarn diameters, in the knitter's view.
//
// View: the scene is always drawn as the knitter sees it. `Loop.col` counts on the right
// side (RS). While the wrong side faces the knitter the whole fabric is turned by 180° about
// the vertical axis: columns are mirrored in x and every front/back relation of the fabric
// (face, the z of a twist crossing) changes sign. The sign `view` (+1 for RS, −1 for WS)
// carries this. Mount is not touched by it: a live loop is built with the leg on the
// knitter's right in front of the needle for Western and behind it for Eastern, whatever
// side faces the knitter, because a helix does not change handedness when it is turned.
//
// Fabric loop (one half; the other half is its mirror image in x), parent below, child above:
//
//   top        head, at −a·face(loop): behind the child's legs for a knit face
//   shoulder   widest point, half-width b1
//   leg        upper part at +a·face(loop): in front of the child's sinkers
//              lower part at +a·face(parent): in front of the parent's head
//   neck       narrowest point, half-width b2, passes through the parent's head at z = 0
//   sinker     at −a·face(parent), bottom half-way to the neighbouring column
//
// A sinker is an upside-down head, so shoulder and neck half-widths add up to half a stitch
// width, and the legs lean outwards from neck to shoulder. That lean is what makes the child's
// legs cross the parent's head in the front view, as in real fabric.

import type { KnitState, Loop, LoopId } from '../core/types';
import {
  ARC_MID,
  ARC_STEP,
  EDGE_BULGE,
  HEAD_ASPECT,
  INTERLOCK,
  LEG_SPLIT,
  HELIX_MAX,
  LIVE_SPREAD,
  LIVE_SPREAD_MIN,
  PART_RISE,
  PENDING_JUMP_RISE,
  NECK_FRACTION,
  NECK_MIN,
  ROUND_JUMP_DEPTH,
  ROUND_JUMP_MARGIN,
  TWIST_MIXED_OFFSET,
  TWIST_LEAD,
  TWIST_RISE,
  TWIST_SEPARATION,
  TWIST_NEAR,
  TWIST_SPREAD_RISE,
  WORKING_EDGE,
  WORKING_EDGE_CLEARANCE,
  WORKING_FAR,
  WORKING_OUT,
  WORKING_REACH,
  WORKING_ROUND_EDGE,
  WORKING_THROUGH,
  Z_AMPLITUDE,
} from './constants';
import type { Vec3, YarnPart } from './types';

/** Shape parameters shared by all loops of a scene, in yarn diameters. */
export interface Dims {
  /** Stitch width and row height. */
  readonly w: number;
  readonly h: number;
  /** Half-width of a loop at its shoulders and at its necks. */
  readonly b1: number;
  readonly b2: number;
  /** Height of shoulders (and depth of necks) and of the top (and depth of the sinker bottom) relative to the row line. */
  readonly s: number;
  readonly t: number;
  /** Where a leg crosses the head of the parent loop, relative to the loop's centre. */
  readonly xK: number;
  readonly yK: number;
  /** Radius of the yarn centre-line round a needle: (d_n + d_y) / 2. */
  readonly r: number;
  /** Half-distance along the needle between the two legs of a live loop where they meet the needle. */
  readonly bn: number;
}

export function fabricDims(w: number, h: number, r: number): Dims {
  const b2 = Math.max(NECK_MIN, NECK_FRACTION * w);
  const b1 = w / 2 - b2;
  const rise = HEAD_ASPECT * b1;
  const s = (h + INTERLOCK - rise) / 2;
  const t = s + rise;
  // Intersection of the leg (straight from neck to shoulder) with the parent's head arc.
  const legX = (y: number) => b2 + ((y + s) / (2 * s)) * (b1 - b2);
  let yK = t - h;
  for (let i = 0; i < 4; i++) {
    yK = s - h + rise * Math.sqrt(Math.max(0, 1 - (legX(yK) / b1) ** 2));
  }
  const xK = legX(yK);
  // Not so far apart that the helix over a thin needle would be steeper than the legs.
  const bn = Math.max(LIVE_SPREAD_MIN, Math.min(Math.max(xK, LIVE_SPREAD * w), HELIX_MAX * r));
  return { w, h, b1, b2, s, t, xK, yK, r, bn };
}

/** Everything the templates need to know about one loop. */
export interface LoopGeom {
  readonly loop: Loop;
  /** Centre of the column and row line of the loop. */
  readonly x: number;
  readonly y: number;
  /** Direction in which the yarn runs through the loop's row, in view x. */
  readonly sigma: 1 | -1;
  readonly needle: 'left' | 'right' | null;
  /** +1 when the parent's face is towards the knitter side as a knit, −1 purl, 0 without parent. */
  readonly faceBelow: number;
  /** The same for the loop's own face; 0 while live. */
  readonly faceOwn: number;
  /** +1: the leg whose head end is on the knitter's left lies towards the knitter at the crossing; −1 the other; 0 open. */
  readonly twist: number;
}

const faceSign = (face: Loop['face'] | undefined): number =>
  face === 'knit' ? 1 : face === 'purl' ? -1 : 0;

/** Loops in yarn order with their place in the view. Ids missing from `state.loops` are skipped. */
export function loopGeometry(state: KnitState, dims: Dims): LoopGeom[] {
  const view = state.facing === 'RS' ? 1 : -1;
  const needleOf = new Map<LoopId, 'left' | 'right'>();
  for (const id of state.left) needleOf.set(id, 'left');
  for (const id of state.right) needleOf.set(id, 'right');
  let maxCol = 0;
  for (const loop of state.loops.values()) maxCol = Math.max(maxCol, loop.col);

  const loops: Loop[] = [];
  for (const id of state.yarnOrder) {
    const loop = state.loops.get(id);
    if (loop) loops.push(loop);
  }
  const xOf = (loop: Loop) => (view > 0 ? loop.col : maxCol - loop.col) * dims.w;

  return loops.map((loop, i) => {
    const x = xOf(loop);
    const next = loops[i + 1];
    const previous = loops[i - 1];
    let sigma: 1 | -1;
    if (next && next.row === loop.row && xOf(next) !== x) {
      sigma = xOf(next) > x ? 1 : -1;
    } else if (previous && previous.row === loop.row && xOf(previous) !== x) {
      sigma = xOf(previous) < x ? 1 : -1;
    } else {
      // A row of one loop. Flat rows alternate, starting left to right (on the RS) with the
      // foundation row; rounds all run right to left after the foundation.
      const onRs = state.mode === 'round' ? loop.row === 0 : loop.row % 2 === 0;
      sigma = (onRs ? 1 : -1) * view > 0 ? 1 : -1;
    }
    const needle = needleOf.get(loop.id) ?? null;
    const twist = needle || loop.twist === 'none' ? 0 : loop.twist === 'left' ? 1 : -1;
    return {
      loop,
      x,
      y: loop.row * dims.h,
      sigma,
      needle,
      faceBelow: faceSign(loop.parent === null ? null : state.loops.get(loop.parent)?.face) * view,
      faceOwn: needle ? 0 : faceSign(loop.face) * view,
      // 'left'/'right' are named on the RS; seen from the WS both the side and the z order
      // are mirrored, so the product used by the template is the same in both views.
      twist,
    };
  });
}

/** Control points with the places where a new span starts. */
export class Path {
  readonly points: Vec3[] = [];
  readonly marks: { at: number; loopId: LoopId | null; part: YarnPart }[] = [];

  push(x: number, y: number, z: number): void {
    this.points.push([x, y, z]);
  }

  /** The last pushed point starts a new span. */
  mark(loopId: LoopId | null, part: YarnPart): void {
    this.marks.push({ at: this.points.length - 1, loopId, part });
  }
}

/** The leg whose head end is on the knitter's right is the leading leg. */
const legPart = (headSide: number): YarnPart => (headSide > 0 ? 'leadingLeg' : 'trailingLeg');

/** Angle and length of the tangents from the point below the needle where the legs part. */
function tangents(dims: Dims, needleHeight: number, z: number) {
  const distance = Math.hypot(needleHeight, z);
  const alpha = Math.acos(Math.min(1, dims.r / distance));
  const length = Math.sqrt(Math.max(0, distance * distance - dims.r * dims.r));
  return { alpha, length };
}

/**
 * Yarn length of a live loop above the point where its legs part: two straight legs that lean
 * outwards from the neck spacing to the spacing on the needle, and a piece of helix between.
 */
export function upperLength(dims: Dims, needleHeight: number, z: number): number {
  const { alpha, length } = tangents(dims, needleHeight, z);
  const lean = dims.bn - dims.xK;
  return Math.hypot(dims.r * (2 * Math.PI - 2 * alpha), 2 * dims.bn) + 2 * Math.hypot(length, lean);
}

/** Height of the needle axis for a live loop of row line `y`. */
export const needleY = (dims: Dims, y: number, needleHeight: number): number =>
  y - dims.h + dims.t + PART_RISE + needleHeight;

/** Height of each needle's axis above the point where the legs of its loops part. */
export interface NeedleHeights {
  readonly left: number;
  readonly right: number;
}

function emitLoop(path: Path, g: LoopGeom, dims: Dims, heights: NeedleHeights): void {
  const { w, h, b1, b2, s, t, xK, yK, r, bn } = dims;
  const { x: X, y: Y, faceBelow, faceOwn } = g;
  const id = g.loop.id;
  const a = Z_AMPLITUDE;
  const rise = t - s;
  const sideIn = -g.sigma;
  const sideOut = g.sigma;

  const sinkerMid = (side: number) =>
    path.push(X + side * (w / 2 - b1 * ARC_MID), Y - s - rise * ARC_MID, -a * faceBelow);
  const neck = (side: number) => path.push(X + side * b2, Y - s, 0);
  const shoulder = (side: number) => path.push(X + side * b1, Y + s, 0);
  const headMid = (side: number) =>
    path.push(X + side * b1 * ARC_MID, Y + s + rise * ARC_MID, -a * faceOwn);
  const head = (sideFirst: number) => {
    shoulder(sideFirst);
    path.mark(id, 'head');
    headMid(sideFirst);
    path.push(X, Y + t, -a * faceOwn);
    headMid(-sideFirst);
    shoulder(-sideFirst);
    path.mark(id, legPart(-sideFirst));
  };

  sinkerMid(sideIn);
  neck(sideIn);

  if (g.needle) {
    // Live loop. Both legs rise side by side past the parent's head, part a little above it
    // and run as tangents to the needle, leaning outwards; the yarn then lies on the needle
    // over the top, as a piece of a helix. The less slack, the lower the needle and the
    // further the wrap reaches round (a full turn when the needle sits on the parting
    // point). `front` is the side whose leg passes in front.
    // The legs end, and the head begins, where the yarn is level with the needle axis: a leg
    // is the strand in front of or behind the needle, the head the half turn over the top.
    const front = g.loop.mount === 'western' ? 1 : -1;
    const needleHeight = heights[g.needle];
    const yPart = Y - h + t + PART_RISE;
    const zPart = a * faceBelow;
    const yAxis = needleY(dims, Y, needleHeight);
    const { alpha, length } = tangents(dims, needleHeight, zPart);
    // Angle about the needle axis: 0 on top, π/2 in front, π below.
    let below = Math.atan2(zPart, -needleHeight);
    if (below < 0) below += 2 * Math.PI;
    const psiFront = below - alpha;
    const psiBack = below + alpha - 2 * Math.PI;
    const psiIn = sideIn === front ? psiFront : psiBack;
    const psiOut = sideIn === front ? psiBack : psiFront;
    const onNeedle = (psi: number) =>
      path.push(
        X + (sideIn + ((psi - psiIn) / (psiOut - psiIn)) * (sideOut - sideIn)) * bn,
        yAxis + r * Math.cos(psi),
        r * Math.sin(psi),
      );
    /** Control points on the needle from one angle to another, without the first. */
    const arc = (from: number, to: number) => {
      const steps = Math.ceil(Math.abs(to - from) / ARC_STEP - 1e-9);
      for (let k = 1; k <= steps; k++) onNeedle(from + (k / steps) * (to - from));
    };
    const between = (side: number, psi: number, fraction: number) =>
      path.push(
        X + side * (xK + fraction * (bn - xK)),
        yPart + fraction * (yAxis + r * Math.cos(psi) - yPart),
        zPart + fraction * (r * Math.sin(psi) - zPart),
      );
    // Where the head begins and ends. A tangent can meet the needle a little above the level
    // of the axis (very loose loop, parent's face on that side); then the head begins there.
    const level = (psi: number) => Math.sign(psi) * Math.min(Math.abs(psi), Math.PI / 2);
    const headIn = level(psiIn);
    const headOut = level(psiOut);

    path.mark(id, legPart(sideIn));
    path.push(X + sideIn * xK, Y + yK, zPart);
    if (length > 0.05) between(sideIn, psiIn, 0);
    if (length > LEG_SPLIT) between(sideIn, psiIn, 0.5);
    onNeedle(psiIn);
    arc(psiIn, headIn);
    path.mark(id, 'head');
    arc(headIn, headOut);
    path.mark(id, legPart(sideOut));
    arc(headOut, psiOut);
    if (length > LEG_SPLIT) between(sideOut, psiOut, 0.5);
    if (length > 0.05) between(sideOut, psiOut, 0);
    path.push(X + sideOut * xK, Y + yK, zPart);
  } else if (g.twist !== 0) {
    // Twisted loop: the leg that starts at one neck ends at the opposite shoulder. The legs
    // leave the parent side by side, cross above its head and then spread to the shoulders.
    const yParentTop = Y - h + t;
    const yCross = yParentTop + TWIST_RISE;
    /** +1 when the leg with this head side lies towards the knitter at the crossing. */
    const towards = (headSide: number) => -headSide * g.twist;
    // A missing face (foundation row below, or an invalid state) counts as the other one.
    const below = faceBelow || faceOwn;
    const own = faceOwn || faceBelow;
    const middle =
      below === own ? (a + TWIST_NEAR + TWIST_SEPARATION / 2) * below : TWIST_MIXED_OFFSET * below;
    const zCross = (headSide: number) => middle + (towards(headSide) * TWIST_SEPARATION) / 2;
    /** z next to the crossing: part of the way from `rest` to the crossing's z, but never back through the fabric. */
    const near = (headSide: number, rest: number, away: number) => {
      const lead = TWIST_LEAD * (zCross(headSide) - rest);
      return rest + (lead * away >= 0 ? lead : 0);
    };
    const exit = (side: number, headSide: number) =>
      path.push(X + side * b2, yParentTop, near(headSide, a * faceBelow, below));
    const crossing = (headSide: number) => path.push(X, yCross, zCross(headSide));
    // Where an open loop's leg crosses the child's sinker, but not too close above the crossing.
    const spread = (headSide: number) =>
      path.push(
        X + headSide * (w / 2 - xK),
        Math.max(Y - yK, yCross + TWIST_SPREAD_RISE),
        near(headSide, a * faceOwn, own),
      );

    path.mark(id, legPart(sideOut));
    exit(sideIn, sideOut);
    crossing(sideOut);
    spread(sideOut);
    head(sideOut);
    spread(sideIn);
    crossing(sideIn);
    exit(sideOut, sideIn);
  } else {
    const leg = (side: number, up: boolean) => {
      const lower = () => path.push(X + side * xK, Y + yK, a * faceBelow);
      const upper = () => path.push(X + side * (w / 2 - xK), Y - yK, a * faceOwn);
      if (up) lower();
      upper();
      if (!up) lower();
    };
    path.mark(id, legPart(sideIn));
    leg(sideIn, true);
    head(sideIn);
    leg(sideOut, false);
  }

  neck(sideOut);
  path.mark(id, 'sinker');
  sinkerMid(sideOut);
}

/** Bottom of the sinker on the given side of a loop: where it meets its neighbour's sinker. */
const sinkerEnd = (g: LoopGeom, dims: Dims, side: number): Vec3 => [
  g.x + (side * dims.w) / 2,
  g.y - dims.t,
  -Z_AMPLITUDE * g.faceBelow,
];

/**
 * The whole yarn as control points: loops in yarn order, joined by sinkers, selvedge turns
 * (flat) or round jumps (round), followed by the working yarn.
 * `heights`: height of each needle axis above the point where the legs of its loops part.
 */
export function buildPath(
  state: KnitState,
  loops: readonly LoopGeom[],
  dims: Dims,
  heights: NeedleHeights,
): Path {
  const path = new Path();
  const first = loops[0];
  if (!first) return path;
  const view = state.facing === 'RS' ? 1 : -1;
  const { w, h } = dims;

  /** Turn at the edge of the fabric: out sideways and back one row higher. */
  const edgeTurn = (from: Vec3, sigma: number, to: Vec3) =>
    path.push(
      (from[0] + to[0]) / 2 + sigma * EDGE_BULGE * h,
      (from[1] + to[1]) / 2,
      (from[2] + to[2]) / 2,
    );

  /**
   * From the end of one round to the start of the next: half a turn to behind the fabric,
   * straight across, half a turn back to the front. When both ends are on the same side
   * (after the foundation row) it is an ordinary edge turn.
   */
  const roundJump = (from: Vec3, sigmaFrom: number, to: Vec3, sigmaTo: number) => {
    if (Math.abs(to[0] - from[0]) < w) {
      edgeTurn(from, sigmaFrom, to);
      return;
    }
    const radius = ROUND_JUMP_DEPTH / 2;
    const z = -view * radius;
    const rise = to[1] - from[1];
    const xFrom = from[0] + sigmaFrom * ROUND_JUMP_MARGIN;
    const xTo = to[0] - sigmaTo * ROUND_JUMP_MARGIN;
    path.push(xFrom + sigmaFrom * radius, from[1] + 0.1 * rise, z);
    path.push(xFrom, from[1] + 0.2 * rise, 2 * z);
    path.push(xTo, to[1] - 0.2 * rise, 2 * z);
    path.push(xTo - sigmaTo * radius, to[1] - 0.1 * rise, z);
  };

  path.push(...sinkerEnd(first, dims, -first.sigma));
  path.mark(first.loop.id, 'sinker');
  let last = first;
  for (const g of loops) {
    if (g !== first) {
      const from = sinkerEnd(last, dims, last.sigma);
      const to = sinkerEnd(g, dims, -g.sigma);
      const id = g.loop.id;
      if (g.loop.row === last.loop.row && Math.abs(from[0] - to[0]) < 1e-9) {
        // Neighbours in a row share the bottom of the sinker.
        path.push(from[0], from[1], (from[2] + to[2]) / 2);
        path.mark(id, 'sinker');
      } else if (g.loop.row !== last.loop.row && state.mode === 'round') {
        path.push(...from);
        path.mark(null, 'roundJump');
        roundJump(from, last.sigma, to, g.sigma);
        path.push(...to);
        path.mark(id, 'sinker');
      } else {
        // End of a flat row: the yarn turns round the edge and comes back one row higher.
        // (Also taken for loops that are not neighbours, which no valid state contains.)
        path.push(...from);
        edgeTurn(from, last.sigma, to);
        path.mark(id, 'sinker');
        path.push(...to);
      }
    }
    emitLoop(path, g, dims, heights);
    last = g;
  }

  // Working yarn.
  const side = state.workingYarn === 'front' ? 1 : -1;
  let top = -Infinity;
  for (const g of loops) {
    if (g.needle) top = Math.max(top, needleY(dims, g.y, heights[g.needle]));
  }
  /** The run off to the knitter's right, clear of everything on the needles, from `x` on. */
  const away = (x: number) => {
    const reach = WORKING_REACH * w;
    path.push(x + reach / 2, top, side * (dims.r + WORKING_FAR[0]));
    path.push(x + reach, top + dims.r + 2, side * (dims.r + WORKING_FAR[1]));
  };

  const nextId = state.left[0];
  const next = loops.find((g) => g.loop.id === nextId);
  if (state.mode === 'round' && state.right.length === 0 && next && next !== last) {
    // A round has just been finished: the next stitch will be made at the other end of the
    // strip, so the yarn first runs there behind the fabric. It does not turn in towards the
    // fabric as a finished jump does; the working yarn goes on from beyond the edge.
    const from = sinkerEnd(last, dims, last.sigma);
    const sigma = last.sigma;
    const radius = ROUND_JUMP_DEPTH / 2;
    const z = -view * radius;
    // It ends lower than a finished jump would (which rises a whole row), below the legs
    // that reach round the needle there.
    const yEnd = from[1] + PENDING_JUMP_RISE * h;
    const xFrom = from[0] + sigma * ROUND_JUMP_MARGIN;
    const xTo = next.x - (sigma * w) / 2 - sigma * ROUND_JUMP_MARGIN;
    path.push(...from);
    path.mark(null, 'roundJump');
    path.push(xFrom + sigma * radius, from[1] + (yEnd - from[1]) / 6, z);
    path.push(xFrom, from[1] + (yEnd - from[1]) / 3, 2 * z);
    path.push(xTo, yEnd, 2 * z);
    path.mark(null, 'working');
    if (top === -Infinity) top = yEnd + 2 * dims.r;
    let x = xTo;
    if (side * z < 0) {
      // Held on the other side of the work: round the edge of the fabric, well clear of it.
      WORKING_ROUND_EDGE.forEach(([dx, dy, depth]) => {
        path.push(xTo - sigma * dx, yEnd + dy, side * depth);
      });
      x = xTo - sigma * WORKING_ROUND_EDGE.at(-1)![0];
    }
    away(x);
    return path;
  }

  // Otherwise the yarn leaves the last loop half-way down its outgoing sinker (the other half
  // only exists once the next stitch is made) and peels off to the side it is held on.
  const mid = path.points[path.points.length - 1]!;
  const sigma = last.sigma;
  const inward = loops.some((g) => Math.abs(g.x - (last.x + sigma * w)) < 1e-9);
  // The sinker lies on the side of the fabric away from the parent's face.
  const opposite = side * last.faceBelow > 0;
  if (top === -Infinity) top = mid[1] + 2 * dims.r;
  let x: number;
  if (opposite && inward) {
    // Held on the other side, with fabric ahead: down to the end of the sinker and through
    // the gap between the columns there. The gap lies between the legs of the next live loop
    // and the shoulder of the last loop's parent.
    const end = sinkerEnd(last, dims, sigma);
    const gap = (dims.b1 - dims.bn) / 2;
    path.push(...end);
    path.mark(null, 'working');
    WORKING_THROUGH.forEach(([along, dx, dy, depth]) => {
      path.push(end[0] + sigma * along * gap + dx, end[1] + dy, side * depth);
    });
    x = end[0] + WORKING_THROUGH.at(-1)![1];
  } else {
    path.mark(null, 'working');
    // At an edge of the fabric and held on the other side: out past the edge first, which is
    // half a yarn diameter beyond the shoulder of the loop below.
    const steps = opposite ? WORKING_EDGE : WORKING_OUT;
    const edge = opposite ? Math.abs(last.x + sigma * (dims.b1 + 0.5) - mid[0]) : 0;
    // ... and under the shoulder of the loop below, which is this far above `mid`.
    const shoulder = INTERLOCK - (1 - ARC_MID) * (dims.t - dims.s);
    const drop = opposite ? Math.min(0, shoulder - WORKING_EDGE_CLEARANCE - steps[0]![2]) : 0;
    steps.forEach(([along, dx, dy, depth]) => {
      path.push(
        mid[0] + sigma * (edge + along) + dx,
        mid[1] + dy + drop,
        depth === null ? mid[2] : side * depth,
      );
    });
    x = mid[0] + sigma * (edge + steps.at(-1)![0]) + steps.at(-1)![1];
  }
  away(x);
  return path;
}

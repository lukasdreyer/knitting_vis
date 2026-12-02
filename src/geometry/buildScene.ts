// KnitState + physical parameters → YarnScene.

import type { KnitState, LoopId } from '../core/types';
import {
  CHORD_TOLERANCE,
  K_COURSE,
  K_WALE,
  LINK_LENGTH,
  MAX_STEP,
  NEEDLE_EXTRA_STITCHES,
  NEEDLE_REST,
  OVERLAP_TOLERANCE,
  TIP_GAP,
  Z_AMPLITUDE,
} from './constants';
import type { Dims, LoopGeom, NeedleHeights, Path } from './layout';
import { buildPath, fabricDims, loopGeometry, needleY, upperLength } from './layout';
import { closestApproach } from './measure';
import { clampParams, stitchMetrics } from './metrics';
import type { SampleOptions } from './spline';
import { polylineLength, sampleCatmullRom } from './spline';
import type {
  LoopPlacement,
  NeedlePlacement,
  PhysicalParams,
  SceneWarning,
  Vec3,
  YarnScene,
  YarnSpan,
} from './types';

// The layout is computed in yarn diameters, where the yarn radius is 0.5.
const SAMPLING: SampleOptions = { chordTolerance: CHORD_TOLERANCE * 0.5, maxStep: MAX_STEP };

/** Spans in control-point indices: each runs from its mark to the next mark. */
function controlSpans(path: Path): YarnSpan[] {
  return path.marks.map((mark, k) => ({
    loopId: mark.loopId,
    part: mark.part,
    start: mark.at,
    end: path.marks[k + 1]?.at ?? path.points.length - 1,
  }));
}

/**
 * Height of each needle's axis above the point where the legs of its live loops part, chosen
 * so that the yarn length of a typical loop on that needle equals the stitch length. The part
 * of a loop below that point does not depend on the height, so it is measured once on a trial
 * layout and the rest is solved in closed form. `feasible` is false when even a needle
 * in its lowest position leaves the loops longer than the stitch length.
 */
function solveNeedleHeights(
  state: KnitState,
  loops: readonly LoopGeom[],
  dims: Dims,
  stitchLength: number,
): { heights: NeedleHeights; feasible: boolean } {
  const lowest = dims.r + NEEDLE_REST;
  const trialHeight = lowest + 1;
  const trialHeights = { left: trialHeight, right: trialHeight };
  if (!loops.some((g) => g.needle)) return { heights: trialHeights, feasible: true };

  const trial = buildPath(state, loops, dims, trialHeights);
  const range = new Map<LoopId, { start: number; end: number; lastSpan: number }>();
  for (const span of controlSpans(trial)) {
    if (span.loopId === null) continue;
    const r = range.get(span.loopId);
    if (r) {
      r.end = span.end;
      r.lastSpan = span.end - span.start;
    } else {
      range.set(span.loopId, { start: span.start, end: span.end, lastSpan: 0 });
    }
  }
  // The loop made last usually lacks the second half of its outgoing sinker, because the
  // working yarn leaves it half-way down: a quarter of the link to the next loop. It is
  // counted as if it were complete, so that it does not pull the needle down for the others.
  const lastLoop = loops[loops.length - 1]!;
  const missing = range.get(lastLoop.loop.id)!.lastSpan === 1 ? (LINK_LENGTH * dims.w) / 4 : 0;

  let feasible = true;
  const solve = (id: 'left' | 'right'): number | null => {
    const live = loops.filter((g) => g.needle === id);
    if (live.length === 0) return null;
    const belows: number[] = [];
    let withParent = 0;
    for (const g of live) {
      const { start, end } = range.get(g.loop.id)!;
      const length = polylineLength(sampleCatmullRom(trial.points, SAMPLING, start, end).points);
      belows.push(
        length -
          upperLength(dims, trialHeight, Z_AMPLITUDE * g.faceBelow) +
          (g === lastLoop ? missing : 0),
      );
      if (g.faceBelow !== 0) withParent++;
    }
    // The median, so that the longer loops at a selvedge do not shorten all the others.
    belows.sort((a, b) => a - b);
    const below = belows[Math.floor((belows.length - 1) / 2)]!;
    const share = withParent / live.length;
    const lengthAt = (height: number) =>
      below +
      share * upperLength(dims, height, Z_AMPLITUDE) +
      (1 - share) * upperLength(dims, height, 0);

    if (lengthAt(lowest) >= stitchLength) {
      if (lengthAt(lowest) > stitchLength * (1 + 1e-9)) feasible = false;
      return lowest;
    }
    let lo = lowest;
    let hi = lowest + stitchLength;
    for (let i = 0; i < 50; i++) {
      const mid = (lo + hi) / 2;
      if (lengthAt(mid) < stitchLength) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const left = solve('left');
  const right = solve('right');
  // An empty needle is drawn as if it held loops like the other one.
  return { heights: { left: (left ?? right)!, right: (right ?? left)! }, feasible };
}

/** Needle axes along x, tips towards each other, each at the height of the row it holds. */
function placeNeedles(
  state: KnitState,
  loops: readonly LoopGeom[],
  dims: Dims,
  heights: NeedleHeights,
  diameter: number,
): { id: 'left' | 'right'; tip: Vec3; direction: Vec3; diameter: number; length: number }[] {
  const on = (id: 'left' | 'right') => loops.filter((g) => g.needle === id);
  const left = on('left');
  const right = on('right');
  const xLeft = left.length ? Math.max(...left.map((g) => g.x)) : null;
  const xRight = right.length ? Math.min(...right.map((g) => g.x)) : null;
  const yLeft = left.length ? needleY(dims, left[0]!.y, heights.left) : null;
  const yRight = right.length ? needleY(dims, right[0]!.y, heights.right) : null;
  // Between the tips: the middle between the two loops next to them, or half a stitch
  // beyond the only needle that holds loops.
  const gapX =
    xLeft !== null && xRight !== null
      ? (xLeft + xRight) / 2
      : xLeft !== null
        ? xLeft + dims.w / 2
        : xRight !== null
          ? xRight - dims.w / 2
          : 0;
  // The right needle holds the row above the one on the left needle.
  const baseY = yLeft ?? (yRight !== null ? yRight - dims.h : heights.left);
  const columns = new Set(loops.map((g) => g.x)).size;
  const length = (columns + NEEDLE_EXTRA_STITCHES) * dims.w;
  return [
    {
      id: 'left',
      tip: [gapX - TIP_GAP / 2, baseY, 0],
      direction: [1, 0, 0],
      diameter,
      length,
    },
    {
      id: 'right',
      tip: [gapX + TIP_GAP / 2, yRight ?? baseY + dims.h, 0],
      direction: [-1, 0, 0],
      diameter,
      length,
    },
  ];
}

/**
 * Builds the yarn centre-line, needle placement and loop positions for a knitting state.
 * Never throws for a valid KnitState; parameters outside PARAM_RANGES are clamped and
 * layouts that cannot exist are reported in `warnings`.
 */
export function buildScene(state: KnitState, params: PhysicalParams): YarnScene {
  const { params: physical, clamped } = clampParams(params);
  const metrics = stitchMetrics(physical);
  const d = physical.yarnDiameter;
  const dims = fabricDims(
    metrics.stitchWidth / d,
    metrics.rowHeight / d,
    (physical.needleDiameter / d + 1) / 2,
  );
  const loops = loopGeometry(state, dims);
  const { heights, feasible } = solveNeedleHeights(state, loops, dims, metrics.stitchLength / d);
  const path = buildPath(state, loops, dims, heights);
  const curve = sampleCatmullRom(path.points, SAMPLING);

  const toMm = (p: Vec3): Vec3 => [p[0] * d, p[1] * d, p[2] * d];
  const points = curve.points.map(toMm);
  const spans = controlSpans(path).map((span) => ({
    ...span,
    start: curve.controlIndex[span.start]!,
    end: curve.controlIndex[span.end]!,
  }));

  const needles: NeedlePlacement[] = placeNeedles(
    state,
    loops,
    dims,
    heights,
    physical.needleDiameter / d,
  ).map((n) => ({
    ...n,
    tip: toMm(n.tip),
    diameter: physical.needleDiameter,
    length: n.length * d,
  }));

  const placements = new Map<LoopId, LoopPlacement>();
  for (const g of loops) {
    const y = g.needle ? needleY(dims, g.y, heights[g.needle]) : g.y;
    placements.set(g.loop.id, { center: toMm([g.x, y, 0]), onNeedle: g.needle });
  }

  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  const grow = (p: Vec3, margin: number) => {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, p[k]! - margin);
      max[k] = Math.max(max[k]!, p[k]! + margin);
    }
  };
  for (const p of points) grow(p, d / 2);
  for (const n of needles) {
    grow(n.tip, n.diameter / 2);
    grow([n.tip[0] - n.direction[0] * n.length, n.tip[1], n.tip[2]], n.diameter / 2);
  }

  const warnings: SceneWarning[] = [];
  // Stitch width or row height had to be raised to the jamming limit.
  const jammed =
    metrics.stitchWidth > metrics.stitchLength / K_WALE ||
    metrics.rowHeight > metrics.stitchLength / K_COURSE;
  if (clamped || jammed || !feasible) warnings.push({ code: 'clamped' });
  const approach = closestApproach(points, d, d * (1 - OVERLAP_TOLERANCE));
  if (approach.i >= 0) {
    const owner = (index: number) =>
      spans.find((span) => span.start <= index && index <= span.end && span.loopId !== null)
        ?.loopId;
    const loopId = owner(approach.i) ?? owner(approach.j);
    warnings.push(loopId == null ? { code: 'overlap' } : { code: 'overlap', loopId });
  }

  return {
    yarn: { points, radius: d / 2, spans },
    needles,
    loops: placements,
    bounds: { min, max },
    warnings,
  };
}

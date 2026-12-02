// Reusable checks on a YarnScene. Each takes `(state, params)` (and optionally the scene
// already built from them), so the same bodies run over hand-built states and over states
// produced by src/core. All of them work from the scene's numbers; the state is only used
// for what the scene is supposed to show.

import { expect } from 'vitest';

import type { KnitState, Loop, LoopId } from '../../src/core/types';
import type { PhysicalParams, Vec3, YarnScene, YarnSpan } from '../../src/geometry';
import {
  buildScene,
  measureMount,
  minClearance,
  PARAM_RANGES,
  stitchMetrics,
  yarnLength,
} from '../../src/geometry';
import { MAX_STEP, OVERLAP_TOLERANCE } from '../../src/geometry/constants';

/** Largest turning angle between consecutive segments of the sampled yarn, in radians. */
export const MAX_TURN = 0.5;
/** Relative tolerance of the yarn length of a live loop against the stitch length. */
export const LIVE_LENGTH_TOLERANCE = 0.03;
/**
 * What the loop made last may be shorter than the stitch length, in stitch widths. The working
 * yarn leaves it half-way down its outgoing sinker, so a quarter of the link to the next loop
 * (0.985 stitch widths) is missing, and a little more where the yarn turns aside.
 */
export const LAST_LOOP_SHORTFALL = 0.3;
/** Relative tolerance of the wrap radius at the top of a live loop. */
export const WRAP_RADIUS_TOLERANCE = 0.01;

const liveIds = (state: KnitState): LoopId[] => [...state.left, ...state.right];
const workedLoops = (state: KnitState): Loop[] => {
  const live = new Set(liveIds(state));
  return [...state.loops.values()].filter((loop) => !live.has(loop.id));
};
const spansOf = (scene: YarnScene, id: LoopId): YarnSpan[] =>
  scene.yarn.spans.filter((span) => span.loopId === id);
const pointsOf = (scene: YarnScene, span: YarnSpan): Vec3[] =>
  scene.yarn.points.slice(span.start, span.end + 1);
/** +1 while the right side faces the knitter, −1 for the wrong side. */
const viewSign = (state: KnitState): number => (state.facing === 'RS' ? 1 : -1);

/** The scene with every position and direction sent through a linear map. */
export function transformScene(scene: YarnScene, map: (p: Vec3) => Vec3): YarnScene {
  const a = map(scene.bounds.min);
  const b = map(scene.bounds.max);
  return {
    ...scene,
    yarn: { ...scene.yarn, points: scene.yarn.points.map(map) },
    needles: scene.needles.map((n) => ({ ...n, tip: map(n.tip), direction: map(n.direction) })),
    loops: new Map([...scene.loops].map(([id, l]) => [id, { ...l, center: map(l.center) }])),
    bounds: {
      min: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])],
      max: [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])],
    },
  };
}

export const turnAboutY = (p: Vec3): Vec3 => [-p[0], p[1], -p[2]];
export const mirrorInZ = (p: Vec3): Vec3 => [p[0], p[1], -p[2]];

/** Mount agreement: every live loop measures as the mount the state says it has. */
export function assertMountAgreement(
  state: KnitState,
  params: PhysicalParams,
  scene = buildScene(state, params),
): void {
  for (const id of liveIds(state)) {
    expect(measureMount(scene, id), `loop ${id}`).toBe(state.loops.get(id)!.mount);
  }
}

/** Turn invariance: rotating the scene 180° about y changes no measured mount. */
export function assertTurnInvariance(
  state: KnitState,
  params: PhysicalParams,
  scene = buildScene(state, params),
): void {
  const turned = transformScene(scene, turnAboutY);
  for (const id of liveIds(state)) {
    expect(measureMount(turned, id), `loop ${id}`).toBe(measureMount(scene, id));
  }
}

/** Mirror: mirroring the scene in z flips every measured mount. */
export function assertMirrorFlipsMount(
  state: KnitState,
  params: PhysicalParams,
  scene = buildScene(state, params),
): void {
  const mirrored = transformScene(scene, mirrorInZ);
  for (const id of liveIds(state)) {
    expect(measureMount(mirrored, id), `loop ${id}`).not.toBe(measureMount(scene, id));
  }
}

/** Distance of a point from a needle's axis, and how far behind the tip it is along the axis. */
function relativeToNeedle(scene: YarnScene, needle: YarnScene['needles'][number], p: Vec3) {
  const r: Vec3 = [p[0] - needle.tip[0], p[1] - needle.tip[1], p[2] - needle.tip[2]];
  const along =
    r[0] * needle.direction[0] + r[1] * needle.direction[1] + r[2] * needle.direction[2];
  const radial = Math.sqrt(Math.max(0, r[0] ** 2 + r[1] ** 2 + r[2] ** 2 - along ** 2));
  return { radial, behindTip: -along };
}

/**
 * Encirclement: the top of every live loop lies on its needle (centre-line at distance
 * (d_n + d_y)/2 from the axis), and no worked loop comes within that distance of a needle.
 * A needle is a cylinder that ends at its tip, so points beyond the tip do not count.
 */
export function assertEncirclement(
  state: KnitState,
  params: PhysicalParams,
  scene = buildScene(state, params),
): void {
  for (const id of liveIds(state)) {
    const needle = scene.needles.find((n) => n.id === scene.loops.get(id)!.onNeedle)!;
    const wrapRadius = needle.diameter / 2 + scene.yarn.radius;
    const head = spansOf(scene, id).find((span) => span.part === 'head')!;
    const top = pointsOf(scene, head).reduce((a, b) => (b[1] > a[1] ? b : a));
    const { radial, behindTip } = relativeToNeedle(scene, needle, top);
    expect(Math.abs(radial - wrapRadius), `loop ${id}`).toBeLessThanOrEqual(
      WRAP_RADIUS_TOLERANCE * wrapRadius,
    );
    expect(behindTip, `loop ${id} is on the needle, not beyond its tip`).toBeGreaterThan(0);
    expect(behindTip).toBeLessThan(needle.length);
  }
  for (const loop of workedLoops(state)) {
    for (const span of spansOf(scene, loop.id)) {
      for (const p of pointsOf(scene, span)) {
        for (const needle of scene.needles) {
          const { radial, behindTip } = relativeToNeedle(scene, needle, p);
          if (behindTip < -scene.yarn.radius || behindTip > needle.length) continue;
          expect(radial, `loop ${loop.id} near ${needle.id} needle`).toBeGreaterThanOrEqual(
            (needle.diameter / 2 + scene.yarn.radius) * (1 - 1e-9),
          );
        }
      }
    }
  }
}

/**
 * Continuity: all numbers finite, consecutive points no further apart than the sampling
 * step, and no kink (turning angle between consecutive segments below MAX_TURN).
 */
export function assertContinuity(
  state: KnitState,
  params: PhysicalParams,
  scene = buildScene(state, params),
): void {
  const { points, radius } = scene.yarn;
  const maxStep = MAX_STEP * 2 * radius * (1 + 1e-9);
  let worstStep = 0;
  let worstTurn = 0;
  let finite = true;
  let previous: Vec3 | null = null;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const step: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const length = Math.hypot(...step);
    finite &&= Number.isFinite(length);
    worstStep = Math.max(worstStep, length);
    if (previous) {
      const cos =
        (step[0] * previous[0] + step[1] * previous[1] + step[2] * previous[2]) /
        (length * Math.hypot(...previous));
      worstTurn = Math.max(worstTurn, Math.acos(Math.min(1, Math.max(-1, cos))));
    }
    previous = step;
  }
  expect(finite, 'all coordinates finite').toBe(true);
  expect(worstStep).toBeLessThanOrEqual(maxStep);
  expect(worstTurn).toBeLessThan(MAX_TURN);
  for (const v of [...scene.bounds.min, ...scene.bounds.max]) expect(Number.isFinite(v)).toBe(true);
}

/**
 * Spans: they tile the points without gaps or overlaps; every loop has one head, one leading
 * leg, one trailing leg and two sinker halves; nothing else carries a loop id.
 */
export function assertSpans(
  state: KnitState,
  params: PhysicalParams,
  scene = buildScene(state, params),
): void {
  const { spans, points } = scene.yarn;
  expect(spans[0]?.start).toBe(0);
  expect(spans.at(-1)?.end).toBe(points.length - 1);
  spans.forEach((span, k) => {
    expect(span.end).toBeGreaterThan(span.start);
    if (k > 0) expect(span.start).toBe(spans[k - 1]!.end);
    if (span.part === 'working' || span.part === 'roundJump') expect(span.loopId).toBeNull();
    else expect(state.loops.has(span.loopId!)).toBe(true);
  });
  for (const id of state.loops.keys()) {
    const parts = spansOf(scene, id)
      .map((span) => span.part)
      .sort();
    expect(parts, `loop ${id}`).toEqual(['head', 'leadingLeg', 'sinker', 'sinker', 'trailingLeg']);
    expect(scene.loops.has(id)).toBe(true);
  }
  expect(spans.at(-1)?.part).toBe('working');
}

/** Clearance: an 'overlap' warning is present exactly when the clearance is below d_y·(1 − ε). */
export function assertClearance(
  state: KnitState,
  params: PhysicalParams,
  scene = buildScene(state, params),
): void {
  const limit = 2 * scene.yarn.radius * (1 - OVERLAP_TOLERANCE);
  const warned = scene.warnings.some((w) => w.code === 'overlap');
  if (warned) expect(minClearance(scene)).toBeLessThan(limit);
  else expect(minClearance(scene)).toBeGreaterThanOrEqual(limit);
}

/** Whether both diameters stay inside PARAM_RANGES when multiplied by k. */
export const scalable = (params: PhysicalParams, k: number): boolean =>
  (['yarnDiameter', 'needleDiameter'] as const).every((key) => {
    const value = params[key] * k;
    return value >= PARAM_RANGES[key].min && value <= PARAM_RANGES[key].max;
  });

/** Scaling: multiplying yarn and needle diameter by k scales every point by k. */
export function assertScaling(state: KnitState, params: PhysicalParams, k: number): void {
  const scene = buildScene(state, params);
  const scaled = buildScene(state, {
    ...params,
    yarnDiameter: params.yarnDiameter * k,
    needleDiameter: params.needleDiameter * k,
  });
  expect(scaled.yarn.points.length).toBe(scene.yarn.points.length);
  expect(scaled.yarn.spans).toEqual(scene.yarn.spans);
  const size = Math.hypot(...scene.bounds.max.map((v, i) => v - scene.bounds.min[i]!)) * k;
  let worst = 0;
  scene.yarn.points.forEach((p, i) => {
    const q = scaled.yarn.points[i]!;
    worst = Math.max(worst, Math.hypot(q[0] - k * p[0], q[1] - k * p[1], q[2] - k * p[2]));
  });
  expect(worst).toBeLessThanOrEqual(1e-9 * size);
}

/**
 * Length of live loops: unless the layout was clamped, every live loop is as long as the
 * stitch length within LIVE_LENGTH_TOLERANCE. A loop at the end of a flat row also carries
 * half of the turn round the selvedge, which may add up to one row height per turn. The loop
 * made last may be shorter by LAST_LOOP_SHORTFALL stitch widths.
 */
export function assertLiveLoopLength(
  state: KnitState,
  params: PhysicalParams,
  scene = buildScene(state, params),
): void {
  if (scene.warnings.some((w) => w.code === 'clamped')) return;
  const { stitchLength, stitchWidth, rowHeight } = stitchMetrics(params);
  const order = state.yarnOrder;
  for (const id of liveIds(state)) {
    const i = order.indexOf(id);
    const row = state.loops.get(id)!.row;
    const turns =
      state.mode === 'flat'
        ? [order[i - 1], order[i + 1]].filter(
            (other) => other !== undefined && state.loops.get(other)!.row !== row,
          ).length
        : 0;
    const length = yarnLength(scene, id);
    const shortfall = i === order.length - 1 ? LAST_LOOP_SHORTFALL * stitchWidth : 0;
    expect(length, `loop ${id}`).toBeGreaterThanOrEqual(
      stitchLength * (1 - LIVE_LENGTH_TOLERANCE) - shortfall,
    );
    expect(length, `loop ${id}`).toBeLessThanOrEqual(
      stitchLength * (1 + LIVE_LENGTH_TOLERANCE) + turns * rowHeight,
    );
  }
}

/**
 * Length against tension: more tension never makes the yarn longer, and makes it strictly
 * shorter as long as the tighter layout is not clamped.
 */
export function assertLengthFallsWithTension(
  state: KnitState,
  params: PhysicalParams,
  tighterTension: number,
): void {
  const loose = buildScene(state, params);
  const tight = buildScene(state, { ...params, tension: tighterTension });
  const looseLength = yarnLength(loose);
  const tightLength = yarnLength(tight);
  expect(tightLength).toBeLessThanOrEqual(looseLength * (1 + 1e-9));
  if (!tight.warnings.some((w) => w.code === 'clamped')) {
    expect(tightLength).toBeLessThan(looseLength);
  }
}

/** Determinism: the same inputs give a deeply equal scene. */
export function assertDeterminism(state: KnitState, params: PhysicalParams): void {
  expect(buildScene(state, params)).toEqual(buildScene(state, params));
}

/** Crossings of two polylines in the x–y projection, with the z of each at the crossing. */
function crossings(a: readonly Vec3[], b: readonly Vec3[]): { za: number; zb: number }[] {
  const found: { za: number; zb: number }[] = [];
  const seen: [number, number][] = [];
  for (let i = 1; i < a.length; i++) {
    const p = a[i - 1]!;
    const r = [a[i]![0] - p[0], a[i]![1] - p[1]] as const;
    for (let j = 1; j < b.length; j++) {
      const q = b[j - 1]!;
      const s = [b[j]![0] - q[0], b[j]![1] - q[1]] as const;
      const denominator = r[0] * s[1] - r[1] * s[0];
      if (denominator === 0) continue;
      const t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / denominator;
      const u = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / denominator;
      if (t < 0 || t >= 1 || u < 0 || u >= 1) continue;
      // A crossing exactly on a shared vertex can be found on both adjoining segments.
      const x = p[0] + t * r[0];
      const y = p[1] + t * r[1];
      if (seen.some((c) => Math.hypot(c[0] - x, c[1] - y) < 1e-9)) continue;
      seen.push([x, y]);
      found.push({
        za: p[2] + t * (a[i]![2] - p[2]),
        zb: q[2] + u * (b[j]![2] - q[2]),
      });
    }
  }
  return found;
}

/**
 * Twist visible: the two legs of a worked loop cross in the front view exactly when the loop
 * is twisted, and then the leg named by the twist ('left' or 'right', by the side of its head
 * end seen from the right side) is the one nearer to a viewer of the right side.
 */
export function assertTwistVisible(
  state: KnitState,
  params: PhysicalParams,
  scene = buildScene(state, params),
): void {
  const view = viewSign(state);
  for (const loop of workedLoops(state)) {
    const spans = spansOf(scene, loop.id);
    const headAt = spans.findIndex((span) => span.part === 'head');
    const before = spans[headAt - 1]!;
    const after = spans[headAt + 1]!;
    const found = crossings(pointsOf(scene, before), pointsOf(scene, after));
    expect(found.length, `loop ${loop.id} (${loop.twist})`).toBe(loop.twist === 'none' ? 0 : 1);
    for (const { za, zb } of found) {
      // The head ends of the legs are where they meet the head span.
      const xBefore = scene.yarn.points[before.end]![0] * view;
      const xAfter = scene.yarn.points[after.start]![0] * view;
      const zLeft = (xBefore < xAfter ? za : zb) * view;
      const zRight = (xBefore < xAfter ? zb : za) * view;
      expect(zLeft > zRight ? 'left' : 'right', `loop ${loop.id}`).toBe(loop.twist);
      expect(Math.abs(zLeft - zRight)).toBeGreaterThan(scene.yarn.radius);
    }
  }
}

/**
 * Face visible: where the legs of the loop pulled through a worked loop cross its head in the
 * front view, the head lies behind them (seen from the right side) for a knit face and in
 * front of them for a purl face; and the head as a whole lies on that side of the fabric.
 */
export function assertFaceVisible(
  state: KnitState,
  params: PhysicalParams,
  scene = buildScene(state, params),
): void {
  const view = viewSign(state);
  const childOf = new Map<LoopId, Loop>();
  for (const loop of state.loops.values()) {
    if (loop.parent !== null) childOf.set(loop.parent, loop);
  }
  for (const loop of workedLoops(state)) {
    const child = childOf.get(loop.id);
    if (!child || loop.face === null) continue;
    const expected = loop.face === 'knit' ? -1 : 1;
    const head = pointsOf(
      scene,
      spansOf(scene, loop.id).find((span) => span.part === 'head')!,
    );
    const legs = spansOf(scene, child.id).filter((span) => span.part.endsWith('Leg'));
    const found = legs.flatMap((leg) => crossings(head, pointsOf(scene, leg)));
    expect(found.length, `loop ${loop.id}: legs of ${child.id} cross its head`).toBeGreaterThan(0);
    for (const { za, zb } of found) {
      expect(Math.sign((za - zb) * view), `loop ${loop.id} (${loop.face})`).toBe(expected);
    }
    const meanZ = head.reduce((sum, p) => sum + p[2], 0) / head.length;
    expect(Math.sign(meanZ * view), `loop ${loop.id} (${loop.face})`).toBe(expected);
  }
}

/** Every check that needs only one scene, on one scene. */
export function assertSceneInvariants(state: KnitState, params: PhysicalParams): void {
  const scene = buildScene(state, params);
  assertMountAgreement(state, params, scene);
  assertTurnInvariance(state, params, scene);
  assertMirrorFlipsMount(state, params, scene);
  assertEncirclement(state, params, scene);
  assertContinuity(state, params, scene);
  assertSpans(state, params, scene);
  assertClearance(state, params, scene);
  assertLiveLoopLength(state, params, scene);
  assertTwistVisible(state, params, scene);
  assertFaceVisible(state, params, scene);
}

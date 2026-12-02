// Everything of the picture that can be computed without a GL context. Pure and deterministic.

import type { KnitState, LoopId } from '../core/types';
import type { YarnScene } from '../geometry';
import { PALETTES } from '../palette';
import { hexToLinear } from './color';
import { buildNeedleMesh } from './needle';
import { buildTube, concatMeshes } from './tube';
import type { MeshData, Rgb, TriangleMesh, ViewOptions } from './types';
import { spanColor, yarnColors } from './yarnColors';

export const YARN_RADIAL_SEGMENTS_MIN = 6;
export const YARN_RADIAL_SEGMENTS_MAX = 12;
/** Upper limit for the yarn's vertex count that the number of radial segments aims at. */
export const YARN_VERTEX_BUDGET = 240_000;
/** Radius of the jump between rounds relative to the yarn radius. */
export const ROUND_JUMP_RADIUS = 0.45;
/** Radius of the outline hull around the focus loop relative to the yarn radius. */
export const FOCUS_HULL_RADIUS = 1.5;

/**
 * Vertices per ring of the yarn tube. The renderer cannot know the on-screen size here, so
 * the count follows the size of the scene instead: round tubes for the small scenes that are
 * looked at closely, coarser ones when there is a lot of yarn.
 */
export const yarnRadialSegments = (pointCount: number): number =>
  Math.max(
    YARN_RADIAL_SEGMENTS_MIN,
    Math.min(YARN_RADIAL_SEGMENTS_MAX, Math.floor(YARN_VERTEX_BUDGET / Math.max(1, pointCount))),
  );

/**
 * For every point of the yarn the index of the span whose colour it gets. Neighbouring spans
 * share their boundary point; it goes to the later span, the very last point to the last span.
 */
export function pointSpans(scene: YarnScene): Int32Array {
  const { points, spans } = scene.yarn;
  const owner = new Int32Array(points.length).fill(-1);
  spans.forEach((span, k) => {
    for (let i = span.start; i < span.end; i++) owner[i] = k;
  });
  if (points.length > 0 && spans.length > 0) owner[points.length - 1] = spans.length - 1;
  return owner;
}

/** The loop a vertex of the yarn mesh belongs to (for picking); null for yarn without a loop. */
export function loopAtVertex(
  scene: YarnScene,
  radialSegments: number,
  vertex: number,
): LoopId | null {
  const span = scene.yarn.spans[pointSpans(scene)[Math.floor(vertex / radialSegments)] ?? -1];
  return span?.loopId ?? null;
}

function focusHull(scene: YarnScene, focusLoop: LoopId, radialSegments: number): TriangleMesh {
  const { points, spans, radius } = scene.yarn;
  const hullRadius = (): number => FOCUS_HULL_RADIUS * radius;
  // The spans of a loop normally follow each other; merge those that do into one tube.
  const runs: { start: number; end: number }[] = [];
  for (const span of spans) {
    if (span.loopId !== focusLoop) continue;
    const last = runs.at(-1);
    if (last && last.end === span.start) last.end = span.end;
    else runs.push({ start: span.start, end: span.end });
  }
  return concatMeshes(
    runs.map((run) => buildTube(points, run.start, run.end, hullRadius, radialSegments)),
  );
}

export function buildMeshData(scene: YarnScene, state: KnitState, options: ViewOptions): MeshData {
  const palette = PALETTES[options.theme];
  const { points, spans, radius } = scene.yarn;
  const R = yarnRadialSegments(points.length);

  const colors = yarnColors(palette);
  const spanColors: Rgb[] = spans.map((span) =>
    spanColor(span, scene, state, options.highlight, colors),
  );
  const owner = pointSpans(scene);
  // Thin only strictly inside a round jump, so that it tapers out of the neighbouring spans.
  const thin = new Uint8Array(points.length);
  for (const span of spans) {
    if (span.part === 'roundJump') thin.fill(1, span.start + 1, span.end);
  }

  const tube = buildTube(
    points,
    0,
    points.length - 1,
    (i) => (thin[i] ? ROUND_JUMP_RADIUS * radius : radius),
    R,
  );
  const vertexColors = new Float32Array(points.length * R * 3);
  let o = 0;
  for (let i = 0; i < points.length; i++) {
    const color = spanColors[owner[i]!] ?? colors.yarn;
    for (let j = 0; j < R; j++) {
      vertexColors[o++] = color[0];
      vertexColors[o++] = color[1];
      vertexColors[o++] = color[2];
    }
  }

  return {
    yarn: { ...tube, colors: vertexColors },
    focus: options.focusLoop === null ? null : focusHull(scene, options.focusLoop, R),
    focusColor: hexToLinear(palette.focus),
    needles: scene.needles.map(buildNeedleMesh),
    needleColor: hexToLinear(palette.needle),
    needleOpacity: Math.max(0, Math.min(1, options.needleOpacity ?? 1)),
    background: hexToLinear(palette.background),
  };
}

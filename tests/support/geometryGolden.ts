// The golden cases of the geometry and their file format, shared by the golden test
// (tests/golden/geometry) and the debug script (scripts/geometry-dump.ts).
// (No vitest or fast-check import here: the script loads this file in plain Node.)

import type { KnitState } from '../../src/core/types';
import type { PhysicalParams, Vec3, YarnScene } from '../../src/geometry/types';
import { combinationStocking, twistedRowsStocking, westernStocking } from './geometryStates';

export interface GeometryCase {
  readonly state: KnitState;
  readonly params: PhysicalParams;
}

const DEFAULT: PhysicalParams = { yarnDiameter: 0.9, needleDiameter: 4, tension: 0.5 };
/** Thick yarn on a thin needle. */
const THICK: PhysicalParams = { yarnDiameter: 1.4, needleDiameter: 3, tension: 0.5 };
/** Three rows of six stitches above the foundation, in the middle of the fourth row. */
const SHAPE = { stitches: 6, rows: 3, done: 3 };

/**
 * {Western, Combination, Eastern purl with front knit} × {default, thick yarn on thin needle}.
 * The plan defines these through styles run by src/core; until that exists here, equivalent
 * states are built by hand (see geometryStates.ts).
 */
export const GOLDEN_CASES: Record<string, GeometryCase> = {
  western: { state: westernStocking(SHAPE), params: DEFAULT },
  'western-thick': { state: westernStocking(SHAPE), params: THICK },
  combination: { state: combinationStocking(SHAPE), params: DEFAULT },
  'combination-thick': { state: combinationStocking(SHAPE), params: THICK },
  'twisted-rows': { state: twistedRowsStocking(SHAPE), params: DEFAULT },
  'twisted-rows-thick': { state: twistedRowsStocking(SHAPE), params: THICK },
};

/** Rounded to 1e-4 mm, so that harmless float noise does not show up as a diff. */
const round = (n: number): number => Math.round(n * 1e4) / 1e4 + 0;
const vec = (p: Vec3): string => `[${p.map(round).join(', ')}]`;

/** The scene as JSON text with one point, span, needle and loop per line. */
export function sceneToGoldenJson(scene: YarnScene): string {
  const lines = (items: readonly string[]) => items.map((item) => `    ${item}`).join(',\n');
  return [
    '{',
    `  "radius": ${round(scene.yarn.radius)},`,
    `  "warnings": ${JSON.stringify(scene.warnings)},`,
    `  "bounds": { "min": ${vec(scene.bounds.min)}, "max": ${vec(scene.bounds.max)} },`,
    '  "needles": [',
    lines(
      scene.needles.map(
        (n) =>
          `{ "id": "${n.id}", "tip": ${vec(n.tip)}, "direction": ${vec(n.direction)}, "diameter": ${round(n.diameter)}, "length": ${round(n.length)} }`,
      ),
    ),
    '  ],',
    '  "loops": [',
    lines(
      [...scene.loops].map(
        ([id, l]) =>
          `{ "id": ${id}, "center": ${vec(l.center)}, "onNeedle": ${JSON.stringify(l.onNeedle)} }`,
      ),
    ),
    '  ],',
    '  "spans": [',
    lines(scene.yarn.spans.map((span) => JSON.stringify(span))),
    '  ],',
    '  "points": [',
    lines(scene.yarn.points.map(vec)),
    '  ]',
    '}',
    '',
  ].join('\n');
}

// The golden cases of the geometry and their file format, shared by the golden test
// (tests/golden/geometry) and the debug script (scripts/geometry-dump.ts).
// (No vitest or fast-check import here: the script loads this file in plain Node.)

import { createState, run } from '../../src/core';
import type { KnitState } from '../../src/core/types';
import type { PhysicalParams, Vec3, YarnScene } from '../../src/geometry/types';
import type { ScenarioName } from './fixtures';
import { SCENARIO_STITCHES, SCENARIOS } from './fixtures';

export interface GeometryCase {
  readonly state: KnitState;
  readonly params: PhysicalParams;
}

/** The defaults of the app: DK yarn on a 4 mm needle. */
const DEFAULT: PhysicalParams = { yarnDiameter: 0.9, needleDiameter: 4, tension: 0.5 };
/** Thick yarn on a thin needle. */
const THICK: PhysicalParams = { yarnDiameter: 1.4, needleDiameter: 3, tension: 0.5 };
/** Three rows above the foundation, and half of the fourth row. */
const STEPS = 3 * SCENARIO_STITCHES + SCENARIO_STITCHES / 2;

/** The state of a teaching scenario of fixtures.ts after STEPS stitches, as src/core makes it. */
function scenarioState(name: ScenarioName): KnitState {
  const { config, style, pattern } = SCENARIOS[name];
  return run(createState(config), style, pattern, STEPS);
}

/**
 * {Western, Combination, Eastern purl with front knit} × {default, thick yarn on thin needle},
 * flat stocking stitch. In the third pair the loops of the purl row are twisted by the knit
 * row above it.
 */
export const GOLDEN_CASES: Record<string, GeometryCase> = {
  western: { state: scenarioState('westernFlatStockinette'), params: DEFAULT },
  'western-thick': { state: scenarioState('westernFlatStockinette'), params: THICK },
  combination: { state: scenarioState('combinationFlatStockinette'), params: DEFAULT },
  'combination-thick': { state: scenarioState('combinationFlatStockinette'), params: THICK },
  'twisted-rows': {
    state: scenarioState('easternPurlWesternKnitFlatStockinette'),
    params: DEFAULT,
  },
  'twisted-rows-thick': {
    state: scenarioState('easternPurlWesternKnitFlatStockinette'),
    params: THICK,
  },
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

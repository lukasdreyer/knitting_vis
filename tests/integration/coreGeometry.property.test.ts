import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { createState, run } from '../../src/core';
import { buildScene, measureMount } from '../../src/geometry';
import { knitState } from '../support/arbitraries';
import { SCENARIOS } from '../support/fixtures';
import { physicalParams } from '../support/geometryArbitraries';
import {
  assertDeterminism,
  assertLengthFallsWithTension,
  assertSceneInvariants,
} from '../support/geometryAsserts';

// Model ↔ geometry (docs/plans/07-testing.md, cross-component test 1).
// The geometry's own property tests use hand-built states; these run the same checks over
// states that src/core actually produces.
const reachable = [knitState({ maxStitches: 12, maxSteps: 60 }), physicalParams()] as const;

// Building thousands of scenes takes longer than the default 5 s, mainly in CI (1000 runs).
describe(
  'geometry of any state the core can reach, for any parameters in range',
  { timeout: 180_000 },
  () => {
    it('satisfies every single-scene invariant, including measured mount = model mount', () => {
      fc.assert(fc.property(...reachable, (state, params) => assertSceneInvariants(state, params)));
    });

    it('is deterministic', () => {
      fc.assert(fc.property(...reachable, (state, params) => assertDeterminism(state, params)));
    });

    it('uses less yarn at tighter tension', () => {
      fc.assert(
        fc.property(
          ...reachable,
          fc.double({ min: 0, max: 1, noNaN: true }),
          (state, params, t) => {
            // A difference below float resolution cannot change the length.
            fc.pre(t - params.tension > 1e-3);
            assertLengthFallsWithTension(state, params, t);
          },
        ),
      );
    });
  },
);

describe('teaching scenarios', () => {
  for (const scenario of Object.values(SCENARIOS)) {
    // Stop mid-row so that both needles hold loops.
    const steps = scenario.steps - Math.floor(scenario.config.stitches / 2);
    const state = run(createState(scenario.config), scenario.style, scenario.pattern, steps);
    const scene = buildScene(state, { yarnDiameter: 2, needleDiameter: 4, tension: 0.5 });

    it(`${scenario.name}: every live loop measures as the mount the model says`, () => {
      const live = [...state.left, ...state.right];
      expect(live).toHaveLength(scenario.config.stitches);
      for (const id of live) {
        expect(measureMount(scene, id), `loop ${id}`).toBe(state.loops.get(id)?.mount);
      }
    });
  }
});

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { createState, leadingSide, mountFor, run } from '../../src/core';
import { buildDiagramModel } from '../../src/diagram';
import { buildScene } from '../../src/geometry';
import { knitState } from '../support/arbitraries';
import {
  arrowSenseOnScreen,
  drawnYarnSenseTowardsTip,
  assertAllFinite,
  assertViewBoxContainsShapes,
} from '../support/diagramAsserts';
import {
  lastLoop,
  leadingLegSideInScene,
  liveLoops,
  yarnRunsTowardsTip,
  yarnSenseSeenFromTip,
} from '../support/diagramCases';
import { SCENARIOS } from '../support/fixtures';
import { physicalParams } from '../support/geometryArbitraries';

// 3D ↔ diagram consistency (docs/plans/07-testing.md, cross-component test 2).
// The 3D view draws the YarnScene as it is, so "what the 3D view shows" is measured on the
// scene: the z offset of the leading leg where it lies on the needle.
const reachable = [knitState({ maxStitches: 12, maxSteps: 60 }), physicalParams()] as const;

describe(
  'diagram and scene of any state the core can reach, for any parameters in range',
  { timeout: 180_000 },
  () => {
    it('the leading leg is on the same side in the diagram, in the scene and in the model', () => {
      fc.assert(
        fc.property(...reachable, (state, params) => {
          const scene = buildScene(state, params);
          for (const id of liveLoops(state)) {
            const model = buildDiagramModel(scene, state, id);
            const expected = leadingSide(state.loops.get(id)!.mount);
            expect(model.legs[0].part).toBe('leadingLeg');
            expect(model.legs[0].side, `diagram, loop ${id}`).toBe(expected);
            expect(leadingLegSideInScene(scene, id), `scene, loop ${id}`).toBe(expected);
            expect(model.mount).toBe(state.loops.get(id)!.mount);
          }
        }),
      );
    });

    it('all numbers are finite and the view box contains every shape', () => {
      fc.assert(
        fc.property(...reachable, (state, params) => {
          const scene = buildScene(state, params);
          for (const id of liveLoops(state)) {
            const model = buildDiagramModel(scene, state, id);
            assertAllFinite(model);
            assertViewBoxContainsShapes(model);
          }
        }),
      );
    });

    it('the working yarn is drawn on the side the model says', () => {
      fc.assert(
        fc.property(...reachable, (state, params) => {
          const scene = buildScene(state, params);
          for (const id of liveLoops(state)) {
            const working = buildDiagramModel(scene, state, id).workingYarn;
            if (working) expect(working.side).toBe(state.workingYarn);
          }
        }),
      );
    });

    it('a wrap arrow turns the way the yarn of its loop goes round the needle, and rule 1 holds in the picture: ccw arrow with the leading leg in front, cw arrow with it behind', () => {
      fc.assert(
        fc.property(...reachable, (state, params) => {
          const scene = buildScene(state, params);
          const last = lastLoop(state);
          for (const id of liveLoops(state)) {
            const model = buildDiagramModel(scene, state, id);
            const wrap = state.loops.get(id)!.madeBy?.wrap;
            const expectArrow = id === last && wrap !== undefined && yarnRunsTowardsTip(scene, id);
            expect(model.wrapArrow !== null, `arrow for loop ${id}`).toBe(expectArrow);
            if (!model.wrapArrow) continue;
            expect(model.wrapArrow.wrap).toBe(wrap);
            // Drawn in the sense of the wrap convention …
            expect(arrowSenseOnScreen(model)).toBe(wrap);
            // … which is the sense in which the yarn really goes round, measured on the scene …
            expect(yarnSenseSeenFromTip(scene, id)).toBe(wrap);
            // … and the sense in which the picture itself shows the yarn going over the needle …
            expect(drawnYarnSenseTowardsTip(model)).toBe(wrap);
            // … and the leading leg is where rule 1 puts it.
            expect(model.legs[0].side).toBe(leadingSide(mountFor(wrap!)));
          }
        }),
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

    it(`${scenario.name}: every live loop is drawn with the mount the model says`, () => {
      const live = liveLoops(state);
      expect(live).toHaveLength(scenario.config.stitches);
      for (const id of live) {
        const loop = state.loops.get(id)!;
        const model = buildDiagramModel(scene, state, id);
        expect(model.mount, `loop ${id}`).toBe(loop.mount);
        expect(model.legs[0].side, `loop ${id}`).toBe(leadingSide(loop.mount));
        expect(leadingLegSideInScene(scene, id), `loop ${id}`).toBe(leadingSide(loop.mount));
      }
      // The loop made last is on the right needle and shows how it was wrapped.
      const made = buildDiagramModel(scene, state, lastLoop(state));
      expect(made.wrapArrow?.wrap).toBe(state.loops.get(lastLoop(state))?.madeBy?.wrap);
    });
  }
});

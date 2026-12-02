import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { buildScene, measureMount } from '../geometry';
import {
  assertAllFinite,
  assertClearOfNeedle,
  assertViewBoxContainsShapes,
} from '../../tests/support/diagramAsserts';
import { liveLoops } from '../../tests/support/diagramCases';
import { handBuiltState, physicalParams } from '../../tests/support/geometryArbitraries';
import { buildDiagramModel } from './model';

// States built by hand: any mix of mounts, twists and faces, most of which no knitting style
// produces. The same properties over states the core reaches, compared with what the core
// says, are in tests/integration/diagramScene.property.test.ts.
const inputs = [handBuiltState(), physicalParams()] as const;

describe('diagram of any live loop, for any parameters in range', { timeout: 120_000 }, () => {
  it('shows the leading leg in front exactly when the helix of the loop measures as Western', () => {
    fc.assert(
      fc.property(...inputs, (state, params) => {
        const scene = buildScene(state, params);
        for (const id of liveLoops(state)) {
          const model = buildDiagramModel(scene, state, id);
          // Two independent measurements: side of the leg here, handedness in the geometry.
          expect(model.mount).toBe(measureMount(scene, id));
          expect(model.legs[0].side).toBe(model.mount === 'western' ? 'front' : 'back');
          expect(model.legs[1].side).not.toBe(model.legs[0].side);
          expect(model.needleId).toBe(scene.loops.get(id)?.onNeedle);
        }
      }),
    );
  });

  it('has only finite numbers, and its view box contains every shape and label anchor', () => {
    fc.assert(
      fc.property(...inputs, (state, params) => {
        const scene = buildScene(state, params);
        for (const id of liveLoops(state)) {
          const model = buildDiagramModel(scene, state, id);
          assertAllFinite(model);
          assertViewBoxContainsShapes(model);
        }
      }),
    );
  });

  it('is to scale, with the yarn outside the needle and the working yarn on its measured side', () => {
    fc.assert(
      fc.property(...inputs, (state, params) => {
        const scene = buildScene(state, params);
        for (const id of liveLoops(state)) {
          const model = buildDiagramModel(scene, state, id);
          assertClearOfNeedle(model, params.yarnDiameter, params.needleDiameter);
          expect(model.legs.filter((leg) => leg.near)).toHaveLength(1);
          if (model.workingYarn) expect(model.workingYarn.side).toBe(state.workingYarn);
        }
      }),
    );
  });
});

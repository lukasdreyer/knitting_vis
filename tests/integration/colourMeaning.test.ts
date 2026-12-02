import { describe, expect, it } from 'vitest';

import { createState, run } from '../../src/core';
import { buildDiagramModel } from '../../src/diagram';
import { buildScene, DEFAULT_PARAMS } from '../../src/geometry';
import { PALETTES } from '../../src/palette';
import { buildMeshData, pointSpans } from '../../src/render3d';
import { hexToLinear } from '../../src/render3d/color';
import { SCENARIOS } from '../support/fixtures';

// Colour ↔ meaning (docs/plans/07-testing.md, cross-component test 3).
// With the leading-leg highlight, the accent-coloured part of the 3D yarn that lies beside the
// needle must be on the side of the needle where the diagram draws the leading leg.
describe('accent colour in the 3D view and leading leg in the diagram', () => {
  const accent = hexToLinear(PALETTES.light.leadingLeg).map(Math.fround).join();

  for (const scenario of Object.values(SCENARIOS)) {
    it(`${scenario.name}: they are on the same side of the needle for every live loop`, () => {
      // Stop mid-row so that both needles hold loops.
      const steps = scenario.steps - Math.floor(scenario.config.stitches / 2);
      const state = run(createState(scenario.config), scenario.style, scenario.pattern, steps);
      const scene = buildScene(state, DEFAULT_PARAMS);
      const data = buildMeshData(scene, state, {
        highlight: 'leadingLeg',
        focusLoop: null,
        theme: 'light',
      });
      const R = data.yarn.radialSegments;
      const owner = pointSpans(scene);
      // Wrap circle of the centre-line plus a margin of 1.25 yarn radii.
      const onNeedle =
        (DEFAULT_PARAMS.needleDiameter + DEFAULT_PARAMS.yarnDiameter) / 2 +
        0.625 * DEFAULT_PARAMS.yarnDiameter;

      for (const id of [...state.left, ...state.right]) {
        const centre = scene.loops.get(id)!.center;
        // z offsets of this loop's accent-coloured tube rings where the yarn lies on the needle.
        const offsets: number[] = [];
        scene.yarn.points.forEach((p, i) => {
          if (scene.yarn.spans[owner[i]!]!.loopId !== id) return;
          if ([...data.yarn.colors.subarray(3 * i * R, 3 * i * R + 3)].join() !== accent) return;
          const fromAxis = Math.hypot(p[1] - centre[1], p[2] - centre[2]);
          if (fromAxis < onNeedle) offsets.push(p[2] - centre[2]);
        });
        expect(offsets.length, `loop ${id}`).toBeGreaterThan(0);
        const mean = offsets.reduce((sum, z) => sum + z, 0) / offsets.length;

        const diagramSide = buildDiagramModel(scene, state, id).legs[0].side;
        expect(mean > 0 ? 'front' : 'back', `loop ${id}`).toBe(diagramSide);
      }
    });
  }
});

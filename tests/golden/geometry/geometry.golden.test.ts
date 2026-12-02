import { describe, expect, it } from 'vitest';

import { buildScene } from '../../../src/geometry';
import { assertSceneInvariants } from '../../support/geometryAsserts';
import { GOLDEN_CASES, sceneToGoldenJson } from '../../support/geometryGolden';

// Freezes the generated geometry. See README.md in this directory and the golden-file rules in
// docs/plans/07-testing.md before running `npm run test:golden:update`.
describe('geometry golden files', () => {
  for (const [name, { state, params }] of Object.entries(GOLDEN_CASES)) {
    it(`${name} matches its golden file`, async () => {
      const scene = buildScene(state, params);
      await expect(sceneToGoldenJson(scene)).toMatchFileSnapshot(`./${name}.json`);
    });

    it(`${name} satisfies the scene invariants`, () => {
      assertSceneInvariants(state, params);
    });
  }

  it('the golden text is valid JSON with one entry per point', () => {
    const { state, params } = GOLDEN_CASES['western']!;
    const scene = buildScene(state, params);
    const parsed = JSON.parse(sceneToGoldenJson(scene)) as { points: number[][]; radius: number };
    expect(parsed.points).toHaveLength(scene.yarn.points.length);
    expect(parsed.radius).toBe(params.yarnDiameter / 2);
  });
});

import { describe, test } from 'vitest';

import { buildScene, DEFAULT_PARAMS, minClearance } from '../../src/geometry';
import { westernStocking } from '../support/geometryStates';

// Acceptance criterion of plan 03: buildScene for 10 rows × 30 stitches in under 16 ms on the
// development machine. A benchmark, not a hard test: run `npx vitest bench tests/bench` and
// read the mean. (Vitest 5 hands out `bench` through the test context.)
describe('geometry, 10 rows × 30 stitches', () => {
  const state = westernStocking({ stitches: 30, rows: 10, done: 15 });
  const scene = buildScene(state, DEFAULT_PARAMS);

  test('buildScene', async ({ bench }) => {
    await bench('buildScene', () => {
      buildScene(state, DEFAULT_PARAMS);
    }).run();
  });

  test('minClearance', async ({ bench }) => {
    await bench('minClearance', () => {
      minClearance(scene);
    }).run();
  });
});

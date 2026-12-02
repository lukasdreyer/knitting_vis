import fc from 'fast-check';
import { describe, it } from 'vitest';

import { handBuiltState, physicalParams } from '../../tests/support/geometryArbitraries';
import {
  assertClearance,
  assertContinuity,
  assertDeterminism,
  assertEncirclement,
  assertFaceVisible,
  assertLengthFallsWithTension,
  assertLiveLoopLength,
  assertMirrorFlipsMount,
  assertMountAgreement,
  assertScaling,
  assertSpans,
  assertTurnInvariance,
  assertTwistVisible,
  scalable,
} from '../../tests/support/geometryAsserts';

// The states here are built by hand (tests/support/geometryStates.ts), with a random mount,
// twist and face per loop. The same property bodies are meant to run over states produced by
// src/core as well.
const scene = [handBuiltState(), physicalParams()] as const;

describe('buildScene, for any hand-built state and any parameters in range', () => {
  it('every live loop measures as the mount the state gives it', () => {
    fc.assert(fc.property(...scene, (state, params) => assertMountAgreement(state, params)));
  });

  it('turning the whole scene 180° about the vertical axis changes no measured mount', () => {
    fc.assert(fc.property(...scene, (state, params) => assertTurnInvariance(state, params)));
  });

  it('mirroring the scene front to back flips every measured mount', () => {
    fc.assert(fc.property(...scene, (state, params) => assertMirrorFlipsMount(state, params)));
  });

  it('every live loop lies on its needle and no worked loop touches a needle', () => {
    fc.assert(fc.property(...scene, (state, params) => assertEncirclement(state, params)));
  });

  it('the yarn is finite, densely sampled and has no kinks', () => {
    fc.assert(fc.property(...scene, (state, params) => assertContinuity(state, params)));
  });

  it('spans tile the yarn and every loop has a head, two legs and two sinker halves', () => {
    fc.assert(fc.property(...scene, (state, params) => assertSpans(state, params)));
  });

  it('warns about overlap exactly when yarn comes closer than a yarn diameter minus tolerance', () => {
    fc.assert(fc.property(...scene, (state, params) => assertClearance(state, params)));
  });

  it('scaling yarn and needle diameter by k scales every point by k', () => {
    fc.assert(
      fc.property(...scene, fc.double({ min: 0.25, max: 4, noNaN: true }), (state, params, k) => {
        fc.pre(scalable(params, k));
        assertScaling(state, params, k);
      }),
    );
  });

  it('more tension never lengthens the yarn, and shortens it unless the layout is clamped', () => {
    fc.assert(
      fc.property(
        ...scene,
        fc.double({ min: 0.02, max: 1, noNaN: true }),
        (state, params, gain) => {
          fc.pre(params.tension + gain <= 1);
          assertLengthFallsWithTension(state, params, params.tension + gain);
        },
      ),
    );
  });

  it('a live loop is as long as the stitch length unless the layout is clamped', () => {
    fc.assert(fc.property(...scene, (state, params) => assertLiveLoopLength(state, params)));
  });

  it('the same inputs give the same scene', () => {
    fc.assert(fc.property(...scene, (state, params) => assertDeterminism(state, params)));
  });

  it('the legs of a worked loop cross exactly when it is twisted, with the named leg on top', () => {
    fc.assert(fc.property(...scene, (state, params) => assertTwistVisible(state, params)));
  });

  it('the head of a worked loop lies behind its child’s legs for a knit face, in front for purl', () => {
    fc.assert(fc.property(...scene, (state, params) => assertFaceVisible(state, params)));
  });
});

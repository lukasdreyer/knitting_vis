import { describe, expect, it } from 'vitest';

import { singleLoop } from '../../tests/support/geometryStates';
import { mirrorInZ, transformScene, turnAboutY } from '../../tests/support/geometryAsserts';
import { buildScene } from './buildScene';
import {
  closestApproach,
  measureMount,
  minClearance,
  WESTERN_HANDEDNESS,
  windingAroundNeedle,
  yarnLength,
} from './measure';
import { DEFAULT_PARAMS } from './metrics';
import type { Vec3, YarnScene } from './types';

/**
 * A scene made without buildScene: loop 7 is `turns` turns of a helix of radius 3 around a
 * needle along x, walked from `xFrom` to `xTo`. With `screw = 1` the yarn turns from +y
 * towards +z while x grows, which is how a right-handed screw turns while it advances.
 */
function helixScene(options: {
  screw: 1 | -1;
  xFrom: number;
  xTo: number;
  turns: number;
  needleDirection?: Vec3;
}): YarnScene {
  const { screw, xFrom, xTo, turns } = options;
  const points: Vec3[] = [];
  const n = 200;
  for (let i = 0; i <= n; i++) {
    const x = xFrom + ((xTo - xFrom) * i) / n;
    const angle = (screw * 2 * Math.PI * turns * x) / Math.abs(xTo - xFrom);
    points.push([x, 10 + 3 * Math.cos(angle), 3 * Math.sin(angle)]);
  }
  return {
    yarn: {
      points,
      radius: 1,
      spans: [
        { loopId: 7, part: 'trailingLeg', start: 0, end: 50 },
        { loopId: 7, part: 'head', start: 50, end: 150 },
        { loopId: 7, part: 'leadingLeg', start: 150, end: n },
      ],
    },
    needles: [
      {
        id: 'left',
        tip: [20, 10, 0],
        direction: options.needleDirection ?? [1, 0, 0],
        diameter: 4,
        length: 50,
      },
    ],
    loops: new Map([
      [7, { center: [0, 10, 0], onNeedle: 'left' }],
      [8, { center: [0, 0, 0], onNeedle: null }],
    ]),
    bounds: { min: [-5, 5, -5], max: [20, 15, 5] },
    warnings: [],
  };
}

describe('windingAroundNeedle on a hand-made helix', () => {
  it('counts the turns of a right-handed helix as positive', () => {
    expect(
      windingAroundNeedle(helixScene({ screw: 1, xFrom: 0, xTo: 2, turns: 0.75 }), 7),
    ).toBeCloseTo(0.75, 9);
  });

  it('counts the turns of a left-handed helix as negative', () => {
    expect(
      windingAroundNeedle(helixScene({ screw: -1, xFrom: 0, xTo: 2, turns: 0.75 }), 7),
    ).toBeCloseTo(-0.75, 9);
  });

  it('does not depend on the direction in which the yarn is walked', () => {
    // The same right-handed helix, walked from the far end.
    const reversed = helixScene({ screw: 1, xFrom: 2, xTo: 0, turns: 0.75 });
    expect(windingAroundNeedle(reversed, 7)).toBeCloseTo(0.75, 9);
  });

  it('does not depend on the direction of the needle', () => {
    const scene = helixScene({
      screw: 1,
      xFrom: 0,
      xTo: 2,
      turns: 0.75,
      needleDirection: [-1, 0, 0],
    });
    expect(windingAroundNeedle(scene, 7)).toBeCloseTo(0.75, 9);
  });

  it('counts more than one turn', () => {
    expect(
      windingAroundNeedle(helixScene({ screw: 1, xFrom: 0, xTo: 2, turns: 2.5 }), 7),
    ).toBeCloseTo(2.5, 9);
  });

  it('throws a RangeError for a loop that is not on a needle, or unknown', () => {
    const scene = helixScene({ screw: 1, xFrom: 0, xTo: 2, turns: 1 });
    expect(() => windingAroundNeedle(scene, 8)).toThrow(RangeError);
    expect(() => windingAroundNeedle(scene, 99)).toThrow(RangeError);
    expect(() => measureMount(scene, 8)).toThrow(/not on a needle/);
  });
});

describe('the fixed mapping from helix handedness to mount', () => {
  it('Western is the right-handed helix', () => {
    expect(WESTERN_HANDEDNESS).toBe(1);
    expect(measureMount(helixScene({ screw: 1, xFrom: 0, xTo: 2, turns: 0.6 }), 7)).toBe('western');
    expect(measureMount(helixScene({ screw: -1, xFrom: 0, xTo: 2, turns: 0.6 }), 7)).toBe(
      'eastern',
    );
  });

  it('follows from the definition: leading leg (knitter’s right, +x) in front of the needle (+z)', () => {
    // Built literally from the domain document, without a helix formula: the yarn comes up
    // behind the needle on the left, goes over the top and down in front on the right.
    const western: Vec3[] = [
      [-1, 6, -3], // trailing leg, behind the needle (−z), knitter's left (−x)
      [-1, 10, -3],
      [-0.5, 12.1, -2.1],
      [0, 13, 0], // over the top
      [0.5, 12.1, 2.1],
      [1, 10, 3], // leading leg, in front of the needle (+z), knitter's right (+x)
      [1, 6, 3],
    ];
    const scene = (points: Vec3[]): YarnScene => ({
      ...helixScene({ screw: 1, xFrom: 0, xTo: 1, turns: 1 }),
      yarn: {
        points,
        radius: 1,
        spans: [
          { loopId: 7, part: 'trailingLeg', start: 0, end: 1 },
          { loopId: 7, part: 'head', start: 1, end: 5 },
          { loopId: 7, part: 'leadingLeg', start: 5, end: 6 },
        ],
      },
    });
    expect(measureMount(scene(western), 7)).toBe('western');
    expect(windingAroundNeedle(scene(western), 7)).toBeGreaterThan(0);
    // Leading leg behind the needle instead: Eastern.
    expect(measureMount(scene(western.map(mirrorInZ)), 7)).toBe('eastern');
    // Turning the work (180° about the vertical axis) does not change the mount.
    expect(measureMount(transformScene(scene(western), turnAboutY), 7)).toBe('western');
  });
});

describe('measureMount and windingAroundNeedle on a single built loop', () => {
  const western = buildScene(singleLoop('western'), DEFAULT_PARAMS);
  const eastern = buildScene(singleLoop('eastern'), DEFAULT_PARAMS);

  it('returns the mount the loop was built with', () => {
    expect(measureMount(western, 0)).toBe('western');
    expect(measureMount(eastern, 0)).toBe('eastern');
  });

  it('the two mounts wind in opposite senses, one full turn each', () => {
    // Legs and head together make exactly one turn: both legs start at the neck of the loop,
    // which lies straight below the needle axis (z = 0), and the yarn passes over the needle
    // once in between. How much of that turn is contact with the needle depends on tension.
    expect(windingAroundNeedle(western, 0)).toBeCloseTo(1, 6);
    expect(windingAroundNeedle(eastern, 0)).toBeCloseTo(-1, 6);
  });

  it('a Western loop has its right leg, labelled leading, in front of the needle', () => {
    /** The point where a leg meets the needle: its end before the head, its start after it. */
    const z = (scene: YarnScene, part: string) => {
      const span = scene.yarn.spans.find((s) => s.part === part)!;
      const atNeedle = part === scene.yarn.spans[1]!.part ? span.end : span.start;
      return scene.yarn.points[atNeedle]!;
    };
    expect(z(western, 'leadingLeg')[2]).toBeGreaterThan(0);
    expect(z(western, 'trailingLeg')[2]).toBeLessThan(0);
    expect(z(western, 'leadingLeg')[0]).toBeGreaterThan(z(western, 'trailingLeg')[0]);
    expect(z(eastern, 'leadingLeg')[2]).toBeLessThan(0);
    expect(z(eastern, 'trailingLeg')[2]).toBeGreaterThan(0);
    expect(z(eastern, 'leadingLeg')[0]).toBeGreaterThan(z(eastern, 'trailingLeg')[0]);
  });

  it('the Eastern loop is the mirror image of the Western loop in z', () => {
    const legsAndHead = (scene: YarnScene) => {
      const spans = scene.yarn.spans.filter((s) => s.loopId === 0 && s.part !== 'sinker');
      return scene.yarn.points.slice(spans[0]!.start, spans.at(-1)!.end + 1);
    };
    const w = legsAndHead(western);
    const e = legsAndHead(eastern);
    expect(e).toHaveLength(w.length);
    w.forEach((p, i) => {
      expect(e[i]![0]).toBeCloseTo(p[0], 9);
      expect(e[i]![1]).toBeCloseTo(p[1], 9);
      expect(e[i]![2]).toBeCloseTo(-p[2], 9);
    });
  });
});

describe('yarnLength', () => {
  const scene = buildScene(singleLoop('western'), DEFAULT_PARAMS);

  it('the spans of the loop and the working yarn add up to the whole length', () => {
    const working = scene.yarn.spans.find((s) => s.part === 'working')!;
    const workingLength = yarnLength({
      ...scene,
      yarn: {
        ...scene.yarn,
        points: scene.yarn.points.slice(working.start),
        spans: [],
      },
    });
    expect(yarnLength(scene, 0) + workingLength).toBeCloseTo(yarnLength(scene), 9);
  });

  it('is zero for a loop that is not in the scene', () => {
    expect(yarnLength(scene, 99)).toBe(0);
  });
});

describe('closestApproach and minClearance', () => {
  /**
   * Two turns of a coil of radius 5 around the z axis that rises `pitch` per turn. The
   * nearest non-adjacent yarn of any point is the neighbouring turn, `pitch · cos(slope)`
   * away. The samples of one turn sit half a step beside those of the next.
   */
  const SAMPLES_PER_TURN = 100.5;
  const coil = (pitch: number): Vec3[] =>
    Array.from({ length: 202 }, (_, i): Vec3 => {
      const angle = (2 * Math.PI * i) / SAMPLES_PER_TURN;
      return [5 * Math.cos(angle), 5 * Math.sin(angle), (pitch * i) / SAMPLES_PER_TURN];
    });
  const betweenTurns = (pitch: number) => pitch * Math.cos(Math.atan(pitch / (2 * Math.PI * 5)));

  it('finds the distance between two turns of a coil', () => {
    const points = coil(1.3);
    const found = closestApproach(points, 1);
    expect(found.distance).toBeCloseTo(betweenTurns(1.3), 2);
    expect(found.j - found.i).toBeGreaterThan(95);
    expect(found.j - found.i).toBeLessThan(105);
  });

  it('measures to the segment, not just to the nearest sample', () => {
    const sampleToSample = Math.hypot(betweenTurns(1.3), (Math.PI * 5) / SAMPLES_PER_TURN);
    expect(sampleToSample - betweenTurns(1.3)).toBeGreaterThan(0.008);
    expect(closestApproach(coil(1.3), 1).distance).toBeLessThan(betweenTurns(1.3) + 0.004);
  });

  it('does not compare a point with the yarn right next to it', () => {
    const straight: Vec3[] = Array.from({ length: 100 }, (_, i) => [i * 0.2, 0, 0]);
    // On a straight line the nearest non-adjacent yarn is the adjacency length away, give or
    // take the one segment by which the measurement reaches back.
    const found = closestApproach(straight, 1);
    expect(found.distance).toBeGreaterThan(Math.PI / 2 - 0.2);
    expect(found.distance).toBeLessThan(Math.PI / 2 + 0.2);
  });

  it('with a limit, reports only approaches closer than the limit', () => {
    const points = coil(1.3);
    expect(closestApproach(points, 1, 1.2)).toEqual({ distance: Infinity, i: -1, j: -1 });
    expect(closestApproach(points, 1, 1.4)).toEqual(closestApproach(points, 1));
  });

  it('copes with points spread over a huge volume', () => {
    const points: Vec3[] = [
      [0, 0, 0],
      [1e5, 2e5, 3e5],
    ];
    const found = closestApproach(points, 1);
    expect(found).toMatchObject({ i: 0, j: 1 });
    expect(found.distance).toBeCloseTo(Math.hypot(1e5, 2e5, 3e5), 3);
  });

  it('is infinite when there is no non-adjacent yarn', () => {
    expect(closestApproach([], 1).distance).toBe(Infinity);
    expect(closestApproach([[0, 0, 0]], 1).distance).toBe(Infinity);
    expect(
      closestApproach(
        [
          [0, 0, 0],
          [1, 0, 0],
        ],
        1,
      ),
    ).toEqual({ distance: Infinity, i: -1, j: -1 });
  });

  it('minClearance uses the yarn diameter of the scene', () => {
    const scene: YarnScene = {
      yarn: { points: coil(1.3), radius: 0.5, spans: [] },
      needles: [],
      loops: new Map(),
      bounds: { min: [0, 0, 0], max: [1, 1, 1] },
      warnings: [],
    };
    expect(minClearance(scene)).toBeCloseTo(betweenTurns(1.3), 2);
    // For a thinner yarn less of the yarn along the same turn counts as adjacent, and that
    // is then nearer than the next turn.
    expect(minClearance({ ...scene, yarn: { ...scene.yarn, radius: 0.25 } })).toBeLessThan(1);
  });
});

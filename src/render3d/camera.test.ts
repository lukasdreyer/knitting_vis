import { describe, expect, test } from 'vitest';

import { westernStocking } from '../../tests/support/geometryStates';
import { buildScene, DEFAULT_PARAMS } from '../geometry';
import type { Vec3 } from '../geometry';
import {
  distanceFor,
  FIT_MARGIN,
  fitCamera,
  focusBox,
  FOV_DEGREES,
  viewDirection,
  viewHeightAt,
} from './camera';
import type { Box } from './camera';
import type { CameraPreset, CameraState } from './types';

const PRESETS: readonly CameraPreset[] = ['front', 'top', 'needleAxis', 'threeQuarter'];
const ASPECTS = [0.5, 1, 4 / 3, 2.5];
const BOXES: readonly Box[] = [
  { min: [-10, -20, -3], max: [70, 40, 4] },
  { min: [0, 0, 0], max: [1, 300, 1] },
  { min: [-5, -5, -50], max: [5, 5, 50] },
];

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};
const corners = (box: Box): Vec3[] =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [
    k & 1 ? box.max[0] : box.min[0],
    k & 2 ? box.max[1] : box.min[1],
    k & 4 ? box.max[2] : box.min[2],
  ]);

/**
 * Where a point lands in the picture: x and y in −1 … 1 inside the viewport, and its depth in
 * front of the camera. An independent pinhole / parallel projection, not the code under test.
 */
function project(camera: CameraState, aspect: number, p: Vec3) {
  const forward = unit(sub(camera.target, camera.position));
  const right = unit(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const rel = sub(p, camera.position);
  const depth = dot(rel, forward);
  const distance = Math.hypot(...sub(camera.target, camera.position));
  // Height of the visible world at the depth of the point.
  const height =
    camera.projection === 'orthographic'
      ? camera.viewHeight
      : (camera.viewHeight * depth) / distance;
  return {
    x: dot(rel, right) / ((height * aspect) / 2),
    y: dot(rel, up) / (height / 2),
    depth,
  };
}

describe('viewDirection', () => {
  test.each(PRESETS)('%s is a unit vector', (preset) => {
    expect(Math.hypot(...viewDirection(preset, [1, 0, 0]))).toBeCloseTo(1, 12);
  });

  test('front looks from the knitter, top from above, three-quarter from the upper right front', () => {
    expect(viewDirection('front', [1, 0, 0])).toEqual([0, 0, 1]);
    const top = viewDirection('top', [1, 0, 0]);
    expect(top[1]).toBeGreaterThan(0.999);
    // Tilted a hair towards the knitter, which puts the knitter at the bottom of the picture.
    expect(top[2]).toBeGreaterThan(0);
    for (const component of viewDirection('threeQuarter', [1, 0, 0])) {
      expect(component).toBeGreaterThan(0.3);
    }
  });

  test('needleAxis stands where the left needle points to', () => {
    expect(viewDirection('needleAxis', [1, 0, 0])).toEqual([1, 0, 0]);
    expect(viewDirection('needleAxis', [0, 0, -2])).toEqual([0, 0, -1]);
  });
});

describe('fitCamera', () => {
  describe.each(PRESETS)('%s', (preset) => {
    test.each(ASPECTS)(
      'shows the whole box at aspect ratio %s, and fills the view in one direction',
      (aspect) => {
        for (const box of BOXES) {
          const camera = fitCamera(box, preset, aspect);
          const projected = corners(box).map((corner) => project(camera, aspect, corner));
          for (const p of projected) {
            expect(Math.abs(p.x)).toBeLessThanOrEqual(1);
            expect(Math.abs(p.y)).toBeLessThanOrEqual(1);
            expect(p.depth).toBeGreaterThan(0);
          }
          const reach = Math.max(...projected.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
          // Perspective fits the nearest face of the box, so boxes that are deep along the view
          // direction leave more room; nothing is ever smaller than a third of the view.
          expect(reach).toBeGreaterThan(camera.projection === 'orthographic' ? 0.9 : 0.33);
          expect(reach).toBeLessThanOrEqual(1 / FIT_MARGIN + 1e-9);
        }
      },
    );

    test('looks at the middle of the box from the direction of the preset', () => {
      const box = BOXES[0]!;
      const camera = fitCamera(box, preset, 1.5, [1, 0, 0]);
      expect(camera.target).toEqual([30, 10, 0.5]);
      const towardsCamera = unit(sub(camera.position, camera.target));
      const expected = viewDirection(preset, [1, 0, 0]);
      for (let k = 0; k < 3; k++) expect(towardsCamera[k]).toBeCloseTo(expected[k]!, 9);
    });
  });

  test('only needleAxis is orthographic and cuts the scene at the left needle tip', () => {
    for (const preset of PRESETS) {
      const camera = fitCamera(BOXES[0]!, preset, 1);
      expect(camera.projection).toBe(preset === 'needleAxis' ? 'orthographic' : 'perspective');
      expect(camera.cutAtLeftTip).toBe(preset === 'needleAxis');
    }
  });

  test('needleAxis follows the direction of the left needle', () => {
    const camera = fitCamera(BOXES[0]!, 'needleAxis', 1, [-1, 0, 0]);
    expect(camera.position[0]).toBeLessThan(camera.target[0]);
    expect(camera.position[1]).toBe(camera.target[1]);
  });

  test('viewHeight of a perspective camera is the visible height at the target', () => {
    const camera = fitCamera(BOXES[0]!, 'front', 1);
    const distance = camera.position[2] - camera.target[2];
    expect(camera.viewHeight).toBeCloseTo(
      2 * distance * Math.tan((FOV_DEGREES * Math.PI) / 360),
      9,
    );
    expect(distanceFor(viewHeightAt(123))).toBeCloseTo(123, 9);
  });

  test('a box without size still gives a usable camera', () => {
    const camera = fitCamera({ min: [1, 2, 3], max: [1, 2, 3] }, 'front', 1);
    expect(camera.viewHeight).toBeGreaterThan(0);
    expect(camera.position[2]).toBeGreaterThan(3);
  });

  test('is deterministic', () => {
    expect(fitCamera(BOXES[0]!, 'threeQuarter', 1.3)).toEqual(
      fitCamera(BOXES[0]!, 'threeQuarter', 1.3),
    );
  });
});

describe('focusBox', () => {
  const scene = buildScene(westernStocking({ stitches: 6, rows: 3, done: 3 }), DEFAULT_PARAMS);
  const box = focusBox(scene);

  test('contains every yarn point with its radius, and both needle tips', () => {
    const r = scene.yarn.radius;
    for (const p of scene.yarn.points) {
      for (let k = 0; k < 3; k++) {
        expect(p[k]! - r).toBeGreaterThanOrEqual(box.min[k]! - 1e-9);
        expect(p[k]! + r).toBeLessThanOrEqual(box.max[k]! + 1e-9);
      }
    }
    for (const needle of scene.needles) {
      for (let k = 0; k < 3; k++) {
        expect(needle.tip[k]).toBeGreaterThanOrEqual(box.min[k]!);
        expect(needle.tip[k]).toBeLessThanOrEqual(box.max[k]!);
      }
    }
  });

  test('leaves out the long ends of the needles', () => {
    const full = scene.bounds.max[0] - scene.bounds.min[0];
    expect(box.max[0] - box.min[0]).toBeLessThan(0.5 * full);
    expect(box.min[0]).toBeGreaterThanOrEqual(scene.bounds.min[0]);
    expect(box.max[0]).toBeLessThanOrEqual(scene.bounds.max[0]);
  });

  test('a scene without yarn and needles falls back to its bounds', () => {
    const empty = { ...scene, yarn: { ...scene.yarn, points: [], spans: [] }, needles: [] };
    expect(focusBox(empty)).toEqual(scene.bounds);
  });

  test('for needleAxis it frames the left needle: its loops and the start of their legs', () => {
    const left = scene.needles.find((needle) => needle.id === 'left')!;
    const axisBox = focusBox(scene, 'needleAxis');
    const loopRadius = left.diameter / 2 + 2 * scene.yarn.radius;
    // The outside of a loop round the needle is inside the box on every side …
    expect(axisBox.max[1]).toBeGreaterThan(left.tip[1] + loopRadius);
    expect(axisBox.min[1]).toBeLessThan(left.tip[1] - loopRadius);
    expect(axisBox.max[2]).toBeGreaterThan(left.tip[2] + loopRadius);
    expect(axisBox.min[2]).toBeLessThan(left.tip[2] - loopRadius);
    // … with more room below than above, and without the whole fabric.
    expect(left.tip[1] - axisBox.min[1]).toBeGreaterThan(axisBox.max[1] - left.tip[1]);
    expect(axisBox.min[1]).toBeGreaterThan(box.min[1]);
    // Along the needle it is the same as for the other presets.
    expect([axisBox.min[0], axisBox.max[0]]).toEqual([box.min[0], box.max[0]]);
    for (const preset of ['front', 'top', 'threeQuarter'] as const) {
      expect(focusBox(scene, preset)).toEqual(box);
    }
  });

  test('for needleAxis without a left needle it is the whole knitting', () => {
    const rightOnly = { ...scene, needles: scene.needles.filter((n) => n.id === 'right') };
    expect(focusBox(rightOnly, 'needleAxis')).toEqual(focusBox(rightOnly));
  });

  test('without needles the yarn alone decides', () => {
    const noNeedles = focusBox({ ...scene, needles: [] });
    const xs = scene.yarn.points.map((p) => p[0]);
    expect(noNeedles.min[0]).toBeCloseTo(Math.min(...xs) - scene.yarn.radius, 9);
    expect(noNeedles.max[0]).toBeCloseTo(Math.max(...xs) + scene.yarn.radius, 9);
  });
});

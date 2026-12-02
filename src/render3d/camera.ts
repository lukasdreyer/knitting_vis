// Camera presets and fitting, without Three.js. Pure.

import type { Vec3, YarnScene } from '../geometry';
import type { CameraPreset, CameraState } from './types';

/** Vertical field of view of the perspective camera, in degrees. */
export const FOV_DEGREES = 35;
/** Empty border around the fitted box, as a factor on its size. */
export const FIT_MARGIN = 1.08;
/** An orthographic camera stands this many box depths in front of the box. */
const ORTHO_STANDOFF = 4;
/**
 * Extent of the `needleAxis` view around the axis of the left needle, in units of needle
 * radius plus yarn diameter: more room below, where the legs cross or part.
 */
const NEEDLE_VIEW_ABOVE = 2.5;
const NEEDLE_VIEW_BELOW = 4.5;
const NEEDLE_VIEW_SIDE = 3.5;

export interface Box {
  readonly min: Vec3;
  readonly max: Vec3;
}

const TAN_HALF_FOV = Math.tan((FOV_DEGREES * Math.PI) / 360);

const normalize = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Height of the visible world at `distance` in front of the perspective camera. */
export const viewHeightAt = (distance: number): number => 2 * distance * TAN_HALF_FOV;
/** Distance at which the perspective camera sees `viewHeight` of the world. */
export const distanceFor = (viewHeight: number): number => viewHeight / (2 * TAN_HALF_FOV);

/**
 * Unit vector from the target towards the camera.
 * - `front`: the knitter's view.
 * - `top`: from above with the knitter at the bottom of the picture. Slightly off the
 *   vertical, because "up" is always +y.
 * - `threeQuarter`: from the knitter's upper right, so that the yarn passing over the needles
 *   and the legs in front of them are seen at once.
 * - `needleAxis`: along the left needle, looking from its tip towards its blunt end.
 */
export function viewDirection(preset: CameraPreset, leftNeedleDirection: Vec3): Vec3 {
  switch (preset) {
    case 'front':
      return [0, 0, 1];
    case 'top':
      return normalize([0, 1, 1e-3]);
    case 'threeQuarter':
      return normalize([0.5, 0.85, 1]);
    case 'needleAxis':
      return normalize(leftNeedleDirection);
  }
}

/**
 * The part of the scene a preset is fitted to.
 * - `needleAxis`: the left needle with the loops around it and the start of their legs. The
 *   fabric below is seen edge-on from there and would only make the loops small.
 * - Otherwise all of the yarn and the needle tips, but not the full length of the needles,
 *   which are several times longer than the knitting.
 */
export function focusBox(scene: YarnScene, preset: CameraPreset = 'threeQuarter'): Box {
  const whole = knittingBox(scene);
  const left = scene.needles.find((needle) => needle.id === 'left');
  if (preset !== 'needleAxis' || !left) return whole;
  // One loop is about this far from the needle axis on every side.
  const unit = left.diameter / 2 + 2 * scene.yarn.radius;
  const [, y, z] = left.tip;
  return {
    min: [whole.min[0], y - NEEDLE_VIEW_BELOW * unit, z - NEEDLE_VIEW_SIDE * unit],
    max: [whole.max[0], y + NEEDLE_VIEW_ABOVE * unit, z + NEEDLE_VIEW_SIDE * unit],
  };
}

function knittingBox(scene: YarnScene): Box {
  let minX = Infinity;
  let maxX = -Infinity;
  for (const p of scene.yarn.points) {
    if (p[0] < minX) minX = p[0];
    if (p[0] > maxX) maxX = p[0];
  }
  let pad = scene.yarn.radius;
  for (const needle of scene.needles) {
    minX = Math.min(minX, needle.tip[0]);
    maxX = Math.max(maxX, needle.tip[0]);
    pad = Math.max(pad, needle.diameter);
  }
  const { min, max } = scene.bounds;
  if (minX > maxX) return { min, max };
  return {
    min: [Math.max(min[0], minX - pad), min[1], min[2]],
    max: [Math.min(max[0], maxX + pad), max[1], max[2]],
  };
}

/** Camera pose of a preset that shows the whole box in a viewport of the given aspect ratio. */
export function fitCamera(
  box: Box,
  preset: CameraPreset,
  aspect: number,
  leftNeedleDirection: Vec3 = [1, 0, 0],
): CameraState {
  const direction = viewDirection(preset, leftNeedleDirection);
  const right = normalize(cross([0, 1, 0], direction));
  const up = cross(direction, right);
  const half: Vec3 = [
    (box.max[0] - box.min[0]) / 2,
    (box.max[1] - box.min[1]) / 2,
    (box.max[2] - box.min[2]) / 2,
  ];
  const target: Vec3 = [
    (box.max[0] + box.min[0]) / 2,
    (box.max[1] + box.min[1]) / 2,
    (box.max[2] + box.min[2]) / 2,
  ];
  // Half-extents of the box along the camera's axes.
  const extent = (axis: Vec3): number =>
    Math.abs(axis[0]) * half[0] + Math.abs(axis[1]) * half[1] + Math.abs(axis[2]) * half[2];
  const halfDepth = extent(direction);
  const fitted = Math.max(2 * extent(up), (2 * extent(right)) / aspect, 1e-6) * FIT_MARGIN;

  const projection = preset === 'needleAxis' ? 'orthographic' : 'perspective';
  // Perspective: the face of the box nearest to the camera must fit, not its middle.
  const distance =
    projection === 'perspective'
      ? distanceFor(fitted) + halfDepth
      : (1 + ORTHO_STANDOFF) * Math.max(halfDepth, fitted);
  return {
    projection,
    position: [
      target[0] + direction[0] * distance,
      target[1] + direction[1] * distance,
      target[2] + direction[2] * distance,
    ],
    target,
    viewHeight: projection === 'perspective' ? viewHeightAt(distance) : fitted,
    cutAtLeftTip: preset === 'needleAxis',
  };
}

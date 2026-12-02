// How the camera presets frame the knitting in the app. Pure.
//
// The renderer's own fit (`Renderer.setCamera`) frames everything in the scene's bounds,
// including the working yarn, which leads far away from the needles; the loops, which are what
// the app is about, then fill only a third of the picture. Here the box is the loops and the
// needle tips, and the working yarn may leave the picture.

import type { Vec3, YarnScene } from '../geometry';
import { fitCamera } from '../render3d';
import type { CameraPreset, CameraState } from '../render3d';

/**
 * How much closer than the fit of the bounding box the camera stands. Seen at an angle, the
 * corners of the box are empty, so the knitting can be larger.
 */
const ZOOM: Readonly<Record<CameraPreset, number>> = {
  threeQuarter: 1.2,
  front: 1,
  top: 1,
  needleAxis: 1,
};

export interface Box {
  readonly min: Vec3;
  readonly max: Vec3;
}

/** Encloses all yarn that belongs to loops, and the tips of the needles. */
export function loopsBox(scene: YarnScene): Box | null {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const add = (point: Vec3, pad: number): void => {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, point[k]! - pad);
      max[k] = Math.max(max[k]!, point[k]! + pad);
    }
  };
  const { points, radius, spans } = scene.yarn;
  for (const span of spans) {
    if (span.part === 'working' || span.part === 'roundJump') continue;
    for (let i = span.start; i <= span.end; i++) add(points[i]!, radius);
  }
  for (const needle of scene.needles) add(needle.tip, needle.diameter / 2);
  if (!min.every(Number.isFinite)) return null;
  return { min: [min[0]!, min[1]!, min[2]!], max: [max[0]!, max[1]!, max[2]!] };
}

/**
 * The camera pose of a preset for a view of the given aspect ratio (width / height).
 * Null for the view along the needle, and for a scene without loops: those are left to the
 * renderer (`Renderer.setCamera`).
 */
export function presetCamera(
  scene: YarnScene,
  preset: CameraPreset,
  aspect: number,
): CameraState | null {
  if (preset === 'needleAxis') return null;
  const box = loopsBox(scene);
  if (!box) return null;
  const left = scene.needles.find((needle) => needle.id === 'left');
  const fitted = fitCamera(
    box,
    preset,
    aspect > 0 && Number.isFinite(aspect) ? aspect : 1,
    left?.direction,
  );
  const zoom = ZOOM[preset];
  const { position: p, target: c } = fitted;
  return {
    ...fitted,
    position: [
      c[0] + (p[0] - c[0]) / zoom,
      c[1] + (p[1] - c[1]) / zoom,
      c[2] + (p[2] - c[2]) / zoom,
    ],
    viewHeight: fitted.viewHeight / zoom,
  };
}

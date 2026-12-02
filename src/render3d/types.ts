// Public types of the 3D renderer. See docs/plans/04-render3d.md.

import type { KnitState, LoopId } from '../core/types';
import type { Vec3, YarnScene } from '../geometry';
import type { Theme } from '../palette';

export interface ViewOptions {
  readonly highlight: 'none' | 'leadingLeg' | 'mount' | 'twist' | 'row';
  /** Loop to emphasise (the next stitch to work); drawn with an outline in every mode. */
  readonly focusLoop: LoopId | null;
  readonly theme: Theme;
  /** 1 (default) is opaque; lower values let the legs behind a needle show through. */
  readonly needleOpacity?: number;
}

export type CameraPreset = 'front' | 'top' | 'needleAxis' | 'threeQuarter';

/**
 * Serialisable camera pose. "Up" is always +y. `viewHeight` is the height of the visible
 * world at the distance of `target`, in mm, for both projections, so that zoom carries over
 * when the projection changes.
 */
export interface CameraState {
  readonly projection: 'perspective' | 'orthographic';
  readonly position: Vec3;
  readonly target: Vec3;
  readonly viewHeight: number;
  /**
   * Hide everything beyond the tip of the left needle (the right needle, its loops and the
   * fabric below them), so that the view along the left needle is not blocked. Set by the
   * `needleAxis` preset. The cut follows the needle when the scene changes.
   */
  readonly cutAtLeftTip: boolean;
}

/** Linear-sRGB colour with components in 0 … 1 (what Three.js expects in vertex colours). */
export type Rgb = readonly [number, number, number];

/** Indexed triangle mesh; `positions` and `normals` hold three numbers per vertex. */
export interface TriangleMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
}

/**
 * A tube of `ringCount` rings with `radialSegments` vertices each; the vertices of ring `i`
 * are `i * radialSegments + j`. The ends are closed with triangles between the vertices of
 * the end rings.
 */
export interface TubeMesh extends TriangleMesh {
  readonly ringCount: number;
  readonly radialSegments: number;
}

export interface YarnMesh extends TubeMesh {
  /** Linear-sRGB, three numbers per vertex. Ring `i` is centred on `scene.yarn.points[i]`. */
  readonly colors: Float32Array;
}

export interface NeedleMesh extends TriangleMesh {
  readonly id: 'left' | 'right';
}

/** Everything the WebGL shell uploads, computed without a GL context. */
export interface MeshData {
  readonly yarn: YarnMesh;
  /** Hull around the focus loop, drawn inside out as an outline; null without a focus loop. */
  readonly focus: TriangleMesh | null;
  readonly focusColor: Rgb;
  readonly needles: readonly NeedleMesh[];
  readonly needleColor: Rgb;
  readonly needleOpacity: number;
  readonly background: Rgb;
}

/** Position in CSS pixels relative to the viewport, as in `MouseEvent.clientX/Y`. */
export interface ScreenPoint {
  readonly clientX: number;
  readonly clientY: number;
  /** False when the point is outside the visible volume of the camera. */
  readonly visible: boolean;
}

export interface RendererInit {
  /** Keep the drawn image readable from the canvas (`toDataURL`, `drawImage`). Default false. */
  readonly preserveDrawingBuffer?: boolean;
}

export interface Renderer {
  /** `state` is only used for per-loop colouring. The first call fits the camera. */
  setScene(scene: YarnScene, state: KnitState): void;
  setOptions(options: ViewOptions): void;
  /** Moves to a preset and fits it to the current scene. */
  setCamera(preset: CameraPreset): void;
  getCameraState(): CameraState;
  /** Does not notify `onCameraChange` listeners, so two views can mirror each other. */
  setCameraState(state: CameraState): void;
  /** Called after the user moved the camera and after `setCamera`. Returns the unsubscriber. */
  onCameraChange(callback: (state: CameraState) => void): () => void;
  /** Loop under a viewport position, or null (also when a needle is in front of it). */
  pick(clientX: number, clientY: number): LoopId | null;
  /** Where a world position appears on screen. */
  project(point: Vec3): ScreenPoint;
  /** Adapts to the container's current size. */
  resize(): void;
  dispose(): void;
}

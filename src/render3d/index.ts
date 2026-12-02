// Public interface of the 3D renderer. See docs/plans/04-render3d.md.
// This directory is the only place that imports three; the WebGL-dependent code is in ./webgl.

export type {
  CameraPreset,
  CameraState,
  MeshData,
  NeedleMesh,
  Renderer,
  RendererInit,
  Rgb,
  ScreenPoint,
  TriangleMesh,
  TubeMesh,
  ViewOptions,
  YarnMesh,
} from './types';
export { buildMeshData, loopAtVertex, pointSpans, yarnRadialSegments } from './buildMeshData';
export { fitCamera, focusBox, viewDirection } from './camera';
export { createRenderer } from './webgl/createRenderer';

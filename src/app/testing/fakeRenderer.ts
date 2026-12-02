// Test support: a stand-in for the WebGL renderer that records what it is told.

import type { KnitState } from '../../core';
import type { YarnScene } from '../../geometry';
import type { CameraPreset, CameraState, Renderer, ViewOptions } from '../../render3d';

export interface FakeRenderer extends Renderer {
  readonly container: HTMLElement;
  readonly scenes: { scene: YarnScene; state: KnitState }[];
  readonly options: ViewOptions[];
  /** Every preset asked for with `setCamera`. */
  readonly presets: CameraPreset[];
  /** Every pose given with `setCameraState`. */
  readonly poses: CameraState[];
  resizes: number;
  disposed: boolean;
  /** Acts as the user dragging the view. */
  userMoves(camera: CameraState): void;
}

export const POSE: CameraState = {
  projection: 'perspective',
  position: [10, 20, 30],
  target: [1, 2, 3],
  viewHeight: 40,
  cutAtLeftTip: false,
};

export function createFakeRenderers(): {
  readonly all: FakeRenderer[];
  readonly create: (container: HTMLElement) => FakeRenderer;
} {
  const all: FakeRenderer[] = [];
  const create = (container: HTMLElement): FakeRenderer => {
    const listeners = new Set<(state: CameraState) => void>();
    let camera = POSE;
    const canvas = document.createElement('canvas');
    container.append(canvas);
    const renderer: FakeRenderer = {
      container,
      scenes: [],
      options: [],
      presets: [],
      poses: [],
      resizes: 0,
      disposed: false,
      setScene: (scene, state) => void renderer.scenes.push({ scene, state }),
      setOptions: (options) => void renderer.options.push(options),
      setCamera(preset) {
        renderer.presets.push(preset);
        // Like the real one: a preset notifies the listeners.
        for (const listener of [...listeners]) listener(camera);
      },
      getCameraState: () => camera,
      setCameraState(state) {
        camera = state;
        renderer.poses.push(state);
      },
      onCameraChange(callback) {
        listeners.add(callback);
        return () => listeners.delete(callback);
      },
      pick: () => null,
      project: () => ({ clientX: 0, clientY: 0, visible: false }),
      resize: () => void (renderer.resizes += 1),
      dispose() {
        renderer.disposed = true;
        canvas.remove();
      },
      userMoves(state) {
        camera = state;
        for (const listener of [...listeners]) listener(state);
      },
    };
    all.push(renderer);
    return renderer;
  };
  return { all, create };
}

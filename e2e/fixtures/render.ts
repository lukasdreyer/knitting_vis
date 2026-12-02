// Script of the renderer test page (render.html). Builds a teaching scenario with the real
// core and geometry, mounts the renderer and exposes handles for the Playwright tests.
//
// Query parameters (all optional):
//   scenario   name from tests/support/fixtures.ts     (westernFlatStockinette)
//   steps      stitches to work                        (3 rows and half of the fourth)
//   preset     camera preset                           (threeQuarter)
//   highlight  none | leadingLeg | mount | twist | row (none)
//   theme      light | dark                            (light)
//   focus      "next" outlines the next loop to work   (none)
//   opacity    needle opacity 0 … 1                    (1)
//   zoom       factor; above 1 moves in on the next loop to work (1)
//   yarn, needle, tension  physical parameters         (geometry defaults)

import { createState, run } from '../../src/core';
import type { KnitState } from '../../src/core';
import { buildScene, DEFAULT_PARAMS } from '../../src/geometry';
import type { PhysicalParams, YarnScene } from '../../src/geometry';
import { createRenderer } from '../../src/render3d';
import type { CameraPreset, Renderer, ViewOptions } from '../../src/render3d';
import { SCENARIO_STITCHES, SCENARIOS } from '../../tests/support/fixtures';
import type { ScenarioName } from '../../tests/support/fixtures';

export interface BenchResult {
  /** Frames per second over the whole run, one scene rebuild per animation frame. */
  readonly fps: number;
  /** Mean time in ms of buildScene alone. */
  readonly buildSceneMs: number;
  /** Mean time in ms of Renderer.setScene (mesh data and buffer upload, without drawing). */
  readonly setSceneMs: number;
  readonly points: number;
}

export interface RenderFixture {
  renderer: Renderer;
  readonly scene: YarnScene;
  readonly state: KnitState;
  readonly options: ViewOptions;
  /** Disposes the renderer and mounts a new one with the same scene. */
  recreate(): void;
  /** Mounts a second renderer beside the first, at another camera preset. */
  mountSecond(preset: CameraPreset): Renderer;
  /** The same knitting with other physical parameters, as when a slider is moved. */
  setParams(params: Partial<PhysicalParams>): YarnScene;
  /** Resolves when everything requested so far has been drawn. */
  settled(): Promise<void>;
  /** Number of distinct colours among a grid of canvas pixels. */
  distinctColours(selector?: string): number;
  /** Rebuilds a 6-row × 20-stitch scene with changing parameters on every frame. */
  bench(frames: number): Promise<BenchResult>;
}

declare global {
  interface Window {
    renderFixture?: RenderFixture;
  }
}

const query = new URLSearchParams(window.location.search);
const number = (name: string, fallback: number): number => {
  const value = query.get(name);
  return value === null ? fallback : Number(value);
};

const scenario = SCENARIOS[(query.get('scenario') ?? 'westernFlatStockinette') as ScenarioName];
const steps = number('steps', 3.5 * SCENARIO_STITCHES);
const params: PhysicalParams = {
  yarnDiameter: number('yarn', DEFAULT_PARAMS.yarnDiameter),
  needleDiameter: number('needle', DEFAULT_PARAMS.needleDiameter),
  tension: number('tension', DEFAULT_PARAMS.tension),
};
const state = run(createState(scenario.config), scenario.style, scenario.pattern, steps);
const scene = buildScene(state, params);
const options: ViewOptions = {
  highlight: (query.get('highlight') ?? 'none') as ViewOptions['highlight'],
  focusLoop: query.get('focus') === 'next' ? (state.left[0] ?? null) : null,
  theme: query.get('theme') === 'dark' ? 'dark' : 'light',
  needleOpacity: number('opacity', 1),
};
const preset = (query.get('preset') ?? 'threeQuarter') as CameraPreset;
const zoom = number('zoom', 1);

const container = document.querySelector<HTMLElement>('#view');
if (!container) throw new Error('Missing #view element');

function mount(): Renderer {
  const renderer = createRenderer(container!, { preserveDrawingBuffer: true });
  renderer.setOptions(options);
  renderer.setScene(scene, state);
  renderer.setCamera(preset);
  if (zoom !== 1) {
    // Closer look at the next loop to work, keeping the direction of the preset.
    const camera = renderer.getCameraState();
    const target = scene.loops.get(state.left[0] ?? -1)?.center ?? camera.target;
    const offset = camera.position.map((c, k) => (c - camera.target[k]!) / zoom);
    renderer.setCameraState({
      ...camera,
      target,
      position: [target[0] + offset[0]!, target[1] + offset[1]!, target[2] + offset[2]!],
      viewHeight: camera.viewHeight / zoom,
    });
  }
  return renderer;
}

const nextFrame = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => resolve()));

const fixture: RenderFixture = {
  renderer: mount(),
  scene,
  state,
  options,
  recreate() {
    fixture.renderer.dispose();
    fixture.renderer = mount();
  },
  mountSecond(secondPreset) {
    const second = document.createElement('div');
    second.id = 'second';
    second.style.cssText = 'width: 400px; height: 300px';
    document.body.append(second);
    const renderer = createRenderer(second, { preserveDrawingBuffer: true });
    renderer.setOptions(options);
    renderer.setScene(scene, state);
    renderer.setCamera(secondPreset);
    return renderer;
  },
  setParams(changed) {
    const next = buildScene(state, { ...params, ...changed });
    fixture.renderer.setScene(next, state);
    return next;
  },
  async settled() {
    // The renderer draws in the next animation frame; one more to be past it.
    await nextFrame();
    await nextFrame();
  },
  distinctColours(selector = '#view canvas') {
    const source = document.querySelector<HTMLCanvasElement>(selector);
    if (!source) return 0;
    const copy = document.createElement('canvas');
    copy.width = 80;
    copy.height = 60;
    const context = copy.getContext('2d');
    if (!context) return 0;
    context.drawImage(source, 0, 0, copy.width, copy.height);
    const { data } = context.getImageData(0, 0, copy.width, copy.height);
    const colours = new Set<number>();
    for (let i = 0; i < data.length; i += 4) {
      colours.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
    }
    return colours.size;
  },
  async bench(frames) {
    const config = { stitches: 20, castOnMount: 'western', mode: 'flat' } as const;
    const benchScenario = SCENARIOS.westernFlatStockinette;
    const benchState = run(createState(config), benchScenario.style, benchScenario.pattern, 110);
    const sceneAt = (k: number): YarnScene =>
      buildScene(benchState, {
        ...DEFAULT_PARAMS,
        // A slider being dragged to and fro.
        tension: 0.5 + 0.4 * Math.sin(k / 10),
      });
    fixture.renderer.setScene(sceneAt(0), benchState);
    await fixture.settled();
    let buildSceneMs = 0;
    let setSceneMs = 0;
    let points = 0;
    const start = performance.now();
    for (let k = 1; k <= frames; k++) {
      const t0 = performance.now();
      const next = sceneAt(k);
      const t1 = performance.now();
      fixture.renderer.setScene(next, benchState);
      const t2 = performance.now();
      buildSceneMs += t1 - t0;
      setSceneMs += t2 - t1;
      points = next.yarn.points.length;
      await nextFrame();
    }
    const elapsed = performance.now() - start;
    return {
      fps: (frames * 1000) / elapsed,
      buildSceneMs: buildSceneMs / frames,
      setSceneMs: setSceneMs / frames,
      points,
    };
  },
};

window.renderFixture = fixture;

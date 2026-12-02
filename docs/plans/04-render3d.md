# Plan 04: 3D renderer (`src/render3d`)

## Goal

Draw a `YarnScene` with Three.js and let the user look around it. The renderer is a thin, replaceable shell: it decides nothing about knitting or geometry.

## Public interface

```ts
interface ViewOptions {
  highlight: 'none' | 'leadingLeg' | 'mount' | 'twist' | 'row';
  focusLoop: LoopId | null;        // loop to emphasise (next stitch to work)
  theme: 'light' | 'dark';
}
type CameraPreset = 'front' | 'top' | 'needleAxis' | 'threeQuarter';

interface Renderer {
  setScene(scene: YarnScene, state: KnitState): void;   // state only for per-loop colouring
  setOptions(options: ViewOptions): void;
  setCamera(preset: CameraPreset): void;
  getCameraState(): CameraState; setCameraState(s: CameraState): void;  // for linked compare views
  onCameraChange(cb: (s: CameraState) => void): () => void;
  pick(clientX: number, clientY: number): LoopId | null;
  resize(): void;
  dispose(): void;
}
createRenderer(container: HTMLElement): Renderer
buildMeshData(scene: YarnScene, state: KnitState, options: ViewOptions): MeshData   // pure, exported for tests
```

## Design

- **Split pure from WebGL.** `buildMeshData` computes everything that can be computed without a GL context: tube vertices/indices or the curve + radial segment counts, per-vertex colours from spans and options, needle transforms. `createRenderer` only uploads that and handles camera and events. Tests target `buildMeshData`.
- **Yarn:** one tube along `scene.yarn.points` (a Three.js `CatmullRomCurve3`/`TubeGeometry`, or a custom tube if per-vertex colour by span is easier that way). Vertex colours come from the span the vertex belongs to. Radial segments scale with on-screen size, with a cap.
- **Colour rules:** `leadingLeg` colours leading-leg spans in the accent colour and everything else neutral. `mount` colours live loops by mount. `twist` colours twisted worked loops. `row` alternates two neutrals by row so the yarn path is readable. `focusLoop` gets an outline or emissive boost in every mode. Colours are defined once in a palette object per theme and pass a contrast check against the background and against each other for common colour-vision deficiencies (do not rely on red/green).
- **Needles:** cylinder with a tapered tip, matte, slightly transparent option so the legs behind the needle remain visible.
- **Lighting:** one key light, one fill, ambient; soft enough that the over/under at crossings reads clearly. A subtle yarn look (normal-map twist or a spiral stripe) is optional and must not hide over/under relations.
- **Camera:** perspective with orbit controls (touch included), plus the presets. `needleAxis` looks along the left needle from its tip with an orthographic projection; this is the 3D counterpart of the diagram in plan 05. Camera fits `scene.bounds` on first `setScene` and on preset change, not on every update (sliders must not make the view jump).
- **Updates:** `setScene` is called on every slider movement. Reuse buffers when the point count is unchanged; otherwise rebuild. Render on demand (on change and while orbiting), not in a permanent loop.
- **Cleanup:** `dispose` frees geometries, materials, the GL context and listeners. Two renderers must be able to coexist (compare view).

## Tests

- **Unit (`buildMeshData`, Node):** vertex count matches points × radial segments; every vertex colour equals the palette colour of its span under each `highlight` mode; `focusLoop` changes only that loop's vertices; needles have the diameter and placement from the scene; output is deterministic.
- **Palette test:** contrast ratios and pairwise distinguishability computed in a unit test.
- **Component (Playwright, real WebGL via software rendering):** a test page under `e2e/fixtures/render.html` mounts the renderer with a golden `YarnScene` JSON from plan 03. Assert: canvas is non-blank; `pick` at the projected screen position of a known loop returns that loop; `dispose` followed by re-create does not leak (canvas count, no console errors); resize keeps aspect.
- **Visual regression (Playwright):** screenshots of each camera preset × two golden scenes × `highlight: 'leadingLeg'`. Rules in plan 07.

Coverage target for the pure part (`buildMeshData`, palette, camera-fit maths): ≥ 90 % lines. The WebGL shell is excluded from unit coverage and covered by Playwright.

## Acceptance criteria

- Tests above pass.
- With the default scene, a person can tell at the `threeQuarter` and `needleAxis` presets which leg is in front of the needle without using highlight colours (check by screenshot review in the report).
- Dragging a slider that re-builds a 6-row × 20-stitch scene stays above 30 frames per second on the development machine.
- `three` is imported nowhere outside `src/render3d`.

## As built (2026-12-02)

The source of truth for the interface is `src/render3d/types.ts`. Differences from the plan above that plan 06 must know:

- `CameraState` is `{ projection, position, target, viewHeight, cutAtLeftTip }`, plain JSON, up is always +y.
- The `needleAxis` preset sets `cutAtLeftTip`, which hides everything beyond the left needle's tip. Without it the right needle's loops cover the view.
- `ViewOptions.needleOpacity` (default 1) makes the needles transparent.
- `createRenderer(container, { preserveDrawingBuffer })`: needed by tests that read pixels.
- `Renderer.project(point)` gives screen coordinates of a scene point.
- `onCameraChange` fires on user interaction and on `setCamera(preset)`, never on `setCameraState`, so two linked views need no feedback guard.
- The camera fits the knitting, not `scene.bounds` (which include the full needle length).
- The focus loop is drawn as a separate outline hull; yarn colours are untouched.
- The yarn tube is built directly along the polyline; Three.js `TubeGeometry` would re-interpolate it.
- The renderer test page `e2e/fixtures/render.html` is a second Vite entry and is part of the production build.
- **Not verified:** the 30 fps slider criterion. The development machine has no GPU; software WebGL gives 7–9 fps. CPU work per frame is 18–24 ms (`buildScene` plus `setScene`). Measure on a machine with a GPU.
- Visual baselines were created locally with software WebGL, not in CI.

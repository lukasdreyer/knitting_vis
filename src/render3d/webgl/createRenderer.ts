// The WebGL shell: uploads what buildMeshData computed and handles camera and events.
// It decides nothing about knitting or geometry. Covered by Playwright (e2e/render*.spec.ts),
// not by unit tests.

import {
  AmbientLight,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  DynamicDrawUsage,
  FrontSide,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import type { KnitState, LoopId } from '../../core/types';
import type { Vec3, YarnScene } from '../../geometry';
import { buildMeshData, loopAtVertex } from '../buildMeshData';
import { distanceFor, fitCamera, focusBox, FOV_DEGREES, viewHeightAt } from '../camera';
import type {
  CameraPreset,
  CameraState,
  Renderer,
  RendererInit,
  Rgb,
  ScreenPoint,
  TriangleMesh,
  ViewOptions,
} from '../types';

const DEFAULT_OPTIONS: ViewOptions = { highlight: 'none', focusLoop: null, theme: 'light' };
const MAX_PIXEL_RATIO = 2;
// Millimetres. The orthographic camera may have a negative near plane, so nothing is ever
// cut off, wherever the orbit takes it.
const PERSPECTIVE_NEAR = 0.5;
const PERSPECTIVE_FAR = 20_000;
const ORTHO_DEPTH = 20_000;
const SHADOW_MAP_SIZE = 2048;
/** How much darker the yarn is at its silhouette than where it faces the camera (0 … 1). */
const RIM_DARKENING = 0.6;
/** From the scene towards the key light: the knitter's upper left. */
const KEY_LIGHT_DIRECTION = new Vector3(-0.5, 1, 0.9).normalize();

const toColor = (rgb: Rgb): Color => new Color().setRGB(rgb[0], rgb[1], rgb[2]);

/**
 * Puts mesh data into a geometry. Buffers are kept and overwritten while the vertex and
 * index counts are unchanged (the usual case while a slider is dragged); otherwise replaced.
 */
function upload(geometry: BufferGeometry, mesh: TriangleMesh, colors?: Float32Array): void {
  const position = geometry.getAttribute('position') as BufferAttribute | undefined;
  const index = geometry.getIndex();
  const sameLayout =
    position?.array.length === mesh.positions.length && index?.array.length === mesh.indices.length;
  if (!sameLayout) {
    // A buffer of another size needs new GL buffers; free the old ones.
    geometry.dispose();
    const attribute = (data: Float32Array | Uint32Array, itemSize: number): BufferAttribute =>
      new BufferAttribute(data, itemSize).setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', attribute(mesh.positions, 3));
    geometry.setAttribute('normal', attribute(mesh.normals, 3));
    if (colors) geometry.setAttribute('color', attribute(colors, 3));
    geometry.setIndex(attribute(mesh.indices, 1));
  } else {
    // Same size: hand the new array to the existing attribute, which re-uses its GL buffer.
    const replace = (target: BufferAttribute, data: Float32Array | Uint32Array): void => {
      if (target.array === data) return;
      target.array = data;
      target.needsUpdate = true;
    };
    replace(position, mesh.positions);
    replace(geometry.getAttribute('normal') as BufferAttribute, mesh.normals);
    if (colors) replace(geometry.getAttribute('color') as BufferAttribute, colors);
    replace(index, mesh.indices);
  }
  geometry.boundingSphere = null;
  geometry.boundingBox = null;
}

export function createRenderer(container: HTMLElement, init: RendererInit = {}): Renderer {
  const webgl = new WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: init.preserveDrawingBuffer ?? false,
  });
  const canvas = webgl.domElement;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.append(canvas);

  const scene3d = new Scene();
  // Soft light from all round, a key light from the knitter's upper left, and a weaker fill
  // that shines from the camera, so that from every side the yarn is brightest where it
  // faces the viewer and a strand passing over another one stands out against it.
  // The key light casts shadows: the shadow of a leg on the needle (or its absence) is a
  // strong hint for which side of the needle the leg is on.
  const hemisphere = new HemisphereLight(0xffffff, 0x8a8478, 1.2);
  const ambient = new AmbientLight(0xffffff, 0.3);
  const key = new DirectionalLight(0xffffff, 1.5);
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  key.shadow.bias = -0.0008;
  const fill = new DirectionalLight(0xffffff, 2.0);
  scene3d.add(hemisphere, ambient, key, key.target, fill, fill.target);
  webgl.shadowMap.enabled = true;
  webgl.shadowMap.type = PCFShadowMap;
  // The shadows only change with the scene, not with the camera.
  webgl.shadowMap.autoUpdate = false;

  const yarnMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  // Darken the yarn towards its silhouette. Where one strand passes over another of the same
  // colour, the upper one then ends in a dark edge, so over and under can be told apart.
  yarnMaterial.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float rim = 1.0 - abs( dot( normal, geometryViewDir ) );
      outgoingLight *= 1.0 - ${RIM_DARKENING.toFixed(2)} * rim * rim * rim;
      #include <opaque_fragment>`,
    );
  };
  yarnMaterial.customProgramCacheKey = () => 'yarn-rim';
  const yarnMesh = new Mesh(new BufferGeometry(), yarnMaterial);
  const focusMaterial = new MeshBasicMaterial({ side: BackSide });
  const focusMesh = new Mesh(new BufferGeometry(), focusMaterial);
  const needleMaterial = new MeshStandardMaterial({ roughness: 0.6, metalness: 0.1 });
  const needleMeshes = new Map<string, Mesh<BufferGeometry, MeshStandardMaterial>>();
  // Bounding volumes would have to be recomputed on every slider movement; the scene is
  // always in view anyway.
  yarnMesh.frustumCulled = false;
  focusMesh.frustumCulled = false;
  focusMesh.visible = false;
  // Transparent needles are drawn after the yarn.
  yarnMesh.renderOrder = 0;
  focusMesh.renderOrder = 1;
  yarnMesh.castShadow = true;
  yarnMesh.receiveShadow = true;
  scene3d.add(yarnMesh, focusMesh);
  /** Hides what lies beyond the left needle's tip while `CameraState.cutAtLeftTip` is set. */
  const cutPlane = new Plane();
  let cut = false;

  const perspective = new PerspectiveCamera(FOV_DEGREES, 1, PERSPECTIVE_NEAR, PERSPECTIVE_FAR);
  const orthographic = new OrthographicCamera(-1, 1, 1, -1, -ORTHO_DEPTH, ORTHO_DEPTH);
  let camera: PerspectiveCamera | OrthographicCamera = perspective;
  const controls = new OrbitControls<PerspectiveCamera | OrthographicCamera>(camera, canvas);
  controls.enableDamping = false;

  let options = DEFAULT_OPTIONS;
  let current: { scene: YarnScene; state: KnitState; radialSegments: number } | null = null;
  let preset: CameraPreset = 'threeQuarter';
  let fitted = false;
  let aspect = 1;
  let frame: number | null = null;
  let disposed = false;
  /** True while the camera is moved by code that must not notify the listeners. */
  let silent = false;
  const listeners = new Set<(state: CameraState) => void>();

  const render = (): void => {
    frame = null;
    if (disposed) return;
    fill.position.copy(camera.position);
    fill.target.position.copy(controls.target);
    webgl.render(scene3d, camera);
  };
  const requestRender = (): void => {
    if (frame === null && !disposed) frame = requestAnimationFrame(render);
  };

  const getCameraState = (): CameraState => {
    const position = camera.position.toArray();
    const target = controls.target.toArray();
    const viewHeight =
      camera === orthographic
        ? (orthographic.top - orthographic.bottom) / orthographic.zoom
        : viewHeightAt(camera.position.distanceTo(controls.target));
    return {
      projection: camera === orthographic ? 'orthographic' : 'perspective',
      position,
      target,
      viewHeight,
      cutAtLeftTip: cut,
    };
  };

  const applyAspect = (): void => {
    perspective.aspect = aspect;
    perspective.updateProjectionMatrix();
    const halfHeight = (orthographic.top - orthographic.bottom) / 2;
    orthographic.left = -halfHeight * aspect;
    orthographic.right = halfHeight * aspect;
    orthographic.updateProjectionMatrix();
  };

  const applyCameraState = (state: CameraState, notify: boolean): void => {
    camera = state.projection === 'orthographic' ? orthographic : perspective;
    controls.object = camera;
    camera.position.set(...state.position);
    controls.target.set(...state.target);
    if (camera === orthographic) {
      orthographic.zoom = 1;
      orthographic.top = state.viewHeight / 2;
      orthographic.bottom = -state.viewHeight / 2;
    } else {
      // The distance of a perspective camera follows from position and target; if the two
      // disagree with viewHeight (state made by hand), viewHeight wins.
      const offset = camera.position.clone().sub(controls.target);
      const distance = distanceFor(state.viewHeight);
      if (offset.lengthSq() > 0 && Math.abs(offset.length() - distance) > 1e-6 * distance) {
        camera.position.copy(controls.target).add(offset.setLength(distance));
      }
    }
    applyAspect();
    cut = state.cutAtLeftTip;
    applyCut();
    silent = true;
    controls.update();
    silent = false;
    requestRender();
    if (notify) emit();
  };

  const applyCut = (): void => {
    const left = current?.scene.needles.find((needle) => needle.id === 'left');
    // Where the yarn is cut open, show its inside instead of looking through it.
    const side = cut && left ? DoubleSide : FrontSide;
    if (yarnMaterial.side !== side) {
      yarnMaterial.side = side;
      yarnMaterial.needsUpdate = true;
    }
    if (cut && left) {
      // Keep the half-space behind the tip, seen from where the needle points.
      const normal = new Vector3(...left.direction).negate();
      cutPlane.setFromNormalAndCoplanarPoint(normal, new Vector3(...left.tip));
      webgl.clippingPlanes = [cutPlane];
    } else {
      webgl.clippingPlanes = [];
    }
  };

  /** Points the key light at the scene and makes its shadow map cover the knitting. */
  const aimKeyLight = (): void => {
    if (!current) return;
    const { min, max } = focusBox(current.scene);
    const centre = new Vector3(...min).add(new Vector3(...max)).multiplyScalar(0.5);
    const radius = new Vector3(...max).distanceTo(new Vector3(...min)) / 2;
    key.target.position.copy(centre);
    key.position
      .copy(KEY_LIGHT_DIRECTION)
      .multiplyScalar(2 * radius)
      .add(centre);
    const shadowCamera = key.shadow.camera;
    shadowCamera.left = -radius;
    shadowCamera.right = radius;
    shadowCamera.top = radius;
    shadowCamera.bottom = -radius;
    shadowCamera.near = 0;
    shadowCamera.far = 4 * radius;
    shadowCamera.updateProjectionMatrix();
    // Offset along the normal against self-shadowing stripes, in proportion to the yarn.
    key.shadow.normalBias = 0.15 * current.scene.yarn.radius;
    webgl.shadowMap.needsUpdate = true;
  };

  const emit = (): void => {
    const state = getCameraState();
    for (const listener of [...listeners]) listener(state);
  };

  const onControlsChange = (): void => {
    requestRender();
    if (!silent) emit();
  };
  controls.addEventListener('change', onControlsChange);

  const fit = (notify: boolean): void => {
    if (!current) return;
    const left = current.scene.needles.find((needle) => needle.id === 'left');
    applyCameraState(
      fitCamera(focusBox(current.scene, preset), preset, aspect, left?.direction ?? [1, 0, 0]),
      notify,
    );
    fitted = true;
  };

  const rebuild = (): void => {
    if (!current) return;
    const data = buildMeshData(current.scene, current.state, options);
    current.radialSegments = data.yarn.radialSegments;
    upload(yarnMesh.geometry, data.yarn, data.yarn.colors);

    focusMesh.visible = data.focus !== null;
    if (data.focus) upload(focusMesh.geometry, data.focus);
    focusMaterial.color = toColor(data.focusColor);

    const seen = new Set<string>();
    for (const needle of data.needles) {
      seen.add(needle.id);
      let mesh = needleMeshes.get(needle.id);
      if (!mesh) {
        mesh = new Mesh(new BufferGeometry(), needleMaterial);
        mesh.frustumCulled = false;
        mesh.renderOrder = 2;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        needleMeshes.set(needle.id, mesh);
        scene3d.add(mesh);
      }
      upload(mesh.geometry, needle);
    }
    for (const [id, mesh] of needleMeshes) {
      if (seen.has(id)) continue;
      scene3d.remove(mesh);
      mesh.geometry.dispose();
      needleMeshes.delete(id);
    }
    needleMaterial.color = toColor(data.needleColor);
    needleMaterial.opacity = data.needleOpacity;
    needleMaterial.transparent = data.needleOpacity < 1;
    needleMaterial.depthWrite = data.needleOpacity >= 1;
    needleMaterial.needsUpdate = true;
    scene3d.background = toColor(data.background);
    applyCut();
    aimKeyLight();
    requestRender();
  };

  const resize = (): void => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;
    webgl.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    webgl.setSize(width, height, false);
    aspect = width / height;
    applyAspect();
    requestRender();
  };
  resize();

  const toNdc = (clientX: number, clientY: number): Vector2 => {
    const rect = canvas.getBoundingClientRect();
    return new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2,
    );
  };

  const raycaster = new Raycaster();

  return {
    setScene(scene, state) {
      current = { scene, state, radialSegments: 0 };
      rebuild();
      if (!fitted) fit(false);
    },

    setOptions(next) {
      options = next;
      rebuild();
    },

    setCamera(next) {
      preset = next;
      fit(true);
    },

    getCameraState,

    setCameraState(state) {
      fitted = true;
      applyCameraState(state, false);
    },

    onCameraChange(callback) {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },

    pick(clientX, clientY): LoopId | null {
      if (!current) return null;
      camera.updateMatrixWorld();
      raycaster.setFromCamera(toNdc(clientX, clientY), camera);
      // A see-through needle does not block the loops behind it.
      const targets: Mesh[] =
        needleMaterial.opacity < 1 ? [yarnMesh] : [yarnMesh, ...needleMeshes.values()];
      const hit = raycaster
        .intersectObjects(targets, false)
        .find((candidate) => !cut || cutPlane.distanceToPoint(candidate.point) >= 0);
      if (!hit || hit.object !== yarnMesh || !hit.face) return null;
      return loopAtVertex(current.scene, current.radialSegments, hit.face.a);
    },

    project(point: Vec3): ScreenPoint {
      camera.updateMatrixWorld();
      const ndc = new Vector3(...point).project(camera);
      const rect = canvas.getBoundingClientRect();
      return {
        clientX: rect.left + ((ndc.x + 1) / 2) * rect.width,
        clientY: rect.top + ((1 - ndc.y) / 2) * rect.height,
        visible: Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && Math.abs(ndc.z) <= 1,
      };
    },

    resize,

    dispose() {
      if (disposed) return;
      disposed = true;
      if (frame !== null) cancelAnimationFrame(frame);
      listeners.clear();
      controls.removeEventListener('change', onControlsChange);
      controls.dispose();
      for (const mesh of [yarnMesh, focusMesh, ...needleMeshes.values()]) mesh.geometry.dispose();
      yarnMaterial.dispose();
      focusMaterial.dispose();
      needleMaterial.dispose();
      webgl.dispose();
      // Browsers limit the number of live GL contexts; do not wait for garbage collection.
      webgl.forceContextLoss();
      canvas.remove();
    },
  };
}

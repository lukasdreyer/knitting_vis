// The views: one panel, or two to compare. Each panel has the status lines (the main teaching
// text), the 3D view, the cross-section of the loop that is worked next, a summary and the
// notes about the geometry. Below the panels is the colour legend.
//
// Everything is redrawn from the store in one animation frame per change, so a slider that
// fires many input events rebuilds the scene at most once per frame.

import type { KnitState } from '../../core';
import { buildDiagramModel, renderDiagram } from '../../diagram';
import type { YarnScene } from '../../geometry';
import { PALETTES } from '../../palette';
import type { Palette, Theme } from '../../palette';
import type {
  CameraPreset,
  CameraState,
  Renderer,
  RendererInit,
  ViewOptions,
} from '../../render3d';
import type { Derived } from '../derived';
import { describeStatus, describeSummary } from '../describe';
import { h, setAttr, setText } from '../dom';
import { presetCamera } from '../framing';
import type { TextKey } from '../i18n';
import { SEE_THROUGH_OPACITY, styleId } from '../state';
import type { AppState, Highlight, ViewState } from '../state';
import type { Context, Dispose } from './context';

export interface ViewsInit {
  readonly derived: Derived;
  /** `createRenderer` of src/render3d, or a stand-in for tests. May throw without WebGL. */
  readonly createRenderer: (container: HTMLElement, init?: RendererInit) => Renderer;
  /** The theme in effect (the user's choice, or the system's when that is `auto`). */
  readonly theme: () => Theme;
  /** Runs `callback` before the next repaint. Default: `requestAnimationFrame`. */
  readonly requestFrame?: (callback: () => void) => void;
  /** Tells when the size of an element changes. Default: `ResizeObserver`, if there is one. */
  readonly observeResize?: (element: HTMLElement, callback: () => void) => () => void;
}

export interface Views {
  /** Redraws although the store did not change (the system theme did). */
  refresh(): void;
  dispose: Dispose;
}

interface LegendItem {
  readonly colours: readonly (keyof Palette)[];
  readonly label: TextKey;
  readonly outline?: boolean;
  readonly thin?: boolean;
}

const LEGEND: Readonly<Record<Highlight, readonly LegendItem[]>> = {
  leadingLeg: [{ colours: ['leadingLeg'], label: 'legend.leadingLeg' }],
  mount: [
    { colours: ['western'], label: 'legend.western' },
    { colours: ['eastern'], label: 'legend.eastern' },
  ],
  twist: [{ colours: ['twisted'], label: 'legend.twisted' }],
  row: [{ colours: ['yarn', 'yarnAlt'], label: 'legend.rows' }],
  none: [],
};
const LEGEND_ALWAYS: readonly LegendItem[] = [
  { colours: ['focus'], label: 'legend.focus', outline: true },
  { colours: ['workingYarn'], label: 'legend.workingYarn' },
];
// In the round the fabric is drawn as a flat strip. The renderer draws the yarn's run from the
// end of one round back to the start of the next thin and pale; without a word about it, it
// looks like a drawing error.
const LEGEND_ROUND: readonly LegendItem[] = [
  { colours: ['yarn'], label: 'legend.roundJump', thin: true },
];

function defaultObserveResize(element: HTMLElement, callback: () => void): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {};
  const observer = new ResizeObserver(callback);
  observer.observe(element);
  return () => observer.disconnect();
}

/** What a panel has last shown, to redraw only what changed. */
interface Shown {
  scene: YarnScene | null;
  knit: KnitState | null;
  options: ViewOptions | null;
  diagramKey: string;
  fitKey: string;
}

interface Panel {
  readonly index: number;
  readonly root: HTMLElement;
  readonly title: HTMLElement;
  readonly summary: HTMLElement;
  readonly statusMain: HTMLElement;
  readonly statusOld: HTMLElement;
  readonly statusNext: HTMLElement;
  readonly canvasBox: HTMLElement;
  readonly diagramCaption: HTMLElement;
  readonly diagramBox: HTMLElement;
  readonly warning: HTMLElement;
  readonly noWebgl: HTMLElement;
  readonly renderer: Renderer | null;
  readonly shown: Shown;
  readonly offs: (() => void)[];
}

const sameOptions = (a: ViewOptions | null, b: ViewOptions): boolean =>
  a !== null &&
  a.highlight === b.highlight &&
  a.focusLoop === b.focusLoop &&
  a.theme === b.theme &&
  a.needleOpacity === b.needleOpacity;

export function mountViews(container: HTMLElement, context: Context, init: ViewsInit): Views {
  const { store, t } = context;
  const requestFrame =
    init.requestFrame ?? ((callback: () => void) => void requestAnimationFrame(callback));
  const observeResize = init.observeResize ?? defaultObserveResize;

  const panelsBox = h('div', { class: 'views__panels' });
  const legendTitle = h('span', { class: 'legend__title' });
  const legendList = h('ul', { class: 'legend__list' });
  const legend = h('div', { class: 'legend' }, legendTitle, legendList);
  const root = h('div', { class: 'views', role: 'group' }, panelsBox, legend);
  container.append(root);

  /**
   * In a low window this part scrolls (see app.css). A scrolling area must be reachable with
   * the keyboard, so it takes the focus then, and only then.
   */
  const syncScrollable = (): void => {
    setAttr(root, 'tabindex', root.scrollHeight > root.clientHeight + 1 ? '0' : null);
  };

  let panels: Panel[] = [];
  let disposed = false;
  let frameRequested = false;
  /** The camera choice the renderers are showing; see `applyCamera`. */
  let shownCamera: { choice: ViewState['camera']; free: ViewState['freeCameras'] } | null = null;
  /** True while this module moves a camera, so that it is not taken for the user. */
  let moving = false;
  let legendKey = '';

  const setPreset = (panel: Panel, preset: CameraPreset): void => {
    const { renderer, canvasBox } = panel;
    if (!renderer) return;
    const scene = panel.shown.scene;
    const pose = scene
      ? presetCamera(scene, preset, canvasBox.clientWidth / canvasBox.clientHeight)
      : null;
    if (pose) {
      renderer.setCameraState(pose);
      return;
    }
    moving = true;
    try {
      renderer.setCamera(preset);
    } finally {
      moving = false;
    }
  };

  /** The user moved the camera of `source`: remember it, and move the other one if linked. */
  const onUserCamera = (source: Panel, camera: CameraState): void => {
    if (moving || disposed) return;
    const { view } = store.get();
    const free = panels.map((panel) => {
      if (panel === source) return camera;
      if (view.linkCameras) {
        panel.renderer?.setCameraState(camera);
        return camera;
      }
      return panel.renderer?.getCameraState() ?? camera;
    });
    shownCamera = { choice: 'free', free };
    store.set({ view: { ...view, camera: 'free', freeCameras: free } });
  };

  const createPanel = (index: number): Panel => {
    const title = h('h2', { class: 'panel__title' });
    const summary = h('p', { class: 'panel__summary' });
    const statusMain = h('p', { class: 'status__main' });
    const statusOld = h('p', { class: 'status__detail' });
    const statusNext = h('p', { class: 'status__detail' });
    const canvasBox = h('div', { class: 'panel__canvas', role: 'img' });
    const noWebgl = h('p', { class: 'panel__fallback' });
    noWebgl.hidden = true;
    const diagramCaption = h('figcaption', { class: 'panel__caption' });
    const diagramBox = h('div', { class: 'panel__diagram' });
    const warning = h('p', { class: 'panel__warning' });
    warning.hidden = true;
    const panelRoot = h(
      'section',
      { class: 'panel' },
      h('div', { class: 'panel__head' }, title, summary),
      h(
        'div',
        { class: 'status', role: 'status', 'aria-live': 'polite' },
        statusMain,
        statusOld,
        statusNext,
      ),
      h(
        'div',
        { class: 'panel__stage' },
        h('div', { class: 'panel__view' }, canvasBox, noWebgl),
        h('figure', { class: 'panel__figure' }, diagramBox, diagramCaption),
      ),
      warning,
    );
    panelsBox.append(panelRoot);

    let renderer: Renderer | null = null;
    try {
      renderer = init.createRenderer(canvasBox);
    } catch {
      // No WebGL: the status lines and the cross-section still work.
      noWebgl.hidden = false;
      canvasBox.hidden = true;
    }
    const panel: Panel = {
      index,
      root: panelRoot,
      title,
      summary,
      statusMain,
      statusOld,
      statusNext,
      canvasBox,
      diagramCaption,
      diagramBox,
      warning,
      noWebgl,
      renderer,
      shown: { scene: null, knit: null, options: null, diagramKey: '', fitKey: '' },
      offs: [],
    };
    if (renderer) {
      panel.offs.push(
        renderer.onCameraChange((camera) => onUserCamera(panel, camera)),
        observeResize(canvasBox, () => {
          renderer.resize();
          // A preset shows the whole knitting, whatever the shape of the view.
          const { camera } = store.get().view;
          if (camera !== 'free' && panel.shown.scene) setPreset(panel, camera);
        }),
      );
    }
    return panel;
  };

  const disposePanel = (panel: Panel): void => {
    for (const off of panel.offs) off();
    panel.renderer?.dispose();
    panel.root.remove();
  };

  const syncPanels = (count: number): void => {
    while (panels.length > count) disposePanel(panels.pop()!);
    while (panels.length < count) {
      panels.push(createPanel(panels.length));
      // A new view has to be given its camera.
      shownCamera = null;
    }
    setAttr(panelsBox, 'data-count', String(count));
  };

  const drawDiagram = (panel: Panel, scene: YarnScene, knit: KnitState, theme: Theme): void => {
    const focus = knit.left[0];
    try {
      if (focus === undefined) throw new Error('no loop on the left needle');
      const model = buildDiagramModel(scene, knit, focus);
      const svg = renderDiagram(model, (key) => t(key), PALETTES[theme], {
        idPrefix: `diagram-${String(panel.index)}`,
      });
      panel.diagramBox.replaceChildren(svg);
    } catch {
      panel.diagramBox.replaceChildren(
        h('p', { class: 'panel__fallback' }, t('panel.diagramNone')),
      );
    }
  };

  const drawPanel = (panel: Panel, state: AppState, theme: Theme): void => {
    const config = state.panels[panel.index];
    if (!config) return;
    const data = init.derived.panel(state, panel.index);
    const { knit, scene } = data;
    const { shown, renderer } = panel;
    const compare = state.panels.length > 1;
    const styleName = t(`style.${styleId(config.style)}`);

    // Texts.
    setText(panel.title, styleName);
    setAttr(
      panel.root,
      'aria-label',
      compare
        ? t('panel.label', { n: panel.index + 1, style: styleName })
        : t('panel.single', { style: styleName }),
    );
    setAttr(panel.canvasBox, 'aria-label', t('panel.canvas', { style: styleName }));
    setText(panel.noWebgl, t('panel.noWebgl'));
    setText(panel.diagramCaption, t('panel.diagram'));
    const status = describeStatus(data, config, state, t);
    setText(panel.statusMain, status.main);
    setText(panel.statusOld, status.old ?? '');
    panel.statusOld.hidden = status.old === null;
    setText(panel.statusNext, status.next);
    setText(panel.summary, describeSummary(knit, t));

    const codes = new Set(scene.warnings.map((warning) => warning.code));
    const notes = [
      codes.has('clamped') ? t('warning.clamped') : '',
      codes.has('overlap') ? t('warning.overlap') : '',
    ].filter((note) => note !== '');
    setText(panel.warning, notes.join(' '));
    panel.warning.hidden = notes.length === 0;

    // 3D view.
    const sceneChanged = shown.scene !== scene || shown.knit !== knit;
    const options: ViewOptions = {
      highlight: state.view.highlight,
      focusLoop: knit.left[0] ?? null,
      theme,
      needleOpacity: state.view.seeThroughNeedles ? SEE_THROUGH_OPACITY : 1,
    };
    if (renderer) {
      if (sceneChanged) renderer.setScene(scene, knit);
      if (!sameOptions(shown.options, options)) renderer.setOptions(options);
    }

    // Cross-section of the loop that is worked next.
    const diagramKey = `${theme}|${state.locale}`;
    if (sceneChanged || shown.diagramKey !== diagramKey) drawDiagram(panel, scene, knit, theme);

    shown.scene = scene;
    shown.knit = knit;
    shown.options = options;
    shown.diagramKey = diagramKey;
  };

  /**
   * A camera preset frames the whole knitting, so it is fitted again when the knitting
   * changes size: another row, other stitch count, other yarn or needle. Not on every
   * stitch, which would make the picture jump while stepping.
   */
  const fitKeyOf = (state: AppState, panel: Panel): string => {
    const { params } = state;
    return [
      state.stitches,
      state.mode,
      panel.shown.knit?.row ?? 0,
      params.yarnDiameter,
      params.needleDiameter,
      params.tension,
    ].join('|');
  };

  const applyCamera = (state: AppState): void => {
    const { camera, freeCameras } = state.view;
    const changed =
      shownCamera === null ||
      shownCamera.choice !== camera ||
      (camera === 'free' && shownCamera.free !== freeCameras);
    for (const panel of panels) {
      const fitKey = fitKeyOf(state, panel);
      if (camera === 'free') {
        const pose = freeCameras[panel.index];
        if (changed && pose) panel.renderer?.setCameraState(pose);
      } else if (changed || panel.shown.fitKey !== fitKey) {
        setPreset(panel, camera);
      }
      panel.shown.fitKey = fitKey;
    }
    shownCamera = { choice: camera, free: freeCameras };
  };

  const drawLegend = (state: AppState, theme: Theme): void => {
    const key = `${state.view.highlight}|${theme}|${state.locale}|${state.mode}`;
    if (key === legendKey) return;
    legendKey = key;
    const palette = PALETTES[theme];
    setText(legendTitle, t('legend.title'));
    legendList.replaceChildren(
      ...[
        ...LEGEND[state.view.highlight],
        ...LEGEND_ALWAYS,
        ...(state.mode === 'round' ? LEGEND_ROUND : []),
      ].map((item) => {
        const swatches = item.colours.map((colour) => {
          const variant = item.outline
            ? ' legend__swatch--outline'
            : item.thin
              ? ' legend__swatch--thin'
              : '';
          const swatch = h('span', { class: `legend__swatch${variant}` });
          swatch.style.setProperty('--swatch', palette[colour]);
          return swatch;
        });
        return h('li', { class: 'legend__item' }, ...swatches, t(item.label));
      }),
    );
  };

  const draw = (): void => {
    frameRequested = false;
    if (disposed) return;
    const state = store.get();
    const theme = init.theme();
    syncPanels(state.panels.length);
    for (const panel of panels) drawPanel(panel, state, theme);
    applyCamera(state);
    drawLegend(state, theme);
    setAttr(root, 'aria-label', t('views.label'));
    syncScrollable();
  };

  const schedule = (): void => {
    if (frameRequested || disposed) return;
    frameRequested = true;
    requestFrame(draw);
  };

  draw();
  const unsubscribe = store.subscribe((state) => state, schedule);
  const unobserve = observeResize(root, syncScrollable);

  return {
    refresh: schedule,
    dispose() {
      disposed = true;
      unsubscribe();
      unobserve();
      for (const panel of panels) disposePanel(panel);
      panels = [];
      root.remove();
    },
  };
}

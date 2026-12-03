// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

import { STYLES } from '../../core';
import { PALETTES } from '../../palette';
import type { Theme } from '../../palette';
import { createDerived } from '../derived';
import { DEFAULT_STATE, SEE_THROUGH_OPACITY } from '../state';
import type { AppState } from '../state';
import { setup, texts } from '../testing/dom';
import { POSE, createFakeRenderers } from '../testing/fakeRenderer';
import { setView } from './context';
import { mountViews } from './views';

const COMPARE: Partial<AppState> = {
  panels: [
    { style: STYLES.western, castOnMount: 'western' },
    { style: STYLES.combination, castOnMount: 'western' },
  ],
};

function mount(state: Partial<AppState> = {}, options: { webgl?: boolean } = {}) {
  const context = setup(state);
  const renderers = createFakeRenderers();
  const frames: (() => void)[] = [];
  const resizes: (() => void)[] = [];
  let theme: Theme = 'light';
  const views = mountViews(context.container, context, {
    derived: createDerived(),
    createRenderer: (container) => {
      if (options.webgl === false) throw new Error('no WebGL');
      return renderers.create(container);
    },
    theme: () => theme,
    requestFrame: (callback) => void frames.push(callback),
    observeResize: (_element, callback) => {
      resizes.push(callback);
      return () => void resizes.splice(resizes.indexOf(callback), 1);
    },
  });
  return {
    ...context,
    views,
    root: context.container,
    renderers: renderers.all,
    frames,
    resizes,
    setTheme: (next: Theme) => void (theme = next),
    /** Runs the frames that were asked for. */
    flush: () => {
      while (frames.length > 0) frames.shift()!();
    },
  };
}

describe('one panel', () => {
  it('shows status, summary and the cross-section of the next loop', () => {
    const { root } = mount();
    expect(texts(root, '.status__main')).toEqual([
      'Row 3, stitch 3: knit, wrap counter-clockwise → new loop: leading leg in front',
    ]);
    expect(texts(root, '.status__detail')).toHaveLength(2);
    expect(texts(root, '.panel__summary')[0]).toMatch(/^Twisted: 0 of 19 worked loops/);
    expect(texts(root, '.panel__title')).toEqual(['Western']);
    const svg = root.querySelector('svg.diagram')!;
    expect(svg.querySelector('title')!.id).toBe('diagram-0-title');
    expect(svg.querySelector('desc')!.textContent).toMatch(/^Western mount/);
    expect(texts(root, 'figcaption')).toEqual(['Next loop, seen from the needle tip']);
  });

  it('the status is a polite live region, and the panel and the 3D view have names', () => {
    const { root } = mount();
    const status = root.querySelector('.status')!;
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(root.querySelector('section')!.getAttribute('aria-label')).toBe('View: Western');
    const view = root.querySelector('[role=img]')!;
    expect(view.getAttribute('aria-label')).toMatch(/^3D view of the knitting, Western/);
    expect(view.querySelector('canvas')).not.toBeNull();
  });

  it('gives the renderer scene, options and the camera preset', () => {
    const { renderers, store } = mount();
    const [renderer] = renderers;
    expect(renderers).toHaveLength(1);
    expect(renderer!.scenes).toHaveLength(1);
    const { knit } = { knit: renderer!.scenes[0]!.state };
    expect(renderer!.options).toEqual([
      { highlight: 'leadingLeg', focusLoop: knit.left[0], theme: 'light', needleOpacity: 1 },
    ]);
    // The angled preset is framed by the app (see framing.ts), not by the renderer.
    expect(renderer!.presets).toEqual([]);
    expect(renderer!.poses).toHaveLength(1);
    expect(store.get().view.camera).toBe('threeQuarter');
  });

  it('redraws once per frame, however many changes there were', () => {
    const { store, renderers, frames, flush, root } = mount();
    for (const tension of [0.1, 0.2, 0.3, 0.4]) {
      store.set({ params: { ...DEFAULT_STATE.params, tension } });
    }
    expect(frames).toHaveLength(1);
    expect(renderers[0]!.scenes).toHaveLength(1);
    flush();
    expect(renderers[0]!.scenes).toHaveLength(2);
    // Same knitting, new scene; the options did not change.
    expect(renderers[0]!.scenes[1]!.state).toBe(renderers[0]!.scenes[0]!.state);
    expect(renderers[0]!.options).toHaveLength(1);
    expect(texts(root, '.status__main')).toHaveLength(1);
  });

  it('stepping updates status, focus loop and diagram', () => {
    const { store, renderers, flush, root } = mount({
      panels: [{ style: STYLES.combination, castOnMount: 'western' }],
      stepIndex: 15,
    });
    const before = root.querySelector('svg desc')!.textContent;
    expect(before).toMatch(/^Western mount/);
    store.set({ stepIndex: 16 });
    flush();
    expect(texts(root, '.status__main')[0]).toBe(
      'Row 2, stitch 8: purl, wrap clockwise → new loop: leading leg behind',
    );
    // Row 3 starts: the loops on the left needle are the ones the purl row made.
    expect(root.querySelector('svg desc')!.textContent).toMatch(/^Eastern mount/);
    const options = renderers[0]!.options;
    expect(options).toHaveLength(2);
    expect(options[1]!.focusLoop).not.toBe(options[0]!.focusLoop);
  });

  it('does not touch the renderer when only the language changes, but the texts do', () => {
    const { store, renderers, flush, root } = mount();
    store.set({ locale: 'de' });
    flush();
    expect(renderers[0]!.scenes).toHaveLength(1);
    expect(renderers[0]!.options).toHaveLength(1);
    expect(texts(root, '.status__main')[0]).toMatch(/^Reihe 3, Masche 3: rechts gestrickt/);
    expect(root.querySelector('svg desc')!.textContent).toMatch(/^Westliche Maschenlage/);
    expect(texts(root, '.legend__item')).toContain('führendes Maschenbein');
  });

  it('passes highlight, theme and see-through needles on as options', () => {
    const { store, renderers, flush, setTheme, views, root } = mount();
    setView(store, { highlight: 'mount', seeThroughNeedles: true });
    flush();
    expect(renderers[0]!.options.at(-1)).toMatchObject({
      highlight: 'mount',
      needleOpacity: SEE_THROUGH_OPACITY,
    });
    expect(texts(root, '.legend__item')).toEqual([
      'on the needle, leading leg in front (Western mount)',
      'on the needle, leading leg behind (Eastern mount)',
      'next loop',
      'working yarn',
    ]);
    setTheme('dark');
    views.refresh();
    flush();
    expect(renderers[0]!.options.at(-1)).toMatchObject({ theme: 'dark' });
    expect(root.querySelector('svg rect')!.getAttribute('fill')).toBe(PALETTES.dark.background);
    const swatch = root.querySelector<HTMLElement>('.legend__swatch')!;
    expect(swatch.style.getPropertyValue('--swatch')).toBe(PALETTES.dark.western);
  });

  it('explains the thin pale yarn between rounds in the legend, in the round only', () => {
    const { store, flush, root } = mount();
    const label = 'thin pale yarn: joins the rounds in this flat drawing; a real round is closed';
    expect(texts(root, '.legend__item')).not.toContain(label);
    store.set({ mode: 'round' });
    flush();
    expect(texts(root, '.legend__item').at(-1)).toBe(label);
    expect(root.querySelectorAll('.legend__swatch--thin')).toHaveLength(1);
    store.set({ mode: 'flat' });
    flush();
    expect(texts(root, '.legend__item')).not.toContain(label);
  });

  it('shows a note when the yarn does not fit the needle, and none otherwise', () => {
    const { store, flush, root } = mount();
    expect(texts(root, '.panel__warning')).toEqual([]);
    store.set({ params: { yarnDiameter: 2.5, needleDiameter: 2, tension: 1 } });
    flush();
    expect(texts(root, '.panel__warning')[0]).toMatch(/^Yarn, needle and tension do not fit/);
    store.set({ params: DEFAULT_STATE.params });
    flush();
    expect(texts(root, '.panel__warning')).toEqual([]);
  });

  it('shows the overlap note for twisted stitches', () => {
    const { root } = mount({
      panels: [{ style: STYLES.westernCrossed, castOnMount: 'western' }],
      pattern: 'rib1x1',
      stepIndex: 30,
    });
    expect(texts(root, '.panel__warning').join(' ')).toMatch(/drawn overlapping/);
  });
});

describe('camera', () => {
  it('a preset is fitted again when the knitting grows by a row, not on every stitch', () => {
    const { store, renderers, flush } = mount({ stepIndex: 19 });
    const poses = (): number => renderers[0]!.poses.length;
    expect(poses()).toBe(1);
    store.set({ stepIndex: 20 });
    flush();
    expect(poses()).toBe(1);
    store.set({ stepIndex: 24 });
    flush();
    expect(poses()).toBe(2);
    store.set({ params: { ...DEFAULT_STATE.params, needleDiameter: 6 } });
    flush();
    expect(poses()).toBe(3);
  });

  it('the view along the needle is left to the renderer', () => {
    const { store, renderers, flush } = mount();
    setView(store, { camera: 'needleAxis' });
    flush();
    expect(renderers[0]!.presets).toEqual(['needleAxis']);
    // The renderer reports its own move; that is not the user.
    expect(store.get().view.camera).toBe('needleAxis');
  });

  it('when the user moves the camera it becomes free and the pose is kept', () => {
    const { store, renderers, flush } = mount();
    renderers[0]!.userMoves(POSE);
    expect(store.get().view).toMatchObject({ camera: 'free', freeCameras: [POSE] });
    flush();
    // The pose came from the renderer; it is not sent back to it.
    expect(renderers[0]!.poses).toHaveLength(1);
    // Stepping to the next row leaves a free camera alone.
    store.set({ stepIndex: 30 });
    flush();
    expect(renderers[0]!.poses).toHaveLength(1);
  });

  it('a free camera from a link is given to the renderer', () => {
    const { renderers } = mount({
      view: { ...DEFAULT_STATE.view, camera: 'free', freeCameras: [POSE] },
    });
    expect(renderers[0]!.poses).toEqual([POSE]);
    expect(renderers[0]!.presets).toEqual([]);
  });

  it('a resized view is told to the renderer and a preset is fitted again', () => {
    const { renderers, resizes, store } = mount();
    resizes[0]!();
    expect(renderers[0]!.resizes).toBe(1);
    expect(renderers[0]!.poses).toHaveLength(2);
    setView(store, { camera: 'free', freeCameras: [POSE] });
    resizes[0]!();
    expect(renderers[0]!.resizes).toBe(2);
    expect(renderers[0]!.poses).toHaveLength(2);
  });
});

describe('compare view', () => {
  it('shows two panels with their own status and diagram ids', () => {
    const { root, renderers } = mount({ ...COMPARE, stepIndex: 11 });
    expect(renderers).toHaveLength(2);
    expect(texts(root, '.panel__title')).toEqual(['Western', 'Combination']);
    expect(texts(root, '.status__main')).toEqual([
      'Row 2, stitch 3: purl, wrap counter-clockwise → new loop: leading leg in front',
      'Row 2, stitch 3: purl, wrap clockwise → new loop: leading leg behind',
    ]);
    const ids = [...root.querySelectorAll('svg title')].map((title) => title.id);
    expect(ids).toEqual(['diagram-0-title', 'diagram-1-title']);
    expect(
      [...root.querySelectorAll('section')].map((section) => section.getAttribute('aria-label')),
    ).toEqual(['View 1: Western', 'View 2: Combination']);
  });

  it('adds and removes the second panel with the state', () => {
    const { store, renderers, flush, root } = mount();
    store.set(COMPARE);
    flush();
    expect(renderers).toHaveLength(2);
    expect(root.querySelectorAll('.panel')).toHaveLength(2);
    expect(renderers[1]!.poses).toHaveLength(1);
    store.set({ panels: [COMPARE.panels![0]] });
    flush();
    expect(renderers[1]!.disposed).toBe(true);
    expect(renderers[0]!.disposed).toBe(false);
    expect(root.querySelectorAll('.panel')).toHaveLength(1);
  });

  it('linked cameras move together', () => {
    const { store, renderers } = mount(COMPARE);
    renderers[1]!.userMoves(POSE);
    expect(renderers[0]!.poses.at(-1)).toBe(POSE);
    expect(store.get().view).toMatchObject({ camera: 'free', freeCameras: [POSE, POSE] });
  });

  it('unlinked cameras do not', () => {
    const { store, renderers } = mount({
      ...COMPARE,
      view: { ...DEFAULT_STATE.view, linkCameras: false },
    });
    const other = renderers[1]!.getCameraState();
    renderers[0]!.userMoves(POSE);
    expect(renderers[1]!.poses).toHaveLength(1);
    expect(store.get().view.freeCameras).toEqual([POSE, other]);
  });

  it('a camera preset chosen later goes to both views', () => {
    const { store, renderers, flush } = mount(COMPARE);
    renderers[0]!.userMoves(POSE);
    setView(store, { camera: 'needleAxis', freeCameras: [] });
    flush();
    expect(renderers.map((renderer) => renderer.presets)).toEqual([['needleAxis'], ['needleAxis']]);
  });
});

describe('without WebGL, and disposal', () => {
  it('says that the 3D view is missing and still shows status and diagram', () => {
    const { root, store, flush } = mount({}, { webgl: false });
    expect(texts(root, '.panel__fallback')).toEqual([
      'The 3D view needs WebGL, which this browser does not provide.',
    ]);
    expect(root.querySelector('svg.diagram')).not.toBeNull();
    store.set({ stepIndex: 3 });
    setView(store, { camera: 'top' });
    flush();
    expect(texts(root, '.status__main')[0]).toMatch(/^Row 1, stitch 3/);
  });

  it('disposes renderers, removes itself and ignores later changes and frames', () => {
    const { root, store, renderers, frames, flush, views, resizes } = mount(COMPARE);
    store.set({ stepIndex: 3 });
    expect(frames).toHaveLength(1);
    views.dispose();
    expect(renderers.every((renderer) => renderer.disposed)).toBe(true);
    expect(root.children).toHaveLength(0);
    expect(resizes).toHaveLength(0);
    flush();
    store.set({ stepIndex: 4 });
    views.refresh();
    expect(frames).toHaveLength(0);
    renderers[0]!.userMoves(POSE);
    expect(store.get().view.camera).toBe('threeQuarter');
  });
});

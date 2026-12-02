// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

import { STYLES } from '../../core';
import { DEFAULT_STATE } from '../state';
import type { AppState } from '../state';
import { button, check, choose, control, option, press, setup, slide, texts } from '../testing/dom';
import { POSE } from '../testing/fakeRenderer';
import { mountControls } from './controls';

const COMPARE: Partial<AppState> = {
  panels: [
    { style: STYLES.western, castOnMount: 'western' },
    { style: STYLES.combination, castOnMount: 'western' },
  ],
};

function mount(state: Partial<AppState> = {}) {
  const context = setup(state);
  const dispose = mountControls(context.container, context);
  return { ...context, dispose, root: context.container };
}

describe('style', () => {
  it('shows the style of the state and describes it', () => {
    const { root } = mount({ panels: [{ style: STYLES.combination, castOnMount: 'eastern' }] });
    expect(control<HTMLSelectElement>(root, 'Style').value).toBe('combination');
    expect(texts(root, '.group__note')[0]).toBe(
      'Knit: leading leg, wrap counter-clockwise. Purl: leading leg, wrap clockwise.',
    );
    expect(option(root, 'Leading leg behind').checked).toBe(true);
    expect(texts(root, '.group__custom')).toEqual([]);
  });

  it('choosing a preset sets its style', () => {
    const { root, store } = mount();
    choose(control(root, 'Style'), 'easternCrossed');
    expect(store.get().panels).toEqual([{ style: STYLES.easternCrossed, castOnMount: 'western' }]);
  });

  it('custom starts from the current style and reveals the four choices', () => {
    const { root, store } = mount({
      panels: [{ style: STYLES.combination, castOnMount: 'western' }],
    });
    choose(control(root, 'Style'), 'custom');
    expect(store.get().panels[0].style).toEqual({ ...STYLES.combination, id: 'custom' });
    expect(texts(root, '.group__custom legend .field__label')).toEqual([
      'Knit: where the needle goes in',
      'Knit: how the yarn goes round',
      'Purl: where the needle goes in',
      'Purl: how the yarn goes round',
    ]);
    // Plain words first, the technical term as secondary text.
    expect(texts(root, '.group__custom legend .field__term')[0]).toBe('entry');
    expect(option(root, 'Leading leg', 'Purl: where').checked).toBe(true);

    check(option(root, 'Front leg', 'Purl: where'));
    check(option(root, 'Clockwise', 'Knit: how'));
    expect(store.get().panels[0].style).toEqual({
      id: 'custom',
      knit: { entry: 'leading', wrap: 'cw' },
      purl: { entry: 'front', wrap: 'cw' },
    });
    expect(option(root, 'Front leg', 'Purl: where').checked).toBe(true);
  });

  it('the cast-on mount is set per panel', () => {
    const { root, store } = mount();
    check(option(root, 'Leading leg behind'));
    expect(store.get().panels[0].castOnMount).toBe('eastern');
  });

  it('compare view has one style group per panel, and each changes its own panel', () => {
    const { root, store } = mount(COMPARE);
    // The first group is the list of lessons.
    expect(texts(root, '.group__title').slice(0, 3)).toEqual([
      'Lessons',
      'Knitting style, view 1',
      'Knitting style, view 2',
    ]);
    const selects = [...root.querySelectorAll<HTMLSelectElement>('.group select')].filter(
      (select) => select.value in STYLES,
    );
    expect(selects.map((select) => select.value)).toEqual(['western', 'combination']);
    choose(selects[1]!, 'eastern');
    expect(store.get().panels.map((panel) => panel.style.id)).toEqual(['western', 'eastern']);
  });

  it('follows the number of panels', () => {
    const { root, store } = mount();
    expect(texts(root, '.group__title')[1]).toBe('Knitting style');
    store.set(COMPARE);
    expect(
      texts(root, '.group__title').filter((title) => title.startsWith('Knitting')),
    ).toHaveLength(2);
    store.set({ panels: [COMPARE.panels![0]] });
    expect(texts(root, '.group__title').filter((title) => title.startsWith('Knitting'))).toEqual([
      'Knitting style',
    ]);
  });
});

describe('fabric', () => {
  it('sets pattern and mode', () => {
    const { root, store } = mount();
    choose(control(root, 'Stitch pattern'), 'rib2x2');
    check(option(root, 'In the round'));
    expect(store.get()).toMatchObject({ pattern: 'rib2x2', mode: 'round' });
  });

  it('changing the stitch count keeps the place in the row', () => {
    const { root, store } = mount({ stitches: 8, stepIndex: 19 });
    const stitches = control<HTMLInputElement>(root, 'Stitches');
    expect(stitches.value).toBe('8');
    slide(stitches, 12);
    expect(store.get()).toMatchObject({ stitches: 12, stepIndex: 27 });
    expect(texts(root, 'output')).toContain('12');
  });
});

describe('yarn and needle', () => {
  it('shows the values with units, and the nearest US needle size', () => {
    const { root } = mount();
    expect(control<HTMLSelectElement>(root, 'Yarn weight').value).toBe('dk');
    const needle = control<HTMLInputElement>(root, 'Needle size');
    expect(needle.value).toBe('4');
    expect(needle.getAttribute('aria-valuetext')).toBe('4 mm, US 6');
    expect(control<HTMLInputElement>(root, 'Yarn thickness').getAttribute('aria-valuetext')).toBe(
      '0.9 mm',
    );
    expect(control<HTMLInputElement>(root, 'Tension').getAttribute('aria-valuetext')).toBe('50 %');
    // The yarn slider stops at 3 mm, well below what the geometry accepts.
    expect(control<HTMLInputElement>(root, 'Yarn thickness').max).toBe('3');
  });

  it('a yarn weight sets yarn diameter and its usual needle', () => {
    const { root, store } = mount();
    choose(control(root, 'Yarn weight'), 'bulky');
    expect(store.get().params).toEqual({ yarnDiameter: 1.3, needleDiameter: 6.5, tension: 0.5 });
    expect(store.get().needleAuto).toBe(true);
  });

  it('after the needle slider was moved, a yarn weight leaves the needle alone', () => {
    const { root, store } = mount();
    slide(control(root, 'Needle size'), 3.5);
    expect(store.get()).toMatchObject({ needleAuto: false });
    choose(control(root, 'Yarn weight'), 'worsted');
    expect(store.get().params).toMatchObject({ yarnDiameter: 1.1, needleDiameter: 3.5 });
    // The usual needle is one click away, and brings the coupling back.
    button(root, 'Use the usual needle (5 mm)').click();
    expect(store.get()).toMatchObject({ needleAuto: true });
    expect(store.get().params.needleDiameter).toBe(5);
    expect(() => button(root, 'Use the usual needle (5 mm)')).toThrow();
    choose(control(root, 'Yarn weight'), 'fingering');
    expect(store.get().params.needleDiameter).toBe(3);
  });

  it('the yarn slider sets the diameter; between presets the weight reads "other"', () => {
    const { root, store } = mount();
    slide(control(root, 'Yarn thickness'), 1.75);
    expect(store.get().params.yarnDiameter).toBe(1.75);
    expect(store.get().params.needleDiameter).toBe(4);
    expect(control<HTMLSelectElement>(root, 'Yarn weight').value).toBe('other');
    // Choosing "other" changes nothing.
    choose(control(root, 'Yarn weight'), 'other');
    expect(store.get().params.yarnDiameter).toBe(1.75);
  });

  it('the tension slider sets the tension', () => {
    const { root, store } = mount();
    slide(control(root, 'Tension'), 0.85);
    expect(store.get().params.tension).toBe(0.85);
    expect(texts(root, 'output')).toContain('85 %');
  });
});

describe('view', () => {
  it('sets highlight, see-through needles and theme', () => {
    const { root, store } = mount();
    choose(control(root, 'Colour shows'), 'twist');
    check(option(root, 'See-through needles'));
    choose(control(root, 'Theme'), 'dark');
    expect(store.get().view).toMatchObject({
      highlight: 'twist',
      seeThroughNeedles: true,
      theme: 'dark',
    });
  });

  it('camera buttons show and set the preset, and leave a free camera', () => {
    const { root, store } = mount({
      view: { ...DEFAULT_STATE.view, camera: 'free', freeCameras: [POSE] },
    });
    expect(texts(root, '[aria-pressed="true"]')).toEqual([]);
    button(root, 'Along the needle').click();
    expect(store.get().view).toMatchObject({ camera: 'needleAxis', freeCameras: [] });
    expect(texts(root, '[aria-pressed="true"]')).toEqual(['Along the needle']);
  });

  it('offers linked cameras only in the compare view', () => {
    const { root, store } = mount();
    expect(() => option(root, 'Move both cameras together')).toThrow();
    store.set(COMPARE);
    const link = option(root, 'Move both cameras together');
    expect(link.checked).toBe(true);
    check(link, false);
    expect(store.get().view.linkCameras).toBe(false);
  });
});

describe('sheet, language, disposal', () => {
  it('the settings button opens the sheet, close and Escape close it', () => {
    const { root } = mount();
    const aside = root.querySelector('aside')!;
    const toggle = button(root, 'Settings');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    expect(aside.hasAttribute('data-open')).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(button(root, 'Close settings'));
    button(root, 'Close settings').click();
    expect(aside.hasAttribute('data-open')).toBe(false);
    expect(document.activeElement).toBe(toggle);
    toggle.click();
    press('Escape', aside);
    expect(aside.hasAttribute('data-open')).toBe(false);
    toggle.click();
    toggle.click();
    expect(aside.hasAttribute('data-open')).toBe(false);
  });

  it('every control has a label', () => {
    const { root, store } = mount(COMPARE);
    choose(control(root, 'Style'), 'custom');
    expect(store.get().panels[0].style.id).toBe('custom');
    for (const element of root.querySelectorAll('input, select')) {
      const labelled =
        element.closest('label') !== null ||
        (element.id !== '' && root.querySelector(`label[for="${element.id}"]`) !== null);
      expect(labelled, element.outerHTML).toBe(true);
    }
    for (const element of root.querySelectorAll('button')) {
      expect(element.textContent || element.getAttribute('aria-label')).toBeTruthy();
    }
  });

  it('speaks German when the language changes', () => {
    const { root, store } = mount();
    store.set({ locale: 'de' });
    expect(texts(root, '.group__title')).toEqual([
      'Lektionen',
      'Strickweise',
      'Gestrick',
      'Garn und Nadel',
      'Ansicht',
    ]);
    expect(control<HTMLInputElement>(root, 'Garnstärke').getAttribute('aria-valuetext')).toBe(
      '0,9 mm',
    );
    expect(option(root, 'In Runden').checked).toBe(false);
  });

  it('removes itself and stops listening when disposed', () => {
    const { root, store, dispose } = mount();
    const select = control<HTMLSelectElement>(root, 'Stitch pattern');
    dispose();
    expect(root.children).toHaveLength(0);
    choose(select, 'garter');
    expect(store.get().pattern).toBe('stockinette');
    expect(() => store.set({ locale: 'de' })).not.toThrow();
  });
});

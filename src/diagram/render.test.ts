// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

import type { KnitState, LoopId } from '../core/types';
import { DEFAULT_PARAMS, buildScene } from '../geometry';
import { PALETTES } from '../palette';
import { lastLoop, midRow, nextLoop } from '../../tests/support/diagramCases';
import { DE, EN, translator } from '../../tests/support/diagramText';
import { DIAGRAM_KEYS } from './i18n';
import { buildDiagramModel } from './model';
import { describeDiagram, renderDiagram } from './render';

const modelOf = (state: KnitState, loopId: LoopId) =>
  buildDiagramModel(buildScene(state, DEFAULT_PARAMS), state, loopId);
const light = PALETTES.light;
const en = translator(EN);
const de = translator(DE);

const western = midRow('western');
const eastern = midRow('eastern');

describe('title and description', () => {
  it('names the mount and what it means, in English', () => {
    const svg = renderDiagram(modelOf(western, nextLoop(western)), en, light);
    expect(svg.querySelector('title')?.textContent).toBe('Cross-section: Western mount');
    expect(svg.querySelector('desc')?.textContent).toBe(
      'Western mount: the leading leg is in front of the needle. ' +
        'Left needle, seen from its tip; the fabric hangs to the right. ' +
        'The working yarn is in front of the work.',
    );
  });

  it('names the mount and what it means, in German', () => {
    const svg = renderDiagram(modelOf(eastern, lastLoop(eastern)), de, light);
    expect(svg.querySelector('title')?.textContent).toBe('Querschnitt: östliche Maschenlage');
    expect(svg.querySelector('desc')?.textContent).toBe(
      'Östliche Maschenlage: Das führende Bein liegt hinter der Nadel. ' +
        'Rechte Nadel, von der Spitze aus gesehen; das Gestrick hängt nach links. ' +
        'Der Arbeitsfaden liegt vor der Arbeit. ' +
        'Die Masche wurde im Uhrzeigersinn umschlungen.',
    );
  });

  it('is what the image is labelled by, with ids that can be made unique', () => {
    const model = modelOf(western, nextLoop(western));
    const svg = renderDiagram(model, en, light);
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-labelledby')).toBe('diagram-title diagram-desc');
    expect(svg.querySelector('#diagram-title')?.tagName).toBe('title');
    expect(svg.querySelector('#diagram-desc')?.tagName).toBe('desc');
    // Title and description come first, as assistive technology expects.
    expect([...svg.children].slice(0, 2).map((e) => e.tagName)).toEqual(['title', 'desc']);

    const second = renderDiagram(model, en, light, { idPrefix: 'compare-b' });
    expect(second.getAttribute('aria-labelledby')).toBe('compare-b-title compare-b-desc');
    expect(second.querySelector('#compare-b-title')).not.toBeNull();
  });

  it('describeDiagram leaves out what the model does not have', () => {
    const model = modelOf(western, lastLoop(western));
    expect(describeDiagram(model, (key) => key)).toBe(
      'diagram.desc.western diagram.desc.needle.right ' +
        'diagram.desc.workingYarn.front diagram.desc.wrap.ccw',
    );
    expect(describeDiagram({ ...model, workingYarn: null, wrapArrow: null }, (key) => key)).toBe(
      'diagram.desc.western diagram.desc.needle.right',
    );
  });
});

describe('text', () => {
  it('shows every label translated and leaves no key string in the picture', () => {
    for (const t of [en, de]) {
      const svg = renderDiagram(modelOf(western, lastLoop(western)), t, light);
      const texts = [...svg.querySelectorAll('text')];
      expect(texts.length).toBeGreaterThanOrEqual(6);
      for (const text of texts) {
        expect(text.textContent).toBe(t(text.getAttribute('data-key') as never));
        expect(text.textContent).not.toMatch(/^[a-z]+\.[a-zA-Z.]+$/);
      }
    }
  });

  it('asks only for keys listed in DIAGRAM_KEYS', () => {
    const asked = new Set<string>();
    const spy = (key: string) => {
      asked.add(key);
      return key;
    };
    for (const state of [western, eastern]) {
      renderDiagram(modelOf(state, nextLoop(state)), spy, light);
      renderDiagram(modelOf(state, lastLoop(state)), spy, light);
    }
    for (const key of asked) expect(DIAGRAM_KEYS).toContain(key);
    expect(asked.size).toBeGreaterThan(12);
  });

  it('the test dictionaries cover every key', () => {
    for (const dictionary of [EN, DE]) {
      expect(Object.keys(dictionary).sort()).toEqual([...DIAGRAM_KEYS].sort());
    }
  });
});

describe('drawing', () => {
  it('is to scale: the view box is the model, yarn strokes are one yarn diameter wide', () => {
    const model = modelOf(western, nextLoop(western));
    const svg = renderDiagram(model, en, light);
    expect(svg.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(svg.getAttribute('viewBox')).toBe(model.viewBox.join(' '));
    for (const name of ['arc', 'leadingLeg', 'trailingLeg', 'workingYarn']) {
      const casing = svg.querySelector(`.diagram__${name} path`);
      expect(casing?.getAttribute('stroke-width'), name).toBe(String(DEFAULT_PARAMS.yarnDiameter));
    }
    const needle = svg.querySelector('.diagram__needle');
    expect(needle?.getAttribute('r')).toBe(String(DEFAULT_PARAMS.needleDiameter / 2));
    expect(needle?.getAttribute('cx')).toBe('0');
  });

  it('tells the legs apart without colour: solid with a disc, dashed with a ring', () => {
    const svg = renderDiagram(modelOf(western, nextLoop(western)), en, light);
    const dashed = (name: string) =>
      svg.querySelectorAll(`.diagram__${name} path[stroke-dasharray]`).length;
    expect(dashed('leadingLeg')).toBe(0);
    expect(dashed('trailingLeg')).toBe(1);
    const leadingLeg = svg.querySelector('.diagram__leg--leadingLeg');
    const trailingLeg = svg.querySelector('.diagram__leg--trailingLeg');
    expect(leadingLeg?.getAttribute('fill')).toBe(light.leadingLeg);
    expect(trailingLeg?.getAttribute('fill')).toBe(light.background);
    expect(trailingLeg?.getAttribute('stroke')).toBe(light.trailingLeg);
  });

  it('marks which side each leg is on, so the two mounts differ in the markup', () => {
    const w = renderDiagram(modelOf(western, nextLoop(western)), en, light);
    const e = renderDiagram(modelOf(eastern, nextLoop(eastern)), en, light);
    expect(w.querySelector('.diagram__leg--leadingLeg.diagram__leg--front')).not.toBeNull();
    expect(w.querySelector('.diagram__leg--trailingLeg.diagram__leg--back')).not.toBeNull();
    expect(e.querySelector('.diagram__leg--leadingLeg.diagram__leg--back')).not.toBeNull();
    expect(e.querySelector('.diagram__leg--trailingLeg.diagram__leg--front')).not.toBeNull();
    expect(w.getAttribute('class')).toBe('diagram diagram--western diagram--left');
    expect(e.getAttribute('class')).toBe('diagram diagram--eastern diagram--left');
    const cy = (svg: SVGSVGElement) =>
      Number(svg.querySelector('.diagram__leg--leadingLeg')?.getAttribute('cy'));
    expect(cy(w)).toBeGreaterThan(0);
    expect(cy(e)).toBeLessThan(0);
  });

  it('draws the far leg under the yarn over the needle and the near leg over it', () => {
    const order = (state: KnitState, loopId: LoopId) =>
      [...renderDiagram(modelOf(state, loopId), en, light).children]
        .map((e) => e.getAttribute('class') ?? '')
        .filter((c) => /__(arc|leadingLeg|trailingLeg)$/.test(c))
        .map((c) => c.replace('diagram__', ''));
    expect(order(western, nextLoop(western))).toEqual(['trailingLeg', 'arc', 'leadingLeg']);
    expect(order(western, lastLoop(western))).toEqual(['leadingLeg', 'arc', 'trailingLeg']);
  });

  it('draws the wrap arrow only when the model has one', () => {
    const withArrow = renderDiagram(modelOf(western, lastLoop(western)), en, light);
    expect(withArrow.querySelector('.diagram__wrap--ccw')?.children).toHaveLength(2);
    const without = renderDiagram(modelOf(western, nextLoop(western)), en, light);
    expect(without.querySelector('.diagram__wrap')).toBeNull();
  });

  it('draws no working yarn when the model has none', () => {
    const model = { ...modelOf(western, nextLoop(western)), workingYarn: null };
    expect(renderDiagram(model, en, light).querySelector('.diagram__workingYarn')).toBeNull();
  });

  it('takes every colour from the palette it is given', () => {
    for (const palette of [PALETTES.light, PALETTES.dark]) {
      const svg = renderDiagram(modelOf(western, lastLoop(western)), en, palette);
      const allowed = new Set<string>([...(Object.values(palette) as string[]), 'none']);
      const used = new Set<string>();
      for (const element of svg.querySelectorAll('*')) {
        for (const attribute of ['fill', 'stroke']) {
          const value = element.getAttribute(attribute);
          if (value !== null) used.add(value);
        }
      }
      for (const colour of used) expect(allowed).toContain(colour);
      for (const key of ['background', 'text', 'yarn', 'needle', 'workingYarn'] as const) {
        expect(used).toContain(palette[key]);
      }
      expect(used).toContain(palette.leadingLeg);
      expect(used).toContain(palette.trailingLeg);
    }
  });
});

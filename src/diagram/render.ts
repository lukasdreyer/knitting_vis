// DiagramModel → SVG DOM. The only part of src/diagram that touches the DOM.
//
// What tells the two legs apart does not rely on colour, so that the picture also works in
// greyscale and for colour-blind readers: the leading leg is a solid stroke that ends in a
// filled disc with a dark rim, the trailing leg is a dashed stroke that ends in an open ring.

import type { Palette } from '../palette';
import type { DiagramKey } from './i18n';
import type { DiagramLeg, DiagramModel } from './model';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface RenderOptions {
  /**
   * Prefix for the ids of `<title>` and `<desc>`; must differ between diagrams that are in
   * the same document at the same time. Default `diagram`.
   */
  readonly idPrefix?: string;
}

type Attributes = Readonly<Record<string, string | number>>;

function svg(name: string, attributes: Attributes, parent?: Element): SVGElement {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  parent?.appendChild(element);
  return element;
}

/** The sentences of `<desc>`: mount, needle, working yarn, wrap. */
export function describeDiagram(model: DiagramModel, t: (key: DiagramKey) => string): string {
  const keys: DiagramKey[] = [
    `diagram.desc.${model.mount}`,
    `diagram.desc.needle.${model.needleId}`,
  ];
  if (model.workingYarn) keys.push(`diagram.desc.workingYarn.${model.workingYarn.side}`);
  if (model.wrapArrow) keys.push(`diagram.desc.wrap.${model.wrapArrow.wrap}`);
  return keys.map(t).join(' ');
}

/**
 * Builds the SVG for a diagram model. `t` translates the keys of DIAGRAM_KEYS; `palette` is
 * one of PALETTES from src/palette. Needs a DOM (`document`).
 */
export function renderDiagram(
  model: DiagramModel,
  t: (key: DiagramKey) => string,
  palette: Palette,
  options: RenderOptions = {},
): SVGSVGElement {
  const prefix = options.idPrefix ?? 'diagram';
  const titleId = `${prefix}-title`;
  const descId = `${prefix}-desc`;
  const w = model.yarnWidth;
  const outline = 0.07 * w;

  const root = svg('svg', {
    xmlns: SVG_NS,
    viewBox: model.viewBox.join(' '),
    role: 'img',
    'aria-labelledby': `${titleId} ${descId}`,
    class: `diagram diagram--${model.mount} diagram--${model.needleId}`,
  }) as SVGSVGElement;
  svg('title', { id: titleId }, root).textContent = t(`diagram.title.${model.mount}`);
  svg('desc', { id: descId }, root).textContent = describeDiagram(model, t);

  const [x, y, width, height] = model.viewBox;
  svg(
    'rect',
    { class: 'diagram__background', x, y, width, height, fill: palette.background },
    root,
  );

  /** A piece of yarn: a dark casing under a coloured stroke of the true yarn width. */
  const yarn = (name: string, d: string, colour: string, dashColour?: string) => {
    const group = svg('g', { class: `diagram__${name}`, fill: 'none' }, root);
    const common = { d, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
    svg('path', { ...common, stroke: palette.text, 'stroke-width': w }, group);
    svg('path', { ...common, stroke: colour, 'stroke-width': w - 2 * outline }, group);
    if (dashColour !== undefined) {
      svg(
        'path',
        {
          d,
          stroke: dashColour,
          'stroke-width': w - 2 * outline,
          'stroke-dasharray': `${0.6 * w} ${0.5 * w}`,
        },
        group,
      );
    }
  };
  const legColour = (leg: DiagramLeg) =>
    leg.part === 'leadingLeg' ? palette.leadingLeg : palette.trailingLeg;
  const legPath = (leg: DiagramLeg) => {
    // Trailing leg: dashes of its colour on the background colour.
    if (leg.part === 'trailingLeg') yarn(leg.part, leg.d, palette.background, legColour(leg));
    else yarn(leg.part, leg.d, legColour(leg));
  };

  if (model.workingYarn) yarn('workingYarn', model.workingYarn.d, palette.workingYarn);
  // From the back to the front as the viewer sees it: far leg, yarn over the needle, near leg.
  const far = model.legs.find((leg) => !leg.near)!;
  const near = model.legs.find((leg) => leg.near)!;
  legPath(far);
  yarn('arc', model.arc.d, palette.yarn);
  legPath(near);
  svg(
    'circle',
    {
      class: 'diagram__needle',
      ...model.needle,
      fill: palette.needle,
      stroke: palette.text,
      'stroke-width': outline,
    },
    root,
  );

  // Cross-sections of the legs where they leave the needle.
  for (const leg of model.legs) {
    const leadingLeg = leg.part === 'leadingLeg';
    svg(
      'circle',
      {
        class: `diagram__leg diagram__leg--${leg.part} diagram__leg--${leg.side}`,
        cx: leg.cx,
        cy: leg.cy,
        r: leg.r - (leadingLeg ? 1.5 : 1) * outline,
        fill: leadingLeg ? legColour(leg) : palette.background,
        stroke: leadingLeg ? palette.text : legColour(leg),
        'stroke-width': (leadingLeg ? 3 : 2) * outline,
      },
      root,
    );
    if (leadingLeg) {
      svg('circle', { cx: leg.cx, cy: leg.cy, r: 0.18 * w, fill: palette.text }, root);
    }
  }

  if (model.wrapArrow) {
    const group = svg('g', { class: `diagram__wrap diagram__wrap--${model.wrapArrow.wrap}` }, root);
    svg(
      'path',
      {
        d: model.wrapArrow.d,
        fill: 'none',
        stroke: palette.text,
        'stroke-width': 0.2 * model.unit,
        'stroke-linecap': 'round',
      },
      group,
    );
    svg('path', { d: model.wrapArrow.head, fill: palette.text }, group);
  }

  const text = svg(
    'g',
    {
      class: 'diagram__labels',
      fill: palette.text,
      'font-size': model.fontSize,
      'font-family': 'system-ui, sans-serif',
    },
    root,
  );
  for (const label of model.labels) {
    svg(
      'text',
      { x: label.x, y: label.y, 'text-anchor': label.anchor, 'data-key': label.key },
      text,
    ).textContent = t(label.key);
  }
  return root;
}

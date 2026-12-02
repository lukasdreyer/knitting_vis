// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

import { buildDiagramModel, renderDiagram } from '../../../src/diagram';
import { DEFAULT_PARAMS, buildScene } from '../../../src/geometry';
import { PALETTES } from '../../../src/palette';
import { lastLoop, midRow, nextLoop } from '../../support/diagramCases';
import { EN, translator } from '../../support/diagramText';

// Freezes the serialized SVG of the two mounts at default parameters, on each needle
// (docs/plans/05-diagram.md, DOM test). The files are complete SVG documents: open them in a
// browser to look at them. They change with every change of the geometry of live loops; see
// the golden-file rules in docs/plans/07-testing.md before running `npm run test:golden:update`.
const CASES = {
  'western-left': { state: midRow('western'), pick: nextLoop },
  'eastern-left': { state: midRow('eastern'), pick: nextLoop },
  'western-right': { state: midRow('western'), pick: lastLoop },
  'eastern-right': { state: midRow('eastern'), pick: lastLoop },
} as const;

/** One element per line, so that diffs of the golden files are readable. */
function serialize(svg: SVGSVGElement): string {
  return `${svg.outerHTML.replaceAll('><', '>\n<')}\n`;
}

describe('diagram golden files', () => {
  for (const [name, { state, pick }] of Object.entries(CASES)) {
    it(`${name} matches its golden file`, async () => {
      const scene = buildScene(state, DEFAULT_PARAMS);
      const model = buildDiagramModel(scene, state, pick(state));
      const svg = renderDiagram(model, translator(EN), PALETTES.light);
      await expect(serialize(svg)).toMatchFileSnapshot(`./${name}.svg`);
    });
  }
});

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { STYLES } from '../core';
import type { Style } from '../core';
import { createDerived } from './derived';
import { describePosition, describeStatus, describeSummary } from './describe';
import { translate } from './i18n';
import type { Translate } from './i18n';
import { DEFAULT_STATE, maxSteps } from './state';
import type { AppState } from './state';
import { appState } from './testing/appArbitraries';

const en: Translate = (key, values) => translate('en', key, values);
const de: Translate = (key, values) => translate('de', key, values);

function status(change: Partial<AppState>, style: Style = STYLES.western, t: Translate = en) {
  const state: AppState = {
    ...DEFAULT_STATE,
    panels: [{ style, castOnMount: 'western' }],
    ...change,
  };
  return describeStatus(createDerived().panel(state, 0), state.panels[0], state, t);
}

/** Western knit, but the purl is wrapped clockwise and entered through the front. */
const EASTERN_PURL: Style = {
  id: 'custom',
  knit: { entry: 'front', wrap: 'ccw' },
  purl: { entry: 'front', wrap: 'cw' },
};

describe('describeStatus', () => {
  it('describes the cast-on before the first stitch', () => {
    expect(status({ stepIndex: 0 })).toEqual({
      main: 'Cast-on: 8 loops on the left needle, leading leg in front',
      old: null,
      next: 'Next loop (outlined): leading leg in front. It will be knitted through the front leg and stay open.',
    });
  });

  it('names row, stitch, kind, wrap and the mount of the new loop', () => {
    // Combination, third stitch of the purl row.
    const text = status({ stepIndex: 11 }, STYLES.combination);
    expect(text.main).toBe('Row 2, stitch 3: purl, wrap clockwise → new loop: leading leg behind');
    expect(text.old).toBe(
      'The needle went through the front leg of the old loop, its leading leg: the old loop stays open.',
    );
  });

  it('counts the last stitch of a row as that row', () => {
    expect(status({ stepIndex: 16 }).main).toMatch(/^Row 2, stitch 8: purl/);
    expect(status({ stepIndex: 17 }).main).toMatch(/^Row 3, stitch 1: knit/);
  });

  it('says round instead of row in the round', () => {
    expect(status({ stepIndex: 9, mode: 'round' }).main).toMatch(/^Round 2, stitch 1: knit/);
  });

  it('says that the old loop is twisted, and announces the next twist', () => {
    // Row 3 knits through the front of loops that the purl row wrapped clockwise.
    const text = status({ stepIndex: 17 }, EASTERN_PURL);
    expect(text.old).toBe(
      'The needle went through the front leg of the old loop, its trailing leg: the old loop is twisted.',
    );
    expect(text.next).toBe(
      'Next loop (outlined): leading leg behind. It will be knitted through the front leg and twist.',
    );
  });

  it('a style that reads the mount enters through the back when the leading leg is behind', () => {
    const text = status({ stepIndex: 17 }, STYLES.combination);
    expect(text.old).toMatch(/through the back leg of the old loop, its leading leg/);
    expect(text.next).toMatch(
      /leading leg behind. It will be knitted through the back leg and stay open/,
    );
  });

  it('says so when the demonstration is over', () => {
    expect(status({ stepIndex: maxSteps(8) }).next).toBe(
      'That is as far as this demonstration goes.',
    );
  });

  it('speaks German', () => {
    const text = status({ stepIndex: 11 }, STYLES.combination, de);
    expect(text.main).toBe(
      'Reihe 2, Masche 3: links gestrickt, Faden im Uhrzeigersinn gewickelt → neue Masche: führendes Maschenbein hinter der Nadel',
    );
  });

  it('never leaves a placeholder or a key in the text, whatever the state', () => {
    fc.assert(
      fc.property(appState(), (state) => {
        const derived = createDerived();
        state.panels.forEach((panel, index) => {
          const data = derived.panel(state, index);
          for (const t of [en, de]) {
            const text = describeStatus(data, panel, state, t);
            const all = [text.main, text.old ?? '', text.next, describeSummary(data.knit, t)];
            for (const line of all) expect(line).not.toMatch(/[{}]|\b[a-z]+\.[a-z]+\.[a-z]+/);
          }
        });
      }),
      { numRuns: 60 },
    );
  });
});

describe('describeSummary', () => {
  it('counts twisted loops among the worked ones and the mounts on the needles', () => {
    const state: AppState = {
      ...DEFAULT_STATE,
      panels: [{ style: EASTERN_PURL, castOnMount: 'western' }],
      stepIndex: 19,
    };
    const { knit } = createDerived().panel(state, 0);
    // Row 3 has worked three of the clockwise-wrapped loops of row 2 through the front.
    expect(describeSummary(knit, en)).toBe(
      'Twisted: 3 of 19 worked loops · On the needles: 3 with the leading leg in front, 5 behind',
    );
  });
});

describe('describePosition', () => {
  it('names row and stitch of the stitch made last', () => {
    const at = (stepIndex: number, mode: AppState['mode'] = 'flat') =>
      describePosition({ stepIndex, stitches: 8, mode }, en);
    expect(at(0)).toBe('Cast-on, nothing knitted yet');
    expect(at(1)).toBe('Row 1, stitch 1 of 8');
    expect(at(8)).toBe('Row 1, stitch 8 of 8');
    expect(at(19)).toBe('Row 3, stitch 3 of 8');
    expect(at(19, 'round')).toBe('Round 3, stitch 3 of 8');
  });
});

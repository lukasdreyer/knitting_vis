// The lessons: guided scenarios, each step a preset state and a few sentences.
//
// Knitting facts come from docs/domain/knitting-model.md. Every statement of fact in a step's
// text (src/app/i18n, keys `lesson.<id>.…`) has a claim in the step's `expect`, and
// lessons.test.ts checks the claims against the knitting model and the yarn scene. When a
// text is changed, change its claims with it.
//
// This file must not import ../state at run time: ../state validates lesson positions with
// the list below.

import { COMBINATION_FRONT_PURL, EASTERN_PURL_WESTERN_KNIT, STYLES } from '../../core';
import type { Style } from '../../core';
import type { PanelConfig } from '../state';
import type { Lesson, LessonPatch } from './types';

/** The app knows a style that is not built in only under the id `custom`. */
const custom = (style: Style): Style => ({ id: 'custom', knit: style.knit, purl: style.purl });

const WESTERN: PanelConfig = { style: STYLES.western, castOnMount: 'western' };
/** Eastern knitting on a cast-on with the mount the style itself produces. */
const EASTERN: PanelConfig = { style: STYLES.eastern, castOnMount: 'eastern' };
const COMBINATION: PanelConfig = { style: STYLES.combination, castOnMount: 'western' };
/** Purls with a clockwise wrap, knits through the front leg. */
const CW_PURL_FRONT_KNIT: PanelConfig = {
  style: custom(EASTERN_PURL_WESTERN_KNIT),
  castOnMount: 'western',
};
/** Wraps like Combination, knits through the leading leg, always purls through the front leg. */
const FRONT_PURL: PanelConfig = { style: custom(COMBINATION_FRONT_PURL), castOnMount: 'western' };

const STITCHES = 8;
/** Stitches worked after `rows` complete rows and `more` stitches of the next one. */
const at = (rows: number, more = 0): number => rows * STITCHES + more;

const castOn: LessonPatch = { panels: [WESTERN], stitches: 6, stepIndex: 0 };
const twoPurls: LessonPatch = {
  panels: [WESTERN, CW_PURL_FRONT_KNIT],
  view: { highlight: 'mount' },
};
const twisting: LessonPatch = { panels: [CW_PURL_FRONT_KNIT], view: { highlight: 'twist' } };
const inTheRound: LessonPatch = { mode: 'round', stepIndex: at(4, 3) };
const swatch: LessonPatch = { panels: [WESTERN], stepIndex: at(2, 3), view: { highlight: 'row' } };

export const LESSONS: readonly Lesson[] = [
  {
    id: 'mount',
    titleKey: 'lesson.mount.title',
    steps: [
      {
        textKey: 'lesson.mount.s1',
        state: castOn,
        focus: 'view',
        expect: { panels: [{ mountsOnNeedles: 'western' }] },
      },
      {
        textKey: 'lesson.mount.s2',
        state: { ...castOn, view: { camera: 'needleAxis' } },
        focus: 'diagram',
        expect: { panels: [{ mountsOnNeedles: 'western', next: { mount: 'western' } }] },
      },
      {
        textKey: 'lesson.mount.s3',
        state: { ...castOn, panels: [WESTERN, EASTERN], view: { camera: 'needleAxis' } },
        focus: 'diagram',
        expect: {
          panels: [
            { mountsOnNeedles: 'western', next: { mount: 'western' } },
            { mountsOnNeedles: 'eastern', next: { mount: 'eastern' } },
          ],
        },
      },
    ],
  },
  {
    id: 'wrap',
    titleKey: 'lesson.wrap.title',
    steps: [
      {
        textKey: 'lesson.wrap.s1',
        state: { ...twoPurls, stepIndex: at(1) },
        expect: {
          panels: [
            {
              mountsOnNeedles: 'western',
              last: { kind: 'knit', wrap: 'ccw' },
              next: { kind: 'purl' },
            },
            {
              mountsOnNeedles: 'western',
              last: { kind: 'knit', wrap: 'ccw' },
              next: { kind: 'purl' },
            },
          ],
          sameFabric: true,
        },
      },
      {
        textKey: 'lesson.wrap.s2',
        state: { ...twoPurls, stepIndex: at(1, 1) },
        focus: 'view',
        expect: {
          panels: [
            { last: { kind: 'purl', entry: 'front', wrap: 'ccw', mount: 'western' } },
            { last: { kind: 'purl', entry: 'front', wrap: 'cw', mount: 'eastern' } },
          ],
        },
      },
      {
        textKey: 'lesson.wrap.s3',
        state: { ...twoPurls, stepIndex: at(2) },
        expect: {
          panels: [
            { twisted: 0, mountsOnNeedles: 'western' },
            { twisted: 0, mountsOnNeedles: 'eastern' },
          ],
          sameFabric: true,
        },
      },
    ],
  },
  {
    id: 'twist',
    titleKey: 'lesson.twist.title',
    steps: [
      {
        textKey: 'lesson.twist.s1',
        state: { ...twisting, stepIndex: at(2) },
        expect: {
          panels: [
            {
              last: { kind: 'purl', wrap: 'cw' },
              mountsOnNeedles: 'eastern',
              next: { kind: 'knit', entry: 'front', twists: true },
              twisted: 0,
            },
          ],
        },
      },
      {
        textKey: 'lesson.twist.s2',
        state: { ...twisting, stepIndex: at(2, 1) },
        focus: 'view',
        expect: {
          panels: [
            {
              last: { kind: 'knit', entry: 'front', twistedOld: true },
              twisted: 1,
              twistedInRow: { 2: 1 },
              next: { twists: true },
            },
          ],
        },
      },
      {
        textKey: 'lesson.twist.s3',
        state: { ...twisting, stepIndex: at(5) },
        expect: {
          panels: [
            {
              scenario: 'easternPurlWesternKnitFlatStockinette',
              twistedInRow: { 0: 'none', 1: 'none', 2: 'all', 3: 'none', 4: 'all' },
              mountInRow: { 0: 'western' },
            },
          ],
        },
      },
      {
        textKey: 'lesson.twist.s4',
        state: { ...twisting, panels: [FRONT_PURL], stepIndex: at(5) },
        focus: 'controls',
        expect: {
          panels: [
            {
              twisted: 0,
              mountInRow: { 1: 'western', 2: 'eastern', 3: 'western', 4: 'eastern' },
              entryInRow: { 3: 'back', 5: 'back' },
            },
          ],
        },
      },
    ],
  },
  {
    id: 'fabric',
    titleKey: 'lesson.fabric.title',
    steps: [
      {
        textKey: 'lesson.fabric.s1',
        state: { panels: [WESTERN, EASTERN], stepIndex: at(4, 3), view: { highlight: 'mount' } },
        expect: {
          panels: [
            {
              mountsOnNeedles: 'western',
              last: { kind: 'knit', entry: 'front', wrap: 'ccw' },
            },
            { mountsOnNeedles: 'eastern', last: { kind: 'knit', entry: 'back', wrap: 'cw' } },
          ],
        },
      },
      {
        textKey: 'lesson.fabric.s2',
        state: {
          panels: [WESTERN, EASTERN],
          stepIndex: at(4, 3),
          view: { highlight: 'twist', camera: 'front' },
        },
        focus: 'view',
        expect: { panels: [{ twisted: 0 }, { twisted: 0 }], sameFabric: true },
      },
      {
        textKey: 'lesson.fabric.s3',
        state: {
          panels: [WESTERN, COMBINATION],
          stepIndex: at(4, 3),
          view: { highlight: 'mount' },
        },
        expect: {
          panels: [
            { scenario: 'westernFlatStockinette', twisted: 0 },
            {
              scenario: 'combinationFlatStockinette',
              twisted: 0,
              mountByKind: { knit: 'western', purl: 'eastern' },
              mountInRow: { 1: 'western', 2: 'eastern', 3: 'western', 4: 'eastern' },
            },
          ],
          sameFabric: true,
        },
      },
    ],
  },
  {
    id: 'round',
    titleKey: 'lesson.round.title',
    steps: [
      {
        textKey: 'lesson.round.s1',
        state: { ...inTheRound, panels: [COMBINATION], view: { highlight: 'mount' } },
        expect: {
          panels: [
            {
              scenario: 'combinationRoundStockinette',
              onlyKind: 'knit',
              mountsOnNeedles: 'western',
              twisted: 0,
            },
          ],
        },
      },
      {
        textKey: 'lesson.round.s2',
        state: {
          ...inTheRound,
          panels: [COMBINATION],
          pattern: 'rib1x1',
          view: { highlight: 'mount' },
        },
        expect: {
          panels: [
            {
              mountsOnNeedles: 'alternating',
              mountByKind: { knit: 'western', purl: 'eastern' },
              twisted: 0,
            },
          ],
        },
      },
      {
        textKey: 'lesson.round.s3',
        state: {
          ...inTheRound,
          panels: [FRONT_PURL],
          pattern: 'rib1x1',
          view: { highlight: 'twist' },
        },
        expect: {
          panels: [
            {
              scenario: 'combinationFrontPurlRoundRib',
              mountByKind: { knit: 'western', purl: 'eastern' },
              twistedInRow: { 0: 'none', 1: 4, 2: 4, 3: 4 },
              twistedIffPurlOnPurl: true,
            },
          ],
        },
      },
      {
        textKey: 'lesson.round.s4',
        state: {
          ...inTheRound,
          panels: [FRONT_PURL],
          pattern: 'garter',
          view: { highlight: 'twist' },
        },
        expect: {
          panels: [
            {
              scenario: 'combinationFrontPurlRoundGarter',
              twisted: 0,
              mountInRow: { 1: 'western', 3: 'western' },
              twistedIffPurlOnPurl: true,
            },
          ],
        },
      },
    ],
  },
  {
    id: 'yarn',
    titleKey: 'lesson.yarn.title',
    steps: [
      {
        textKey: 'lesson.yarn.s1',
        state: swatch,
        expect: {
          params: { yarnDiameter: 0.9, needleDiameter: 4, tension: 0.5 },
          yarnWeight: 'dk',
        },
      },
      {
        textKey: 'lesson.yarn.s2',
        state: { ...swatch, params: { needleDiameter: 8 }, needleAuto: false },
        expect: {
          params: { yarnDiameter: 0.9, needleDiameter: 8, tension: 0.5 },
          size: { than: 0, width: 'larger', height: 'larger' },
        },
      },
      {
        textKey: 'lesson.yarn.s3',
        state: { ...swatch, params: { needleDiameter: 2.5 }, needleAuto: false },
        expect: {
          params: { yarnDiameter: 0.9, needleDiameter: 2.5, tension: 0.5 },
          warnings: ['clamped'],
          narrowestForYarn: true,
        },
      },
      {
        textKey: 'lesson.yarn.s4',
        state: { ...swatch, params: { tension: 0 } },
        focus: 'controls',
        expect: {
          params: { yarnDiameter: 0.9, needleDiameter: 4, tension: 0 },
          size: { than: 4, width: 'larger', height: 'larger', widthRatio: [1.19, 1.21] },
        },
      },
      {
        textKey: 'lesson.yarn.s5',
        state: { ...swatch, params: { tension: 1 } },
        focus: 'controls',
        expect: {
          params: { yarnDiameter: 0.9, needleDiameter: 4, tension: 1 },
          size: { than: 3, width: 'smaller', height: 'smaller', widthRatio: [0.82, 0.85] },
        },
      },
    ],
  },
];

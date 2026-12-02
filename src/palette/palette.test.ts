import { describe, expect, test } from 'vitest';

import {
  contrastRatio,
  difference,
  luminance,
  parseHex,
  simulate,
  toOklab,
  VISIONS,
} from './colourVision';
import { PALETTES } from './index';
import type { Palette, Theme } from './index';

type Key = keyof Palette;

/** WCAG 2 AAA for body text. */
const TEXT_CONTRAST = 7;
/** WCAG 2 success criterion 1.4.11 for graphical objects. */
const OBJECT_CONTRAST = 3;
/**
 * OKLab distances; 0.02 is about one just noticeable difference.
 * MEANING: pairs that are told apart by colour alone.
 * ANY: pairs that also differ in shape or place (the needle, the working yarn).
 */
const MEANING_DISTANCE = 0.1;
const ANY_DISTANCE = 0.05;

/** Everything that is drawn, as opposed to written. */
const DRAWN: readonly Key[] = [
  'yarn',
  'yarnAlt',
  'workingYarn',
  'needle',
  'leadingLeg',
  'trailingLeg',
  'western',
  'eastern',
  'twisted',
  'focus',
];
/** The same colour on purpose: Western mount is "leading leg in front". */
const ALIASES: readonly (readonly [Key, Key])[] = [
  ['leadingLeg', 'western'],
  ['trailingLeg', 'eastern'],
];
const ACCENTS: readonly Key[] = ['leadingLeg', 'trailingLeg', 'twisted', 'focus'];
const MEANING_PAIRS: readonly (readonly [Key, Key])[] = [
  ['western', 'eastern'],
  ['yarn', 'yarnAlt'],
  ...ACCENTS.map((accent) => ['yarn', accent] as const),
  ...ACCENTS.flatMap((a, i) => ACCENTS.slice(i + 1).map((b) => [a, b] as const)),
];
const isAlias = (a: Key, b: Key): boolean =>
  ALIASES.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
const DISTINCT_PAIRS = DRAWN.flatMap((a, i) =>
  DRAWN.slice(i + 1)
    .filter((b) => !isAlias(a, b))
    .map((b) => [a, b] as const),
);

const themes = Object.keys(PALETTES) as Theme[];

describe('colour measurements', () => {
  test('contrast ratio of black and white is 21, of a colour with itself 1', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 10);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 10);
    expect(contrastRatio('#336699', '#336699')).toBe(1);
  });

  test('parseHex converts sRGB to linear and rejects other notations', () => {
    expect(parseHex('#ffffff')).toEqual([1, 1, 1]);
    expect(parseHex('#000000')).toEqual([0, 0, 0]);
    // 0x80 / 255 = 0.50196 → 0.21586 linear; 0x0a is on the linear part of the curve.
    expect(parseHex('#800a00')[0]).toBeCloseTo(0.21586, 4);
    expect(parseHex('#800a00')[1]).toBeCloseTo(10 / 255 / 12.92, 10);
    expect(() => parseHex('#fff')).toThrow(/#rrggbb/);
    expect(() => parseHex('red')).toThrow(/#rrggbb/);
  });

  test('luminance uses the WCAG weights', () => {
    expect(luminance([1, 0, 0])).toBeCloseTo(0.2126, 10);
    expect(luminance([0, 1, 0])).toBeCloseTo(0.7152, 10);
    expect(luminance([0, 0, 1])).toBeCloseTo(0.0722, 10);
  });

  test('OKLab: white is L = 1 without chroma, black is the origin', () => {
    const white = toOklab([1, 1, 1]);
    expect(white[0]).toBeCloseTo(1, 3);
    expect(Math.hypot(white[1], white[2])).toBeLessThan(1e-3);
    expect(toOklab([0, 0, 0])).toEqual([0, 0, 0]);
    expect(difference('#000000', '#ffffff')).toBeCloseTo(1, 3);
  });

  test('simulated dichromats see greys unchanged and stay within the gamut', () => {
    for (const vision of VISIONS) {
      const grey = simulate([0.4, 0.4, 0.4], vision);
      for (const channel of grey) expect(channel).toBeCloseTo(0.4, 2);
      for (const channel of simulate([1, 0, 0], vision)) {
        expect(channel).toBeGreaterThanOrEqual(0);
        expect(channel).toBeLessThanOrEqual(1);
      }
    }
  });

  test('pure red and pure green, far apart for normal vision, are close for red-green deficiencies', () => {
    // Equal luminance, so that only the hue tells them apart.
    const red = '#d60000';
    const green = '#007100';
    expect(difference(red, green, 'normal')).toBeGreaterThan(0.25);
    expect(difference(red, green, 'deutan')).toBeLessThan(0.5 * difference(red, green, 'normal'));
    expect(difference(red, green, 'protan')).toBeLessThan(0.5 * difference(red, green, 'normal'));
  });
});

describe.each(themes)('palette %s', (theme) => {
  const palette = PALETTES[theme];

  test('every value is a #rrggbb colour', () => {
    for (const value of Object.values(palette)) expect(value).toMatch(/^#[0-9a-f]{6}$/);
  });

  test(`text has a contrast of at least ${TEXT_CONTRAST}:1 against the background`, () => {
    expect(contrastRatio(palette.text, palette.background)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });

  test.each(DRAWN)(
    `%s has a contrast of at least ${OBJECT_CONTRAST}:1 against the background`,
    (key) => {
      expect(contrastRatio(palette[key], palette.background)).toBeGreaterThanOrEqual(
        OBJECT_CONTRAST,
      );
    },
  );

  test.each(ALIASES)('%s and %s are the same colour', (a, b) => {
    expect(palette[a]).toBe(palette[b]);
  });

  describe.each(VISIONS)('seen with %s colour vision', (vision) => {
    test.each(MEANING_PAIRS)('%s and %s are clearly different', (a, b) => {
      expect(difference(palette[a], palette[b], vision)).toBeGreaterThanOrEqual(MEANING_DISTANCE);
    });

    test.each(DISTINCT_PAIRS)('%s and %s can be told apart', (a, b) => {
      expect(difference(palette[a], palette[b], vision)).toBeGreaterThanOrEqual(ANY_DISTANCE);
    });
  });
});

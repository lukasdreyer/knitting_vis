// Colour measurements for checking the palette: WCAG contrast, simulated colour-vision
// deficiencies and perceptual distance. Pure; used by the palette test.

export type Rgb = readonly [number, number, number];
export type Vision = 'normal' | 'protan' | 'deutan' | 'tritan';
export const VISIONS: readonly Vision[] = ['normal', 'protan', 'deutan', 'tritan'];

const toLinear = (c: number): number =>
  c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

/** `#rrggbb` to linear-sRGB components in 0 … 1. */
export function parseHex(hex: string): Rgb {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) throw new Error(`Not a #rrggbb colour: ${hex}`);
  const channel = (k: 1 | 2 | 3): number => toLinear(parseInt(match[k]!, 16) / 255);
  return [channel(1), channel(2), channel(3)];
}

/** WCAG 2 relative luminance of a linear colour. */
export const luminance = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** WCAG 2 contrast ratio, 1 (same) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(parseHex(a));
  const lb = luminance(parseHex(b));
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

type Matrix = readonly [Rgb, Rgb, Rgb];

// Complete dichromacy (severity 1.0) after Machado, Oliveira and Fernandes, "A
// physiologically-based model for simulation of color vision deficiency" (2009).
// The matrices act on linear RGB.
const SIMULATION: Record<Exclude<Vision, 'normal'>, Matrix> = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** How a linear colour appears with the given colour vision. */
export function simulate(c: Rgb, vision: Vision): Rgb {
  if (vision === 'normal') return c;
  const m = SIMULATION[vision];
  const row = (r: Rgb): number => clamp01(r[0] * c[0] + r[1] * c[1] + r[2] * c[2]);
  return [row(m[0]), row(m[1]), row(m[2])];
}

/** Linear sRGB to OKLab (Björn Ottosson, 2020). */
export function toOklab(c: Rgb): Rgb {
  const l = Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]);
  const m = Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]);
  const s = Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/**
 * Perceptual distance of two colours as seen with the given colour vision: Euclidean
 * distance in OKLab. About 0.02 is a just noticeable difference; black to white is 1.
 */
export function difference(a: string, b: string, vision: Vision = 'normal'): number {
  const la = toOklab(simulate(parseHex(a), vision));
  const lb = toOklab(simulate(parseHex(b), vision));
  return Math.hypot(la[0] - lb[0], la[1] - lb[1], la[2] - lb[2]);
}

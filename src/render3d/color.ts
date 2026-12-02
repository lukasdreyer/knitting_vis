// Colour helpers for mesh data. Pure.

import type { Rgb } from './types';

/** `#rrggbb` (sRGB) to linear-sRGB components in 0 … 1. */
export { parseHex as hexToLinear } from '../palette/colourVision';

/** `a` for `t = 0`, `b` for `t = 1`. */
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

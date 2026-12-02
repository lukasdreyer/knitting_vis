import { leadingSide } from './rules';
import type { Kind, Mount, StitchOp, Style } from './types';

export type StyleName = 'western' | 'eastern' | 'combination' | 'westernCrossed' | 'easternCrossed';

/** The built-in styles; the table "Knitting styles" in docs/domain/knitting-model.md. */
export const STYLES: Readonly<Record<StyleName, Style>> = {
  western: {
    id: 'western',
    knit: { entry: 'front', wrap: 'ccw' },
    purl: { entry: 'front', wrap: 'ccw' },
  },
  eastern: {
    id: 'eastern',
    knit: { entry: 'back', wrap: 'cw' },
    purl: { entry: 'back', wrap: 'cw' },
  },
  combination: {
    id: 'combination',
    knit: { entry: 'leading', wrap: 'ccw' },
    purl: { entry: 'leading', wrap: 'cw' },
  },
  westernCrossed: {
    id: 'westernCrossed',
    knit: { entry: 'back', wrap: 'ccw' },
    purl: { entry: 'back', wrap: 'ccw' },
  },
  easternCrossed: {
    id: 'easternCrossed',
    knit: { entry: 'front', wrap: 'cw' },
    purl: { entry: 'front', wrap: 'cw' },
  },
};

/** The concrete operation a knitter of `style` performs for `kind` on a loop mounted `incoming`. */
export function resolveOp(style: Style, kind: Kind, incoming: Mount): StitchOp {
  const half = style[kind];
  return {
    kind,
    entry: half.entry === 'leading' ? leadingSide(incoming) : half.entry,
    wrap: half.wrap,
  };
}

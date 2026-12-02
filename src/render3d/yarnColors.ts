// Which colour a stretch of yarn gets under each highlight mode. Pure.

import type { KnitState } from '../core/types';
import type { YarnScene, YarnSpan } from '../geometry';
import type { Palette } from '../palette';
import { hexToLinear, mix } from './color';
import type { Rgb, ViewOptions } from './types';

/** How far the jump between rounds is blended into the background. */
export const ROUND_JUMP_FADE = 0.65;

/** The palette of one theme as linear colours, converted once per mesh build. */
export interface YarnColors {
  readonly yarn: Rgb;
  readonly yarnAlt: Rgb;
  readonly leadingLeg: Rgb;
  readonly western: Rgb;
  readonly eastern: Rgb;
  readonly twisted: Rgb;
  readonly workingYarn: Rgb;
  readonly roundJump: Rgb;
}

export function yarnColors(palette: Palette): YarnColors {
  const yarn = hexToLinear(palette.yarn);
  return {
    yarn,
    yarnAlt: hexToLinear(palette.yarnAlt),
    leadingLeg: hexToLinear(palette.leadingLeg),
    western: hexToLinear(palette.western),
    eastern: hexToLinear(palette.eastern),
    twisted: hexToLinear(palette.twisted),
    workingYarn: hexToLinear(palette.workingYarn),
    roundJump: mix(yarn, hexToLinear(palette.background), ROUND_JUMP_FADE),
  };
}

const isLoopBody = (span: YarnSpan): boolean =>
  span.part === 'leadingLeg' || span.part === 'trailingLeg' || span.part === 'head';

/**
 * Colour of one span.
 * - The working yarn and the jump between rounds look the same in every mode.
 * - `leadingLeg`: leading legs in the accent colour.
 * - `mount`: legs and head of live loops by their mount.
 * - `twist`: legs and head of worked loops that are twisted.
 * - `row`: two neutrals alternating by row.
 * Everything else is the neutral yarn colour.
 */
export function spanColor(
  span: YarnSpan,
  scene: YarnScene,
  state: KnitState,
  highlight: ViewOptions['highlight'],
  colors: YarnColors,
): Rgb {
  if (span.part === 'working') return colors.workingYarn;
  if (span.part === 'roundJump') return colors.roundJump;
  const loop = span.loopId === null ? undefined : state.loops.get(span.loopId);
  if (!loop) return colors.yarn;
  switch (highlight) {
    case 'leadingLeg':
      return span.part === 'leadingLeg' ? colors.leadingLeg : colors.yarn;
    case 'mount': {
      const live = scene.loops.get(loop.id)?.onNeedle != null;
      if (!live || !isLoopBody(span)) return colors.yarn;
      return loop.mount === 'western' ? colors.western : colors.eastern;
    }
    case 'twist': {
      const twisted = loop.face !== null && loop.twist !== 'none';
      return twisted && isLoopBody(span) ? colors.twisted : colors.yarn;
    }
    case 'row':
      return loop.row % 2 === 1 ? colors.yarnAlt : colors.yarn;
    case 'none':
      return colors.yarn;
  }
}

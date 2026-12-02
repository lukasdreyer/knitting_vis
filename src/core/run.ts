import { KnitError } from './errors';
import { applyOp, nextLoop } from './state';
import { resolveOp } from './styles';
import type { KnitState, Pattern, Style } from './types';

/** Works one stitch: the pattern says knit or purl, the style says how. */
export function step(state: KnitState, style: Style, pattern: Pattern): KnitState {
  const kind = pattern(state.row, state.right.length, state.facing);
  return applyOp(state, resolveOp(style, kind, nextLoop(state).mount));
}

/** Works `steps` stitches. */
export function run(state: KnitState, style: Style, pattern: Pattern, steps: number): KnitState {
  if (!Number.isInteger(steps) || steps < 0) {
    throw new KnitError(
      'invalid-step-count',
      `steps must be a non-negative integer, got ${String(steps)}`,
    );
  }
  let current = state;
  for (let i = 0; i < steps; i += 1) {
    current = step(current, style, pattern);
  }
  return current;
}

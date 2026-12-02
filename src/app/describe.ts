// The words for what the knitting state shows: the status lines and the summary of a panel.
// Pure; every knitting fact comes from src/core (the rules are in the domain document).

import { leadingSide, nextLoop, resolveOp, summarize, twistFor } from '../core';
import type { KnitState, Loop } from '../core';
import type { PanelData } from './derived';
import type { Translate } from './i18n';
import { maxSteps } from './state';
import type { AppState, PanelConfig } from './state';

export interface StatusText {
  /** The stitch made last and the mount of the new loop (rule 1). */
  readonly main: string;
  /** What that stitch did to the loop it was worked into (rule 2); null at the cast-on. */
  readonly old: string | null;
  /** What will happen to the loop that is worked next; says so when there is no next stitch. */
  readonly next: string;
}

const side = (t: Translate, loop: Loop): string => t(`word.side.${leadingSide(loop.mount)}`);

function lastMade(knit: KnitState): Loop | undefined {
  const id = knit.yarnOrder.at(-1);
  const loop = id === undefined ? undefined : knit.loops.get(id);
  return loop?.madeBy ? loop : undefined;
}

export function describeStatus(
  data: PanelData,
  config: PanelConfig,
  state: Pick<AppState, 'mode' | 'stitches' | 'stepIndex'>,
  t: Translate,
): StatusText {
  const { knit } = data;
  const upcoming = nextLoop(knit);

  let main: string;
  let old: string | null = null;
  const made = lastMade(knit);
  if (made?.madeBy) {
    const op = made.madeBy;
    main = t(`status.made.${state.mode}`, {
      row: made.row,
      n: ((state.stepIndex - 1) % state.stitches) + 1,
      kind: t(`word.made.${op.kind}`),
      wrap: t(`word.wrap.${op.wrap}`),
      side: side(t, made),
    });
    const parent = made.parent === null ? undefined : knit.loops.get(made.parent);
    if (parent) {
      old = t(parent.twist === 'none' ? 'status.old.open' : 'status.old.twisted', {
        entry: t(`word.entry.${op.entry}`),
      });
    }
  } else {
    main = t('status.castOn', { count: state.stitches, side: side(t, upcoming) });
  }

  let next: string;
  if (state.stepIndex >= maxSteps(state.stitches)) {
    next = t('status.end');
  } else {
    const kind = data.pattern(knit.row, knit.right.length, knit.facing);
    const op = resolveOp(config.style, kind, upcoming.mount);
    const twists = twistFor(upcoming.mount, op.entry) !== 'none';
    next = t(twists ? 'status.next.twisted' : 'status.next.open', {
      side: side(t, upcoming),
      kind: t(`word.next.${kind}`),
      entry: t(`word.entry.${op.entry}`),
    });
  }
  return { main, old, next };
}

/** One line: how many worked loops are twisted, and the mounts of the loops on the needles. */
export function describeSummary(knit: KnitState, t: Translate): string {
  const { twisted, open } = summarize(knit);
  let western = 0;
  let eastern = 0;
  for (const id of [...knit.left, ...knit.right]) {
    if (knit.loops.get(id)?.mount === 'eastern') eastern += 1;
    else western += 1;
  }
  return [
    t('summary.twisted', { twisted, worked: twisted + open }),
    t('summary.live', { western, eastern }),
  ].join(' · ');
}

/** Where the stepper is: row and stitch of the stitch made last. */
export function describePosition(
  state: Pick<AppState, 'mode' | 'stitches' | 'stepIndex'>,
  t: Translate,
): string {
  if (state.stepIndex === 0) return t('stepper.position.castOn');
  return t(`stepper.position.${state.mode}`, {
    row: Math.floor((state.stepIndex - 1) / state.stitches) + 1,
    n: ((state.stepIndex - 1) % state.stitches) + 1,
    stitches: state.stitches,
  });
}

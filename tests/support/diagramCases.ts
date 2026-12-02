// States for the diagram tests, made by running src/core (so that loops carry `madeBy`), and
// measurements on a YarnScene that the diagram tests compare the diagram with. The
// measurements here deliberately do not share code with src/diagram.

import { PATTERNS, STYLES, createState, run } from '../../src/core';
import type { KnitState, LoopId, Mode, Mount, PatternName, StyleName, Wrap } from '../../src/core';
import type { YarnScene, YarnSpan } from '../../src/geometry';

export interface KnittedSpec {
  readonly style?: StyleName;
  readonly castOnMount?: Mount;
  readonly mode?: Mode;
  readonly pattern?: PatternName;
  readonly stitches?: number;
  /** Stitches worked after the cast-on. */
  readonly steps: number;
}

/** A state knitted by the core; by default flat stocking stitch over 6 stitches in Western style. */
export function knitted(spec: KnittedSpec): KnitState {
  const stitches = spec.stitches ?? 6;
  const mode = spec.mode ?? 'flat';
  const style = spec.style ?? 'western';
  return run(
    createState({ stitches, castOnMount: spec.castOnMount ?? 'western', mode }),
    STYLES[style],
    PATTERNS[spec.pattern ?? 'stockinette'](mode, stitches),
    spec.steps,
  );
}

/** Mid-row in row 2 (a purl row): three loops on each needle, the last one made by a purl. */
export const midRow = (style: 'western' | 'eastern'): KnitState =>
  knitted({ style, castOnMount: style, steps: 9 });

/** The loop that is worked next. */
export const nextLoop = (state: KnitState): LoopId => state.left[0]!;
/** The loop made last. */
export const lastLoop = (state: KnitState): LoopId => state.yarnOrder[state.yarnOrder.length - 1]!;
export const liveLoops = (state: KnitState): LoopId[] => [...state.left, ...state.right];

/** The legs and the head of a loop, in yarn order. */
function upperSpans(scene: YarnScene, loopId: LoopId): YarnSpan[] {
  return scene.yarn.spans.filter((span) => span.loopId === loopId && span.part !== 'sinker');
}

function needleOf(scene: YarnScene, loopId: LoopId) {
  const placement = scene.loops.get(loopId)!;
  return { placement, needle: scene.needles.find((n) => n.id === placement.onNeedle)! };
}

/**
 * Side of the needle axis on which the leading leg of a live loop runs near the needle: the
 * sign of the mean z offset of those points of the leg that lie on the needle.
 */
export function leadingLegSideInScene(scene: YarnScene, loopId: LoopId): 'front' | 'back' {
  const { placement, needle } = needleOf(scene, loopId);
  const spans = upperSpans(scene, loopId);
  const head = spans.find((span) => span.part === 'head')!;
  const leg = spans.find(
    (span) => span.part === 'leadingLeg' && (span.end === head.start || span.start === head.end),
  )!;
  const onNeedle = needle.diameter / 2 + scene.yarn.radius * 1.25;
  let sum = 0;
  let count = 0;
  for (let i = leg.start; i <= leg.end; i++) {
    const p = scene.yarn.points[i]!;
    const dy = p[1] - placement.center[1];
    const dz = p[2] - placement.center[2];
    if (Math.hypot(dy, dz) <= onNeedle) {
      sum += dz;
      count++;
    }
  }
  if (count === 0) throw new Error(`Leading leg of loop ${loopId} does not touch its needle.`);
  return sum > 0 ? 'front' : 'back';
}

/**
 * Sense in which the yarn goes round the needle when the loop is followed in yarn order, as
 * someone sees it who looks at the tip of the loop's needle, the tip pointing at them.
 * (Both needles are parallel to x; turning from +y towards +z is a rotation about +x, which
 * looks counter-clockwise when +x points at the viewer.)
 */
export function yarnSenseSeenFromTip(scene: YarnScene, loopId: LoopId): Wrap {
  const { placement, needle } = needleOf(scene, loopId);
  const spans = upperSpans(scene, loopId);
  const start = spans[0]!.start;
  const end = spans[spans.length - 1]!.end;
  let angle = 0;
  for (let i = start + 1; i <= end; i++) {
    const a = scene.yarn.points[i - 1]!;
    const b = scene.yarn.points[i]!;
    const ay = a[1] - placement.center[1];
    const az = a[2] - placement.center[2];
    const by = b[1] - placement.center[1];
    const bz = b[2] - placement.center[2];
    angle += Math.atan2(ay * bz - az * by, ay * by + az * bz);
  }
  return angle * needle.direction[0] > 0 ? 'ccw' : 'cw';
}

/** Whether the yarn runs through the loop towards the tip of its needle. */
export function yarnRunsTowardsTip(scene: YarnScene, loopId: LoopId): boolean {
  const { needle } = needleOf(scene, loopId);
  const spans = upperSpans(scene, loopId);
  const first = scene.yarn.points[spans[0]!.start]!;
  const last = scene.yarn.points[spans[spans.length - 1]!.end]!;
  return (last[0] - first[0]) * needle.direction[0] > 0;
}

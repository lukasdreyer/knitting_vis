// Checks what a lesson step claims (`LessonStep.expect`) against the knitting model and the
// yarn scene of the state the step shows. Used by lessons.test.ts, so that a lesson text
// cannot silently become untrue when the model changes. Not used by the running app.

import {
  PATTERNS,
  SCENARIOS,
  createState,
  nextLoop,
  resolveOp,
  run,
  summarize,
  twistFor,
} from '../../core';
import type { KnitState, Loop } from '../../core';
import { buildScene } from '../../geometry';
import type { YarnScene } from '../../geometry';
import { DEFAULT_STATE, SLIDER_RANGES, yarnWeightOf } from '../state';
import type { AppState, PanelConfig } from '../state';
import { stepState } from './position';
import type { Lesson, PanelClaims } from './types';

interface PanelFacts {
  readonly config: PanelConfig;
  readonly knit: KnitState;
  readonly scene: YarnScene;
}

function knitOf(state: AppState, config: PanelConfig): KnitState {
  const start = createState({
    stitches: state.stitches,
    castOnMount: config.castOnMount,
    mode: state.mode,
  });
  const pattern = PATTERNS[state.pattern](state.mode, state.stitches);
  return run(start, config.style, pattern, state.stepIndex);
}

const factsOf = (state: AppState): PanelFacts[] =>
  state.panels.map((config) => {
    const knit = knitOf(state, config);
    return { config, knit, scene: buildScene(knit, state.params) };
  });

const loopsOf = (knit: KnitState, ids: readonly number[]): Loop[] =>
  ids.map((id) => knit.loops.get(id)!);

const text = (value: unknown): string => JSON.stringify(value) ?? 'nothing';

/** Collects failed claims; `is` records one when `actual` is not `expected`. */
function collector(where: string): { failures: string[]; is: typeof is } {
  const failures: string[] = [];
  function is(what: string, actual: unknown, expected: unknown): void {
    if (text(actual) !== text(expected)) {
      failures.push(`${where}: ${what} is ${text(actual)}, claimed ${text(expected)}`);
    }
  }
  return { failures, is };
}

function mountsOnNeedles(knit: KnitState): string {
  const needles = [loopsOf(knit, knit.left), loopsOf(knit, knit.right)];
  const mounts = new Set(needles.flat().map((loop) => loop.mount));
  if (mounts.size === 1) return [...mounts][0]!;
  const alternating = needles.every((loops) =>
    loops.every((loop, index) => index === 0 || loop.mount !== loops[index - 1]!.mount),
  );
  return alternating ? 'alternating' : 'mixed';
}

/** Face and twist of every worked loop, by row and column. */
function fabricOf(knit: KnitState): string[] {
  return [...knit.loops.values()]
    .filter((loop) => loop.face !== null)
    .map(
      (loop) =>
        `${String(loop.row)},${String(loop.col)}: ${String(loop.face)}` +
        (loop.twist === 'none' ? '' : ' twisted'),
    )
    .toSorted();
}

function checkPanel(
  claims: PanelClaims,
  { config, knit }: PanelFacts,
  state: AppState,
  where: string,
): string[] {
  const { failures, is } = collector(where);
  const loops = [...knit.loops.values()];
  const made = loops.filter((loop) => loop.madeBy !== null);
  const rows = summarize(knit).byRow;

  if (claims.mountsOnNeedles) {
    is('the mount of the loops on the needles', mountsOnNeedles(knit), claims.mountsOnNeedles);
  }

  if (claims.next) {
    const upcoming = nextLoop(knit);
    const pattern = PATTERNS[state.pattern](state.mode, state.stitches);
    const kind = pattern(knit.row, knit.right.length, knit.facing);
    const op = resolveOp(config.style, kind, upcoming.mount);
    const actual = {
      mount: upcoming.mount,
      kind,
      entry: op.entry,
      twists: twistFor(upcoming.mount, op.entry) !== 'none',
    };
    for (const key of Object.keys(claims.next) as (keyof typeof actual)[]) {
      is(`next stitch, ${key}`, actual[key], claims.next[key]);
    }
  }

  if (claims.last) {
    const loop = knit.loops.get(knit.yarnOrder.at(-1)!);
    const parent = loop?.parent === null ? undefined : knit.loops.get(loop?.parent ?? -1);
    const actual = {
      ...loop?.madeBy,
      mount: loop?.madeBy ? loop.mount : undefined,
      twistedOld: parent ? parent.twist !== 'none' : undefined,
    };
    for (const key of Object.keys(claims.last) as (keyof typeof actual)[]) {
      is(`last stitch, ${key}`, actual[key], claims.last[key]);
    }
  }

  if (claims.twisted !== undefined) {
    is('the number of twisted loops', summarize(knit).twisted, claims.twisted);
  }

  for (const [row, claim] of Object.entries(claims.twistedInRow ?? {})) {
    const twisted = rows[Number(row)]?.twisted;
    const expected = claim === 'all' ? state.stitches : claim === 'none' ? 0 : claim;
    is(`twisted loops in row ${row}`, twisted, expected);
  }

  for (const [row, mount] of Object.entries(claims.mountInRow ?? {})) {
    const mounts = loops.filter((loop) => loop.row === Number(row)).map((loop) => loop.mount);
    is(`the mounts in row ${row}`, [...new Set(mounts)], [mount]);
  }

  for (const [row, entry] of Object.entries(claims.entryInRow ?? {})) {
    const entries = made.filter((loop) => loop.row === Number(row)).map((l) => l.madeBy!.entry);
    is(`the entries in row ${row}`, [...new Set(entries)], [entry]);
  }

  if (claims.onlyKind) {
    is(
      'the kinds of stitch made',
      [...new Set(made.map((l) => l.madeBy!.kind))],
      [claims.onlyKind],
    );
  }

  if (claims.mountByKind) {
    for (const kind of ['knit', 'purl'] as const) {
      const mounts = made.filter((loop) => loop.madeBy!.kind === kind).map((loop) => loop.mount);
      is(`the mounts of loops made by ${kind}`, [...new Set(mounts)], [claims.mountByKind[kind]]);
    }
  }

  if (claims.scenario) {
    const scenario = SCENARIOS[claims.scenario];
    const reference = run(
      createState(scenario.config),
      scenario.style,
      scenario.pattern,
      state.stepIndex,
    );
    is(
      `the loops of scenario ${scenario.name}`,
      [...knit.loops.values()],
      [...reference.loops.values()],
    );
    const wrong = loops.filter(
      (loop) => loop.face !== null && (loop.twist !== 'none') !== scenario.expectTwisted(loop),
    );
    is(
      `loops against the expectation of ${scenario.name}`,
      wrong.map((loop) => loop.id),
      [],
    );
  }

  if (claims.twistedIffPurlOnPurl) {
    const children = new Map(made.map((loop) => [loop.parent, loop]));
    const worked = loops.filter((loop) => children.has(loop.id));
    const wrong = worked.filter((loop) => {
      const purlOnPurl =
        loop.madeBy?.kind === 'purl' && children.get(loop.id)!.madeBy!.kind === 'purl';
      return (loop.twist !== 'none') !== purlOnPurl;
    });
    is(
      'loops twisted without purl on purl, or open with it',
      wrong.map((loop) => loop.id),
      [],
    );
    is('whether any loop has been worked', worked.length > 0, true);
  }

  return failures;
}

/** Stitch width and row height as drawn: between neighbouring loops, and between two rows. */
function sizeOf({ knit, scene }: PanelFacts): { width: number; height: number } {
  const centre = (id: number | null | undefined): readonly number[] =>
    scene.loops.get(id ?? -1)?.center ?? [NaN, NaN, NaN];
  const upper = [...knit.loops.values()].find((loop) => loop.row === 1);
  return {
    width: Math.abs(centre(knit.left[0])[0]! - centre(knit.left[1])[0]!),
    height: Math.abs(centre(upper?.id)[1]! - centre(upper?.parent)[1]!),
  };
}

const relation = (ratio: number): string =>
  ratio > 1.001 ? 'larger' : ratio < 0.999 ? 'smaller' : Number.isNaN(ratio) ? 'unknown' : 'equal';

/**
 * The claims of step `index` of `lesson` that do not hold, in words; empty when all hold.
 * A step without claims has none that fail.
 */
export function checkClaims(lesson: Lesson, index: number): string[] {
  const claims = lesson.steps[index]?.expect ?? {};
  const where = `${lesson.id}, step ${String(index + 1)}`;
  // From the lesson handed in, which need not be one of the app's.
  const stateOfStep = (step: number): AppState => stepState(lesson, step, DEFAULT_STATE);
  const shown = stateOfStep(index);
  const facts = factsOf(shown);
  const { failures, is } = collector(where);

  const panelClaims = claims.panels ?? [];
  if (claims.panels) is('the number of views', facts.length, panelClaims.length);
  panelClaims.forEach((panel, n) => {
    const fact = facts[n];
    if (fact) failures.push(...checkPanel(panel, fact, shown, `${where}, view ${String(n + 1)}`));
  });

  if (claims.sameFabric) {
    is('the number of views', facts.length, 2);
    is(
      'the fabric of view 2',
      fabricOf(facts[1]?.knit ?? facts[0]!.knit),
      fabricOf(facts[0]!.knit),
    );
  }

  facts.forEach(({ scene }, n) => {
    const codes = [...new Set(scene.warnings.map((warning) => warning.code))].toSorted();
    is(`the notes of view ${String(n + 1)}`, codes, [...(claims.warnings ?? [])].toSorted());
  });

  if (claims.params) is('yarn, needle and tension', shown.params, claims.params);

  if (claims.yarnWeight) {
    const weight = yarnWeightOf(shown.params.yarnDiameter);
    is('the yarn weight', weight?.name, claims.yarnWeight);
    is('the needle', shown.params.needleDiameter, weight?.needleDiameter);
  }

  if (claims.size) {
    const here = sizeOf(facts[0]!);
    const there = sizeOf(factsOf(stateOfStep(claims.size.than))[0]!);
    const { width, height, widthRatio } = claims.size;
    if (width) is('the stitch width', relation(here.width / there.width), width);
    if (height) is('the row height', relation(here.height / there.height), height);
    if (widthRatio) {
      const ratio = here.width / there.width;
      is(
        `the stitch width ratio ${ratio.toFixed(3)} within ${text(widthRatio)}`,
        ratio >= widthRatio[0] && ratio <= widthRatio[1],
        true,
      );
    }
  }

  if (claims.narrowestForYarn) {
    const thinnest = {
      ...shown,
      params: { ...shown.params, needleDiameter: SLIDER_RANGES.needleDiameter.min },
    };
    const ratio = sizeOf(facts[0]!).width / sizeOf(factsOf(thinnest)[0]!).width;
    is('the stitch width against that on the thinnest needle', relation(ratio), 'equal');
  }

  return failures;
}

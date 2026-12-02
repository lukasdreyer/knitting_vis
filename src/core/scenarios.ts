// The teaching scenarios of docs/domain/knitting-model.md ("Teaching scenarios that fall out
// of the rules") as ready-made (config, style, pattern, steps) tuples. Core tests, geometry
// goldens, visual tests and the lessons of the app refer to them by these names. Tests import
// them through tests/support/fixtures.ts.
import { PATTERNS } from './patterns';
import { STYLES } from './styles';
import type { Loop, Pattern, StateConfig, Style } from './types';

export interface Scenario {
  readonly name: ScenarioName;
  /** The statement of the domain document that this scenario demonstrates. */
  readonly claim: string;
  readonly config: StateConfig;
  readonly style: Style;
  readonly pattern: Pattern;
  /** Number of stitches to work: `ROWS` complete rows. */
  readonly steps: number;
  /** Whether a loop that has been worked is expected to be twisted. */
  readonly expectTwisted: (loop: Loop) => boolean;
}

export type ScenarioName =
  | 'westernFlatStockinette'
  | 'combinationFlatStockinette'
  | 'easternPurlWesternKnitFlatStockinette'
  | 'combinationRoundStockinette'
  | 'combinationFrontPurlRoundRib'
  | 'combinationFrontPurlRoundGarter';

export const SCENARIO_STITCHES = 8;
export const SCENARIO_ROWS = 6;

/** A Western knitter who picked up an Eastern (`cw`) purl but still knits through the front. */
export const EASTERN_PURL_WESTERN_KNIT: Style = {
  id: 'easternPurlWesternKnit',
  knit: { entry: 'front', wrap: 'ccw' },
  purl: { entry: 'front', wrap: 'cw' },
};

/** Combination knitting, but the purl always enters through the front instead of reading the mount. */
export const COMBINATION_FRONT_PURL: Style = {
  id: 'combinationFrontPurl',
  knit: { entry: 'leading', wrap: 'ccw' },
  purl: { entry: 'front', wrap: 'cw' },
};

const flat: StateConfig = { stitches: SCENARIO_STITCHES, castOnMount: 'western', mode: 'flat' };
const round: StateConfig = { ...flat, mode: 'round' };
const steps = SCENARIO_STITCHES * SCENARIO_ROWS;
const never = (): boolean => false;

export const SCENARIOS: Readonly<Record<ScenarioName, Scenario>> = {
  westernFlatStockinette: {
    name: 'westernFlatStockinette',
    claim: 'Western, flat stocking stitch: nothing twists.',
    config: flat,
    style: STYLES.western,
    pattern: PATTERNS.stockinette('flat', SCENARIO_STITCHES),
    steps,
    expectTwisted: never,
  },
  combinationFlatStockinette: {
    name: 'combinationFlatStockinette',
    claim: 'Combination, flat stocking stitch: nothing twists, mounts alternate by row.',
    config: flat,
    style: STYLES.combination,
    pattern: PATTERNS.stockinette('flat', SCENARIO_STITCHES),
    steps,
    expectTwisted: never,
  },
  easternPurlWesternKnitFlatStockinette: {
    name: 'easternPurlWesternKnitFlatStockinette',
    claim:
      'Purl with cw wrap, knit the next row through the front: the loops made by purl rows ' +
      'twist when the knit row works them; the loops made by knit rows stay open.',
    config: flat,
    style: EASTERN_PURL_WESTERN_KNIT,
    pattern: PATTERNS.stockinette('flat', SCENARIO_STITCHES),
    steps,
    // Flat stocking stitch purls the even rows.
    expectTwisted: (loop) => loop.row >= 2 && loop.row % 2 === 0,
  },
  combinationRoundStockinette: {
    name: 'combinationRoundStockinette',
    claim: 'Combination in the round, stocking stitch: only knit stitches occur, nothing twists.',
    config: round,
    style: STYLES.combination,
    pattern: PATTERNS.stockinette('round', SCENARIO_STITCHES),
    steps,
    expectTwisted: never,
  },
  combinationFrontPurlRoundRib: {
    name: 'combinationFrontPurlRoundRib',
    claim:
      'Combination in the round, 1x1 ribbing, fixed front purl entry: ' +
      'the loops in the purl columns twist (all but the foundation row).',
    config: round,
    style: COMBINATION_FRONT_PURL,
    pattern: PATTERNS.rib1x1('round', SCENARIO_STITCHES),
    steps,
    // The round starts at the highest column with a knit, so the purl columns are the even ones.
    expectTwisted: (loop) => loop.row >= 1 && loop.col % 2 === 0,
  },
  combinationFrontPurlRoundGarter: {
    name: 'combinationFrontPurlRoundGarter',
    claim:
      'Combination in the round, garter stitch, fixed front purl entry: nothing twists, ' +
      'because every purl round works loops made by a knit round.',
    config: round,
    style: COMBINATION_FRONT_PURL,
    pattern: PATTERNS.garter('round', SCENARIO_STITCHES),
    steps,
    expectTwisted: never,
  },
};

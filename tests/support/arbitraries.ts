// fast-check generators for the core knitting model. See docs/plans/07-testing.md.
// Generators for geometry things (PhysicalParams, hand-built states) live in geometry*.ts.
import fc from 'fast-check';
import { PATTERNS, STYLES, createState, run } from '../../src/core';
import type {
  Entry,
  Kind,
  KnitState,
  Mode,
  Mount,
  Pattern,
  PatternFactory,
  PatternName,
  StateConfig,
  StitchOp,
  Style,
  StyleHalf,
  StyleName,
  Wrap,
} from '../../src/core';

export const STYLE_NAMES = Object.keys(STYLES) as StyleName[];
export const PATTERN_NAMES = Object.keys(PATTERNS) as PatternName[];

export const mount = (): fc.Arbitrary<Mount> => fc.constantFrom('western', 'eastern');
export const wrap = (): fc.Arbitrary<Wrap> => fc.constantFrom('ccw', 'cw');
export const entry = (): fc.Arbitrary<Entry> => fc.constantFrom('front', 'back');
export const kind = (): fc.Arbitrary<Kind> => fc.constantFrom('knit', 'purl');
export const mode = (): fc.Arbitrary<Mode> => fc.constantFrom('flat', 'round');

export const stitchOp = (): fc.Arbitrary<StitchOp> =>
  fc.record({ kind: kind(), entry: entry(), wrap: wrap() });

export const styleHalf = (): fc.Arbitrary<StyleHalf> =>
  fc.record({
    entry: fc.constantFrom<StyleHalf['entry']>('front', 'back', 'leading'),
    wrap: wrap(),
  });

export const builtInStyle = (): fc.Arbitrary<Style> =>
  fc.constantFrom(...STYLE_NAMES).map((name) => STYLES[name]);

/** Any of the 36 possible styles, with the id "custom". */
export const customStyle = (): fc.Arbitrary<Style> =>
  fc.record({ id: fc.constant('custom'), knit: styleHalf(), purl: styleHalf() });

/** A style whose knit and purl both enter through the leading leg; wraps are random. */
export const leadingStyle = (): fc.Arbitrary<Style> =>
  fc.record({
    id: fc.constant('custom-leading'),
    knit: fc.record({ entry: fc.constant('leading' as const), wrap: wrap() }),
    purl: fc.record({ entry: fc.constant('leading' as const), wrap: wrap() }),
  });

export const style = (): fc.Arbitrary<Style> => fc.oneof(builtInStyle(), customStyle());

/** A pattern factory that prints as `label` in fast-check counter-examples. */
function labelled(label: string, factory: PatternFactory): PatternFactory {
  return Object.assign((m: Mode, stitches: number) => factory(m, stitches), {
    toString: () => label,
  });
}

export const builtInPatternFactory = (): fc.Arbitrary<PatternFactory> =>
  fc.constantFrom(...PATTERN_NAMES).map((name) => labelled(`PATTERNS.${name}`, PATTERNS[name]));

/**
 * A pattern that reads the kind from a random table, repeated in both directions.
 * It says which stitch to work, not which fabric to get, so it ignores mode and facing.
 */
export const tablePatternFactory = (): fc.Arbitrary<PatternFactory> =>
  fc
    .integer({ min: 1, max: 6 })
    .chain((width) =>
      fc.array(fc.array(kind(), { minLength: width, maxLength: width }), {
        minLength: 1,
        maxLength: 4,
      }),
    )
    .map((table) =>
      labelled(`table ${JSON.stringify(table)}`, () => (row, indexInRow) => {
        const cells = table[row % table.length] as Kind[];
        return cells[indexInRow % cells.length] as Kind;
      }),
    );

/** Built-in and random table patterns, as factories because built-ins need the stitch count. */
export const patternFactory = (): fc.Arbitrary<PatternFactory> =>
  fc.oneof(builtInPatternFactory(), tablePatternFactory());

export interface StateOptions {
  /** Largest stitch count to generate. Default 40. */
  readonly maxStitches?: number;
  /** Largest number of stitches to work. Default 4 rows' worth at `maxStitches`. */
  readonly maxSteps?: number;
}

export const stateConfig = (options: StateOptions = {}): fc.Arbitrary<StateConfig> =>
  fc.record({
    stitches: fc.integer({ min: 1, max: options.maxStitches ?? 40 }),
    castOnMount: mount(),
    mode: mode(),
  });

/** Everything needed to reproduce a state, and the state itself. */
export interface KnitCase {
  readonly config: StateConfig;
  readonly style: Style;
  readonly pattern: Pattern;
  readonly steps: number;
  readonly state: KnitState;
}

/** A state reached by running `core` with a random style and pattern, with its inputs. */
export const knitCase = (options: StateOptions = {}): fc.Arbitrary<KnitCase> =>
  fc
    .record({
      config: stateConfig(options),
      style: style(),
      factory: patternFactory(),
      steps: fc.nat({ max: options.maxSteps ?? (options.maxStitches ?? 40) * 4 }),
    })
    .map(({ config, style: knitStyle, factory, steps }) => {
      const pattern = factory(config.mode, config.stitches);
      const state = run(createState(config), knitStyle, pattern, steps);
      return { config, style: knitStyle, pattern, steps, state };
    });

/** A reachable state: a random style and pattern worked for a random number of stitches. */
export const knitState = (options: StateOptions = {}): fc.Arbitrary<KnitState> =>
  knitCase(options).map((c) => c.state);

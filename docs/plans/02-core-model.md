# Plan 02: Core knitting model (`src/core`)

## Goal

A pure, immutable state machine that knits: given a state and a stitch operation it returns the next state, with mounts, twists and faces following the three rules in [../domain/knitting-model.md](../domain/knitting-model.md). No geometry, no DOM, no dependencies.

## Public interface

The types and functions under `src/core` in [00-overview.md](00-overview.md#contracts-between-components), plus:

```ts
const STYLES: Record<'western' | 'eastern' | 'combination' | 'westernCrossed' | 'easternCrossed', Style>
const PATTERNS: Record<'stockinette' | 'garter' | 'rib1x1' | 'rib2x2' | 'seed', (mode: 'flat' | 'round', stitches: number) => Pattern>  // stitch count: WS rows are met from the other edge
leadingSide(mount: Mount): Entry                    // western → 'front', eastern → 'back'
twistFor(mount: Mount, entry: Entry): Twist         // rule 2 + chirality table
summarize(state: KnitState): { twisted: number; open: number; byRow: ... }  // for UI and tests
```

## Behaviour

- `createState`: foundation row of `stitches` loops, all with `castOnMount`, all on the left needle, `facing: 'RS'`, `row: 1`, working yarn in back.
- `applyOp(state, op)`:
  1. Take `left[0]` as the old loop. Throw a typed error if `left` is empty (cannot happen through `step`).
  2. Old loop: `twist = twistFor(old.mount, op.entry)`; `face` by rule 3 from `op.kind` and `state.facing`.
  3. New loop: `mount` by rule 1 from `op.wrap`; `parent = old.id`; `row = state.row`; `col` = the old loop's `col`; `madeBy = op`.
  4. `workingYarn` becomes `'back'` for knit, `'front'` for purl.
  5. Append to `right` and to `yarnOrder`.
  6. If `left` is now empty, end the row: in `flat` mode reverse `right` into `left` and flip `facing`; in `round` mode move `right` to `left` in the same order and keep `facing: 'RS'`. Increment `row`.
- `resolveOp`: replaces `entry: 'leading'` by `leadingSide(incoming)`.
- `step`: asks the pattern for the kind, resolves the op with the mount of `left[0]`, applies it.
- Patterns are defined so that the _fabric_ is the same in flat and round mode (stocking stitch flat = knit on RS, purl on WS; in the round = knit every stitch).
- Everything is immutable. Use structural sharing only if profiling says so; fabrics are at most a few hundred loops.

## Twist chirality

`twistFor` returns `'left'` or `'right'` from a two-entry table. The assignment is open question 1 in the domain document. Implement it in one clearly marked constant with a `// CONFIRM WITH SWATCH` comment and one table test, so that flipping it is a two-line change.

## Tests

Follow [07-testing.md](07-testing.md). Required at minimum:

**Table tests**

- Rule 1, rule 2 and rule 3 as full truth tables (2 wraps; 2 mounts × 2 entries; 2 kinds × 2 facings).
- Each built-in style × stocking stitch × flat, 6 rows × 8 stitches: expected mount per row and twisted count, as stated in the style table of the domain document.
- The four teaching scenarios from the domain document, each as a named test.

**Property tests** (random stitch counts 1–40, random modes, random sequences of arbitrary `StitchOp`s, random styles including random custom ones)

- Stitch count on the needles is constant: `left.length + right.length === stitches` after every op.
- Every loop except the foundation row has a parent in the previous row and the same `col`.
- `yarnOrder` contains every non-foundation loop exactly once; in flat mode `col` direction alternates per row, in round mode it does not.
- A new loop's mount depends only on the op's wrap.
- For any style whose halves both use `entry: 'leading'`, no loop is ever twisted, for any pattern and mode.
- For Western and for Eastern uncrossed, every live loop has the style's mount after the first row, for any pattern.
- `applyOp` does not mutate its input (deep-freeze the input in the test).
- `run(s, style, p, a + b)` equals `run(run(s, style, p, a), style, p, b)`.
- Flat and round mode produce the same `face` grid for every built-in pattern.

**Coverage:** 100 % lines and branches for `src/core`.

## Acceptance criteria

- All tests above exist and pass; coverage threshold met.
- `src/core` has zero imports outside itself.
- No knitting rule is implemented that is not in the domain document.

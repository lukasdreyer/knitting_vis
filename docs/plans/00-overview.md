# Plan overview

Read this first, then [../domain/knitting-model.md](../domain/knitting-model.md), then the plan you are implementing.

## Product in one paragraph

A static web app for teaching knitting. It shows needles, live loops and a few rows of fabric in 3D, and makes visible how the mount of a loop (leading leg in front of or behind the needle) follows from how the yarn was wrapped, and how mount plus entry decide whether a stitch twists. The user picks a knitting style and pattern, steps through stitch by stitch, compares two styles side by side, and changes yarn diameter, needle diameter and tension with sliders.

## Architecture

```
            ┌──────────────┐
 pattern ──▶│  core        │  pure TS. Knitting state machine: mounts, wraps, twist.
 style   ──▶│  src/core    │
            └──────┬───────┘
                   │ KnitState
                   ▼
            ┌──────────────┐
 physical ─▶│  geometry    │  pure TS. Yarn centre-line + needles in mm.
 params     │  src/geometry│
            └──────┬───────┘
                   │ YarnScene
          ┌────────┴─────────┐
          ▼                  ▼
   ┌─────────────┐    ┌──────────────┐
   │ render3d    │    │ diagram      │
   │ Three.js    │    │ SVG section  │
   └──────┬──────┘    └──────┬───────┘
          └────────┬─────────┘
                   ▼
            ┌──────────────┐
            │  app (UI)    │  store, controls, stepper, compare view, lessons, i18n
            └──────────────┘
```

Dependency rules, enforced by lint (plan 01):

- `core` imports nothing from the project.
- `geometry` imports only `core` types.
- `render3d` and `diagram` import `geometry` and `core` types. Only `render3d` may import `three`.
- `palette` (`src/palette`) is plain colour data shared by `render3d` and `diagram`. It imports nothing.
- `app` may import everything. Nothing imports `app`.
- `core` and `geometry` never touch `window`, `document` or `three`.

## Contracts between components

These signatures are the agreement that lets plans 02–06 proceed in parallel. Changing one means updating this file and every consumer in the same change.

```ts
// ── src/core ────────────────────────────────────────────────────────────
type Mount = 'western' | 'eastern';
type Wrap  = 'ccw' | 'cw';
type Entry = 'front' | 'back';
type Kind  = 'knit' | 'purl';
type Twist = 'none' | 'left' | 'right';
type LoopId = number;

interface StitchOp { kind: Kind; entry: Entry; wrap: Wrap }

interface Loop {
  id: LoopId;
  row: number;            // 0 = foundation row
  col: number;            // column in the fabric, counted on the RS, left to right
  mount: Mount;           // mount while live; kept after the loop is worked
  parent: LoopId | null;  // loop this one was pulled through
  twist: Twist;           // set when the loop is worked
  face: 'knit' | 'purl' | null; // RS appearance, set when worked
  madeBy: StitchOp | null;
}

interface KnitState {
  mode: 'flat' | 'round';
  loops: ReadonlyMap<LoopId, Loop>;
  left: readonly LoopId[];    // still to work, [0] is next to the tip
  right: readonly LoopId[];   // made this row, last is next to the tip
  yarnOrder: readonly LoopId[]; // loops in the order the yarn runs through them
  facing: 'RS' | 'WS';
  row: number;
  workingYarn: 'front' | 'back';
}

interface StyleHalf { entry: Entry | 'leading'; wrap: Wrap }
interface Style { id: string; knit: StyleHalf; purl: StyleHalf }
type Pattern = (row: number, indexInRow: number, facing: 'RS' | 'WS') => Kind;

createState(cfg: { stitches: number; castOnMount: Mount; mode: 'flat' | 'round' }): KnitState
resolveOp(style: Style, kind: Kind, incoming: Mount): StitchOp
applyOp(state: KnitState, op: StitchOp): KnitState        // pure; ends/turns row automatically
step(state: KnitState, style: Style, pattern: Pattern): KnitState
run(state: KnitState, style: Style, pattern: Pattern, steps: number): KnitState

// ── src/geometry ────────────────────────────────────────────────────────
type Vec3 = readonly [number, number, number];
interface PhysicalParams { yarnDiameter: number; needleDiameter: number; tension: number }

type YarnPart = 'leadingLeg' | 'trailingLeg' | 'head' | 'sinker' | 'working' | 'roundJump';
// leadingLeg = the leg on the knitter's right (+x) at the head, on both needles and in the fabric.
// start and end are inclusive indices into points; neighbouring spans share their boundary point.
interface YarnSpan { loopId: LoopId | null; part: YarnPart; start: number; end: number }

interface YarnScene {
  yarn: { points: readonly Vec3[]; radius: number; spans: readonly YarnSpan[] };
  // direction: unit vector from the blunt end to the tip; the needle occupies tip − s·direction, s ∈ [0, length].
  needles: readonly { id: 'left' | 'right'; tip: Vec3; direction: Vec3; diameter: number; length: number }[];
  loops: ReadonlyMap<LoopId, { center: Vec3; onNeedle: 'left' | 'right' | null }>;
  bounds: { min: Vec3; max: Vec3 };
  warnings: readonly { code: 'overlap' | 'clamped'; loopId?: LoopId }[];
}

buildScene(state: KnitState, params: PhysicalParams): YarnScene
measureMount(scene: YarnScene, loopId: LoopId): Mount   // measured from the curve, not copied from state
minClearance(scene: YarnScene): number                  // smallest centre-line distance between non-adjacent yarn
```

## Repository layout

```
src/core/       src/geometry/    src/render3d/    src/diagram/    src/app/
tests/golden/   e2e/             docs/            public/
```

Unit and property tests sit next to the code as `*.test.ts` and `*.property.test.ts`.

## Plans and order

| #   | Plan                                           | Depends on         | Can run in parallel with                                          |
| --- | ---------------------------------------------- | ------------------ | ----------------------------------------------------------------- |
| 01  | [Scaffold and tooling](01-scaffold-tooling.md) | –                  | –                                                                 |
| 02  | [Core knitting model](02-core-model.md)        | 01                 | 03 (against the contract, with hand-written `KnitState` fixtures) |
| 03  | [Yarn geometry](03-geometry.md)                | 01, contract of 02 | 02                                                                |
| 04  | [3D renderer](04-render3d.md)                  | 01, contract of 03 | 05                                                                |
| 05  | [Cross-section diagram](05-diagram.md)         | 01, contract of 03 | 04                                                                |
| 06  | [App and UI](06-ui-app.md)                     | 02–05              | –                                                                 |
| 07  | [Testing strategy](07-testing.md)              | applies to all     | –                                                                 |
| 08  | [Lessons](08-lessons.md)                       | 06                 | –                                                                 |
| 09  | [Later: animation and relaxation](09-later.md) | 08                 | –                                                                 |

Milestones: **M1** = 01 + 02 (knitting logic proven in tests, nothing to see). **M2** = 03 + 04 (a static 3D scene from a hard-coded state). **M3** = 05 + 06 (usable tool). **M4** = 08 (teachable tool, deployed).

## Rules for every implementing agent

- Implement one plan. Do not reach into another component beyond its contract; if the contract is insufficient, change it here first and say so in your report.
- [07-testing.md](07-testing.md) is part of every plan. A plan is done when its acceptance criteria hold and `npm run check` passes.
- Knitting facts come from [../domain/knitting-model.md](../domain/knitting-model.md). Do not encode a knitting rule from memory that the document does not state; add it to the document (or to its open questions) instead.
- No new runtime dependency without stating why in the report. Expected runtime dependencies in total: `three`.
- Report at the end: what was built, which acceptance criteria were verified and how, what was left open.

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Status

Plans 01–06 and 08 are done as of 2026-12-02: tooling, core knitting model, yarn geometry, 3D renderer, cross-section diagram, the app (controls, stepper, compare view, share links, German and English) and the six lessons (`src/app/lessons`, lesson links `#lesson=<id>&step=<n>`). The repository is `github.com/lukasdreyer/knitting_vis` (SHA-256 object format, MIT licence); every push to `main` runs CI and deploys to https://lukasdreyer.github.io/knitting_vis/. Commits use the GitHub noreply address set in the local git config. Next is plan 09 (later: animation and relaxation). Plans 04–06 and 08 differ from their plan text in places: plans 04, 05 and 08 end with an "As built" section, and for the app the code in `src/app/state.ts` and `src/app/url.ts` is the reference. Update this section as plans land.

The user, who is the knitting expert, reviewed and accepted the German vocabulary and the former open questions of the domain document on 2026-12-02 (see "Decisions accepted by the user" there). Still waiting on the user: review of the lesson texts in English and German (keys `lesson.*` and `lessons.*` in `src/app/i18n/`, listed in the "As built" section of plan 08). A lesson text may only state what its step's `expect` claims; `src/app/lessons/lessons.test.ts` checks the claims against the model, so change text and claim together.

Known geometry limits (see the plan 03 section "Known limits"): yarn diameter means the effective (compressed) diameter and the fabric gauge matches real knitting, but the stitch length is about 1.5 times too long and the fabric looks like chain mail because the yarn is a rigid tube; twisted loops whose face differs from their parent's always report `overlap`; the first loop sits close to the needle tip; and the golden files are not yet approved by a human. The 30 fps criterion of the renderer is unverified because this machine has no GPU.

Node is installed through nvm (`~/.nvm`, version from `.nvmrc`). If `node` is not on `PATH` in a non-interactive shell, run `source ~/.nvm/nvm.sh` first.

## What this is

A static web app for teaching knitting. It visualises in 3D how loops sit on the needles (leading leg in front of or behind the needle, called the _mount_), how that follows from the wrap direction used when the loop was made (notably different purl techniques), and when stitches end up twisted. Yarn diameter, needle diameter and tension are adjustable.

Stack: TypeScript (strict), Three.js, Vite, Vitest + fast-check, Playwright. No UI framework. Reasons are in [docs/tech-evaluation.md](docs/tech-evaluation.md).

## Read before working

1. [docs/domain/knitting-model.md](docs/domain/knitting-model.md): terms, coordinate system, and the three rules the whole model rests on. This is the source of truth for knitting facts. Do not encode a knitting rule from memory; if it is not in that document, add it there (or to its open questions) in the same change.
2. [docs/plans/00-overview.md](docs/plans/00-overview.md): architecture, the TypeScript contracts between components, plan order.
3. The component plan in [docs/plans/](docs/plans/) for the area you touch, and [docs/plans/07-testing.md](docs/plans/07-testing.md), which applies to every change.

## Architecture

One-way pipeline:

```
core (KnitState)  →  geometry (YarnScene)  →  render3d (Three.js)  ┐
                                           →  diagram (SVG)        ┴→  app (store, controls, stepper, lessons)
```

- `src/core`: pure, immutable knitting state machine. Knows mounts, wraps, entries, twist. No geometry.
- `src/geometry`: pure. Builds the yarn centre-line and needle placement in millimetres from a `KnitState` and physical parameters. Also contains _measurement_ functions (`measureMount`, `minClearance`, …) that work only from the generated curve. Tests compare these measurements against what `core` says, so the two layers check each other; never implement a measurement by reading the answer from `KnitState`.
- `src/render3d`: the only place that may import `three`. Split into a pure `buildMeshData` (tested in Node) and a thin WebGL shell.
- `src/diagram`: SVG cross-section along the needle axis, derived from the same `YarnScene` as the 3D view.
- `src/palette`: plain colour data shared by `render3d` and `diagram`, with a test for contrast and colour-vision deficiencies.
- `src/app`: single serialisable `AppState` store; `KnitState` and `YarnScene` are derived by recomputation, not stored. State is mirrored into the URL hash for sharing. All UI text goes through i18n (`de`, `en`).

Import rules (enforced by ESLint): `core` imports nothing; `geometry` imports only `core` types; `core` and `geometry` never touch DOM globals or `three`; nothing imports `app`.

The contract types in the overview plan are shared by all components. Changing one means updating the overview and all consumers in the same change.

## Commands

```
npm run dev                  # dev server
npm run build                # type-check + production build
npm run check                # typecheck + lint + format check + tests with coverage (the gate; no browser needed)
npm test                     # all Vitest tests once
npm run test:watch
npm run e2e                  # build + Playwright (needs `npx playwright install chromium` once)
E2E_PORT=4405 npm run e2e    # use a private port if another preview server may be running
npm run test:golden:update   # rewrite geometry golden files (deliberate geometry changes only)
npm run e2e:update           # rewrite screenshots (baselines must come from CI, not a local GPU)
```

Single tests:

```
npx vitest run src/core/applyOp.test.ts            # one file
npx vitest run src/core -t "combination"           # by test name
FC_SEED=12345 npx vitest run <file>                # reproduce a property-test failure
npx playwright test e2e/stepping.spec.ts -g "keyboard"
```

## Testing conventions

- Put each assertion at the lowest layer that can express it: knitting truths in `core`, shape truths on `YarnScene` numbers, pixels only for "still looks as approved".
- Property tests (`*.property.test.ts`) state an invariant in plain words in the test name. When one fails, add the shrunk counter-example as a named table test before fixing.
- Golden files and screenshot baselines are approved by a human looking at the result. Do not update them to make a test pass unless the task is an intended visual or geometry change, and say so in the report.
- Coverage thresholds are per directory (`core` 100 %); see the testing plan.

## Working from the plans

Each plan in `docs/plans/` is written to be handed to one subagent. An implementing agent implements one plan, stays within its component and the contracts, and ends with a report: what was built, which acceptance criteria were verified and how, what is left open. Plans 02/03 and 04/05 can run in parallel.

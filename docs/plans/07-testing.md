# Plan 07: Testing strategy

Applies to every plan. Component plans list _which_ tests; this plan says _how_, and adds the cross-component tests.

## Principle

Put each assertion at the lowest layer that can express it. Knitting truths are asserted in `core`. Shape truths are asserted on `YarnScene` numbers. Pixels are only asked "does it still look like it did when a human approved it?".

## Layers

| Layer             | Tool                   | Location                       | Runs in `npm run check` | What it proves                                  |
| ----------------- | ---------------------- | ------------------------------ | ----------------------- | ----------------------------------------------- |
| Unit / table      | Vitest                 | `src/**/*.test.ts`             | yes                     | Rules, helpers, edge cases                      |
| Property          | Vitest + fast-check    | `src/**/*.property.test.ts`    | yes                     | Invariants over the whole input space           |
| Golden            | Vitest file snapshots  | `tests/golden/**`              | yes                     | Geometry and SVG output did not drift unnoticed |
| Cross-component   | Vitest                 | `tests/integration/**`         | yes                     | Layers agree with each other                    |
| DOM               | Vitest + happy-dom     | `src/app/**`, `src/diagram/**` | yes                     | Controls and SVG without a browser              |
| End-to-end        | Playwright             | `e2e/*.spec.ts`                | no (`npm run e2e`, CI)  | Real user flows in a real browser               |
| Visual regression | Playwright screenshots | `e2e/visual/*.spec.ts`         | no (CI)                 | Rendering did not change unintentionally        |
| Accessibility     | Playwright + axe-core  | `e2e/a11y.spec.ts`             | no (CI)                 | No automatically detectable a11y violations     |

## Shared test support (`tests/support/`)

Built as part of plan 02/03, used everywhere:

- `arbitraries.ts`: fast-check generators for `Mount`, `StitchOp`, `Style` (built-in and random custom), `Pattern` (built-in and random lookup-table patterns), `PhysicalParams` within ranges, and `knitState()` which produces reachable states by running `core`. One additional `handBuiltState()` generator makes states _not_ via `core` (random mounts per loop) so geometry is also tested on states no built-in style reaches.
- `fixtures.ts`: the named teaching scenarios from the domain document as ready-made `(config, style, pattern, steps)` tuples. Core tests, geometry goldens, visual tests and lessons all use these same names. Since plan 08 the definitions are in `src/core/scenarios.ts` (the lessons need them at run time) and `fixtures.ts` re-exports them.
- `geometryAsserts.ts`: reusable checks (continuity, clearance, span tiling).

## Property-test rules

- Seed is printed on failure by fast-check; reproduce with `FC_SEED=<seed> npx vitest run <file>`. When a property fails, add the shrunk counter-example as a named table test before fixing.
- 200 runs locally, 1000 in CI (set in the Vitest setup file).
- Properties state invariants from the domain document or the plan, in the test name, in plain words ("a style that always works the leading leg never twists a stitch").

## Golden-file rules

- Golden files are approved by a human looking at the result (the `geometry:dump` projections or the running app), never by "the test produced this".
- Numbers are rounded (1e-4 mm) before writing so that harmless float noise does not cause diffs.
- Updating: `npm run test:golden:update`, then review the diff of the JSON _and_ attach before/after images to the change description. An agent may update golden files only when its task is a deliberate geometry change, and must say so in its report.

## Cross-component tests (`tests/integration/`)

1. **Model ↔ geometry:** for every fixture and for random states: `measureMount` equals `Loop.mount` for all live loops (also listed in plan 03; here it runs over the named fixtures as a readable table).
2. **3D ↔ diagram consistency:** for random states and every live loop, the side of the leading leg in `buildDiagramModel` equals the sign of the `z` offset of the leading-leg span in the `YarnScene` near the needle, and both equal `leadingSide(mount)`.
3. **Colour ↔ meaning:** with `highlight: 'leadingLeg'`, the set of accent-coloured vertices in `buildMeshData` projects to the same side of the needle as the diagram's leading leg.
4. **Whole pipeline smoke:** every built-in style × pattern × mode × three parameter sets (default, min, max corners) runs 5 rows without throwing and without warnings other than `overlap`/`clamped`.
5. **Scenario truth table:** for each teaching scenario, the expected twisted-row pattern stated in the domain document.

## End-to-end tests (`e2e/`)

Selectors by role and accessible name only. No test depends on pixel positions except the pick test.

- **Smoke:** app loads, canvas is non-blank, no console errors or warnings.
- **Stepping:** forward/back/first/last and keyboard; status line text follows; step index survives reload via URL.
- **Style change:** switching preset changes the status line and the diagram's `<desc>` for the same step.
- **Sliders:** changing each parameter changes the numeric read-out and the canvas (hash of pixels differs); extreme combination shows the warning note.
- **Compare:** second panel appears; linked cameras move together; unlinked do not.
- **Share link:** copy link, open in a new context, state is identical (compare decoded `AppState` and status lines).
- **Language:** switch to German and back; no untranslated key strings (`/^[a-z]+\.[a-zA-Z.]+$/`) visible.
- **Mobile:** the same smoke and stepping tests at 390×844 with touch.
- **Accessibility:** axe-core with zero violations on the default view, the compare view and with the controls sheet open on mobile.

## Visual regression rules

- CI only, Chromium with software WebGL, fixed viewport and device scale factor, animations disabled, fonts bundled.
- Screenshot the canvas element, not the page. Tolerance: `maxDiffPixelRatio` 0.01.
- Keep the set small (about 12 images): four camera presets × two fixtures for the renderer page, plus default / compare / mobile for the full app, in the light theme.
- Baselines are created in CI (or the same container image) and committed. Never commit baselines generated on a developer machine with a different GPU.
- A visual diff alone is a prompt to look, not proof of a bug: check the geometry tests first.

## Coverage thresholds (enforced in Vitest config)

| Directory                     | Lines | Branches |
| ----------------------------- | ----- | -------- |
| `src/core`                    | 100 % | 100 %    |
| `src/geometry`                | 95 %  | 90 %     |
| `src/diagram`                 | 95 %  | 90 %     |
| `src/render3d` (pure modules) | 90 %  | 85 %     |
| `src/app` (without `main.ts`) | 85 %  | 80 %     |

## Mutation testing (after M3)

Run StrykerJS on `src/core` and on `src/geometry/measure*.ts` as a one-off and then monthly or before releases, not in every CI run. Target: mutation score ≥ 90 % for `core`. Surviving mutants either get a test or a written reason.

## CI

`ci.yml` on every push and pull request: `npm ci` → `npm run check` → `npm run build` → `npm run e2e` (including visual and a11y). Playwright report and diff images uploaded as artefacts on failure. Deploy workflow runs only after CI passes on `main`.

## Definition of done for any change

1. `npm run check` passes locally.
2. New behaviour has a test at the lowest suitable layer; a fixed bug has a test that failed before the fix.
3. Golden or screenshot updates are intentional, reviewed and mentioned.
4. If a knitting rule changed, the domain document changed in the same commit.

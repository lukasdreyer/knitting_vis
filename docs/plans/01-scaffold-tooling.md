# Plan 01: Scaffold and tooling

## Goal

An empty but fully wired project: every command in the table below works, CI runs it, and the dependency rules from [00-overview.md](00-overview.md) are enforced by lint.

## Precondition

Node.js (current LTS) must be installed; it is not on the development machine as of 2026-12-02. Install without root (`nvm` or `fnm`). If it cannot be installed, stop and report.

## Steps

1. `git init`, `.gitignore` (node_modules, dist, coverage, playwright-report, test-results), `.nvmrc`, `.editorconfig`.
2. Vite project with TypeScript. `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `verbatimModuleSyntax`.
3. Create `src/{core,geometry,render3d,diagram,app}/index.ts` as empty barrels, plus `index.html` and `src/main.ts` that render a placeholder.
4. ESLint (flat config, typescript-eslint, type-aware) and Prettier. Add import restrictions that implement the dependency rules: use `no-restricted-imports` per directory override (or `eslint-plugin-boundaries`); `three` allowed only under `src/render3d`; `document`/`window` globals disallowed under `src/core` and `src/geometry` (`no-restricted-globals`).
5. Vitest: Node environment by default; `src/app`, `src/diagram` tests use `happy-dom` via per-file environment or `environmentMatchGlobs`. Coverage with v8; thresholds from [07-testing.md](07-testing.md) applied per directory.
6. fast-check as dev dependency. Set a global default in a Vitest setup file: fixed seed read from `FC_SEED` if present, `numRuns` 200 locally and 1000 when `CI` is set.
7. Playwright: Chromium only, `webServer` runs `vite preview` on a built bundle, fixed viewport 1280×800, `deviceScaleFactor: 1`, launch args for software WebGL (`--use-angle=swiftshader`, `--enable-unsafe-swiftshader`). Screenshot comparison tolerance configured once in `playwright.config.ts`.
8. GitHub Actions workflow `ci.yml`: install, `npm run check`, build, e2e; upload Playwright report on failure. A second workflow deploys `dist/` to GitHub Pages on pushes to `main` (Vite `base` configurable through an environment variable).
9. One trivial passing test of each type (unit, property, e2e) so that every command is proven to work.
10. Update the Commands section of `CLAUDE.md` if anything differs from the table.

## Commands to provide

| Command                           | Does                                                                                            |
| --------------------------------- | ----------------------------------------------------------------------------------------------- |
| `npm run dev`                     | Vite dev server                                                                                 |
| `npm run build`                   | Type-check and production build to `dist/`                                                      |
| `npm run typecheck`               | `tsc --noEmit`                                                                                  |
| `npm run lint` / `npm run format` | ESLint / Prettier write                                                                         |
| `npm test`                        | Vitest, one run, all unit + property + golden tests                                             |
| `npm run test:watch`              | Vitest watch mode                                                                               |
| `npm run test:coverage`           | Vitest with coverage and thresholds                                                             |
| `npm run test:golden:update`      | Re-write golden files (`vitest run -u` restricted to `tests/golden`)                            |
| `npm run e2e`                     | Build, then Playwright                                                                          |
| `npm run e2e:update`              | Re-write Playwright screenshots                                                                 |
| `npm run check`                   | typecheck + lint + format check + test:coverage (the pre-commit and CI gate; no browser needed) |

## Acceptance criteria

- Every command above exits 0 on a fresh clone after `npm ci` (e2e may be CI-only if the local machine cannot start Chromium; say so in the report).
- A deliberately added `import 'three'` in `src/geometry`, and an import of `src/app` from `src/core`, each fail `npm run lint`. Verify, then remove.
- `npm run check` runs in under 30 seconds on the empty project.
- Dependency versions are pinned by the lockfile; `package.json#engines` states the Node version.

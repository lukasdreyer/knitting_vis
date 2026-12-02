# Technology evaluation

## What the tool has to do

1. Show yarn as a 3D tube going around needles and through fabric, well enough that "leading leg in front" versus "leading leg behind" is obvious from any camera angle.
2. Re-generate that geometry instantly when yarn thickness, needle thickness or tension changes (sliders).
3. Be trivially shareable with friends who are not programmers, ideally on a phone, next to their knitting.
4. Be testable in depth: the knitting logic and the geometry must be checkable without a GPU or a browser.

## Options considered

| Option                                     | Sharing with friends                                             | 3D + interactivity                                                                                                          | Testability                                                                                                       | Iteration speed                                                         | Verdict                                                                      |
| ------------------------------------------ | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **TypeScript + Three.js (web app, Vite)**  | A link. Works on phones, nothing to install.                     | Three.js `TubeGeometry` along a curve is exactly the yarn primitive; orbit controls and touch come for free.                | Pure-TS logic runs under Vitest in Node; Playwright covers the browser incl. screenshots.                         | Hot reload in < 1 s.                                                    | **Chosen**                                                                   |
| Python + PyVista / vispy / matplotlib      | Friends need a Python install, or you only ship pictures/videos. | Good for static figures, clumsy for live sliders and step-through.                                                          | pytest + hypothesis is excellent.                                                                                 | Good.                                                                   | Rejected: fails requirement 3.                                               |
| Python in the browser (Pyodide / marimo)   | A link, but 10+ MB load and slow start on phones.                | 3D options are thin wrappers around JS anyway.                                                                              | Good.                                                                                                             | Medium.                                                                 | Rejected: pays the cost of both worlds.                                      |
| Rust + WebAssembly (Bevy / three-d / wgpu) | A link.                                                          | Capable, but no ready-made tube/curve/orbit tooling at Three.js level; UI widgets are harder.                               | Excellent for logic (proptest).                                                                                   | Slow compile cycle, harder for agents to get pixel-level results right. | Rejected: performance headroom is not needed (a few thousand curve samples). |
| Godot / Unity                              | Web export works but is heavy.                                   | Very capable.                                                                                                               | Weak for headless unit tests of logic; binary-ish project files are poor for agent-driven development and review. | Medium.                                                                 | Rejected.                                                                    |
| Blender + Python scripts                   | Renders only.                                                    | Best-looking stills.                                                                                                        | Poor.                                                                                                             | Slow.                                                                   | Rejected as the tool; possible later for poster images.                      |
| 2D only (SVG / D3)                         | A link.                                                          | Not enough alone: front/behind is a depth relation, and yarn thickness against needle thickness needs 3D to read correctly. | Excellent.                                                                                                        | Fast.                                                                   | Kept as a _secondary view_ (needle cross-section diagram), not the main one. |

## Decision

- **Language:** TypeScript, `strict` mode.
- **Rendering:** Three.js for the 3D view, plain SVG for the cross-section diagram.
- **Build/dev:** Vite. Output is a static site (deployable to GitHub Pages or any file host).
- **UI:** no framework. Plain TypeScript DOM modules on top of one small typed state store. The UI is roughly a dozen controls; a framework would add more surface than it removes. Revisit only if the UI grows beyond what [plans/06-ui-app.md](plans/06-ui-app.md) describes.
- **Tests:** Vitest (unit + golden files), fast-check (property-based), Playwright (end-to-end + visual regression).
- **Package manager:** npm.

The architecture keeps all knitting logic and all geometry in pure TypeScript with no Three.js or DOM imports. That is what makes the "extensive testing" requirement cheap: more than 90 % of the interesting behaviour is testable in Node in milliseconds.

## Environment notes (checked 2026-12-02 on the development machine)

- Node.js was not installed; plan 01 installed Node 26 LTS through nvm in the home directory. The version is pinned in `.nvmrc` and `package.json#engines`.
- Python 3.9 and Cargo 1.93 are present but not used.
- Playwright's Chromium runs on this machine without root (`npx playwright install chromium`), including software WebGL, so end-to-end tests work locally as well as in CI.

## Risks

| Risk                                                                                         | Mitigation                                                                                                                                                                                                              |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hand-built loop curves look wrong or self-intersect at extreme parameters                    | Geometry invariants are tested for the whole parameter range (clearance, continuity, winding); see [plans/03-geometry.md](plans/03-geometry.md). Out-of-range combinations produce a warning in the scene, not a crash. |
| "Tension" has no single physical definition                                                  | Defined once as slack in stitch length; see [domain/knitting-model.md](domain/knitting-model.md). No physics simulation in version 1.                                                                                   |
| Knitting conventions (clockwise/counter-clockwise, twist direction) are easy to get mirrored | One written convention plus a geometric, orientation-independent definition of mount. Items that need a real swatch to confirm are listed as open questions in the domain document.                                     |
| Visual regression tests are flaky across GPUs                                                | Screenshots only in CI with software rendering, fixed viewport and device scale, small pixel tolerance; all precise assertions live in geometry tests instead.                                                          |

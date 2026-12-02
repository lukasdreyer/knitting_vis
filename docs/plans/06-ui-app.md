# Plan 06: App and UI (`src/app`)

## Goal

The usable tool: controls, step-through, compare view, wiring of core → geometry → views. Works on a laptop and on a phone held next to someone's knitting.

## State

One store, one plain serialisable object:

```ts
interface PanelConfig {
  style: Style; // built-in id or custom halves
  castOnMount: Mount;
}
interface AppState {
  panels: [PanelConfig] | [PanelConfig, PanelConfig]; // one view or compare
  pattern: keyof typeof PATTERNS;
  mode: 'flat' | 'round';
  stitches: number; // 4–30
  stepIndex: number; // number of stitches worked so far
  params: PhysicalParams;
  view: ViewOptions & { camera: CameraPreset | 'free'; linkCameras: boolean };
  locale: 'de' | 'en';
}
```

- `createStore(initial)` with `get`, `set(patch)`, `subscribe(selector, cb)`. About 50 lines; no library.
- **Derived data, memoised:** `KnitState` per panel = `run(createState(...), style, pattern, stepIndex)`; `YarnScene` per panel = `buildScene(knitState, params)`. Stepping backwards recomputes from the start (cheap) rather than keeping an undo history.
- **URL:** the whole `AppState` except `locale` is encoded in the URL hash (compact, versioned: `#v1=...`) and restored on load, so a configuration can be sent to a friend as a link. Invalid or old hashes fall back to defaults without an error.
- `locale` defaults from `navigator.language` and is remembered in `localStorage`.

## Layout

- **Views (centre):** one or two panels, each with a 3D view, the cross-section diagram of the focus loop beside or below it, and a one-line status ("Row 3, purl, wrap clockwise → new loop: leading leg behind").
- **Stepper (below views):** first, back, forward, last; play/pause with speed; a row/stitch scrubber. Keyboard: arrow keys step, space plays.
- **Controls (side panel on desktop, bottom sheet on phone):**
  - Style per panel: preset dropdown; "custom" reveals four toggles (knit entry, knit wrap, purl entry, purl wrap), each labelled in knitter's words with the technical term as secondary text.
  - Pattern, flat/round, stitch count, cast-on mount.
  - Yarn diameter, needle diameter, tension sliders with numeric read-out in mm. Needle size also shows the nearest US size as secondary text.
  - Highlight mode, camera presets, link cameras, theme.
  - Compare toggle; "copy link" button.
- **Warnings:** `scene.warnings` shown as an unobtrusive note ("This yarn is too thick for this needle at this tension; loops are drawn overlapping").
- **Summary strip per panel:** count of twisted stitches so far, from `summarize`.

## Design rules

- All user-facing text through `t(key)` with `de.ts` and `en.ts` dictionaries of identical key sets (enforced by a type and a test). German knitting vocabulary to be reviewed by the user; mark uncertain terms in a comment.
- DOM modules are functions `mount(container, store) → dispose`. They read from the store and call `store.set`; they do not call each other.
- Slider input updates on `input` events and must feel immediate; throttle scene rebuilds to animation frames.
- Compare view with `linkCameras` mirrors camera state between the two renderers through `onCameraChange`/`setCameraState` (guard against feedback loops).
- Accessibility: every control has a label; full keyboard operation; focus visible; status line is an `aria-live="polite"` region; respects `prefers-reduced-motion` (no auto-play) and `prefers-color-scheme`.
- Responsive from 360 px width. Touch targets ≥ 44 px.

## Tests

- **Unit (Node):** store (set/subscribe/selector equality); URL encode/decode round trip as a property test over arbitrary valid `AppState`; decode of garbage and of truncated strings never throws and yields a valid state; derived-data memoisation (same inputs → same object; changing `params` does not recompute `KnitState`).
- **i18n:** key sets equal; no empty strings; every key referenced in code exists (scan source for `t('…')`).
- **DOM (happy-dom):** each control module: renders from state, user event produces the expected `store.set` patch, disposes cleanly. Renderer is replaced by a fake implementing the `Renderer` interface.
- **End-to-end (Playwright):** in plan 07.

Coverage: ≥ 85 % lines for `src/app` excluding `main.ts`.

## Acceptance criteria

- Tests pass.
- From a cold load, a user can: pick Combination, step through two rows, see the status line and diagram change mount on the purl row, switch on compare with Western, and copy a link that reproduces exactly this view in a new tab.
- Lighthouse accessibility score ≥ 95 on the built app (report the number).
- Bundle: initial JavaScript under 250 kB gzipped (Three.js imported by named imports so it tree-shakes).

# Plan 05: Cross-section diagram (`src/diagram`)

## Goal

A 2D SVG view that looks along the needle axis at one loop: the needle as a circle, the yarn as two leg cross-sections plus the arc over the needle, and the working yarn. This is the textbook picture of "leading leg in front or behind", generated from the same `YarnScene` as the 3D view so the two can never disagree, and drawn to scale so that yarn and needle thickness are comparable.

## Public interface

```ts
interface DiagramModel {
  needle: { cx: number; cy: number; r: number };
  arc: { d: string };                                   // SVG path of the yarn centre-line over the needle
  legs: { part: 'leadingLeg' | 'trailingLeg'; cx: number; cy: number; r: number; side: 'front' | 'back' }[];
  workingYarn: { d: string; side: 'front' | 'back' } | null;
  wrapArrow: { d: string; wrap: Wrap } | null;          // for the loop made last
  labels: { key: string; x: number; y: number }[];      // i18n keys, not text
  viewBox: [number, number, number, number];
}
buildDiagramModel(scene: YarnScene, state: KnitState, loopId: LoopId): DiagramModel   // pure
renderDiagram(model: DiagramModel, t: (key: string) => string): SVGSVGElement
```

## Design

- Project the loop's points onto the plane perpendicular to its needle's `direction`. In the picture, the knitter's front is at the bottom and "towards the needle tip" is towards the viewer; state this in a small legend ("you ↓").
- Leg positions and `side` are _measured_ from the projected points (which side of the needle centre the leg passes), not read from `Loop.mount`.
- Scale is true: one viewBox unit = 1 mm. Yarn stroke width = yarn diameter.
- The wrap arrow is shown for the most recently made loop and curves in the direction of `madeBy.wrap`.
- Colours and theme come from the same palette as plan 04 (import the palette module, not `three`; if the palette lives in `render3d`, move it to a shared place both may import and update the lint rules and overview).
- `renderDiagram` builds SVG DOM directly. Include `<title>` and `<desc>` with a sentence such as "Western mount: leading leg in front of the needle" for screen readers.

## Tests

- **Unit (Node, `buildDiagramModel`):** Western loop → leading leg `side: 'front'`; Eastern → `'back'`; needle radius = `d_n/2`; leg radius = `d_y/2`; legs do not overlap the needle circle; arc path stays at distance ≥ `(d_n + d_y)/2 − tol` from the needle centre; wrap arrow direction matches `wrap`.
- **Property:** for random states/params from the plan 03 generators and every live loop, `legs[leading].side` equals `leadingSide(state.loops.get(id).mount)`; all numbers finite; viewBox contains all shapes.
- **DOM (happy-dom, `renderDiagram`):** snapshot of the serialized SVG for the two mounts at default parameters; `<title>`/`<desc>` present and in the selected language.
- **Agreement with 3D:** covered in plan 07 (cross-view consistency test).

Coverage: ≥ 95 % lines.

## Acceptance criteria

- Tests pass; no import of `three`.
- A side-by-side of Western and Eastern diagrams is immediately distinguishable in greyscale (attach both SVGs to the report).

## As built (2026-12-02)

The source of truth for the interface is `src/diagram/index.ts`. Differences from the plan above that plan 06 must know:

- `renderDiagram(model, t, palette, { idPrefix })`: pass `PALETTES[theme]`; two diagrams on one page need different `idPrefix` values.
- `describeDiagram(model, t)` returns the `<desc>` sentence; `DIAGRAM_KEYS` lists the i18n keys the app must translate (English and German test dictionaries are in `tests/support/diagramText.ts`). Labels should stay under about 16 characters.
- `buildDiagramModel` throws `DiagramError` for a loop that is not on a needle.
- Orientation: the true view at the tip of the needle the loop sits on, rotated so the knitter is at the bottom. "Up" is therefore sideways, and the fabric hangs to the right for the left needle and to the left for the right needle. Whether to switch to "up is up" is an open design question for the user.
- The wrap arrow is shown only for the loop made last, and not at the start of a round (see the wrap entry in the domain document).
- The SVG golden files change whenever live-loop geometry or the palette changes; they are not approved by a human.

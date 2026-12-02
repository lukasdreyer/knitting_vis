# Plan 09: Later extensions (not scheduled)

Ideas that are deliberately out of version 1. Each needs its own plan before work starts. They are listed so that earlier plans do not block them by accident.

## Animated stitch formation

Show the motion: needle enters the loop (front or back), yarn is wrapped (`ccw` or `cw`), new loop is pulled through, old loop drops. This is the strongest teaching aid for wrap direction.

- Needs: `buildTransition(stateBefore, op, params, u: 0..1): YarnScene` in `src/geometry`, built from keyframes per phase (enter, wrap, pull, drop).
- What version 1 must keep true for this: `YarnScene` point count may change between scenes; the renderer must not assume a fixed topology; `applyOp` stays a single atomic step so that a transition is fully described by `(stateBefore, op)`.
- Testing: all plan 03 invariants hold at sampled `u`; `u = 0` and `u = 1` equal the static scenes; yarn length is continuous in `u`.

## Physical relaxation

Replace hand-tuned loop shapes in the fabric by a relaxation step (position-based dynamics on the centre-line with stretch, bend and contact constraints), so that tension and yarn stiffness behave physically and twisted stitches visibly bias the fabric.

- Fits as an optional post-process `relax(scene, material): YarnScene` after `buildScene`; all measurement functions and tests keep working unchanged.
- Run in a Web Worker; deterministic iteration count for testability.

## More stitches

Slipped stitches, yarn-over, k2tog/ssk (where mount matters a lot: ssk exists to re-mount stitches), left-handed/mirror knitting. Requires `Loop.parent` to become a list and `col` bookkeeping to handle changing stitch counts; the contract in the overview changes.

## Other

- Left-handed mode (mirror in `x`; mount definition by helix handedness already supports it).
- Export of stills (PNG/SVG) for handouts.
- Yarn appearance: plies, fuzz.

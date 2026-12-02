# Plan 08: Lessons (`src/app/lessons`)

## Goal

Turn the tool from a sandbox into something that teaches: a short sequence of guided scenarios, each a preset `AppState` plus a few sentences, that a friend can click through in five minutes.

## Design

```ts
interface Lesson {
  id: string;
  titleKey: string;
  steps: { textKey: string; state: Partial<AppState>; focus?: 'view' | 'diagram' | 'controls' }[];
}
const LESSONS: Lesson[];
```

- A lesson step applies its `state` patch to the store and shows its text in a card. "Next"/"Back" move between steps; the user can leave the lesson at any point and keep the current state as a sandbox.
- Lessons are data only. They reuse the named fixtures from `tests/support/fixtures.ts` (move the fixture definitions to `src/` where both tests and lessons can import them).
- Each lesson has its own URL (`#lesson=<id>&step=<n>`), so a single step can be linked.

## Initial lessons

Text is drafted in English and German by the implementing agent and marked for review by the user, who is the subject expert.

1. **What is a mount?** One loop, Western versus Eastern, diagram and 3D side by side; needle-axis camera.
2. **The wrap decides the next row.** Same purl stitch, wrapped `ccw` versus `cw`, compare view; step forward to see the mounts on the needle after the row.
3. **Why did my stitches twist?** Eastern purl + front-entry knit: step through the knit row and watch the twists appear; then switch the knit entry to "leading leg" and watch them disappear.
4. **Three ways to get the same fabric.** Western, Eastern uncrossed, Combination in compare view: different mounts on the needle, same fabric below.
5. **In the round.** Combination style, stocking stitch versus ribbing in round mode.
6. **Yarn, needle, tension.** Same stitches, sliders moved to extremes; what "too thick for this needle" looks like.

## Tests

- **Unit:** every lesson step's patch yields a valid `AppState` (same validator as URL decoding); all text keys exist in both languages; lesson ids unique.
- **Claims are checked:** each lesson step may carry an optional `expect` (for example `{ twistedInRow: { 3: 'all' } }` or `{ mountsOnNeedle: 'eastern' }`), evaluated against the `KnitState` in a unit test. Every statement of fact in the lesson text should have such an `expect`, so that lesson text cannot silently become untrue when the model changes.
- **End-to-end:** click through every lesson from first to last step without console errors; deep link to a middle step restores it.

## Acceptance criteria

- Tests pass.
- The user has reviewed the lesson texts and the German vocabulary (list any unreviewed text in the report).
- The app is deployed and reachable by link (M4).

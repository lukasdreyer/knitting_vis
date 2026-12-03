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

## As built (2026-12-02)

Where the code differs from the plan above, the code is the reference.

**Data type** (`src/app/lessons/types.ts`, lessons in `lessons.ts`)

- A step's `state` is a `LessonPatch`, not a `Partial<AppState>`: the knitting fields plus partial `params` and partial `view` (highlight, camera, see-through needles). It cannot set language, speed, theme or the lesson position.
- A step does not patch whatever is on screen. It shows the app's defaults with its patch (`stepState`), so a step looks the same from "Next", from "Back" and from a link. Language, speed and theme are the user's and stay.
- `focus` marks the part of the page the step is about (an outline, and a line such as "Look at the cross-section." in the card). Where the cross-section is below the 3D view (compare view, phone), a step with `focus: 'diagram'` shows it above the 3D view.
- Each step has an `expect` (`StepClaims`); a step without one fails the test.

**Where the lesson position lives.** In the store: `AppState.lesson` is `{ id, step } | null`, `step` counted from 0. `normalize` keeps only lessons that exist and brings the step into the lesson.

**Links** (`src/app/url.ts`, described at the top of that file)

- `#lesson=<id>&step=<n>` (n from 1) is a step as the lesson shows it.
- `#lesson=<id>&step=<n>&v1=<tokens>` is that step's text with a view the user changed. The view is shown as the link says; the lesson only decides which text is open. The app writes the short form exactly when the view is the step's own, so a copied link always shows what the sender saw. A theme chosen by hand counts as a change.
- `#v1=<tokens>` alone is a view outside the lessons, as before. A link without a lesson part closes an open lesson.
- An unknown lesson id is ignored (the view, if there is one, is shown without a lesson). A step that is not a whole number gives step 1; a step beyond the lesson gives its last step. Nothing throws.

**Page**

- The lesson card is above the views: title ("Lesson 3 of 6: …"), step counter, the text in an `aria-live="polite"` region, and four buttons: previous step, next step (after the last step: next lesson), show this step again (after the user changed the view), leave lesson. Leaving keeps the view as a sandbox.
- A lesson is started from the list "Lesson", the first thing in the settings (side panel; on a phone in the settings sheet). It is not in the top bar: a fourth control there needs a row of its own on a phone, which pushed the 3D view off the first screen.
- Previous and next step also cross from one lesson to the next, so all 22 steps can be clicked through in one go.

**Lessons**

- Lesson 4 shows the three styles two at a time (Western beside Eastern, then Western beside Combination): the compare view has two panels.
- Lesson 5 follows the domain document: Combination proper never twists, in stocking stitch or in ribbing. Ribbing twists with a purl that always goes through the front leg (the scenario `combinationFrontPurlRoundRib`); garter stitch with the same purl does not.
- Lesson 6 says what the picture can show: needle size changes stitch size, a needle too thin for the yarn gives the note, tension changes stitch length by a fifth. It says that the model is a stiff tube and that the tension effect is modest. It shows no thick yarn: "too thick for this needle" is DK yarn on a 2.5 mm needle.

**Claims** (`src/app/lessons/claims.ts`, run by `lessons.test.ts`)

Claims are checked against the `KnitState` of each view and, for lesson 6, against the `YarnScene` (notes shown, stitch width and row height measured between loop centres). Unless a step says otherwise it also claims that no note (`clamped`, `overlap`) is shown. `checkClaims` has its own tests with false claims, so a claim that could not fail would be noticed.

Statements in the texts that no claim checks, because they are about the picture or the model and not about the knitting state: "it is the coloured one" (the leading-leg highlight), "the cross-section shows the loop that will be worked next", "the view zooms out", "in a note below the view", "a stiff tube … more chain mail than wool", "the yarn is drawn as thick as it lies squeezed in the fabric", "cannot be squeezed or bent sharply", and "its legs cross at the base" (the definition of twisted in the domain document).

**Fixtures.** The named scenarios moved to `src/core/scenarios.ts`; `tests/support/fixtures.ts` re-exports them.

**Not done**

- Deployed on 2026-12-03 to https://lukasdreyer.github.io/knitting_vis/ by the deploy workflow.
- The lesson texts are not reviewed by the user. Keys in `src/app/i18n/en.ts` and `de.ts`:
  - card and list: `lessons.title`, `lessons.label`, `lessons.none`, `lessons.option`, `lessons.heading`, `lessons.step`, `lessons.back`, `lessons.next`, `lessons.nextLesson`, `lessons.reset`, `lessons.leave`, `lessons.focus.view`, `lessons.focus.diagram`, `lessons.focus.controls`
  - `lesson.mount.title`, `.s1`, `.s2`, `.s3`
  - `lesson.wrap.title`, `.s1`, `.s2`, `.s3`
  - `lesson.twist.title`, `.s1`, `.s2`, `.s3`, `.s4`
  - `lesson.fabric.title`, `.s1`, `.s2`, `.s3`
  - `lesson.round.title`, `.s1`, `.s2`, `.s3`, `.s4`
  - `lesson.yarn.title`, `.s1`, `.s2`, `.s3`, `.s4`, `.s5`

**Known weak spots**

- On a phone the card takes most of the first screen; the 3D view is reached by scrolling.
- In the compare view the panel of a style that is not built in is titled "Custom…", so the texts speak of "view 1" and "view 2".
- With a theme chosen by hand, every link from inside a lesson has the long form.

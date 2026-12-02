// What is computed from the AppState and never stored: the knitting state and the yarn scene
// of each panel. Memoised per panel, so that moving a slider does not re-knit and stepping
// one panel's style does not rebuild the other panel.

import { PATTERNS, createState, run } from '../core';
import type { KnitState, Pattern, Style } from '../core';
import { buildScene } from '../geometry';
import type { PhysicalParams, YarnScene } from '../geometry';
import type { AppState, PanelConfig } from './state';

export interface PanelData {
  readonly knit: KnitState;
  readonly scene: YarnScene;
  /** The pattern the knitting follows; needed to say which stitch comes next. */
  readonly pattern: Pattern;
}

export interface Derived {
  /** Knitting and scene of panel `index`. The same inputs give the same objects. */
  panel(state: AppState, index: number): PanelData;
}

interface KnitKey {
  readonly style: Style;
  readonly castOnMount: PanelConfig['castOnMount'];
  readonly pattern: AppState['pattern'];
  readonly mode: AppState['mode'];
  readonly stitches: number;
}

interface Slot {
  key: KnitKey;
  pattern: Pattern;
  stepIndex: number;
  knit: KnitState;
  params: PhysicalParams | null;
  scene: YarnScene | null;
}

const sameStyle = (a: Style, b: Style): boolean =>
  a === b ||
  (a.knit.entry === b.knit.entry &&
    a.knit.wrap === b.knit.wrap &&
    a.purl.entry === b.purl.entry &&
    a.purl.wrap === b.purl.wrap);

const sameKey = (a: KnitKey, b: KnitKey): boolean =>
  sameStyle(a.style, b.style) &&
  a.castOnMount === b.castOnMount &&
  a.pattern === b.pattern &&
  a.mode === b.mode &&
  a.stitches === b.stitches;

const sameParams = (a: PhysicalParams, b: PhysicalParams): boolean =>
  a.yarnDiameter === b.yarnDiameter &&
  a.needleDiameter === b.needleDiameter &&
  a.tension === b.tension;

export function createDerived(): Derived {
  const slots: Slot[] = [];

  return {
    panel(state, index) {
      const config = state.panels[index];
      if (!config) throw new RangeError(`no panel ${String(index)}`);
      const key: KnitKey = {
        style: config.style,
        castOnMount: config.castOnMount,
        pattern: state.pattern,
        mode: state.mode,
        stitches: state.stitches,
      };
      let slot = slots[index];
      if (!slot || !sameKey(slot.key, key)) {
        const pattern = PATTERNS[key.pattern](key.mode, key.stitches);
        const start = createState({
          stitches: key.stitches,
          castOnMount: key.castOnMount,
          mode: key.mode,
        });
        slot = {
          key,
          pattern,
          stepIndex: state.stepIndex,
          knit: run(start, key.style, pattern, state.stepIndex),
          params: null,
          scene: null,
        };
        slots[index] = slot;
      } else if (slot.stepIndex !== state.stepIndex) {
        // Forwards: knit on from where we are. Backwards: from the start; there is no undo.
        const from =
          state.stepIndex > slot.stepIndex
            ? { knit: slot.knit, steps: state.stepIndex - slot.stepIndex }
            : {
                knit: createState({
                  stitches: key.stitches,
                  castOnMount: key.castOnMount,
                  mode: key.mode,
                }),
                steps: state.stepIndex,
              };
        slot.knit = run(from.knit, key.style, slot.pattern, from.steps);
        slot.stepIndex = state.stepIndex;
        slot.scene = null;
      }
      if (!slot.scene || !slot.params || !sameParams(slot.params, state.params)) {
        slot.scene = buildScene(slot.knit, state.params);
        slot.params = state.params;
      }
      return { knit: slot.knit, scene: slot.scene, pattern: slot.pattern };
    },
  };
}

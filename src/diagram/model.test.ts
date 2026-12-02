import { describe, expect, it } from 'vitest';

import type { KnitState, LoopId } from '../core/types';
import type { PhysicalParams, YarnScene } from '../geometry';
import { DEFAULT_PARAMS, buildScene } from '../geometry';
import {
  arrowSenseOnScreen,
  assertAllFinite,
  assertClearOfNeedle,
  assertViewBoxContainsShapes,
  drawnYarnSenseTowardsTip,
} from '../../tests/support/diagramAsserts';
import {
  knitted,
  lastLoop,
  liveLoops,
  midRow,
  nextLoop,
  yarnRunsTowardsTip,
  yarnSenseSeenFromTip,
} from '../../tests/support/diagramCases';
import { handState, singleLoop } from '../../tests/support/geometryStates';
import { DIAGRAM_KEYS } from './i18n';
import type { DiagramModel } from './model';
import { DiagramError, buildDiagramModel, pathPoints, polylinePath, turnsOnScreen } from './model';

const modelOf = (
  state: KnitState,
  loopId: LoopId,
  params: PhysicalParams = DEFAULT_PARAMS,
): DiagramModel => buildDiagramModel(buildScene(state, params), state, loopId);

const leg = (model: DiagramModel, part: 'leadingLeg' | 'trailingLeg') =>
  model.legs.find((l) => l.part === part)!;

const EXTREMES: Record<string, PhysicalParams> = {
  default: DEFAULT_PARAMS,
  'thick yarn on a thin needle': { yarnDiameter: 8, needleDiameter: 2, tension: 0.5 },
  'thin yarn on a thick needle': { yarnDiameter: 0.5, needleDiameter: 12, tension: 0.5 },
  'all the slack': { ...DEFAULT_PARAMS, tension: 0 },
  'no slack': { ...DEFAULT_PARAMS, tension: 1 },
};

describe('leading leg side (measured from the projected curve)', () => {
  const cases = [
    ['western', 'left', 'front'],
    ['western', 'right', 'front'],
    ['eastern', 'left', 'back'],
    ['eastern', 'right', 'back'],
  ] as const;
  for (const [style, needleId, side] of cases) {
    it(`${style} loop on the ${needleId} needle: leading leg at the ${side}`, () => {
      const state = midRow(style);
      const model = modelOf(state, needleId === 'left' ? nextLoop(state) : lastLoop(state));
      expect(model.needleId).toBe(needleId);
      expect(model.mount).toBe(style);
      expect(leg(model, 'leadingLeg').side).toBe(side);
      expect(leg(model, 'trailingLeg').side).toBe(side === 'front' ? 'back' : 'front');
      expect(model.legs[0].part).toBe('leadingLeg');
    });
  }

  it('does not read Loop.mount: a state that lies about the mount gets the measured side', () => {
    const state = singleLoop('eastern');
    const scene = buildScene(state, DEFAULT_PARAMS);
    const id = nextLoop(state);
    const lying: KnitState = {
      ...state,
      loops: new Map([[id, { ...state.loops.get(id)!, mount: 'western' }]]),
    };
    const model = buildDiagramModel(scene, lying, id);
    expect(model.mount).toBe('eastern');
    expect(leg(model, 'leadingLeg').side).toBe('back');
  });
});

describe('orientation of the picture', () => {
  it('puts the front at the bottom on both needles: a front leg has a positive y', () => {
    const state = midRow('western');
    for (const id of liveLoops(state)) {
      const model = modelOf(state, id);
      expect(leg(model, 'leadingLeg').cy).toBeGreaterThan(0);
      expect(leg(model, 'trailingLeg').cy).toBeLessThan(0);
    }
  });

  it('left needle: the fabric hangs to the right, and the leading leg is the near one', () => {
    const state = midRow('western');
    const model = modelOf(state, nextLoop(state));
    for (const l of model.legs) expect(pathPoints(l.d).at(-1)![0]).toBeGreaterThan(model.needle.r);
    expect(leg(model, 'leadingLeg').near).toBe(true);
    expect(leg(model, 'trailingLeg').near).toBe(false);
  });

  it('right needle: the fabric hangs to the left, and the trailing leg is the near one', () => {
    const state = midRow('western');
    const model = modelOf(state, lastLoop(state));
    for (const l of model.legs) expect(pathPoints(l.d).at(-1)![0]).toBeLessThan(-model.needle.r);
    expect(leg(model, 'leadingLeg').near).toBe(false);
    expect(leg(model, 'trailingLeg').near).toBe(true);
  });

  it('places the needle axis at the origin and starts each leg at its cross-section', () => {
    const state = midRow('eastern');
    const model = modelOf(state, nextLoop(state));
    expect(model.needle).toEqual({ cx: 0, cy: 0, r: 2 });
    for (const l of model.legs) expect(pathPoints(l.d)[0]).toEqual([l.cx, l.cy]);
  });

  it('the yarn over the needle joins the two leg cross-sections', () => {
    const state = midRow('western');
    const model = modelOf(state, nextLoop(state));
    const arc = pathPoints(model.arc.d);
    const ends = [arc[0]!, arc.at(-1)!].map(([x, y]) => `${x} ${y}`).sort();
    expect(ends).toEqual(model.legs.map((l) => `${l.cx} ${l.cy}`).sort());
  });
});

describe('true scale', () => {
  for (const [name, params] of Object.entries(EXTREMES)) {
    it(`${name}: radii are half the diameters and nothing overlaps the needle`, () => {
      const state = midRow('western');
      for (const id of liveLoops(state)) {
        const model = modelOf(state, id, params);
        assertClearOfNeedle(model, params.yarnDiameter, params.needleDiameter);
        // The leg cross-sections sit on the needle: one unit is one millimetre.
        for (const l of model.legs) {
          expect(Math.hypot(l.cx, l.cy)).toBeCloseTo(
            (params.needleDiameter + params.yarnDiameter) / 2,
            2,
          );
        }
        assertAllFinite(model);
        assertViewBoxContainsShapes(model);
      }
    });
  }
});

describe('counter-examples found by the property tests', () => {
  it('thin yarn wrapped nearly all the way round: the yarn over the needle dips at most 1 % of the wrap radius inside it', () => {
    // Shrunk by fast-check (seed -1567208887) against a tolerance of 0.5 %. The spline of the
    // geometry cuts 0.56 % inside the wrap circle here; the assertion's tolerance was too tight.
    const state = singleLoop('western');
    const params = { yarnDiameter: 0.5, needleDiameter: 6.153811356199935, tension: 0.996 };
    const model = modelOf(state, nextLoop(state), params);
    assertClearOfNeedle(model, params.yarnDiameter, params.needleDiameter);
    const contact = (params.needleDiameter + params.yarnDiameter) / 2;
    const closest = Math.min(...pathPoints(model.arc.d).map((p) => Math.hypot(...p)));
    expect(closest).toBeGreaterThan(0.99 * contact);
    expect(closest).toBeLessThan(contact);
  });
});

describe('working yarn', () => {
  it('is in front in a purl row and behind in a knit row, as measured', () => {
    const purlRow = midRow('western');
    expect(purlRow.workingYarn).toBe('front');
    expect(modelOf(purlRow, nextLoop(purlRow)).workingYarn?.side).toBe('front');
    const knitRow = knitted({ steps: 3 });
    expect(knitRow.workingYarn).toBe('back');
    expect(modelOf(knitRow, nextLoop(knitRow)).workingYarn?.side).toBe('back');
  });

  it('is drawn below the needle when in front and above it when behind', () => {
    for (const state of [midRow('western'), knitted({ steps: 3 })]) {
      const working = modelOf(state, lastLoop(state)).workingYarn!;
      const end = pathPoints(working.d).at(-1)!;
      expect(end[1] > 0).toBe(working.side === 'front');
    }
  });

  it('is left out, with its label, when the scene has none near the loop', () => {
    const state = midRow('western');
    const scene = buildScene(state, DEFAULT_PARAMS);
    const without: YarnScene = {
      ...scene,
      yarn: { ...scene.yarn, spans: scene.yarn.spans.filter((span) => span.part !== 'working') },
    };
    const model = buildDiagramModel(without, state, nextLoop(state));
    expect(model.workingYarn).toBeNull();
    expect(model.labels.map((l) => l.key)).not.toContain('diagram.label.workingYarn');

    // A working span that never comes near the loop.
    const far: YarnScene = {
      ...scene,
      yarn: {
        ...scene.yarn,
        points: [...scene.yarn.points, [0, 1e4, 1e4], [0, 2e4, 1e4]],
        spans: [
          ...without.yarn.spans,
          {
            loopId: null,
            part: 'working',
            start: scene.yarn.points.length,
            end: scene.yarn.points.length + 1,
          },
        ],
      },
    };
    expect(buildDiagramModel(far, state, nextLoop(state)).workingYarn).toBeNull();
  });
});

describe('wrap arrow', () => {
  const cases = [
    ['western', 'ccw'],
    ['eastern', 'cw'],
  ] as const;
  for (const [style, wrap] of cases) {
    it(`${style} style: the loop made last has a ${wrap} arrow that is drawn ${wrap}`, () => {
      const state = midRow(style);
      const id = lastLoop(state);
      const scene = buildScene(state, DEFAULT_PARAMS);
      const model = buildDiagramModel(scene, state, id);
      expect(model.wrapArrow?.wrap).toBe(wrap);
      expect(arrowSenseOnScreen(model)).toBe(wrap);
      // Rule 1 in the picture: the arrow turns the way the yarn of this loop actually goes
      // round the needle, measured on the scene.
      expect(yarnSenseSeenFromTip(scene, id)).toBe(wrap);
      // … and the way the picture itself shows the yarn going over the needle.
      expect(drawnYarnSenseTowardsTip(model)).toBe(wrap);
      expect(model.labels.map((l) => l.key)).toContain(`diagram.label.wrap.${wrap}`);
    });
  }

  it('starts and ends beside the loop and points with its head in the wrap direction', () => {
    const state = midRow('western');
    const model = modelOf(state, lastLoop(state));
    const shaft = pathPoints(model.wrapArrow!.d);
    const radius = Math.hypot(...shaft[0]!);
    expect(radius).toBeGreaterThan(model.needle.r + model.yarnWidth);
    for (const p of shaft) expect(Math.hypot(...p)).toBeCloseTo(radius, 2);
    // On the right needle "up" is on the right; the arrow is centred there.
    expect(shaft[Math.floor(shaft.length / 2)]![0]).toBeCloseTo(radius, 2);
    // The head's tip lies beyond the end of the shaft, in the direction of travel.
    const head = pathPoints(model.wrapArrow!.head);
    expect(model.wrapArrow!.head.endsWith('Z')).toBe(true);
    expect(turnsOnScreen([shaft.at(-1)!, head[0]!])).toBeGreaterThan(0);
  });

  it('is shown after the turn of a flat row, where the loop sits on the left needle', () => {
    const state = knitted({ steps: 6 });
    const id = lastLoop(state);
    expect(state.left[0]).toBe(id);
    const scene = buildScene(state, DEFAULT_PARAMS);
    const model = buildDiagramModel(scene, state, id);
    expect(model.needleId).toBe('left');
    expect(model.wrapArrow?.wrap).toBe('ccw');
    expect(arrowSenseOnScreen(model)).toBe('ccw');
    expect(yarnSenseSeenFromTip(scene, id)).toBe('ccw');
    expect(drawnYarnSenseTowardsTip(model)).toBe('ccw');
    // On the left needle "up" is on the left.
    const shaft = pathPoints(model.wrapArrow!.d);
    expect(shaft[Math.floor(shaft.length / 2)]![0]).toBeLessThan(0);
  });

  it('is not shown at the start of a round, where the yarn runs away from the tip', () => {
    const state = knitted({ mode: 'round', steps: 6 });
    const id = lastLoop(state);
    const scene = buildScene(state, DEFAULT_PARAMS);
    expect(scene.loops.get(id)?.onNeedle).toBe('left');
    expect(yarnRunsTowardsTip(scene, id)).toBe(false);
    // Seen from the left needle's tip this ccw wrap would look clockwise.
    expect(state.loops.get(id)?.madeBy?.wrap).toBe('ccw');
    expect(yarnSenseSeenFromTip(scene, id)).toBe('cw');
    expect(buildDiagramModel(scene, state, id).wrapArrow).toBeNull();
  });

  it('is not shown for other loops, nor for a cast-on loop', () => {
    const state = midRow('western');
    expect(modelOf(state, nextLoop(state)).wrapArrow).toBeNull();
    expect(modelOf(state, state.right[0]!).wrapArrow).toBeNull();
    const castOn = knitted({ steps: 0 });
    expect(modelOf(castOn, lastLoop(castOn)).wrapArrow).toBeNull();
  });
});

describe('labels', () => {
  it('uses only keys from DIAGRAM_KEYS, each at most once', () => {
    const state = midRow('eastern');
    for (const id of liveLoops(state)) {
      const keys = modelOf(state, id).labels.map((l) => l.key);
      expect(new Set(keys).size).toBe(keys.length);
      for (const key of keys) expect(DIAGRAM_KEYS).toContain(key);
    }
  });

  it('names the legs at the height of their cross-sections, away from the fabric', () => {
    const state = midRow('western');
    for (const id of [nextLoop(state), lastLoop(state)]) {
      const model = modelOf(state, id);
      const fabricSide = Math.sign(pathPoints(model.legs[0].d).at(-1)![0]);
      for (const l of model.legs) {
        const label = model.labels.find((x) => x.key === `diagram.label.${l.part}`)!;
        expect(Math.sign(label.x)).toBe(-fabricSide);
        expect(Math.sign(label.y)).toBe(Math.sign(l.cy));
        expect(label.anchor).toBe(fabricSide > 0 ? 'end' : 'start');
      }
      const fabric = model.labels.find((x) => x.key === 'diagram.label.fabric')!;
      expect(Math.sign(fabric.x)).toBe(fabricSide);
    }
  });

  it('says where the knitter is: below everything else', () => {
    const state = midRow('western');
    const model = modelOf(state, nextLoop(state));
    const you = model.labels.find((l) => l.key === 'diagram.legend.you')!;
    const back = model.labels.find((l) => l.key === 'diagram.label.back')!;
    for (const l of model.labels) {
      expect(l.y).toBeLessThanOrEqual(you.y);
      expect(l.y).toBeGreaterThanOrEqual(back.y);
    }
  });
});

describe('loops that cannot be drawn', () => {
  const state = midRow('western');
  const scene = buildScene(state, DEFAULT_PARAMS);

  it('throws a DiagramError "notOnNeedle" for a worked loop', () => {
    const worked = state.yarnOrder.find((id) => !liveLoops(state).includes(id))!;
    expect(() => buildDiagramModel(scene, state, worked)).toThrow(DiagramError);
    try {
      buildDiagramModel(scene, state, worked);
    } catch (error) {
      expect(error).toMatchObject({ name: 'DiagramError', code: 'notOnNeedle', loopId: worked });
      expect((error as Error).message).toContain('not on a needle');
    }
  });

  it('throws a DiagramError "unknownLoop" for an id that is not in the state or the scene', () => {
    expect(() => buildDiagramModel(scene, state, 9999)).toThrow(
      expect.objectContaining({ code: 'unknownLoop', loopId: 9999 }),
    );
    const other = handState({ mode: 'flat', stitches: 2, rows: 1, done: 0 });
    expect(() => buildDiagramModel(scene, other, nextLoop(state))).toThrow(
      expect.objectContaining({ code: 'unknownLoop' }),
    );
  });
});

describe('path helpers', () => {
  it('writes and reads back polylines, rounded to 1e-3 and without negative zero', () => {
    const d = polylinePath([
      [1.23456, -2],
      [-0.0001, 3.5],
      [10, 0],
    ]);
    expect(d).toBe('M1.235 -2 L0 3.5 L10 0');
    expect(pathPoints(d)).toEqual([
      [1.235, -2],
      [0, 3.5],
      [10, 0],
    ]);
    expect(pathPoints(`${d} Z`)).toHaveLength(3);
    expect(pathPoints('')).toEqual([]);
  });

  it('counts turns as they appear on the screen, where y points down', () => {
    // Right → up → left on the screen is counter-clockwise.
    const ccw = [
      [1, 0],
      [0, -1],
      [-1, 0],
    ] as const;
    expect(turnsOnScreen(ccw)).toBeCloseTo(0.5, 9);
    expect(turnsOnScreen([...ccw].reverse())).toBeCloseTo(-0.5, 9);
    expect(turnsOnScreen([[1, 0]])).toBe(0);
  });
});
